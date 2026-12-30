import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Clock, Edit2, Mail, Phone, Plane, Sparkles, User, UserX, Wallet } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { getAllEmployees } from '../services/employeeService';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { generateEmployeeSummary } from '../services/aiService';
import { balancesFor, dayText, leaves, OFF, plannedShift, roster, useShiftPatterns } from '../data/live';
import { monthId, monthName, payFor, rupees } from '../data/pay';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import AddEditEmployeeModal from '../components/employee/AddEditEmployeeModal';
import { RichText } from '../components/AIChat';
import { axis, ChartTip, cursor, grid, Legend } from '../components/charts';
import { Avatar, Card, EmptyState, Meter, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { ShiftChip } from '../components/ui/extras';
import { holidayOn } from '../data/leaves';
import { isoDay } from '../utils/time';
import { cn } from '@/utils';

const TONE = { Morning: 'warn', Evening: 'info', Night: 'plum', General: 'ok' };
const DAY_TONE = { Present: 'ok', Late: 'warn', Absent: 'crit', 'On leave': 'info', 'Day off': 'neutral' };
const LEAVE_TONE = { CL: 'info', SL: 'crit', EL: 'ok', EmL: 'warn', CompL: 'plum' };
const at = (t) => (t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');
const Facts = ({ rows }) => <dl className="divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3 text-sm first:pt-0 last:pb-0"><dt className="text-ink-2">{k}</dt><dd className="max-w-[65%] break-words text-right font-medium">{v || 'Not recorded'}</dd></div>)}</dl>;

function Payslip({ employee }) {
  const p = payFor(employee);
  const Lines = ({ rows, minus }) => rows.map(([k, v]) => <div key={k} className="flex justify-between py-2.5 text-sm"><dt className="text-ink-2">{k}</dt><dd className="font-medium tabular-nums">{minus && '− '}{rupees(v)}</dd></div>);
  return (
    <Card title={monthName(monthId())} className="max-w-3xl" action={<Link to="/payroll/payslips" className="btn-secondary btn-sm">Open payslips</Link>}>
      <div className="mb-6 rounded-2xl bg-accent px-6 py-5 text-on-accent"><p className="text-sm">Net pay so far, before the month is processed</p><p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{rupees(p.net)}</p></div>
      <div className="grid gap-x-12 gap-y-6 md:grid-cols-2">
        <section><h3 className="font-semibold">Earnings</h3><dl className="mt-1 divide-y divide-line"><Lines rows={[['Basic salary', p.basic], ['House rent allowance', p.hra], ['Special allowance', p.allowance], [`Overtime, ${employee.overtimeHours || 0} hours`, p.overtime]]} /><div className="flex justify-between py-3 font-semibold"><dt>Gross</dt><dd className="tabular-nums">{rupees(p.gross)}</dd></div></dl></section>
        <section><h3 className="font-semibold">Deductions</h3><dl className="mt-1 divide-y divide-line"><Lines minus rows={[['Provident fund', p.pf], ['ESI', p.esi], ['Professional tax', p.pt], ['Loss of pay', p.lop]]} /><div className="flex justify-between py-3 font-semibold"><dt>Total</dt><dd className="tabular-nums">− {rupees(p.deductions)}</dd></div></dl></section>
      </div>
    </Card>
  );
}

