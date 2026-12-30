import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Camera, Check, FileSpreadsheet, LogIn, LogOut, Plus, Printer, RefreshCw, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { exportAttendanceReport, faceAttendanceApi } from '../services/faceAttendanceApi';
import { getAllEmployees } from '../services/employeeService';
import { dayText, leaves, OFF, plannedShift, roster, summariseToday, useCorrections, useMyAttendance, useShiftPatterns } from '../data/live';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { PunchButton } from '../components/dashboards/EmployeeSelfServiceDashboard';
import { AttendanceCalendar, AttendanceHistory, CorrectionModal } from '../components/selfservice';
import { Avatar, Card, DataTable, EmptyState, Meter, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox, usePager } from '../components/ui/extras';
import { isoDay } from '../utils/time';

const TONE = { Present: 'ok', 'On duty': 'ok', Late: 'warn', 'Checked out': 'info', Absent: 'crit', 'On leave': 'info', 'Day off': 'neutral', 'Not due yet': 'neutral', 'Needs review': 'warn' };
const clock = (at) => (at ? new Date(at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');
const minutes = (n) => (n ? `${Math.floor(n / 60)} h ${n % 60} min` : '');
const statusOf = (r) => (r.attendance_state === 'PENDING_REVIEW' ? 'Needs review' : r.check_out ? 'Checked out' : r.late_minutes > 0 ? 'Late' : 'On duty');
const PATHS = { '/attendance/history': 'history', '/attendance/corrections': 'corrections' };

/** Someone's own days, punches and correction requests. */
function MyAttendance() {
  const { user } = useAuth();
  const mine = useMyAttendance();
  const corrections = useCorrections();
  const [day, setDay] = useState(null);
  const [tab, setTab] = useState('calendar');
  const own = corrections.rows.filter((c) => c.employee_id === user.empId);
  const usual = getAllEmployees().find((e) => e.id === user.empId)?.shift || mine.shift?.code;
  const month = mine.history.filter((r) => r.attendance_date.startsWith(isoDay().slice(0, 7)));
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="My attendance" description={mine.record?.check_in_ist_time ? `In at ${mine.record.check_in_ist_time}${mine.record.check_out_ist_time ? `, out at ${mine.record.check_out_ist_time}` : ''}` : 'You have not checked in today'} items={[{ label: 'Attendance' }]} action={<div className="flex flex-wrap gap-2.5"><PunchButton mine={mine} /><button type="button" className="btn-secondary min-h-13" onClick={() => setDay(isoDay())}><Plus className="h-4 w-4" aria-hidden />Request a correction</button></div>} />
      <StatStrip items={[{ label: 'Days this month', value: mine.thisMonth, tone: 'ok' }, { label: 'Late', value: month.filter((r) => r.late_minutes > 0).length, tone: 'warn' }, { label: 'Overtime', value: Number((month.reduce((n, r) => n + (r.overtime_minutes || 0), 0) / 60).toFixed(1)), suffix: ' hours' }, { label: 'Corrections waiting', value: own.filter((c) => c.status === 'Pending').length }]} />
      <Tabs label="My attendance" value={tab} onChange={setTab} tabs={[{ id: 'calendar', label: 'Calendar' }, { id: 'history', label: 'History' }, { id: 'corrections', label: 'My corrections', count: own.length || undefined }]} />
      <TabPanel value={tab}>
        {tab === 'calendar' && <AttendanceCalendar mine={mine} usual={usual} onCorrect={setDay} />}
        {tab === 'history' && <AttendanceHistory mine={mine} onCorrect={setDay} />}
        {tab === 'corrections' && <div className="surface overflow-hidden">{own.length ? <ul className="divide-y divide-line">{own.map((c) => <li key={c.correction_id} className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6"><span className="flex-1"><strong className="font-semibold">{c.request_type}</strong> on {dayText(c.attendance_date)}: {c.requested_value}<span className="block text-sm text-ink-2">{c.reason}</span></span><Pill tone={c.status === 'Approved' ? 'ok' : c.status === 'Rejected' ? 'crit' : 'warn'} dot>{c.status}</Pill></li>)}</ul> : <EmptyState title="No corrections yet" />}</div>}
      </TabPanel>
      <CorrectionModal open={Boolean(day)} date={day} onClose={() => setDay(null)} onSent={corrections.refresh} />
    </div>
  );
}

export default function Attendance() {
  return useLocation().pathname === '/attendance/me' ? <MyAttendance /> : <TeamAttendance />;
}

function TeamAttendance() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, canCorrectAttendance, hasPermission } = useAuth();
  const tab = (pathname === '/attendance/weekly' && 'history') || PATHS[pathname] || (pathname.endsWith('coverage') ? 'coverage' : 'today');
  const [local, setLocal] = useState('');
  const active = tab === 'today' && local ? local : tab;
  const go = (id) => { const path = Object.keys(PATHS).find((p) => PATHS[p] === id); setLocal(path ? '' : id); navigate(path || '/attendance'); };
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('All');
  const [shift, setShift] = useState('All');
  const [job, setJob] = useState('All');
  const [status, setStatus] = useState('All');
  const [date, setDate] = useState(isoDay());
  const [month, setMonth] = useState(isoDay().slice(0, 7));
  const [day, setDay] = useState([]);
  const [past, setPast] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [asking, setAsking] = useState(false);
  const corrections = useCorrections();
  const shifts = useShiftPatterns();
  const requests = leaves.use();
  const changes = roster.use();
  const isToday = date === isoDay();
  const canPunch = hasPermission('attendance_operate');
  const mine = useCallback((r) => !user.deptScope || String(r.department).includes(user.deptScope), [user.deptScope]);

  const loadDay = useCallback(async () => {
    setLoading(true);
    try { setDay((await faceAttendanceApi.getAttendanceRecords({ date })).items || []); setError(''); } catch (e) { setError(e.message || 'The attendance server did not answer.'); } finally { setLoading(false); }
  }, [date]);
  useEffect(() => { loadDay(); const t = setInterval(() => { if (!document.hidden) loadDay(); }, 20000); return () => clearInterval(t); }, [loadDay]);
  useEffect(() => {
    if (active !== 'history') return undefined;
    let live = true;
    faceAttendanceApi.getAttendanceRecords({ month }).then((r) => { if (live) setPast(r.items || []); }).catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [active, month]);

  const punch = async (row, way) => {
    setBusy(row.employee_id);
    try {
      const send = way === 'in' ? faceAttendanceApi.checkInEmployee : faceAttendanceApi.checkOutEmployee;
      const res = await send({ employeeId: row.employee_id, method: 'MUSTER_MANUAL', ...(way === 'in' ? { cameraId: 'DESK-MUSTER' } : {}) });
      toast.success(`${row.employee_name}: ${res.statusMessage}`);
    } catch (e) { toast.error(e.payload?.statusMessage || e.message || 'That did not go through.'); }
    await loadDay(); setBusy('');
  };
  const decide = async (row, action) => {
    try { await corrections.decide(row, action); toast.success(action === 'approve' ? 'Correction approved.' : 'Correction turned down.'); } catch (e) { toast.error(e.message || 'That did not go through.'); }
  };

  // Everyone on the staff list, with today's punch where there is one.
  const muster = useMemo(() => {
    const punched = new Map(day.map((r) => [r.employee_id, r]));
    const missing = isToday ? summariseToday(day).missing : null;
    const away = new Set(requests.filter((l) => l.status === 'Approved' && l.from <= date && l.to >= date).map((l) => l.employeeId));
    const list = getAllEmployees().map((e) => {
      const r = punched.get(e.id);
      if (r) { punched.delete(e.id); return { ...r, id: e.id, state: statusOf(r) }; }
      const plan = plannedShift(e.id, e.shift, date, changes);
      const state = away.has(e.id) || e.status === 'On Leave' ? 'On leave' : plan === OFF ? 'Day off' : missing && !missing.has(e.id) ? 'Not due yet' : 'Absent';
      return { id: e.id, employee_id: e.id, employee_name: e.name, department: e.department, designation: e.designation, attendance_date: date, shift_name: plan === OFF ? 'Day off' : plan, state };
    });
    return [...[...punched.values()].map((r) => ({ ...r, id: r.employee_id, state: statusOf(r) })), ...list].filter(mine).sort((a, b) => String(b.check_out || b.check_in || '').localeCompare(String(a.check_out || a.check_in || '')));
  }, [day, date, isToday, requests, changes, mine]);

  const q = search.trim().toLowerCase();
  const match = (r) => (!q || `${r.employee_name} ${r.employee_id}`.toLowerCase().includes(q)) && (dept === 'All' || r.department === dept);
  const shownDay = muster.filter((r) => match(r) && (shift === 'All' || String(r.shift_name).startsWith(shift)) && (job === 'All' || r.designation === job) && (status === 'All' || r.state === status));
  const shownPast = past.filter((r) => mine(r) && match(r)).map((r) => ({ ...r, id: r.attendance_id, state: statusOf(r) }));
  const isHistory = active === 'history';
  const { rows, pager } = usePager(isHistory ? shownPast : shownDay, 15);
  const options = (key) => ['All', ...new Set(muster.map((r) => r[key]).filter(Boolean))];
  const count = (...s) => shownDay.filter((r) => s.includes(r.state)).length;
  const came = shownDay.filter((r) => r.check_in);
  const cover = useMemo(() => Object.entries(summariseToday(day).byDept).filter(([department]) => mine({ department })).map(([name, d]) => ({ name, ...d, percent: d.present + d.absent ? Math.round((d.present / (d.present + d.absent)) * 100) : 100 })).sort((a, b) => a.percent - b.percent), [day, mine]);
  const save = (format) => {
    const records = isHistory ? shownPast : shownDay.map((r) => ({ ...r, attendance_status: r.attendance_status || r.state }));
    exportAttendanceReport({ title: isHistory ? `Monthly attendance (${month})` : `Daily attendance (${date})`, records, format });
    toast.success(`${records.length} records exported.`);
  };

  const columns = [
    { key: 'name', label: 'Name', render: (r) => <span className="flex items-center gap-3"><Avatar name={r.employee_name} size="sm" tone={TONE[r.state]} /><span>{hasPermission('employees') ? <Link className="block whitespace-nowrap font-semibold hover:text-accent-ink" to={`/employees/${r.employee_id}`}>{r.employee_name}</Link> : <span className="block whitespace-nowrap font-semibold">{r.employee_name}</span>}<span className="text-xs text-ink-2">{r.employee_id}, {r.department}</span></span></span> },
    ...(isHistory ? [{ key: 'attendance_date', label: 'Date', render: (r) => <span className="whitespace-nowrap">{dayText(r.attendance_date)}</span> }] : []),
    { key: 'shift_name', label: 'Shift', render: (r) => String(r.shift_name || '').replace(/\s*\(.*\)/, '') },
    { key: 'in', label: 'In', render: (r) => <span className="whitespace-nowrap tabular-nums">{clock(r.check_in)}{r.late_minutes > 0 && <span className="block text-xs text-warn-ink">{r.late_minutes} min late</span>}</span> },
    { key: 'out', label: 'Out', render: (r) => <span className="whitespace-nowrap tabular-nums">{clock(r.check_out)}{r.overtime_minutes > 0 && <span className="block text-xs text-info-ink">{r.overtime_minutes} min extra</span>}</span> },
    { key: 'work', label: 'Worked', render: (r) => <span className="whitespace-nowrap tabular-nums">{minutes(r.work_minutes)}</span> },
    { key: 'state', label: 'Status', render: (r) => <Pill tone={TONE[r.state]} dot>{r.state}</Pill> },
    ...(!isHistory && isToday && canPunch ? [{ key: 'do', label: '', className: 'text-right', render: (r) => (r.state === 'Needs review' ? <button type="button" className="btn-secondary btn-sm" onClick={() => go('corrections')}>Review</button> : !r.check_in ? <button type="button" className="btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => punch(r, 'in')}><LogIn className="h-4 w-4" aria-hidden />{busy === r.employee_id ? 'Saving…' : 'Check in'}</button> : !r.check_out ? <button type="button" className="btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => punch(r, 'out')}><LogOut className="h-4 w-4" aria-hidden />{busy === r.employee_id ? 'Saving…' : 'Check out'}</button> : null) }] : []),
  ];

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Team attendance" description={user.deptScope ? `The ${user.deptScope} team` : 'Everyone on the staff list, updated every 20 seconds'} items={[{ label: 'Workforce', path: '/employees' }, { label: 'Attendance' }]}
        action={<div className="flex flex-wrap gap-2.5">{hasPermission('frs_device_attendance') && <Link to="/attendance/frs-device" className="btn-secondary"><Camera className="h-4 w-4" aria-hidden />Device attendance</Link>}<button type="button" className="btn-secondary" onClick={() => save('XLSX')}><FileSpreadsheet className="h-4 w-4" aria-hidden />Excel</button><button type="button" className="btn-secondary" onClick={() => save('PDF')}><Printer className="h-4 w-4" aria-hidden />PDF</button><button type="button" className="btn-primary" onClick={() => setAsking(true)}><Plus className="h-4 w-4" aria-hidden />Ask for a correction</button></div>} />
      <StatStrip items={[{ label: 'Came in', value: came.length, note: `of ${shownDay.length} shown` }, { label: 'On duty now', value: count('On duty', 'Late'), tone: 'ok' }, { label: 'Late', value: came.filter((r) => r.late_minutes > 0).length, tone: 'warn' }, { label: 'Absent', value: count('Absent'), tone: 'crit' }]} />
      <Tabs label="Attendance views" value={active} onChange={go} tabs={[{ id: 'today', label: isToday ? 'Today' : dayText(date) }, { id: 'history', label: 'Monthly history' }, { id: 'corrections', label: 'Corrections', count: corrections.pending.length || undefined }, { id: 'coverage', label: 'Department coverage' }]} />
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-crit-soft p-4 text-sm text-crit-ink">{error}<button type="button" className="btn-secondary btn-sm" onClick={loadDay}>Try again</button></div>}
      <TabPanel value={active}>
        {(active === 'today' || isHistory) && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <SearchBox label="Search attendance" placeholder="Name or staff ID" value={search} onChange={setSearch} />
              <Pick label="Department" value={dept} onChange={setDept} options={options('department').map((d) => [d, d === 'All' ? 'All departments' : d])} />
              {isHistory ? <input type="month" aria-label="Month" className="input-field w-auto" value={month} max={isoDay().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /> : <>
                <Pick label="Shift" value={shift} onChange={setShift} options={[['All', 'All shifts'], ...shifts.map((s) => [s.name, s.name])]} />
                <Pick label="Designation" value={job} onChange={setJob} options={options('designation').map((d) => [d, d === 'All' ? 'All designations' : d])} className="max-w-56" />
                <Pick label="Status" value={status} onChange={setStatus} options={[['All', 'Any status'], 'On duty', 'Late', 'Checked out', 'Absent', 'On leave', 'Day off', 'Not due yet', 'Needs review']} />
                <input type="date" aria-label="Date" className="input-field w-auto" value={date} max={isoDay()} onChange={(e) => e.target.value && setDate(e.target.value)} />
              </>}
              <button type="button" className="icon-btn" aria-label="Refresh" onClick={loadDay}><RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} /></button>
            </div>
            <div className="surface overflow-hidden"><DataTable caption="Attendance records" rows={rows} columns={columns} empty={<EmptyState title={loading ? 'Loading attendance' : 'No records match'}>{loading ? '' : 'Try another name, day or department.'}</EmptyState>} />{pager}</div>
          </div>
        )}
        {active === 'corrections' && (
          <div className="surface overflow-hidden">
            {corrections.rows.length ? <ul className="divide-y divide-line">{corrections.rows.map((c) => (
              <li key={c.correction_id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
                <Avatar name={c.employee_name} />
                <div className="min-w-60 flex-1"><p className="font-semibold">{c.employee_name}<span className="font-normal text-ink-2">, {c.department}</span></p><p className="text-sm">{c.request_type} on {dayText(c.attendance_date)}: <strong className="font-semibold">{c.requested_value}</strong></p><p className="text-sm text-ink-2">{c.reason}</p></div>
                {c.status === 'Pending' && canCorrectAttendance() && c.employee_id !== user.empId ? <div className="flex gap-2"><button type="button" className="btn-success btn-sm" onClick={() => decide(c, 'approve')}><Check className="h-4 w-4" aria-hidden />Approve</button><button type="button" className="btn-secondary btn-sm" onClick={() => decide(c, 'reject')}><X className="h-4 w-4" aria-hidden />Turn down</button></div> : <Pill tone={c.status === 'Approved' ? 'ok' : c.status === 'Rejected' ? 'crit' : 'warn'} dot>{c.status}</Pill>}
              </li>
            ))}</ul> : <EmptyState icon={Check} title="No corrections">Requests to fix a punch appear here.</EmptyState>}
          </div>
        )}
        {active === 'coverage' && (
          <Card title="Department coverage" description={isToday ? 'People who came in against people due so far' : `On ${dayText(date)}`} flush>
            <ul className="divide-y divide-line">{cover.map((d) => <li key={d.name} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 sm:px-6"><span className="w-44 font-semibold">{d.name}</span><Meter value={d.percent} tone={d.percent >= 90 ? 'ok' : d.percent >= 80 ? 'warn' : 'crit'} label={`${d.name} coverage`} className="h-2.5 min-w-40 flex-1" /><span className="w-12 text-right font-semibold tabular-nums">{d.percent}%</span><span className="w-44 text-right text-sm text-ink-2">{d.present} in, {d.absent} missing</span></li>)}</ul>
          </Card>
        )}
      </TabPanel>
      <CorrectionModal open={asking} date={isoDay()} onClose={() => setAsking(false)} onSent={corrections.refresh} />
    </div>
  );
}
