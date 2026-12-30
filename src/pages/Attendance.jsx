import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Download, Pencil, Save, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { todayAttendance, attendanceHistory } from '../data/attendance';
import { departmentCoverage, todayStats } from '../data/employees';
import { SHIFT_TONE, useShifts } from '../data/shiftPatterns';
import { usePunches } from '../data/punches';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { AttendanceCalendar, AttendanceHistory as MyHistory, CorrectionModal } from '../components/selfservice';
import { Avatar, Card, DataTable, EmptyState, Meter, Pill, Ring, StatStrip, TabPanel, Tabs } from '../components/ui';
import { AiNote, Pick, SearchBox, ShiftChip, usePager, useRouteTab } from '../components/ui/extras';
import { downloadCsv } from '../utils/download';
import { cn } from '@/utils';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const NAMES = ['Ramesh Reddy', 'Lakshmi Devi', 'Venkat Kumar', 'Priya Sharma', 'Srinivas Rao', 'Kavitha Nair', 'Rajesh Babu', 'Meena Yadav', 'Kumar Goud', 'Sunitha Pillai', 'Ravi Murthy', 'Padma Naidu', 'Nagaraju Verma', 'Sarala Singh', 'Balaiah Teja'];
const DEPTS = ['ICU', 'Nursing', 'OPD', 'OT', 'Lab', 'Security', 'Reception', 'Housekeeping'];
const ROSTER = NAMES.map((name, i) => ({
  empId: `KD-EMP-${String(i + 1).padStart(4, '0')}`, name, dept: DEPTS[i % DEPTS.length],
  schedule: DAYS.map((_, d) => (d === 6 || (i + d) % 5 === 4 ? 'Off' : 'ABCG'[(i + d) % 5])),
}));
const CORRECTIONS = [
  { id: 'COR-001', name: 'Priya Sharma', dept: 'Reception', date: '2026-09-19', type: 'Punch missing', original: 'Check-out missing', requested: 'Out: 17:35', reason: 'Biometric terminal 2 offline during shift handover.', aiNote: 'Verified via CCTV Front Desk Cam 02 exit timestamp 17:34:40.', status: 'Pending' },
  { id: 'COR-002', name: 'Kavitha Nair', dept: 'OT', date: '2026-09-18', type: 'Late regularisation', original: 'Check-in: 07:44 (late by 44 min)', requested: 'On duty: emergency OT', reason: 'Called at 05:30 AM for emergency Cesarean section.', aiNote: 'Corroborated with OT Log Book & Dr. K. B. Chowdary sign-off.', status: 'Pending' },
  { id: 'COR-003', name: 'Kumar Swamy', dept: 'ICU', date: '2026-09-17', type: 'Shift correction', original: 'Marked Shift B (Evening)', requested: 'Worked Shift C (Night OT)', reason: 'Substituted for nurse on medical leave.', aiNote: 'ICU Entry Cam 19:02 check-in matches ICU shift C roster.', status: 'Pending' },
  { id: 'COR-004', name: 'Padma Naidu', dept: 'Nursing', date: '2026-09-16', type: 'Absence regularisation', original: 'Marked absent', requested: 'Emergency leave', reason: 'Family medical emergency — medical certificate submitted.', aiNote: 'Certificate verified. Recommend EL deduction instead of LOP.', status: 'Pending' },
];
const STATUS_TONE = { Present: 'ok', Late: 'warn', Absent: 'crit', Leave: 'info', 'On Duty': 'plum', 'Half Day': 'warn' };
const PATHS = { today: '/attendance', history: '/attendance/history', weekly: '/attendance/weekly', coverage: '/attendance/coverage', corrections: '/attendance/corrections' };
const toneOf = (c) => (c >= 90 ? 'ok' : c >= 80 ? 'warn' : 'crit');

