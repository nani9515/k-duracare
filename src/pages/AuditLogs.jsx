import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, ScrollText } from 'lucide-react';
import { toast } from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { EmptyState, Modal, Pill, StatStrip, Switch, DataTable } from '../components/ui';
import { Pick, SearchBox, usePager } from '../components/ui/extras';
import { downloadCsv } from '../utils/download';

const INITIAL_LOGS = [
  { id: 'AL-9082', timestamp: '2026-09-22 16:21:04', user: 'admin', role: 'Super Administrator', action: 'Biometric Template Synced', resource: 'BIO-ICU-04 (Terminal)', ip: '192.168.1.10', status: 'Success', category: 'Hardware', sha: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', details: 'Template version v3.4 synced to 18 bedside biometric scanners.' },
  { id: 'AL-9081', timestamp: '2026-09-22 16:15:32', user: 'ai-engine', role: 'Autonomous AI', action: 'Zone Occupancy Anomaly', resource: 'CAM-OT-02 (Corridor)', ip: '10.0.4.15', status: 'Success', category: 'Security', sha: 'a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e', details: 'Detected crowding exceeding threshold (7 persons in sterile buffer zone). Automated notification dispatched.' },
  { id: 'AL-9080', timestamp: '2026-09-22 16:02:18', user: 'hr_manager', role: 'HR Administrator', action: 'Leave Request Approved', resource: 'LR-002 (Lakshmi Devi)', ip: '192.168.1.24', status: 'Success', category: 'Leave', sha: '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8', details: 'Approved 2 days medical leave with coverage assigned to Staff Nurse Priya.' },
  { id: 'AL-9079', timestamp: '2026-09-22 15:48:55', user: 'security_lead', role: 'Security Supervisor', action: 'CCTV Stream Accessed', resource: 'CAM-PHARM-01 (High Security)', ip: '192.168.1.55', status: 'Success', category: 'Hardware', sha: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a', details: 'Authorized audit of scheduled narcotic dispensing cabinet access.' },
  { id: 'AL-9078', timestamp: '2026-09-22 15:31:10', user: 'system_auth', role: 'Security Gateway', action: 'Brute Force Rejected', resource: 'Web Gateway Auth', ip: '192.168.1.99', status: 'Failed', category: 'Security', sha: 'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d', details: '4 consecutive invalid password attempts on account "billing_head". Terminal locked for 15 minutes.' },
  { id: 'AL-9077', timestamp: '2026-09-22 14:55:00', user: 'nursing_sup', role: 'Nursing Superintendent', action: 'Shift Emergency Reassignment', resource: 'ICU Roster (Shift B)', ip: '192.168.1.32', status: 'Success', category: 'Shifts', sha: '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', details: 'Swapped evening duty between Sister Vani and Sister Sunita due to OT caseload spike.' },
  { id: 'AL-9076', timestamp: '2026-09-22 14:10:44', user: 'payroll_exec', role: 'Accounts Officer', action: 'TDS & PF Recalculation', resource: 'Sep-2026 Payroll Batch', ip: '192.168.1.18', status: 'Success', category: 'Payroll', sha: '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', details: 'Calculated statutory deductions for 326 employees. Verified against Andhra Pradesh Labour Codes.' },
  { id: 'AL-9075', timestamp: '2026-09-22 13:40:12', user: 'admin', role: 'Super Administrator', action: 'Role Permissions Modified', resource: 'ROLE-NURSE-JR', ip: '192.168.1.10', status: 'Success', category: 'Workforce', sha: 'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce', details: 'Updated read access for electronic medication records (EMR) system.' },
];

const LIVE = [
  { user: 'ai-engine', role: 'Autonomous AI', action: 'PPE Compliance Check', resource: 'CAM-OT-01', ip: '10.0.4.12', status: 'Success', category: 'Security', details: 'Surgical mask and sterile gown verification passed (99.4% confidence).' },
  { user: 'bio_scanner_02', role: 'Edge Device', action: 'Biometric Tap Recorded', resource: 'KD-EMP-0042', ip: '192.168.2.14', status: 'Success', category: 'Attendance', details: 'Face match score 0.98. Geolocation verified at Ward 3B.' },
  { user: 'hr_manager', role: 'HR Administrator', action: 'Leave Balance Queried', resource: 'KD-EMP-0019', ip: '192.168.1.24', status: 'Success', category: 'Leave', details: 'Queried remaining sick leave balance for routine check.' },
  { user: 'cctv_server', role: 'VMS Daemon', action: 'RTSP Stream Heartbeat', resource: 'CAM-ER-01', ip: '192.168.3.1', status: 'Success', category: 'Hardware', details: 'Stream ping: 18ms latency, 1080p@30fps steady.' },
];

const CATEGORIES = ['Attendance', 'Workforce', 'Leave', 'Payroll', 'Security', 'Hardware', 'Shifts'];
const stamp = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace('T', ' ');
const fingerprint = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

function Entry({ log, onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(log.sha); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { toast.error('Copy failed. Select the text instead.'); } };
  return (
    <Modal open onClose={onClose} icon={ScrollText} title={log.action} description={`${log.id}, ${log.timestamp}`} footer={<button type="button" className="btn-primary" onClick={onClose}>Close</button>}>
      <p>{log.details}</p>
      <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">{[['Who', `${log.user}, ${log.role}`], ['What it touched', log.resource], ['Kind', log.category], ['Address', log.ip]].map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>)}<div><dt className="text-sm text-ink-2">Result</dt><dd className="mt-1"><Pill tone={log.status === 'Success' ? 'ok' : 'crit'} dot>{log.status}</Pill></dd></div></dl>
      <div className="mt-5 rounded-2xl bg-well p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">SHA-256 fingerprint</h3><button type="button" className="btn-secondary btn-sm" onClick={copy}>{copied ? <Check key="y" className="h-4 w-4 animate-scale-in text-ok-ink" aria-hidden /> : <Copy key="n" className="h-4 w-4" aria-hidden />}{copied ? 'Copied' : 'Copy'}</button></div><p className="mt-2 select-all break-all font-mono text-sm text-ink-2">{log.sha}</p></div>
    </Modal>
  );
}

export default function AuditLogs() {
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState(null);
  const [live, setLive] = useState(true);
  const next = useRef(9083);

  useEffect(() => {
    if (!live) return undefined;
    const timer = setInterval(() => {
      const id = `AL-${next.current++}`;
      setLogs((prev) => [{ id, timestamp: stamp(new Date()), sha: fingerprint(), ...LIVE[Math.floor(Math.random() * LIVE.length)] }, ...prev].slice(0, 50));
    }, 6000);
    return () => clearInterval(timer);
  }, [live]);

  const found = useMemo(() => logs.filter((l) => [l.id, l.user, l.role, l.action, l.resource, l.ip, l.sha].join(' ').toLowerCase().includes(q.toLowerCase()) && (category === 'All' || l.category === category) && (status === 'All' || l.status === status)), [logs, q, category, status]);
  const { rows, pager } = usePager(found, 15);
  const save = () => { downloadCsv(`audit-trail-${new Date().toISOString().slice(0, 10)}.csv`, ['ID', 'Time', 'User', 'Role', 'Kind', 'Action', 'Resource', 'Address', 'Result', 'SHA-256'], found.map((l) => [l.id, l.timestamp, l.user, l.role, l.category, l.action, l.resource, l.ip, l.status, l.sha])); toast.success('Audit trail downloaded.'); };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Audit trail" description="Who did what, and when" items={[{ label: 'System' }, { label: 'Audit trail' }]} action={<button type="button" className="btn-secondary" onClick={save}><Download className="h-4 w-4" aria-hidden />Export CSV</button>} />
      <StatStrip items={[{ label: 'All entries', value: 14896 + logs.length - INITIAL_LOGS.length }, { label: 'Today', value: 420 + logs.length }, { label: 'Failed', value: logs.filter((l) => l.status === 'Failed').length, tone: 'crit' }, { label: 'With a fingerprint', value: '100%', tone: 'ok' }]} />
      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
          <SearchBox label="Search the audit trail" placeholder="Person, action, address or fingerprint" value={q} onChange={setQ} />
          <Pick label="Kind" value={category} onChange={setCategory} options={[['All', 'All kinds'], ...CATEGORIES]} />
          <Pick label="Result" value={status} onChange={setStatus} options={[['All', 'Any result'], 'Success', 'Failed']} />
          <div className="w-44"><Switch checked={live} onChange={setLive} label="Live updates" /></div>
        </div>
        <DataTable caption="Audit entries" rows={rows} rowKey={(l) => l.id} onRowClick={setOpen} empty={<EmptyState icon={ScrollText} title="No entries match" />} columns={[
          { key: 'timestamp', label: 'Time', render: (l) => <span className="whitespace-nowrap tabular-nums"><span className="block font-semibold">{l.timestamp.slice(11)}</span><span className="text-xs text-ink-2">{l.timestamp.slice(0, 10)}</span></span> },
          { key: 'action', label: 'Action', render: (l) => <button type="button" className="min-h-11 text-left font-semibold hover:text-accent-ink" onClick={(e) => { e.stopPropagation(); setOpen(l); }}>{l.action}<span className="block text-xs font-normal text-ink-2">{l.resource}</span></button> },
          { key: 'user', label: 'Who', render: (l) => <span><span className="block font-medium">{l.user}</span><span className="text-xs text-ink-2">{l.role}</span></span> },
          { key: 'category', label: 'Kind' }, { key: 'ip', label: 'Address', render: (l) => <span className="tabular-nums text-ink-2">{l.ip}</span> },
          { key: 'status', label: 'Result', render: (l) => <Pill tone={l.status === 'Success' ? 'ok' : 'crit'} dot>{l.status}</Pill> },
        ]} />
        {pager}
      </div>
      {open && <Entry log={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
