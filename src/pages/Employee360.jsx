import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Clock, Mail, Phone, Plane, Sparkles, User, UserX, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ThinkingOrb } from 'thinking-orbs';
import { useAuth } from '../context/AuthContext';
import { employees } from '../data/employees';
import { generateEmployeeSummary } from '../services/aiService';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { RichText } from '../components/AIChat';
import { Avatar, Card, EmptyState, Meter, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { axis, ChartTip, cursor, grid, Legend } from '../components/charts';
import { cn } from '@/utils';

const WEEKS = [{ week: 'Week 1', present: 6, absent: 0, leave: 0 }, { week: 'Week 2', present: 5, absent: 1, leave: 0 }, { week: 'Week 3', present: 6, absent: 0, leave: 0 }, { week: 'Week 4', present: 5, absent: 0, leave: 1 }];
const SHIFT_MIX = [{ name: 'Morning', value: 12, color: 'var(--warn)' }, { name: 'Evening', value: 5, color: 'var(--info)' }, { name: 'Night', value: 3, color: 'var(--plum)' }];
const TONE = { Morning: 'warn', Evening: 'info', Night: 'plum', General: 'ok' };
const HOURS = { Morning: '07:00–14:00', Evening: '13:00–20:00', Night: '19:00–08:00' };
const EVENTS = [
  { time: '07:02', zone: 'Staff Entrance', event: 'Zone Entry', cam: 'CAM-STAFF-01' }, { time: '07:08', zone: 'ICU Entrance', event: 'Zone Entry', cam: 'CAM-ICU-01' },
  { time: '08:42', zone: 'Nurse Station', event: 'Zone Entry', cam: 'CAM-NK-01' }, { time: '10:12', zone: 'ICU Staff Area', event: 'Prolonged Presence', cam: 'CAM-ICU-02' },
  { time: '12:03', zone: 'Staff Area', event: 'Zone Entry', cam: 'CAM-ICU-02' }, { time: '14:04', zone: 'Exit', event: 'Zone Exit', cam: 'CAM-STAFF-01' },
];
const PAST_LEAVE = [{ date: '20 Sep', type: 'Casual Leave', status: 'Approved', days: 1 }, { date: '02 Sep', type: 'Sick Leave', status: 'Approved', days: 2 }, { date: '10 Aug', type: 'Casual Leave', status: 'Rejected', days: 2 }, { date: '15 Jul', type: 'Earned Leave', status: 'Approved', days: 3 }];
const DAYS = Array.from({ length: 20 }, (_, i) => {
  const day = i + 1;
  const status = new Date(2026, 8, day).getDay() === 0 ? 'Weekly Off' : day === 14 ? 'Holiday' : day === 2 || day === 19 ? 'Leave' : day === 8 ? 'Late' : 'Present';
  return { day, status, inn: status === 'Present' ? '07:04' : status === 'Late' ? '07:42' : null };
});
const DAY_TONE = { Present: 'ok', Late: 'warn', Leave: 'info', Holiday: 'plum', 'Weekly Off': 'neutral' };
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

const Facts = ({ rows }) => <dl className="divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3 text-sm first:pt-0 last:pb-0"><dt className="text-ink-2">{k}</dt><dd className="max-w-[65%] break-words text-right font-medium">{v}</dd></div>)}</dl>;

function Payslip({ employee }) {
  const overtime = employee.overtimeHours * 200;
  const base = employee.basic + employee.hra + employee.allowance;
  const pf = Math.round(employee.basic * 0.075);
  const esi = employee.basic <= 21000 ? Math.round(base * 0.02) : 0;
  const net = base + overtime - pf - esi - 200;
  const Lines = ({ rows, minus }) => rows.map(([k, v]) => <div key={k} className="flex justify-between py-2.5 text-sm"><dt className="text-ink-2">{k}</dt><dd className="font-medium tabular-nums">{minus && '− '}{rupees(v)}</dd></div>);
  return (
    <Card title="September 2026" className="max-w-3xl">
      <div className="mb-6 rounded-2xl bg-accent px-6 py-5 text-on-accent"><p className="text-sm">Net pay, by NEFT to the registered account</p><p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{rupees(net)}</p></div>
      <div className="grid gap-x-12 gap-y-6 md:grid-cols-2">
        <section><h3 className="font-semibold">Earnings</h3><dl className="mt-1 divide-y divide-line"><Lines rows={[['Basic salary', employee.basic], ['House rent allowance', employee.hra], ['Special allowance', employee.allowance], [`Overtime, ${employee.overtimeHours} hours`, overtime]]} /><div className="flex justify-between py-3 font-semibold"><dt>Gross</dt><dd className="tabular-nums">{rupees(base + overtime)}</dd></div></dl></section>
        <section><h3 className="font-semibold">Deductions</h3><dl className="mt-1 divide-y divide-line"><Lines minus rows={[['Provident fund', pf], ['ESI', esi], ['Professional tax', 200]]} /><div className="flex justify-between py-3 font-semibold"><dt>Total</dt><dd className="tabular-nums">− {rupees(pf + esi + 200)}</dd></div></dl></section>
      </div>
    </Card>
  );
}