function Profile({ employee: e, onEdit }) {
  const { canViewPayroll, canEditEmployee, hasPermission } = useAuth();
  const { config } = useHospitalConfig();
  const [tab, setTab] = useState('Profile');
  const [summary, setSummary] = useState('');
  const [punches, setPunches] = useState(null);
  const requests = leaves.use();
  const changes = roster.use();
  const shifts = useShiftPatterns();
  const seesPay = canViewPayroll();
  const shiftOf = (id) => shifts.find((s) => s.id === id);
  useEffect(() => { let live = true; faceAttendanceApi.getEmployeeHistory(e.id).then((r) => live && setPunches(r.items || [])).catch(() => live && setPunches([])); return () => { live = false; }; }, [e.id]);

  const month = monthId();
  const own = requests.filter((l) => l.employeeId === e.id);
  // One row per day this month, newest first, from the punches, the roster and approved leave.
  const days = useMemo(() => {
    if (!punches) return [];
    const by = new Map(punches.map((p) => [p.attendance_date, p]));
    const since = punches.reduce((a, p) => (p.attendance_date < a ? p.attendance_date : a), isoDay()); // no records before this
    return Array.from({ length: new Date().getDate() }, (_, i) => {
      const day = `${month}-${String(i + 1).padStart(2, '0')}`;
      const p = by.get(day);
      const plan = plannedShift(e.id, e.shift, day, changes);
      const away = own.some((l) => l.status === 'Approved' && l.from <= day && l.to >= day);
      const status = p ? (p.late_minutes > 0 ? 'Late' : 'Present') : away || e.status === 'On Leave' ? 'On leave' : plan === OFF || holidayOn(day) ? 'Day off' : day === isoDay() || day < since ? '' : 'Absent';
      return { day, p, plan, status, week: Math.floor(i / 7) };
    }).filter((d) => d.status).reverse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [punches, changes, requests, e.id]);
  const n = (...s) => days.filter((d) => s.includes(d.status)).length;
  const record = { present: n('Present', 'Late'), late: n('Late'), leave: n('On leave'), missing: days.filter((d) => d.p && !d.p.check_out && d.day !== isoDay()).length, overtime: days.reduce((t, d) => t + (d.p?.overtime_minutes || 0), 0) };
  const due = record.present + n('Absent');
  const rate = due ? Math.round((record.present / due) * 100) : 100;
  const weeks = [0, 1, 2, 3, 4].map((w) => { const d = days.filter((x) => x.week === w); return { week: `Week ${w + 1}`, present: d.filter((x) => /Present|Late/.test(x.status)).length, absent: d.filter((x) => x.status === 'Absent').length, leave: d.filter((x) => x.status === 'On leave').length }; }).filter((w) => w.present + w.absent + w.leave);
  const worked = days.filter((d) => d.p).reduce((m, d) => ({ ...m, [d.plan === OFF ? e.shift : d.plan]: (m[d.plan === OFF ? e.shift : d.plan] || 0) + 1 }), {});
  const mix = Object.entries(worked).map(([id, value]) => ({ name: shiftOf(id)?.name || id, value, color: shiftOf(id)?.color || 'var(--accent)' }));
  const next = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return isoDay(d); });
  const fields = (config?.customFields || []).filter((f) => f.active && (f.appliesToCategories?.includes('ALL') || f.appliesToCategories?.includes(e.category)));
  const today = punches?.find((p) => p.attendance_date === isoDay());
  const events = punches ? punches.slice(0, 4).flatMap((p) => [p.check_out && { at: p.check_out, what: 'Checked out', how: p.check_out_method || p.check_in_method }, p.check_in && { at: p.check_in, what: p.late_minutes > 0 ? `Checked in, ${p.late_minutes} minutes late` : 'Checked in', how: `${p.check_in_method || ''}${p.camera_id ? `, ${p.camera_id}` : ''}` }].filter(Boolean)) : [];

  const ready = Boolean(punches);
  useEffect(() => {
    if (tab !== 'AI' || !ready) return undefined;
    let live = true;
    generateEmployeeSummary(e, record).then((s) => live && setSummary(s));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, ready, e.id]);

  const tabs = [{ id: 'Profile', label: 'Profile', icon: User }, { id: 'Attendance', label: 'Attendance', icon: CalendarCheck }, { id: 'Leave', label: 'Leave', icon: Plane }, { id: 'Shift', label: 'Shifts', icon: Clock }, seesPay && { id: 'Payroll', label: 'Payroll', icon: Wallet }, { id: 'AI', label: 'AI insights', icon: Sparkles }].filter(Boolean);

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Staff profile" items={[{ label: 'Workforce', path: '/employees' }, { label: e.name }]} action={<div className="flex gap-2.5">{canEditEmployee() && <button type="button" className="btn-secondary" onClick={onEdit}><Edit2 className="h-4 w-4" aria-hidden />Edit</button>}<Link to="/employees" className="btn-secondary"><ArrowLeft className="h-4 w-4" aria-hidden />Directory</Link></div>} />
      <section className="hero-sky surface flex flex-wrap items-center gap-x-6 gap-y-5 p-6 sm:p-8">
        {e.photo ? <img src={e.photo} alt="" className="h-24 w-24 rounded-3xl bg-well object-cover object-top" /> : <Avatar name={e.name} size="xl" tone={TONE[e.shift]} />}
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-3xl font-semibold tracking-tight">{e.name}</h2>
          <p className="mt-1 text-ink-2">{e.designation}, {e.department}. {e.id}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Pill tone={today && !today.check_out ? 'ok' : 'neutral'} dot>{today ? (today.check_out ? 'Finished today' : `Here since ${at(today.check_in)}`) : e.status === 'On Leave' ? 'On leave' : 'Not in today'}</Pill><Pill tone="neutral">{e.employmentType}</Pill><Pill tone={TONE[e.shift]}>{`${e.shift} shift`}</Pill></div>
        </div>
        <div className="flex gap-2"><a href={`tel:${e.phone}`} className="btn-secondary"><Phone className="h-4 w-4" aria-hidden />Call</a><a href={`mailto:${e.email}`} className="btn-secondary"><Mail className="h-4 w-4" aria-hidden />Email</a></div>
      </section>
      <StatStrip items={[{ label: 'Attendance this month', value: rate, suffix: '%', tone: rate >= 90 ? 'ok' : 'warn', meter: rate }, { label: 'Casual leave left', value: balancesFor(e.id, requests)[0].available, suffix: ' days' }, { label: 'Overtime', value: Number((record.overtime / 60).toFixed(1)), suffix: ' hours' }, { label: 'Late arrivals', value: record.late, tone: record.late > 3 ? 'warn' : 'neutral' }]} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Profile sections" />
      <TabPanel value={tab}>
        {tab === 'Profile' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Personal"><Facts rows={[['Full legal name', e.name], ['Date of birth', e.dateOfBirth], ['Blood group', e.bloodGroup], ['Gender', e.gender], ['Phone', e.phone], ['Email', e.email], ['Address', e.address], ['Emergency contact', e.emergencyContact]]} /></Card>
            <Card title="Employment"><Facts rows={[['Staff ID', e.id], ['Department', e.department], ['Designation', e.designation], ['Employment type', e.employmentType], ['Joined', e.joiningDate], ['Shift', `${e.shift} (${e.shiftCode || e.shift})`], ['Reports to', e.reportingManager], ...(seesPay || canEditEmployee() ? [['Provident fund number', e.pfNumber], ['ESI number', e.esiNumber]] : [])]} /></Card>
            {fields.length > 0 && <Card title="Hospital fields" description={`Set in the config centre for ${e.category || 'staff'}`} className="lg:col-span-2"><dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">{fields.map((f) => { const v = e.customFieldValues?.[f.key] ?? e[f.key] ?? f.defaultValue; return <div key={f.id}><dt className="text-sm text-ink-2">{f.label}</dt><dd className="font-medium">{v === true ? 'Yes' : v === false ? 'No' : v === undefined || v === null || v === '' ? 'Not recorded' : String(v)}</dd>{f.helperText && <dd className="text-xs text-ink-2">{f.helperText}</dd>}</div>; })}</dl></Card>}
          </div>
        )}
        {tab === 'Attendance' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title={monthName(month)}>
              <dl className="mb-6 grid grid-cols-3 gap-y-4">{[['Present', record.present, 'text-ok-ink'], ['Absent', n('Absent'), 'text-crit-ink'], ['Leave', record.leave, 'text-info-ink'], ['Late', record.late, 'text-warn-ink'], ['Days off', n('Day off')], ['No check-out', record.missing]].map(([k, v, c]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className={cn('text-2xl font-semibold tabular-nums', c)}>{v}</dd></div>)}</dl>
              <Legend items={[{ label: 'Present', color: 'var(--ok)' }, { label: 'Absent', color: 'var(--crit)' }, { label: 'Leave', color: 'var(--info)' }]} />
              <div className="mt-3 h-52" role="img" aria-label="Days present, absent and on leave for each week"><ResponsiveContainer width="100%" height="100%"><BarChart data={weeks} margin={{ left: -24, right: 4, top: 4 }} barSize={34}><CartesianGrid {...grid} /><XAxis {...axis} dataKey="week" /><YAxis {...axis} allowDecimals={false} /><Tooltip content={<ChartTip />} cursor={cursor} /><Bar dataKey="present" name="Present" stackId="a" fill="var(--ok)" /><Bar dataKey="absent" name="Absent" stackId="a" fill="var(--crit)" /><Bar dataKey="leave" name="Leave" stackId="a" fill="var(--info)" /></BarChart></ResponsiveContainer></div>
            </Card>
            <Card title="Day by day" flush>{days.length ? <ul className="custom-scrollbar max-h-[30rem] divide-y divide-line overflow-y-auto">{days.map((d) => <li key={d.day} className="flex items-center justify-between gap-4 px-5 py-2.5 text-sm sm:px-6"><span className="w-16 font-medium tabular-nums">{dayText(d.day)}</span><Pill tone={DAY_TONE[d.status]} dot>{d.status}</Pill><span className="w-40 text-right tabular-nums text-ink-2">{d.p && `${at(d.p.check_in)} to ${at(d.p.check_out) || (d.day === isoDay() ? 'now' : 'no check-out')}`}</span></li>)}</ul> : <EmptyState title={ready ? 'No days yet this month' : 'Loading attendance'} />}</Card>
          </div>
        )}
        {tab === 'Leave' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Leave this year"><ul className="space-y-5">{balancesFor(e.id, requests).map((b) => <li key={b.code}><div className="mb-2 flex justify-between text-sm"><span className="font-medium">{b.type}</span><span className="tabular-nums text-ink-2">{b.used} used, {b.available} left{b.pending > 0 && `, ${b.pending} waiting`}</span></div><Meter value={(b.used / b.allocated) * 100} tone={LEAVE_TONE[b.code]} label={`${b.type} used`} className="h-2.5" /></li>)}</ul></Card>
            <Card title="Requests" flush>{own.length ? <ul className="divide-y divide-line">{own.map((l) => <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-sm sm:px-6"><span className="w-28 tabular-nums text-ink-2">{dayText(l.from)} to {dayText(l.to)}</span><span className="flex-1 font-medium">{l.leaveType}</span><Pill tone={l.status === 'Approved' ? 'ok' : l.status === 'Pending' ? 'warn' : l.status === 'Rejected' ? 'crit' : 'neutral'} dot>{l.status}</Pill></li>)}</ul> : <EmptyState title="No requests yet" />}</Card>
          </div>
        )}
        {tab === 'Shift' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title={`Shifts worked in ${monthName(month, { month: 'long' })}`}>{mix.length ? (
              <div className="flex flex-wrap items-center justify-center gap-8">
                <div className="h-52 w-52" role="img" aria-label={mix.map((m) => `${m.value} ${m.name}`).join(', ')}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={mix} innerRadius={66} outerRadius={96} dataKey="value" nameKey="name" paddingAngle={mix.length > 1 ? 3 : 0} cornerRadius={6} stroke="none">{mix.map((s) => <Cell key={s.name} fill={s.color} />)}</Pie><Tooltip content={<ChartTip />} /></PieChart></ResponsiveContainer></div>
                <ul className="space-y-3">{mix.map((s) => <li key={s.name} className="flex items-center gap-3"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} aria-hidden /><span className="w-24 text-ink-2">{s.name}</span><span className="text-xl font-semibold tabular-nums">{s.value}</span></li>)}</ul>
              </div>
            ) : <EmptyState title="No shifts worked yet" />}</Card>
            <Card title="Next seven days" action={hasPermission('manage_shifts') && <Link to="/shifts/roster" className="btn-secondary btn-sm">Change the roster</Link>} flush><ul className="divide-y divide-line">{next.map((day) => { const s = shiftOf(plannedShift(e.id, e.shift, day, changes)); return <li key={day} className="flex items-center justify-between gap-4 px-5 py-3 text-sm sm:px-6"><span className="w-24 font-medium">{dayText(day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>{s ? <ShiftChip shift={s} /> : <Pill tone="neutral">Day off</Pill>}<span className="w-28 text-right tabular-nums text-ink-2">{s && `${s.start} to ${s.end}`}</span></li>; })}</ul></Card>
          </div>
        )}
        {tab === 'Payroll' && seesPay && <Payslip employee={e} />}
        {tab === 'AI' && (
          <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
            <Card title={`Summary for ${monthName(month)}`} description="Written from the attendance, leave and roster records. Check it before acting on it.">{summary ? <div className="leading-relaxed"><RichText>{summary}</RichText></div> : <div className="flex items-center gap-4 py-6 text-ink-2"><ThinkingOrb state="searching" size={64} />Reading the records…</div>}</Card>
            <Card title="Latest events" description="From the attendance cameras and terminals">{events.length ? <ol className="space-y-4">{events.slice(0, 7).map((x) => <li key={x.at + x.what} className="flex gap-4 text-sm"><span className="w-24 shrink-0 font-semibold tabular-nums">{new Date(x.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, {at(x.at)}</span><span><span className="block font-medium">{x.what}</span><span className="text-ink-2">{x.how}</span></span></li>)}</ol> : <EmptyState title="No events yet" />}<p className="mt-5 border-t border-line pt-4 text-sm text-ink-2">Camera records are advisory. They are not used for disciplinary action without confirmation.</p></Card>
          </div>
        )}
      </TabPanel>
    </div>
  );
}

export default function Employee360() {
  const { id } = useParams();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [, again] = useState(0);
  useEffect(() => { const f = () => again((n) => n + 1); window.addEventListener('kduracare:staff_updated', f); return () => window.removeEventListener('kduracare:staff_updated', f); }, []);
  const employee = getAllEmployees().find((e) => e.id === id && (!user.deptScope || String(e.department).includes(user.deptScope)));
  if (!employee) return <div className="surface"><EmptyState icon={UserX} title={`No one with the ID ${id} is in your directory`} action={<Link to="/employees" className="btn-primary">Open the directory</Link>}>The link may be old, or the person may belong to another department.</EmptyState></div>;
  return <><Profile key={id} employee={employee} onEdit={() => setEditing(true)} /><AddEditEmployeeModal isOpen={editing} onClose={() => setEditing(false)} employeeToEdit={employee} onSaved={() => again((n) => n + 1)} /></>;
}
