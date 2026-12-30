/**
 * Sign-in, sessions and the permission each endpoint needs.
 *
 * The browser holds one HttpOnly cookie signed by this server. Name, role and
 * employee id are always looked up from the account behind that cookie, so a
 * request can never claim to be someone else.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, db } from './db.mjs';
import { DEMO_USERS } from '../src/data/demoUsers.js';
import { roleCan } from '../src/config/permissions.js';

const COOKIE = 'kdc_session';
const HOURS = 12;
export const DEMO_MODE = process.env.KDC_DEMO_MODE !== 'false';

// Demo passwords from the README, salted and hashed (scrypt). Replace with the hospital directory.
const PASSWORDS = {
  admin: ['253ZE4ehdbvdzRxL.Agxl6RNZBDd_N5ZkI3mBk29Fif5N3fCthaw5k9beqIk'],
  management: ['zHTli1U2OGMIKsLy.cxCZlSZbP-Z1JSIcVLxoxDf4WS7jCAZhQ_dFcSYir5A'],
  hr: ['1scIuNmzdhf-WR3b.JkKFol3wK3t6jVGHDZVlmZxCUDgQZXOrGum-Oe9IiAA'],
  payroll: ['H-5H3bfGF9YGkAHF.Mp1T0VK3GvbpXpcf98xxw9LW63H7rMEykU5jH4j-4_s'],
  doctor: ['DGLvlTczjodYOP3r.ivcuVHLX9UCJxN0jAoQnfAG4jZJIi8ukgStnYn0w39Q'],
  nurse: ['m58Bd58wPZt8xknz.RcowPzUBBq4cu_nbfJmANzsdaMq2QTnHiRY__GLrGek', 'C13w9eJBr1_VKhAI.UdsmK-GXzEUoem4APJ6Fv-Ea2E4yq597eLpMuJK_wGI'],
  icu: ['JsT5ZZ9ZkMQEAFXJ.gYtBNvKvJmyLDGQVC4SU_pPZlQ4TMwVBZpby36jLOQA'],
  opd: ['lTAa_5ztMoINl4mC.U76KrRhxZWcsmGgwJnsOsx-4USxdT6-ibpqPIGRCATo'],
  lab: ['W-3YgKqpDHJr_N1A.VE6rGf621W1LDIL2zCcnyA-jK2atX4Qmdu_6XW8T0iI'],
  ot: ['antZFYyoF4Fh3vyB.LYEmtgTsQwcFsLCizUYwZaFiSTXJe9ZXXgb59NL4kEk'],
  physio: ['yNWylzNJufPXN9Kw.Tb6djwnuFUl_OfQJtCm-956buOdjOmcvLoyLS6aog5A'],
  reception: ['Jdm6cecz2zti0KB6.LBCk0I9pBkLLpz4iVlUAZMx1ooNTL9sV6MWF17uasyY'],
  housekeeping: ['iSK-gJhAcBn9ovHW.Y4Mv6sVvniJeZdFp30_k8d_w7atszKWsG3JfcyO1ayY'],
  aayah: ['D5eLjCguSyWb0EDG.3vlA6unHQdycX8N2UvvRgX33LBKAO-WiFE2Gv8hfCZY'],
  sweeper: ['NMGGxvpXh-TO5AHJ.hG-npgBPMiBGmSuXdqHsdyA1sGx65vwIFB-MSmAUJs0'],
  scavenger: ['SCF_9wcoS_3oeoVD.ePhTZaahii_rMq6lyrXZktxihxCp6latKda7bsqvJVY'],
  dhobi: ['ZGWq87N21WudclhE.WZVrPNMngiHDm2oK3t26vfF9QblMaeWDRkspTgsq9EQ'],
  security: ['3wZUymjCTMQbBo5j.hSM41cljERs0f1y4YlnirNw2_PDtpMOEjMEicvKvX0s'],
  guard: ['juNxWtQaliEXYZ-e.IhhUzFawH-0xxNs9sMgDuSMwwY-xhVMtbX7a9o7vqIQ'],
  attendance: ['GON4tn_vlv29VOLb.zQvfNM3KAnUWTaboX11qdBC72BjoYsbZFBEtd_72ej8'],
  hod: ['6dNH_VHHZ6Ec0mdf.KuOuLRkWbixobhTXgzv-Cp1ld8N-22RFDD7n-5_Zwxw'],
  employee: ['cOmeyTgai_hwihPs.dv9dMWmmFfEDszGk2ycdf95KEzhtbAHbD3zbhd6vflw'],
};

function loadSecret() {
  if (process.env.KDC_SESSION_SECRET?.length >= 32) return process.env.KDC_SESSION_SECRET;
  const file = path.join(DATA_DIR, '.session.key');
  try { return fs.readFileSync(file, 'utf8'); } catch { /* first run */ }
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}
const SECRET = loadSecret();

db.exec('CREATE TABLE IF NOT EXISTS revoked_sessions (id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)');