const Person = ({ name, sub, tone }) => <span className="flex items-center gap-3"><Avatar name={name} size="sm" tone={tone} /><span><span className="block whitespace-nowrap font-semibold">{name}</span><span className="block text-xs text-ink-2">{sub}</span></span></span>;
const Time = ({ children }) => <span className="whitespace-nowrap tabular-nums">{children || <span className="text-ink-3">—</span>}</span>;

function Today({ rows }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('All');
  const [dept, setDept] = useState('All');
  const shown = rows.filter((e) => `${e.employeeName} ${e.employeeId}`.toLowerCase().includes(q.toLowerCase()) && (status === 'All' || e.status === status) && (dept === 'All' || e.department === dept));
  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
        <SearchBox label="Search staff" placeholder="Name or staff ID" value={q} onChange={setQ} />
        <Pick label="Status" value={status} onChange={setStatus} options={[['All', 'Any status'], ...Object.keys(STATUS_TONE)]} />
        <Pick label="Department" value={dept} onChange={setDept} options={[['All', 'All departments'], ...new Set(rows.map((r) => r.department))]} />
      </div>
      <DataTable caption="Today's muster" rows={shown} rowKey={(r) => r.employeeId} empty={<EmptyState title="No one matches these filters" />} columns={[
        { key: 'n', label: 'Name', render: (r) => <Person name={r.employeeName} sub={r.employeeId} tone={STATUS_TONE[r.status]} /> },
        { key: 'department', label: 'Department' },
        { key: 'shift', label: 'Shift', render: (r) => (SHIFT_TONE[r.shift] ? <Pill tone={SHIFT_TONE[r.shift]}>{r.shift}</Pill> : <span className="text-ink-2">{r.shift || '—'}</span>) },
        { key: 'in', label: 'Punched in', render: (r) => <Time>{r.checkIn}</Time> },
        { key: 'out', label: 'Punched out', render: (r) => <Time>{r.checkOut}</Time> },
        { key: 'status', label: 'Status', render: (r) => <Pill tone={STATUS_TONE[r.status]} dot>{r.status}</Pill> },
        ...(rows.some((r) => r.aiNote) ? [{ key: 'aiNote', label: 'AI note' }] : []),
      ]} />
    </div>
  );
}

