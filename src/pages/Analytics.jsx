import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Download } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getAllEmployees } from '../services/employeeService';
import { leaves, OFF, payrollRuns, useShiftPatterns, useToday, useWeek } from '../data/live';
import { monthId, monthName, payFlags, payMonths, rupees, slipsFor } from '../data/pay';
import { chance } from '../data/cameraLife';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { axis, ChartTip, cursor, Fades, grid, Legend } from '../components/charts';
import { Avatar, Card, DataTable, Meter, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { AiNote, usePager, useRouteTab } from '../components/ui/extras';
import { downloadCsv } from '../utils/download';

const PATHS = { hospital: '/analytics/hospital', departments: '/analytics/departments', attendance: '/analytics/attendance', leave: '/analytics/leave', payroll: '/analytics/payroll', shifts: '/analytics/shifts' };
const lakh = (v) => `₹${(v / 1e5).toFixed(1)}L`;
const sum = (slips, key) => slips.reduce((n, s) => n + s.pay[key], 0);
const rate = (d) => (d.present + d.absent ? Math.round((d.present / (d.present + d.absent)) * 100) : 0);
const Chart = ({ label, tall, children }) => <div className={tall ? 'h-80' : 'h-64'} role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;

function AttendanceWeek({ week, tall }) {
  const best = week.reduce((a, b) => (rate(b) > rate(a) ? b : a), week[0] || { day: '', present: 0, absent: 0 });
  return (
    <Card title="Last seven days" description={week.length ? `Best on ${best.day}, when ${rate(best)}% of planned staff came in` : 'Loading'} action={<Legend items={[{ label: 'On time', color: 'var(--accent)' }, { label: 'Late', color: 'var(--warn)' }]} />}>
      <Chart tall={tall} label={`People present each day: ${week.map((d) => `${d.day} ${d.present}`).join(', ')}`}><BarChart data={week.map((d) => ({ ...d, onTime: d.present - d.late }))} margin={{ left: -16, top: 14 }}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="day" /><YAxis {...axis} /><Tooltip cursor={cursor} content={<ChartTip />} /><Bar dataKey="onTime" stackId="a" name="On time" maxBarSize={52} fill="var(--accent)" /><Bar dataKey="late" stackId="a" name="Late" maxBarSize={52} radius={[10, 10, 0, 0]} fill="var(--warn)" /></BarChart></Chart>
    </Card>
  );
}

function LeaveTrend({ tall }) {
  const rows = leaves.use();
  const data = useMemo(() => payMonths().reverse().map((m) => {
    const mine = rows.filter((l) => l.from?.startsWith(m) && l.status !== 'Rejected');
    // Months from before this system hold a sample baseline; this month is only what is in the register.
    const n = (type) => mine.filter((l) => l.leaveType === type).length + (m === monthId() ? 0 : 18 + Math.round(chance(`${type}:${m}`) * 26));
    return { month: monthName(m, { month: 'short' }), casual: n('Casual Leave'), sick: n('Sick Leave'), earned: n('Earned Leave') };
  }), [rows]);
  return (
    <Card title="Leave requests" description="By month. Earlier months are sample figures." action={<Legend items={[{ label: 'Casual', color: 'var(--accent)' }, { label: 'Sick', color: 'var(--crit)' }, { label: 'Earned', color: 'var(--info)' }]} />}><Chart tall={tall} label="Casual, sick and earned leave requests by month"><BarChart data={data} margin={{ left: -24, top: 14, right: 8 }}><CartesianGrid {...grid} /><XAxis {...axis} dataKey="month" /><YAxis {...axis} allowDecimals={false} /><Tooltip cursor={cursor} content={<ChartTip />} />{[['casual', 'Casual', 'accent'], ['sick', 'Sick', 'crit'], ['earned', 'Earned', 'info']].map(([k, n, c]) => <Bar key={k} dataKey={k} name={n} fill={`var(--${c})`} radius={[6, 6, 0, 0]} maxBarSize={16} />)}</BarChart></Chart></Card>
  );
}

function LeaveView() {
  const rows = leaves.use();
  const count = (s) => rows.filter((l) => l.status === s).length;
  return <div className="space-y-5"><StatStrip items={[{ label: 'Requests', value: rows.length }, { label: 'Waiting', value: count('Pending'), tone: 'warn' }, { label: 'Approved', value: count('Approved'), tone: 'ok' }, { label: 'Turned down', value: count('Rejected') }]} /><LeaveTrend tall /></div>;
}

function PayTrend() {
  const data = useMemo(() => { const staff = getAllEmployees(); return payMonths().reverse().map((m) => { const s = slipsFor(staff, m); return { month: monthName(m, { month: 'short' }), gross: sum(s, 'gross'), net: sum(s, 'net') }; }); }, []);
  return <Card title="Payroll" description="Gross and net, ₹ lakh. Earlier months are sample figures." action={<Legend items={[{ label: 'Gross', color: 'var(--accent)' }, { label: 'Net', color: 'var(--info)' }]} />}><Chart label="Gross and net pay over six months"><AreaChart data={data} margin={{ left: -8, top: 14, right: 8 }}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="month" /><YAxis {...axis} domain={['dataMin - 400000', 'dataMax + 200000']} tickFormatter={(v) => (v / 1e5).toFixed(0)} /><Tooltip content={<ChartTip format={lakh} />} /><Area type="monotone" dataKey="gross" name="Gross" stroke="var(--accent)" strokeWidth={3} fill="url(#fade-accent)" /><Area type="monotone" dataKey="net" name="Net" stroke="var(--info)" strokeWidth={3} fill="url(#fade-info)" /></AreaChart></Chart></Card>;
}

function Spend() {
  const data = useMemo(() => { const by = {}; slipsFor(getAllEmployees(), monthId()).forEach((s) => { by[s.department] = (by[s.department] || 0) + s.pay.gross; }); return Object.entries(by).map(([dept, amount]) => ({ dept, amount })).sort((a, b) => b.amount - a.amount).slice(0, 8); }, []);
  return <Card title="Where salaries go" description="By department, this month"><Chart label={`${data[0].dept} and ${data[1].dept} take the most`}><BarChart data={data} layout="vertical" margin={{ left: 32, right: 20 }}><Fades /><XAxis type="number" hide /><YAxis {...axis} type="category" dataKey="dept" width={104} /><Tooltip cursor={cursor} content={<ChartTip format={lakh} />} /><Bar dataKey="amount" name="Salaries" radius={10} maxBarSize={20}>{data.map((e, i) => <Cell key={e.dept} fill={i < 2 ? 'var(--accent)' : 'url(#hatch-accent)'} />)}</Bar></BarChart></Chart></Card>;
}

const DepartmentCover = ({ today }) => {
  const rows = Object.entries(today?.byDept || {}).map(([dept, d]) => ({ dept, ...d, cover: rate(d) || 100 })).sort((a, b) => a.cover - b.cover);
  return <Card title="Cover by department" description="People here against people due so far today" flush><DataTable caption="Department cover" rows={rows} rowKey={(d) => d.dept} columns={[{ key: 'dept', label: 'Department', render: (d) => <strong className="font-semibold">{d.dept}</strong> }, { key: 'bar', label: 'Cover', render: (d) => <span className="flex min-w-56 items-center gap-3"><Meter value={d.cover} tone={d.cover >= 90 ? 'ok' : d.cover >= 85 ? 'accent' : 'warn'} label={`${d.dept} cover`} className="h-2.5 flex-1" /><span className="w-12 text-right font-semibold tabular-nums">{d.cover}%</span></span> }, { key: 'present', label: 'Came in', className: 'text-right' }, { key: 'onDuty', label: 'Here now', className: 'text-right' }, { key: 'staff', label: 'Staff', className: 'text-right' }]} /></Card>;
};

function PayrollView() {
  const slips = useMemo(() => slipsFor(getAllEmployees(), monthId()), []);
  const run = payrollRuns.use().find((r) => r.id === monthId());
  const flags = payFlags(slips);
  const flagged = new Set(flags.map((f) => f.who.id));
  const { rows, pager } = usePager(slips, 12);
  const save = () => { downloadCsv(`payroll-${monthId()}.csv`, ['Staff ID', 'Name', 'Department', 'Basic', 'Gross', 'Deductions', 'Net'], slips.map((s) => [s.id, s.name, s.department, s.pay.basic, s.pay.gross, s.pay.deductions, s.pay.net])); toast.success('Payroll downloaded.'); };
  return (
    <div className="space-y-5">
      <StatStrip items={[{ label: 'Gross', value: lakh(sum(slips, 'gross')) }, { label: 'Overtime', value: lakh(sum(slips, 'overtime')) }, { label: 'Deductions', value: lakh(sum(slips, 'deductions')) }, { label: 'Net', value: lakh(sum(slips, 'net')), tone: 'ok' }]} />
      {flags.slice(0, 2).map((f) => <AiNote key={f.id}><strong className="font-semibold">{f.who.name}.</strong> {f.detail}</AiNote>)}
      <Card title={`${monthName(monthId())} payroll`} description={`${slips.length} staff`} flush action={<div className="flex flex-wrap items-center gap-2.5"><Pill tone={run ? 'ok' : 'warn'} dot>{run ? 'Processed' : 'Not processed yet'}</Pill><button type="button" className="btn-secondary btn-sm" onClick={save}><Download className="h-4 w-4" aria-hidden />Export CSV</button><Link to="/payroll/process" className="btn-primary btn-sm">Open payroll</Link></div>}>
        <DataTable caption="Payroll records" rows={rows} columns={[{ key: 'name', label: 'Name', render: (s) => <span className="flex items-center gap-3"><Avatar name={s.name} size="sm" /><span><span className="block whitespace-nowrap font-semibold">{s.name}</span><span className="text-xs text-ink-2">{s.department}</span></span></span> }, ...[['Basic', 'basic'], ['Gross', 'gross'], ['Deductions', 'deductions'], ['Net pay', 'net']].map(([label, k]) => ({ key: k, label, className: 'text-right', render: (s) => <span className={`tabular-nums ${k === 'net' ? 'text-base font-semibold' : ''}`}>{rupees(s.pay[k])}</span> })), { key: 'status', label: 'Status', render: (s) => <Pill tone={run ? 'ok' : flagged.has(s.id) ? 'warn' : 'info'} dot>{run ? 'Processed' : flagged.has(s.id) ? 'Check' : 'Calculated'}</Pill> }]} />
        {pager}
      </Card>
    </div>
  );
}

function ShiftsView({ today }) {
  const shifts = useShiftPatterns();
  const plan = today?.byShift || {};
  const total = Object.values(plan).reduce((n, v) => n + v, 0) || 1;
  return (
    <Card title="Today’s plan by shift" description={`${plan[OFF] || 0} people have the day off`} flush>
      <ul className="divide-y divide-line">{shifts.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 sm:px-6"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} aria-hidden /><span className="min-w-44"><span className="block font-semibold">{s.name}</span><span className="text-sm tabular-nums text-ink-2">{s.start} to {s.end}</span></span><span className="h-2.5 min-w-40 flex-1 overflow-hidden rounded-full bg-well-2" aria-hidden><span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${((plan[s.id] || 0) / total) * 100}%`, background: s.color }} /></span><span className="w-20 text-right font-semibold tabular-nums">{plan[s.id] || 0} staff</span></li>)}</ul>
      <Link to="/shifts/coverage" className="flex items-center justify-between border-t border-line px-5 py-4 font-semibold text-accent-ink hover:bg-well sm:px-6">See how each hour is covered<ChevronRight className="h-4 w-4" aria-hidden /></Link>
    </Card>
  );
}

export default function Analytics() {
  const { canViewPayroll } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const pay = canViewPayroll();
  const today = useToday();
  const week = useWeek();
  const whole = week.slice(0, -1);
  const average = whole.length ? Math.round(whole.reduce((n, d) => n + rate(d), 0) / whole.length) : 0;
  const overtime = useMemo(() => getAllEmployees().reduce((n, e) => n + (Number(e.overtimeHours) || 0), 0), []);
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Analytics" description="How the hospital is staffed, and what is changing" items={[{ label: 'Insight' }, { label: 'Analytics' }]} />
      <Tabs label="Analytics views" value={tab} onChange={setTab} tabs={[{ id: 'hospital', label: 'Hospital' }, { id: 'departments', label: 'Departments' }, { id: 'attendance', label: 'Attendance' }, { id: 'leave', label: 'Leave' }, pay && { id: 'payroll', label: 'Payroll' }, { id: 'shifts', label: 'Shifts' }].filter(Boolean)} />
      <TabPanel value={tab}>
        {tab === 'hospital' && <div className="space-y-5"><StatStrip items={[{ label: 'Staff', value: today?.total ?? 0, note: `${today?.onDuty ?? 0} here now` }, { label: 'Average attendance', value: `${average}%`, tone: 'ok', meter: average, note: 'Last six full days' }, { label: 'Overtime this month', value: `${overtime.toLocaleString('en-IN')} h`, tone: 'warn' }, { label: 'On leave today', value: today?.onLeave ?? 0, tone: 'info' }]} /><div className="grid gap-5 xl:grid-cols-2"><AttendanceWeek week={week} /><LeaveTrend />{pay && <PayTrend />}{pay && <Spend />}</div>{!pay && <DepartmentCover today={today} />}</div>}
        {tab === 'departments' && <div className="space-y-5"><DepartmentCover today={today} />{pay && <Spend />}</div>}
        {tab === 'attendance' && <div className="space-y-5"><StatStrip items={[{ label: 'Came in today', value: today?.present ?? 0 }, { label: 'Late', value: today?.late ?? 0, tone: 'warn' }, { label: 'Absent so far', value: today?.absent ?? 0, tone: 'crit' }, { label: 'Not due yet', value: today?.notDue ?? 0 }]} /><AttendanceWeek week={week} tall /></div>}
        {tab === 'leave' && <LeaveView />}
        {tab === 'payroll' && pay && <PayrollView />}
        {tab === 'shifts' && <ShiftsView today={today} />}
      </TabPanel>
    </div>
  );
}
