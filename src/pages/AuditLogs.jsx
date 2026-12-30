import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, ScrollText } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { DataTable, EmptyState, Modal, Pill, StatStrip, Switch } from '../components/ui';
import { Pick, SearchBox, usePager } from '../components/ui/extras';
import { downloadCsv } from '../utils/download';
import { isoDay } from '../utils/time';

const KINDS = [
  ['Security', /SIGN|ACCESS|camera_alerts/], ['Hardware', /CAMERA|DEVICE|camera_config|TERMINAL|MOBILE/], ['Leave', /leave/], ['Payroll', /payroll/], ['Shifts', /SHIFT|roster|shift_staffing/],
  ['Attendance', /ATTENDANCE|CORRECTION|FRS|FACE/], ['Billing', /bill|payment|charge|tpa/], ['Clinical', /CLINICAL|patient|opd|ipd|bed|discharge/], ['Workforce', /staff|department|activity/],
];
const NAMES = {
  kduracare_patients_master: 'Patient register', kduracare_opd_visits: 'OPD visits', kduracare_ipd_admissions: 'Admissions', kduracare_hospital_beds: 'Beds', kduracare_bed_transfers: 'Bed transfers', kduracare_discharge_records: 'Discharges',
  kduracare_billable_items: 'Bill items', kduracare_financial_payments: 'Payments', kduracare_billing_invoices: 'Invoices', kduracare_charge_master: 'Charge master', kduracare_bill_templates: 'Bill templates', kduracare_tpa_providers: 'Insurance providers',
  kduracare_staff_catalog: 'Staff directory', kduracare_hospital_config: 'Hospital configuration', kd_departments: 'Departments', kd_leave_requests: 'Leave requests', kd_roster: 'Roster', kd_shift_staffing: 'Shift staffing', kd_payroll_runs: 'Payroll runs',
  kd_camera_alerts: 'Camera alerts', kd_camera_config: 'Camera settings', kd_activity_reviews: 'Activity reviews', shift_configurations: 'Shifts', attendance_corrections: 'Attendance corrections', attendance_records: 'Attendance', session: 'Session', endpoint: 'Blocked request',
};
const words = (s) => { const t = String(s).replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const details = (text) => { try { const d = JSON.parse(text); return Object.entries(d).filter(([, v]) => v !== null && v !== '' && typeof v !== 'object').slice(0, 14); } catch { return text ? [['note', text]] : []; } };
const shape = (r) => ({
  id: r.audit_id, at: new Date(r.created_at), user: r.actor, role: r.actor_role, action: words(r.action), resource: NAMES[r.target_type] || words(r.target_type), target: r.target_id, ip: r.ip || 'Not recorded', hash: r.hash,
  failed: /FAILED|REFUSED/.test(r.action), kind: KINDS.find(([, at]) => at.test(`${r.action} ${r.target_type}`))?.[0] || 'Other', details: r.details,
});

function Entry({ log, onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(log.hash); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { toast.error('Copy failed. Select the text instead.'); } };
  const more = details(log.details);
  return (
    <Modal open onClose={onClose} icon={ScrollText} title={log.action} description={`${log.at.toLocaleString('en-IN')}. ${log.id}`} footer={<button type="button" className="btn-primary" onClick={onClose}>Close</button>}>
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{[['Who', `${log.user}, ${log.role}`], ['What it touched', [log.resource, log.target].filter(Boolean).join(', ')], ['Kind', log.kind], ['Address', log.ip]].map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-0.5 break-words font-semibold">{v}</dd></div>)}<div><dt className="text-sm text-ink-2">Result</dt><dd className="mt-1"><Pill tone={log.failed ? 'crit' : 'ok'} dot>{log.failed ? 'Refused' : 'Success'}</Pill></dd></div></dl>
      {more.length > 0 && <div className="mt-5"><h3 className="text-sm text-ink-2">Details</h3><dl className="mt-1 divide-y divide-line text-sm">{more.map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-2"><dt>{words(k.replace(/([A-Z])/g, ' $1'))}</dt><dd className="break-all text-right font-medium">{String(v)}</dd></div>)}</dl></div>}
      <div className="mt-5 rounded-2xl bg-well p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">SHA-256 fingerprint</h3><button type="button" className="btn-secondary btn-sm" onClick={copy}>{copied ? <Check key="y" className="h-4 w-4 animate-scale-in text-ok-ink" aria-hidden /> : <Copy key="n" className="h-4 w-4" aria-hidden />}{copied ? 'Copied' : 'Copy'}</button></div><p className="mt-2 select-all break-all font-mono text-sm text-ink-2">{log.hash}</p><p className="mt-2 text-sm text-ink-2">Worked out from this entry and the one before it, so a later edit shows up.</p></div>
    </Modal>
  );
}

export default function AuditLogs() {
  const [logs, setLogs] = useState(null);
  const [sums, setSums] = useState(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [result, setResult] = useState('');
  const [open, setOpen] = useState(null);
  const [live, setLive] = useState(true);
  const load = useCallback(() => Promise.all([faceAttendanceApi.getAuditLogs(), faceAttendanceApi.getAuditSummary()]).then(([rows, s]) => { setLogs(rows.map(shape)); setSums(s); }).catch((e) => { setLogs((l) => l || []); toast.error(e.message, { id: 'audit' }); }), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!live) return undefined; const t = setInterval(() => { if (!document.hidden) load(); }, 5000); return () => clearInterval(t); }, [live, load]);

  const found = useMemo(() => (logs || []).filter((l) => (!kind || l.kind === kind) && (!result || (result === 'Refused') === l.failed) && [l.id, l.user, l.role, l.action, l.resource, l.target, l.ip, l.hash].join(' ').toLowerCase().includes(q.toLowerCase())), [logs, q, kind, result]);
  const { rows, pager } = usePager(found, 15);
  const save = () => { downloadCsv(`audit-trail-${isoDay()}.csv`, ['ID', 'Time', 'User', 'Role', 'Kind', 'Action', 'Record', 'Record ID', 'Address', 'Result', 'SHA-256'], found.map((l) => [l.id, l.at.toISOString(), l.user, l.role, l.kind, l.action, l.resource, l.target, l.ip, l.failed ? 'Refused' : 'Success', l.hash])); toast.success(`${found.length} entries downloaded.`); };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Audit trail" description="Who did what, and when" items={[{ label: 'System' }, { label: 'Audit trail' }]} action={<button type="button" className="btn-secondary" disabled={!found.length} onClick={save}><Download className="h-4 w-4" aria-hidden />Export CSV</button>} />
      <StatStrip items={[{ label: 'All entries', value: sums?.total ?? 0 }, { label: 'Today', value: sums?.today ?? 0 }, { label: 'Refused or failed', value: sums?.refused ?? 0, tone: sums?.refused ? 'crit' : 'neutral' }, { label: 'Fingerprints', value: !sums ? 'Checking' : sums.intact ? 'All match' : 'Changed', tone: !sums || sums.intact ? 'ok' : 'crit', note: sums?.brokenAt ? `First mismatch at ${sums.brokenAt}` : 'No entry was edited' }]} />
      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
          <SearchBox label="Search the audit trail" placeholder="Person, action, record or address" value={q} onChange={setQ} />
          <Pick label="Kind" value={kind} onChange={setKind} options={[['', 'All kinds'], ...KINDS.map(([k]) => k)]} />
          <Pick label="Result" value={result} onChange={setResult} options={[['', 'Any result'], 'Success', 'Refused']} />
          <div className="w-44"><Switch checked={live} onChange={setLive} label="Live updates" /></div>
        </div>
        <DataTable caption="Audit entries" rows={rows} rowKey={(l) => l.id} onRowClick={setOpen} empty={<EmptyState icon={ScrollText} title={logs ? 'No entries match' : 'Loading entries'} />} columns={[
          { key: 'at', label: 'Time', render: (l) => <span className="whitespace-nowrap tabular-nums"><span className="block font-semibold">{l.at.toLocaleTimeString('en-IN')}</span><span className="text-xs text-ink-2">{l.at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span> },
          { key: 'action', label: 'Action', render: (l) => <button type="button" className="min-h-11 text-left font-semibold hover:text-accent-ink" onClick={(e) => { e.stopPropagation(); setOpen(l); }}>{l.action}<span className="block max-w-72 truncate text-xs font-normal text-ink-2">{[l.resource, l.target].filter(Boolean).join(', ')}</span></button> },
          { key: 'user', label: 'Who', render: (l) => <span><span className="block font-medium">{l.user}</span><span className="text-xs text-ink-2">{l.role}</span></span> },
          { key: 'kind', label: 'Kind' }, { key: 'ip', label: 'Address', render: (l) => <span className="tabular-nums text-ink-2">{l.ip}</span> },
          { key: 'failed', label: 'Result', render: (l) => <Pill tone={l.failed ? 'crit' : 'ok'} dot>{l.failed ? 'Refused' : 'Success'}</Pill> },
        ]} />
        {pager}
      </div>
      {open && <Entry log={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