function History({ rows }) {
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('All');
  const [month, setMonth] = useState('2026-09');
  const found = useMemo(() => rows.filter((r) => `${r.employeeName} ${r.employeeId}`.toLowerCase().includes(q.toLowerCase()) && (dept === 'All' || r.department === dept) && (!month || r.date.startsWith(month))), [rows, q, dept, month]);
  const { rows: shown, pager } = usePager(found, 20);
  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
        <SearchBox label="Search staff" placeholder="Name or staff ID" value={q} onChange={setQ} />
        <input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="input-field w-auto" />
        <Pick label="Department" value={dept} onChange={setDept} options={[['All', 'All departments'], ...new Set(rows.map((r) => r.department))]} />
      </div>
      <DataTable caption="Attendance history" rows={shown} empty={<EmptyState title="No records for this month">Sample records cover September 2026.</EmptyState>} columns={[
        { key: 'date', label: 'Date', render: (r) => <Time>{new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' })}</Time> },
        { key: 'n', label: 'Name', render: (r) => <Person name={r.employeeName} sub={r.employeeId} tone={STATUS_TONE[r.status]} /> },
        { key: 'department', label: 'Department' },
        { key: 'shift', label: 'Shift', render: (r) => <Pill tone={SHIFT_TONE[r.shift]}>{r.shift}</Pill> },
        { key: 'in', label: 'In', render: (r) => <Time>{r.checkIn}</Time> },
        { key: 'out', label: 'Out', render: (r) => <Time>{r.checkOut}</Time> },
        { key: 'status', label: 'Status', render: (r) => <Pill tone={STATUS_TONE[r.status]} dot>{r.status}</Pill> },
        { key: 'ot', label: 'Overtime', render: (r) => <Time>{r.overtime > 0 && `${r.overtime} min`}</Time> },
      ]} />
      {pager}
    </div>
  );
}

function WeeklyRoster({ canEdit, scope }) {
  const [week, setWeek] = useState(0);
  const [editing, setEditing] = useState(false);
  const [roster, setRoster] = useState(ROSTER);
  const [dept, setDept] = useState(scope || 'All');
  const shifts = useShifts();
  const today = new Date();
  const todayCol = week === 0 ? (today.getDay() + 6) % 7 : -1;
  const dates = DAYS.map((_, i) => { const d = new Date(today); d.setDate(today.getDate() - ((today.getDay() + 6) % 7) + week * 7 + i); return d; });
  const label = (d, year) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) });
  const change = (id, day, value) => setRoster((prev) => prev.map((r) => (r.empId === id ? { ...r, schedule: r.schedule.map((s, i) => (i === day ? value : s)) } : r)));
  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn" aria-label="Previous week" onClick={() => setWeek(week - 1)}><ChevronLeft className="h-5 w-5" /></button>
          <p className="min-w-44 text-center font-semibold tabular-nums" aria-live="polite">{label(dates[0])} to {label(dates[6], true)}</p>
          <button type="button" className="icon-btn" aria-label="Next week" onClick={() => setWeek(week + 1)}><ChevronRight className="h-5 w-5" /></button>
          {week !== 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setWeek(0)}>This week</button>}
        </div>
        <div className="ml-auto flex flex-wrap gap-3">
          {!scope && <Pick label="Department" value={dept} onChange={setDept} options={[['All', 'All departments'], ...DEPTS]} />}
          {canEdit && <button type="button" className={editing ? 'btn-primary' : 'btn-secondary'} onClick={() => { if (editing) toast.success('Roster saved.'); setEditing(!editing); }}>{editing ? <Save className="h-4 w-4" aria-hidden /> : <Pencil className="h-4 w-4" aria-hidden />}{editing ? 'Save roster' : 'Edit roster'}</button>}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 bg-well px-5 py-3 text-sm text-ink-2 sm:px-6">{shifts.map((s) => <li key={s.id} className="flex items-center gap-2.5"><ShiftChip id={s.id} />{s.name}, {s.start} to {s.end}</li>)}</ul>
      <div className="custom-scrollbar overflow-x-auto" tabIndex={0} role="region" aria-label="Weekly roster">
        <table className="data-table min-w-[46rem]">
          <thead><tr><th scope="col">Name</th>{DAYS.map((d, i) => <th key={d} scope="col" className={cn('text-center', i === todayCol && 'bg-accent-soft text-accent-ink')}>{d}<span className="block text-base font-semibold tabular-nums text-ink">{dates[i].getDate()}</span></th>)}</tr></thead>
          <tbody>
            {roster.filter((r) => dept === 'All' || r.dept === dept).map((r) => (
              <tr key={r.empId}><td><Person name={r.name} sub={r.dept} /></td>
                {r.schedule.map((s, i) => <td key={DAYS[i]} className={cn('text-center', i === todayCol && 'bg-accent-soft/50')}>{editing ? <select aria-label={`${r.name}, ${DAYS[i]}`} value={shifts.some((p) => p.id === s) ? s : 'Off'} onChange={(e) => change(r.empId, i, e.target.value)} className="input-field w-20 px-3">{shifts.map((p) => <option key={p.id}>{p.id}</option>)}<option>Off</option></select> : <ShiftChip id={s} />}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const HOURS = ['06', '08', '10', '12', '14', '16', '18', '20', '22', '00'];
function Coverage({ rows }) {
  return (
    <div className="space-y-5">
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((d) => (
          <li key={d.dept} className="surface flex items-center gap-5 p-5">
            <Ring size={92} stroke={9} value={d.coverage} tone={toneOf(d.coverage)} label={`${d.dept} cover ${d.coverage}%`}><span className="text-xl font-semibold tabular-nums">{d.coverage}%</span></Ring>
            <div className="min-w-0 flex-1"><h3 className="text-lg font-semibold">{d.dept}</h3><p className="text-sm text-ink-2"><strong className="font-semibold text-ink">{d.present}</strong> of {d.required} on the floor</p>
              <p className="mt-2 flex flex-wrap gap-x-4 text-sm tabular-nums text-ink-2">{['Morning', 'Evening', 'Night'].map((s, i) => <span key={s}>{s} <strong className="font-semibold text-ink">{Math.floor(d.present / 3) + (i < d.present % 3 ? 1 : 0)}</strong></span>)}</p>
              {d.coverage < 85 && <p className="mt-2 text-sm font-medium text-warn-ink">Close to the staffing minimum. Consider a floater.</p>}
            </div>
          </li>
        ))}
      </ul>
      <Card title="Occupancy through the day" description="Share of required staff seen by station sensors, sample data" flush>
        <div className="custom-scrollbar overflow-x-auto p-5 sm:p-6" tabIndex={0} role="region" aria-label="Occupancy by hour">
          <table className="w-full min-w-[44rem] border-separate border-spacing-1 text-sm">
            <thead><tr><th scope="col" className="text-left font-medium text-ink-2">Department</th>{HOURS.map((h) => <th key={h} scope="col" className="font-medium tabular-nums text-ink-2">{h}:00</th>)}</tr></thead>
            <tbody>{rows.slice(0, 6).map((d) => <tr key={d.dept}><th scope="row" className="whitespace-nowrap pr-4 text-left font-medium">{d.dept}</th>{HOURS.map((h, i) => { const v = Math.round(Math.min(100, Math.max(40, d.coverage + Math.sin(i + (d.dept.charCodeAt(0) % 6)) * 15))); return <td key={h} className="h-11 min-w-12 rounded-xl text-center font-semibold tabular-nums" style={{ background: `color-mix(in oklch, var(--accent) ${v > 92 ? 100 : Math.max(4, Math.round((v - 55) * 0.9))}%, var(--well))`, color: v > 92 ? 'var(--on-accent)' : 'var(--ink)' }}>{v}</td>; })}</tr>)}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Corrections({ rows, decide }) {
  if (!rows.length) return <div className="surface"><EmptyState icon={Check} title="No corrections to review" /></div>;
  return (
    <ul className="grid items-start gap-4 xl:grid-cols-2">
      {rows.map((c) => (
        <li key={c.id} className="surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><Person name={c.name} sub={`${c.dept}, ${c.id}`} /><Pill dot>{c.status}</Pill></div>
          <p className="mt-4 font-semibold">{c.type}, {new Date(c.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-ink-2 line-through decoration-ink-3">{c.original}</span><ArrowRight className="h-4 w-4 text-ink-3" aria-label="changes to" /><span className="font-semibold text-accent-ink">{c.requested}</span></div>
          <p className="mt-3 text-sm text-ink-2">{c.reason}</p>
          <AiNote className="mt-4">{c.aiNote}</AiNote>
          {c.status === 'Pending' && <div className="mt-5 flex gap-3"><button type="button" onClick={() => decide(c, 'Approved')} className="btn-primary flex-1"><Check className="h-4 w-4" aria-hidden />Approve</button><button type="button" onClick={() => decide(c, 'Rejected')} className="btn-secondary flex-1"><X className="h-4 w-4" aria-hidden />Reject</button></div>}
        </li>
      ))}
    </ul>
  );
}

function MyAttendance() {
  const [date, setDate] = useState(null);
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="My attendance" description="Your punches, leave and time off this month" items={[{ label: 'Attendance' }, { label: 'My attendance' }]} action={<button type="button" className="btn-primary" onClick={() => setDate('2026-09-24')}>Request a correction</button>} />
      <AttendanceCalendar onCorrect={setDate} />
      <MyHistory onCorrect={setDate} />
      {date && <CorrectionModal open date={date} onClose={() => setDate(null)} />}
    </div>
  );
}

function TeamAttendance() {
  const { user, canCorrectAttendance, canManageShifts } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const [corrections, setCorrections] = useState(CORRECTIONS);
  const [present, setPresent] = useState(todayStats.present);
  const scope = user.deptScope;
  const inScope = (key) => (r) => !scope || r[key] === scope;
  const punches = usePunches();
  const muster = todayAttendance.filter(inScope('department')).map((r) => {
    const p = punches.find((x) => x.empId === r.employeeId);
    return p ? { ...r, checkIn: p.in, checkOut: p.out || r.checkOut, status: r.status === 'Late' ? 'Late' : 'Present', aiNote: 'Recorded at face check-in' } : r;
  });
  const cover = departmentCoverage.filter(inScope('dept'));
  const queue = corrections.filter(inScope('dept'));
  const total = todayStats.total;

  useEffect(() => {
    const timer = setInterval(() => setPresent((p) => Math.min(p + (Math.random() > 0.9 ? 1 : 0), total)), 5000);
    return () => clearInterval(timer);
  }, [total]);

  const count = (s) => muster.filter((r) => r.status === s).length;
  const stats = scope
    ? [{ label: `Present in ${scope}`, value: cover[0]?.present ?? count('Present'), tone: 'ok', meter: cover[0]?.coverage }, { label: 'Needed today', value: cover[0]?.required ?? '—' }, { label: 'Late', value: count('Late'), tone: 'warn' }, { label: 'On leave', value: count('Leave'), tone: 'info' }]
    : [{ label: 'Present now', value: present, note: `${Math.round((present / total) * 100)}% of ${total} staff`, tone: 'ok' }, { label: 'Absent', value: todayStats.absent, tone: 'crit' }, { label: 'On leave', value: todayStats.onLeave, tone: 'info' }, { label: 'Weekly off', value: todayStats.weeklyOff }];
  const decide = (c, status) => { setCorrections((prev) => prev.map((x) => (x.id === c.id ? { ...x, status } : x))); toast.success(`${c.name}’s correction ${status.toLowerCase()}.`); };
  const exportMuster = () => {
    downloadCsv(`muster-${new Date().toISOString().slice(0, 10)}.csv`, ['Staff ID', 'Name', 'Department', 'Shift', 'In', 'Out', 'Status'], muster.map((r) => [r.employeeId, r.employeeName, r.department, r.shift, r.checkIn, r.checkOut, r.status]));
    toast.success('Muster downloaded.');
  };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Attendance" description={scope ? `${scope} team` : 'Everyone on the hospital roster today'} items={[{ label: 'Workforce' }, { label: 'Attendance' }]} action={<button type="button" onClick={exportMuster} className="btn-secondary"><Download className="h-4 w-4" aria-hidden />Export muster</button>} />
      <StatStrip items={stats} />
      <Tabs label="Attendance views" value={tab} onChange={setTab} tabs={[{ id: 'today', label: 'Today' }, { id: 'history', label: 'History' }, { id: 'weekly', label: 'Weekly roster' }, { id: 'coverage', label: 'Coverage' }, canCorrectAttendance() && { id: 'corrections', label: 'Corrections', count: queue.filter((c) => c.status === 'Pending').length }].filter(Boolean)} />
      <TabPanel value={tab}>
        {tab === 'today' && <Today rows={muster} />}
        {tab === 'history' && <History rows={attendanceHistory.filter(inScope('department'))} />}
        {tab === 'weekly' && <WeeklyRoster canEdit={canManageShifts()} scope={scope} />}
        {tab === 'coverage' && <Coverage rows={cover} />}
        {tab === 'corrections' && canCorrectAttendance() && <Corrections rows={queue} decide={decide} />}
      </TabPanel>
    </div>
  );
}

export default function Attendance() {
  const { canViewTeamAttendance } = useAuth();
  const [view] = useRouteTab({ team: '/attendance', me: '/attendance/me' });
  return view === 'me' || !canViewTeamAttendance() ? <MyAttendance /> : <TeamAttendance />;
}
