import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const addrs of Object.values(nets)) {
    for (const a of addrs || []) {
      if (a.family === 'IPv4' && !a.internal) {
        ips.push(a.address);
      }
    }
  }
  return ips;
}

function findOpenSsl() {
  const candidates = [
    'openssl',
    'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
    'C:\\Program Files (x86)\\Git\\usr\\bin\\openssl.exe',
  ];
  for (const bin of candidates) {
    try {
      execFileSync(bin, ['version'], { stdio: 'ignore' });
      return bin;
    } catch {
      // try next candidate
    }
  }
  return null;
}

function ensureMobileTlsCert(lanIps) {
  const certDir = path.join(rootDir, 'server');
  const keyPath = path.join(certDir, '.mobile-dev.key');
  const crtPath = path.join(certDir, '.mobile-dev.crt');
  const metaPath = path.join(certDir, '.mobile-dev-san.txt');
  const sanValue = ['DNS:localhost', 'IP:127.0.0.1', ...lanIps.map((ip) => `IP:${ip}`)].join(',');

  if (
    fs.existsSync(keyPath) &&
    fs.existsSync(crtPath) &&
    fs.existsSync(metaPath) &&
    fs.readFileSync(metaPath, 'utf8').trim() === sanValue
  ) {
    return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(crtPath) };
  }

  const openssl = findOpenSsl();
  if (!openssl) return null;

  const confPath = path.join(certDir, '.mobile-openssl.cnf');
  fs.writeFileSync(
    confPath,
    [
      '[req]',
      'default_bits = 2048',
      'prompt = no',
      'default_md = sha256',
      'x509_extensions = v3_req',
      'distinguished_name = dn',
      '[dn]',
      'CN = K-DuraCare Mobile FRS Terminal',
      '[v3_req]',
      `subjectAltName = ${sanValue}`,
    ].join('\n'),
    'utf8'
  );

  execFileSync(
    openssl,
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      keyPath,
      '-out',
      crtPath,
      '-days',
      '365',
      '-config',
      confPath,
    ],
    { stdio: 'ignore' }
  );
  try {
    fs.unlinkSync(confPath);
  } catch {}
  fs.writeFileSync(metaPath, sanValue, 'utf8');
  return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(crtPath) };
}

function startMobileHttpsProxy(lanIps) {
  const HTTPS_PORT = Number(process.env.MOBILE_HTTPS_PORT || 5443);
  const creds = ensureMobileTlsCert(lanIps);
  if (!creds) {
    console.warn('[Mobile FRS HTTPS] OpenSSL not found; skipping port 5443 HTTPS proxy.');
    return null;
  }

  const proxyServer = https.createServer(creds, (req, res) => {
    const isApi = (req.url || '').startsWith('/api');
    const targetPort = isApi ? 8000 : 5173;

    const fwdReq = http.request(
      {
        hostname: '127.0.0.1',
        port: targetPort,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: `127.0.0.1:${targetPort}`,
          'x-forwarded-proto': 'https',
        },
      },
      (fwdRes) => {
        res.writeHead(fwdRes.statusCode || 502, fwdRes.headers);
        fwdRes.pipe(res, { end: true });
      }
    );

    fwdReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain' });
      }
      res.end(`Mobile HTTPS Proxy waiting for local server: ${err.message}`);
    });

    req.pipe(fwdReq, { end: true });
  });

  proxyServer.on('upgrade', (req, socket, head) => {
    const upstream = net.connect(5173, '127.0.0.1', () => {
      const hdrs = Object.entries(req.headers)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\r\n');
      upstream.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${hdrs}\r\n\r\n`);
      if (head?.length) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on('error', () => {
      try { socket.destroy(); } catch {}
    });
    socket.on('error', () => {
      try { upstream.destroy(); } catch {}
    });
  });

  proxyServer.listen(HTTPS_PORT, '0.0.0.0', () => {
    const primaryIp = lanIps[0] || 'localhost';
    console.log(
      `[K-DuraCare Mobile FRS HTTPS] Phone Terminal ready at https://${primaryIp}:${HTTPS_PORT}/mobile-frs?key=kdc-mobile-test-key`
    );
  });

  return proxyServer;
}

const lanIps = getLanIps();

const serverProc = spawn(process.execPath, [path.join(rootDir, 'server', 'index.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env },
});

const viteProc = spawn(isWin ? 'npx.cmd' : 'npx', ['vite'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env },
});

const httpsProxy = startMobileHttpsProxy(lanIps);

function shutdown() {
  try { httpsProxy?.close(); } catch {}
  try { serverProc.kill(); } catch {}
  try { viteProc.kill(); } catch {}
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
serverProc.on('exit', (code) => {
  if (code !== 0 && code !== null) console.error(`[FRS Server exited with code ${code}]`);
});
viteProc.on('exit', (code) => {
  shutdown();
  process.exit(code ?? 0);
});