function Profile({ employee }) {
  const { canViewPayroll, hasPermission } = useAuth();
  const [tab, setTab] = useState('Profile');
  const [summary, setSummary] = useState('');
  const seesPay = canViewPayroll();

  useEffect(() => {
    if (tab !== 'AI' || summary) return undefined;
    let current = true;
    generateEmployeeSummary(employee).then((s) => current && setSummary(s)).catch(() => current && setSummary('The summary could not be prepared. Try again in a moment.'));
    return () => { current = false; };
  }, [tab, employee, summary]);

  const tabs = [
    { id: 'Profile', label: 'Profile', icon: User }, { id: 'Attendance', label: 'Attendance', icon: CalendarCheck }, { id: 'Leave', label: 'Leave', icon: Plane },
    { id: 'Shift', label: 'Shifts', icon: Clock }, seesPay && { id: 'Payroll', label: 'Payroll', icon: Wallet }, { id: 'AI', label: 'AI summary', icon: Sparkles },
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Staff profile" items={[{ label: 'Workforce', path: '/employees' }, { label: employee.name }]} action={<Link to="/employees" className="btn-secondary"><ArrowLeft className="h-4 w-4" aria-hidden />Directory</Link>} />
      <section className="hero-sky surface flex flex-wrap items-center gap-x-6 gap-y-5 p-6 sm:p-8">
        <Avatar name={employee.name} size="xl" tone={TONE[employee.shift]} />
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-3xl font-semibold tracking-tight">{employee.name}</h2>
          <p className="mt-1 text-ink-2">{employee.designation}, {employee.department}. {employee.id}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Pill tone={employee.status === 'Active' ? 'ok' : 'info'} dot>{employee.status}</Pill><Pill tone="neutral">{employee.employmentType}</Pill><Pill tone={TONE[employee.shift]}>{`${employee.shift} shift`}</Pill></div>
        </div>
        <div className="flex gap-2"><a href={`tel:${employee.phone}`} className="btn-secondary"><Phone className="h-4 w-4" aria-hidden />Call</a><a href={`mailto:${employee.email}`} className="btn-secondary"><Mail className="h-4 w-4" aria-hidden />Email</a></div>
      </section>
      <StatStrip items={[
        { label: 'Attendance', value: employee.attendancePercent, suffix: '%', tone: employee.attendancePercent >= 90 ? 'ok' : 'warn', meter: employee.attendancePercent },
        { label: 'Casual leave left', value: 12 - (employee.leaveUsed || 0), suffix: ' days' }, { label: 'Overtime', value: employee.overtimeHours, suffix: ' hours' }, { label: 'Late arrivals', value: employee.lateCount, tone: employee.lateCount > 3 ? 'warn' : 'neutral' },
      ]} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Profile sections" />
      <TabPanel value={tab}>
        {tab === 'Profile' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Personal"><Facts rows={[['Full legal name', employee.name], ['Blood group', employee.bloodGroup], ['Gender', employee.gender], ['Phone', employee.phone], ['Email', employee.email], ['Address', employee.address], ['Emergency contact', employee.emergencyContact]]} /></Card>
            <Card title="Employment"><Facts rows={[['Staff ID', employee.id], ['Department', employee.department], ['Designation', employee.designation], ['Employment type', employee.employmentType], ['Joined', employee.joiningDate], ['Shift', `${employee.shift} (${employee.shiftCode})`], ...(seesPay || hasPermission('edit_employee') ? [['Provident fund number', employee.pfNumber], ['ESI number', employee.esiNumber]] : [])]} /></Card>
          </div>
        )}
        {tab === 'Attendance' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="September by week">
              <dl className="mb-6 grid grid-cols-3 gap-y-4">{[['Present', employee.present, 'text-ok-ink'], ['Absent', employee.absent, 'text-crit-ink'], ['Leave', employee.leaveUsed, 'text-info-ink'], ['Late', employee.lateCount, 'text-warn-ink'], ['Weekly off', 4], ['Holiday', 2, 'text-plum-ink']].map(([k, v, c]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className={cn('text-2xl font-semibold tabular-nums', c)}>{v}</dd></div>)}</dl>
              <Legend items={[{ label: 'Present', color: 'var(--ok)' }, { label: 'Absent', color: 'var(--crit)' }, { label: 'Leave', color: 'var(--info)' }]} />
              <div className="mt-3 h-52" role="img" aria-label="Days present, absent and on leave for each week"><ResponsiveContainer width="100%" height="100%"><BarChart data={WEEKS} margin={{ left: -24, right: 4, top: 4 }} barSize={34}><CartesianGrid {...grid} /><XAxis {...axis} dataKey="week" /><YAxis {...axis} allowDecimals={false} /><Tooltip content={<ChartTip />} cursor={cursor} /><Bar dataKey="present" name="Present" stackId="a" fill="var(--ok)" /><Bar dataKey="absent" name="Absent" stackId="a" fill="var(--crit)" /><Bar dataKey="leave" name="Leave" stackId="a" fill="var(--info)" /></BarChart></ResponsiveContainer></div>
            </Card>
            <Card title="Day by day" flush><ul className="custom-scrollbar max-h-[30rem] divide-y divide-line overflow-y-auto">{DAYS.map((d) => <li key={d.day} className="flex items-center justify-between gap-4 px-5 py-2.5 text-sm sm:px-6"><span className="w-16 font-medium tabular-nums">{d.day} Sep</span><Pill tone={DAY_TONE[d.status]} dot>{d.status}</Pill><span className="w-28 text-right tabular-nums text-ink-2">{d.inn ? `${d.inn} to 14:08` : '—'}</span></li>)}</ul></Card>
          </div>
        )}
        {tab === 'Leave' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Leave this year"><ul className="space-y-5">{[['Casual Leave', employee.leaveUsed, 12, 'info'], ['Sick Leave', 2, 12, 'crit'], ['Earned Leave', 5, 15, 'ok'], ['Emergency / Duty Leave', 0, 3, 'warn']].map(([k, used, total, tone]) => <li key={k}><div className="mb-2 flex justify-between text-sm"><span className="font-medium">{k}</span><span className="tabular-nums text-ink-2">{used} used, {total - used} left</span></div><Meter value={(used / total) * 100} tone={tone} label={`${k} used`} className="h-2.5" /></li>)}</ul></Card>
            <Card title="Past requests" flush><ul className="divide-y divide-line">{PAST_LEAVE.map((l) => <li key={l.date} className="flex items-center gap-4 px-5 py-3.5 text-sm sm:px-6"><span className="w-14 tabular-nums text-ink-2">{l.date}</span><span className="flex-1 font-medium">{l.type}</span><span className="text-ink-2">{l.days} {l.days === 1 ? 'day' : 'days'}</span><Pill dot>{l.status}</Pill></li>)}</ul></Card>
          </div>
        )}
        {tab === 'Shift' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Shift mix in September">
              <div className="flex flex-wrap items-center justify-center gap-8">
                <div className="h-52 w-52" role="img" aria-label="12 morning, 5 evening and 3 night shifts"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={SHIFT_MIX} innerRadius={66} outerRadius={96} dataKey="value" nameKey="name" paddingAngle={3} cornerRadius={6} stroke="none">{SHIFT_MIX.map((s) => <Cell key={s.name} fill={s.color} />)}</Pie><Tooltip content={<ChartTip />} /></PieChart></ResponsiveContainer></div>
                <ul className="space-y-3">{SHIFT_MIX.map((s) => <li key={s.name} className="flex items-center gap-3"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} aria-hidden /><span className="w-20 text-ink-2">{s.name}</span><span className="text-xl font-semibold tabular-nums">{s.value}</span></li>)}</ul>
              </div>
            </Card>
            <Card title="Schedule" flush><ul className="divide-y divide-line">{[14, 15, 16, 17, 18, 19, 20].map((d) => { const s = d === 18 ? 'Evening' : d === 19 ? 'Night' : 'Morning'; return <li key={d} className="flex items-center justify-between px-5 py-3 text-sm sm:px-6"><span className="w-16 font-medium">{d} Sep</span><Pill tone={TONE[s]}>{s}</Pill><span className="tabular-nums text-ink-2">{HOURS[s]}</span></li>; })}</ul></Card>
          </div>
        )}
        {tab === 'Payroll' && seesPay && <Payslip employee={employee} />}
        {tab === 'AI' && (
          <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
            <Card title="Summary for September 2026" description="Written by AI from attendance and roster records. Check it before acting on it.">{summary ? <div className="leading-relaxed"><RichText>{summary}</RichText></div> : <div className="flex items-center gap-4 py-6 text-ink-2"><ThinkingOrb state="searching" size={64} />Reading the records…</div>}</Card>
            {hasPermission('activity') && (
              <Card title="Workplace events, 20 September" description="Seen by cameras. A supervisor must review them.">
                <ol className="space-y-4">{EVENTS.map((e) => <li key={e.time} className="flex gap-4 text-sm"><span className="w-12 font-semibold tabular-nums">{e.time}</span><span><span className="block font-medium">{e.zone}</span><span className="text-ink-2">{e.event}, {e.cam}</span></span></li>)}</ol>
                <p className="mt-5 border-t border-line pt-4 text-sm text-ink-2">Telemetry is advisory. It is not used for disciplinary action without confirmation.</p>
              </Card>
            )}
          </div>
        )}
      </TabPanel>
    </div>
  );
}

export default function Employee360() {
  const { id } = useParams();
  const employee = employees.find((e) => e.id === id);
  if (!employee) return <div className="surface"><EmptyState icon={UserX} title={`No staff member has the ID ${id}`} action={<Link to="/employees" className="btn-primary">Open the directory</Link>}>The link may be old, or the record may have been removed.</EmptyState></div>;
  return <Profile key={id} employee={employee} />;
}