const sign = (text) => crypto.createHmac('sha256', SECRET).update(text).digest('base64url');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function readToken(req) {
  const raw = String(req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [body, mark] = (raw || '').split('.');
  if (!body || !mark || !same(mark, sign(body))) return null;
  try {
    const token = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (token.exp < Date.now() || db.prepare('SELECT 1 FROM revoked_sessions WHERE id = ?').get(token.sid)) return null;
    return token;
  } catch { return null; }
}

function cookieFor(req, value, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function startSession(req, res, account) {
  const body = Buffer.from(JSON.stringify({ uid: account.id, sid: crypto.randomUUID(), exp: Date.now() + HOURS * 36e5 })).toString('base64url');
  res.setHeader('Set-Cookie', cookieFor(req, `${body}.${sign(body)}`, HOURS * 3600));
}

export function endSession(req, res) {
  const token = readToken(req);
  if (token) {
    db.prepare('DELETE FROM revoked_sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT OR IGNORE INTO revoked_sessions (id, expires_at) VALUES (?, ?)').run(token.sid, token.exp);
  }
  res.setHeader('Set-Cookie', cookieFor(req, '', 0));
}

/** The signed-in account behind a request, or null. */
export function accountFor(req) {
  if (req.kdcAccount === undefined) {
    const token = readToken(req);
    req.kdcAccount = (token && DEMO_USERS.find((u) => u.id === token.uid)) || null;
  }
  return req.kdcAccount;
}

export const can = (account, ...permissions) => Boolean(account) && permissions.some((p) => roleCan(account.role, p));

const failures = new Map();
/** Returns the account, null for a wrong password, or 'locked' after too many tries. */
export function checkPassword(req, identifier, password) {
  const id = String(identifier || '').trim().toLowerCase();
  const key = `${req.socket?.remoteAddress}|${id}`;
  const seen = failures.get(key);
  if (seen && seen.until > Date.now() && seen.count >= 6) return 'locked';
  const account = DEMO_USERS.find((u) => u.username === id || u.email === id);
  const ok = (PASSWORDS[account?.username] || ['x.' + 'A'.repeat(43)]).some((entry) => {
    const [salt, hash] = entry.split('.');
    return same(crypto.scryptSync(String(password || ''), salt, 32).toString('base64url'), hash);
  });
  if (ok && account) { failures.delete(key); return account; }
  if (failures.size > 2000) failures.clear();
  failures.set(key, { count: (seen?.until > Date.now() ? seen.count : 0) + 1, until: Date.now() + 5 * 60e3 });
  return null;
}

const DEVICE = 'device'; // checked by the route itself with the terminal's own key
const PUBLIC = 'public';

// Method, path and the permissions that open it (any one is enough). First match wins.
// A path that is not listed is refused, so a new endpoint starts closed.
const RULES = [
  ['GET', /^\/health$/, PUBLIC],
  ['*', /^\/auth\//, PUBLIC],
  ['*', /^\/live(\/|$)/, ['dashboard']],
  ['GET', /^\/frs\/settings$/, ['attendance']],
  ['PUT', /^\/frs\/settings$/, ['settings', 'attendance_corrections', 'manage_cameras']],
  ['PUT', /^\/frs\/mode$/, ['frs_device_attendance']],
  ['GET', /^\/cameras$/, ['monitor', 'attendance_operate', 'face_enrollment', 'frs_device_attendance']],
  ['*', /^\/cameras/, ['manage_cameras', 'settings', 'face_enrollment']],
  ['GET', /^\/shifts$/, ['shifts']],
  ['*', /^\/shifts/, ['manage_shifts']],
  ['GET', /^\/frs\/registrations$/, ['face_enrollment', 'attendance_operate', 'attendance_team']],
  ['POST', /^\/frs\/enroll$/, ['face_enrollment']],
  ['*', /^\/frs\/registrations\//, ['edit_employee', 'settings']],
  ['*', /^\/frs\/sessions/, ['attendance_operate', 'frs_device_attendance']],
  ['POST', /^\/frs\/(recognize|recognize-group|manual-confirm)$/, ['attendance_operate', 'frs_device_attendance']],
  ['GET', /^\/frs\/dashboard$/, ['attendance_team', 'attendance_operate']],
  ['GET', /^\/frs\/leaves-holidays$/, ['attendance']],
  ['POST', /^\/frs\/leaves-holidays$/, ['leave_approvals', 'settings']],
  ['GET', /^\/frs\/audit-logs(\/summary)?$/, ['audit']],
  ['*', /^\/frs\/mobile-terminal\//, DEVICE],
  ['POST', /^\/frs-device\//, DEVICE],
  ['*', /^\/frs-devices/, ['frs_device_attendance']],
  ['GET', /^\/attendance\/(status|history)\//, 'self'],
  ['GET', /^\/attendance\/(department\/|summary\/)/, ['attendance_team', 'attendance_operate']],
  ['PUT', /^\/attendance\/corrections\//, ['attendance_corrections']],
  ['*', /^\/attendance/, ['attendance']],
  ['*', /^\/clinical\//, ['clinical']],
];

/** Returns null when allowed, otherwise { status, detail }. */
export function refuse(req, pathname) {
  const route = pathname.replace(/^\/api\/v1/, '');
  const rule = RULES.find(([method, match]) => (method === '*' || method === req.method) && match.test(route));
  if (rule && (rule[2] === PUBLIC || rule[2] === DEVICE)) return null;
  const account = accountFor(req);
  if (!account) return { status: 401, detail: 'Please sign in again.' };
  if (!rule) return { status: 404, detail: 'There is nothing at that address.' };
  const ownId = decodeURIComponent(route.split('/')[3] || '').toUpperCase() === account.empId.toUpperCase();
  const allowed = rule[2] === 'self' ? ownId || can(account, 'attendance_team', route.startsWith('/attendance/status/') ? 'attendance_operate' : 'attendance_team') : can(account, ...rule[2]);
  return allowed ? null : { status: 403, detail: `${account.role} accounts cannot do that.` };
}
