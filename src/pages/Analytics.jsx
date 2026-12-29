import { useState } from 'react';
import { Check, Download, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { payrollSummary, payrollRecords, monthlyPayrollTrend } from '../data/payroll';
import { departmentCoverage, todayStats } from '../data/employees';
import { SHIFT_PATTERNS } from '../data/shiftPatterns';
import { detectPayrollAnomalies } from '../services/aiService';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { axis, ChartTip, cursor, Fades, grid, Legend } from '../components/charts';
import { Avatar, Card, DataTable, Modal, Pill, StatStrip, TabPanel, Tabs, TONES } from '../components/ui';
import { AiNote, ShiftChip, useRouteTab } from '../components/ui/extras';
import { downloadCsv } from '../utils/download';
import { cn } from '@/utils';

const PATHS = { hospital: '/analytics/hospital', departments: '/analytics/departments', attendance: '/analytics/attendance', leave: '/analytics/leave', payroll: '/analytics/payroll', shifts: '/analytics/shifts' };
const EXPENSE = [['Nursing', 2100000], ['ICU', 1800000], ['Doctors', 1400000], ['OT', 900000], ['Others', 732500], ['Housekeeping', 620000], ['Security', 480000]].map(([dept, amount]) => ({ dept, amount }));
const WEEK = [['Mon', 92], ['Tue', 94], ['Wed', 91], ['Thu', 95], ['Fri', 93], ['Sat', 88], ['Sun', 85]].map(([day, rate]) => ({ day, rate }));
const LEAVE = [['Apr', 45, 30, 20], ['May', 52, 25, 18], ['Jun', 48, 40, 22], ['Jul', 55, 35, 30], ['Aug', 50, 28, 25], ['Sep', 58, 32, 28]].map(([month, casual, sick, earned]) => ({ month, casual, sick, earned }));
const HEADCOUNT = { A: 112, B: 98, C: 86, G: 30 };
const ROSTER = [['Nurse 001', 'Nursing', 'AABBCC-'], ['Nurse 002', 'Nursing', 'BBCCAA-'], ['ICU Nurse 001', 'ICU', 'CCAABB-'], ['Security 001', 'Security', 'CCCCCCC'], ['Reception 001', 'Reception', 'GGGGGG-']];
const lakh = (v, d = 1) => `₹${(v / 1e5).toFixed(d)}L`;
const rupees = (v) => `₹${v.toLocaleString('en-IN')}`;
const Chart = ({ label, tall, children }) => <div className={tall ? 'h-80' : 'h-64'} role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;

const AttendanceWeek = ({ tall }) => (
  <Card title="Attendance this week" description="Thursday was the best day. Weekends dip."><Chart tall={tall} label="Attendance from 92% on Monday to 85% on Sunday"><BarChart data={WEEK} margin={{ left: -22, top: 14 }}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="day" /><YAxis {...axis} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} /><Tooltip cursor={cursor} content={<ChartTip format={(v) => `${v}%`} />} /><Bar dataKey="rate" name="Present" radius={[12, 12, 5, 5]} maxBarSize={56}>{WEEK.map((d) => <Cell key={d.day} fill={d.rate === 95 ? 'var(--accent)' : 'url(#hatch-accent)'} stroke="var(--accent)" />)}</Bar></BarChart></Chart></Card>
);
const LeaveTrend = ({ tall }) => (
  <Card title="Leave taken" description="Requests each month" action={<Legend items={[{ label: 'Casual', color: 'var(--accent)' }, { label: 'Sick', color: 'var(--crit)' }, { label: 'Earned', color: 'var(--info)' }]} />}><Chart tall={tall} label="Casual leave is highest every month; sick leave peaked in June"><LineChart data={LEAVE} margin={{ left: -24, top: 14, right: 8 }}><CartesianGrid {...grid} /><XAxis {...axis} dataKey="month" /><YAxis {...axis} /><Tooltip content={<ChartTip />} />{[['casual', 'Casual', 'accent'], ['sick', 'Sick', 'crit'], ['earned', 'Earned', 'info']].map(([k, n, c]) => <Line key={k} type="monotone" dataKey={k} name={n} stroke={`var(--${c})`} strokeWidth={3} dot={false} activeDot={{ r: 6 }} />)}</LineChart></Chart></Card>
);
const PayTrend = () => (
  <Card title="Payroll" description="Gross and net, ₹ lakh" action={<Legend items={[{ label: 'Gross', color: 'var(--accent)' }, { label: 'Net', color: 'var(--info)' }]} />}><Chart label="Payroll rose from 78 to 84.3 lakh gross between April and September"><AreaChart data={monthlyPayrollTrend} margin={{ left: -12, top: 14, right: 8 }}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="month" /><YAxis {...axis} domain={[7000000, 8600000]} tickFormatter={(v) => (v / 1e5).toFixed(0)} /><Tooltip content={<ChartTip format={(v) => lakh(v)} />} /><Area type="monotone" dataKey="gross" name="Gross" stroke="var(--accent)" strokeWidth={3} fill="url(#fade-accent)" /><Area type="monotone" dataKey="net" name="Net" stroke="var(--info)" strokeWidth={3} fill="url(#fade-info)" /></AreaChart></Chart></Card>
);
const Spend = () => (
  <Card title="Where salaries go" description="By department, this month"><Chart label="Nursing and ICU take almost half of the salary budget"><BarChart data={EXPENSE} layout="vertical" margin={{ left: 20, right: 20 }}><Fades /><XAxis type="number" hide /><YAxis {...axis} type="category" dataKey="dept" width={92} /><Tooltip cursor={cursor} content={<ChartTip format={(v) => lakh(v)} />} /><Bar dataKey="amount" name="Salaries" radius={10} maxBarSize={22}>{EXPENSE.map((e, i) => <Cell key={e.dept} fill={i < 2 ? 'var(--accent)' : 'url(#hatch-accent)'} />)}</Bar></BarChart></Chart></Card>
);
const DepartmentCover = () => (
  <Card title="Cover by department" description="Present against required, today" flush><DataTable caption="Department cover" rows={[...departmentCoverage].sort((a, b) => a.coverage - b.coverage)} rowKey={(d) => d.dept} columns={[{ key: 'dept', label: 'Department', render: (d) => <strong className="font-semibold">{d.dept}</strong> }, { key: 'bar', label: 'Cover', render: (d) => <span className="block h-7 w-full min-w-56 overflow-hidden rounded-xl bg-well-2"><span className={cn('flex h-full items-center rounded-xl px-3 text-sm font-semibold tabular-nums text-on-accent', TONES[d.coverage >= 90 ? 'ok' : d.coverage >= 85 ? 'accent' : 'warn'].solid)} style={{ width: `${d.coverage}%` }}>{d.coverage}%</span></span> }, { key: 'present', label: 'Present', className: 'text-right' }, { key: 'required', label: 'Required', className: 'text-right' }]} /></Card>
);

function PayrollView({ canProcess }) {
  const [records, setRecords] = useState(payrollRecords);
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState(payrollSummary.status);
  const flagged = detectPayrollAnomalies(records);
  const cut = (r) => r.pf + r.esi + r.pt + r.lop + (r.advance || 0);
  const total = records.reduce((n, r) => n + r.netPay, 0);
  return (
    <div className="space-y-5">
      <StatStrip items={[{ label: 'Gross', value: lakh(payrollSummary.grossPayroll) }, { label: 'Overtime', value: lakh(payrollSummary.overtime, 2) }, { label: 'Deductions', value: lakh(payrollSummary.deductions, 2) }, { label: 'Net', value: lakh(payrollSummary.netPayroll), tone: 'ok' }]} />
      {flagged.map((a) => <AiNote key={a.empId + a.type}><strong className="font-semibold">{a.name}.</strong> {a.detail}.</AiNote>)}
      <Card title={payrollSummary.month} description={`${payrollSummary.totalEmployees} staff. ${records.length} sample records shown.`} flush
        action={<div className="flex flex-wrap items-center gap-2.5"><Pill tone={state === 'Draft' ? 'warn' : 'ok'} dot>{state}</Pill><button type="button" className="btn-secondary btn-sm" onClick={() => { downloadCsv('payroll-september-2026.csv', ['Staff ID', 'Name', 'Department', 'Basic', 'Gross', 'Deductions', 'Net', 'Status'], records.map((r) => [r.empId, r.name, r.dept, r.basic, r.gross, cut(r), r.netPay, r.status])); toast.success('Payroll downloaded.'); }}><Download className="h-4 w-4" aria-hidden />Export CSV</button>{canProcess && state === 'Draft' && <button type="button" className="btn-secondary btn-sm" onClick={() => { setRecords((prev) => prev.map((r) => ({ ...r, status: 'Verified' }))); setState('Verified'); toast.success('Register verified.'); }}><ShieldCheck className="h-4 w-4" aria-hidden />Verify register</button>}{canProcess && state !== 'Transferred' && <button type="button" className="btn-primary btn-sm" disabled={state !== 'Verified'} title={state === 'Verified' ? undefined : 'Verify the register first'} onClick={() => setConfirming(true)}><Send className="h-4 w-4" aria-hidden />Transfer</button>}</div>}>
        <DataTable caption="Payroll records" rows={records} rowKey={(r) => r.empId} columns={[{ key: 'name', label: 'Name', render: (r) => <span className="flex items-center gap-3"><Avatar name={r.name} size="sm" /><span><span className="block whitespace-nowrap font-semibold">{r.name}</span><span className="text-xs text-ink-2">{r.dept}</span></span></span> }, ...[['Basic', (r) => r.basic], ['Gross', (r) => r.gross], ['Deductions', cut], ['Net pay', (r) => r.netPay]].map(([label, get]) => ({ key: label, label, className: 'text-right', render: (r) => <span className={cn('tabular-nums', label === 'Net pay' && 'text-base font-semibold')}>{rupees(get(r))}</span> })), { key: 'status', label: 'Status', render: (r) => <Pill tone={{ Flagged: 'warn', Calculated: 'info' }[r.status] || 'ok'} dot>{r.status}</Pill> }]} />
      </Card>
      {confirming && <Modal open size="sm" onClose={() => setConfirming(false)} icon={Send} title="Send this payroll?" description={`${records.length} sample payments, ${rupees(total)} in total. This demo does not move any money.`} footer={<><button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>Go back</button><button type="button" className="btn-primary" onClick={() => { setRecords((prev) => prev.map((r) => ({ ...r, status: 'Transferred' }))); setState('Transferred'); setConfirming(false); toast.success('Marked as transferred. No money was moved.'); }}><Check className="h-4 w-4" aria-hidden />Mark as transferred</button></>} />}
    </div>
  );
}

const ShiftsView = () => (
  <div className="space-y-5">
    <StatStrip items={SHIFT_PATTERNS.map((s) => ({ label: s.name, value: HEADCOUNT[s.id], note: `${s.start} to ${s.end}`, tone: s.tone }))} />
    <Card title="Sample roster, 20 to 26 September" flush><DataTable caption="Sample roster" rows={ROSTER} rowKey={(r) => r[0]} columns={[{ key: 'n', label: 'Name', render: (r) => <span><strong className="block whitespace-nowrap font-semibold">{r[0]}</strong><span className="text-xs text-ink-2">{r[1]}</span></span> }, ...Array.from({ length: 7 }, (_, i) => ({ key: i, label: `Sep ${20 + i}`, className: 'text-center', render: (r) => <span className="grid place-items-center"><ShiftChip id={r[2][i]} /></span> }))]} /></Card>
  </div>
);

export default function Analytics() {
  const { canViewPayroll, canProcessPayroll } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const pay = canViewPayroll();
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Analytics" description="How the hospital is staffed, and what is changing" items={[{ label: 'Insight' }, { label: 'Analytics' }]} />
      <Tabs label="Analytics views" value={tab} onChange={setTab} tabs={[{ id: 'hospital', label: 'Hospital' }, { id: 'departments', label: 'Departments' }, { id: 'attendance', label: 'Attendance' }, { id: 'leave', label: 'Leave' }, pay && { id: 'payroll', label: 'Payroll' }, { id: 'shifts', label: 'Shifts' }].filter(Boolean)} />
      <TabPanel value={tab}>
        {tab === 'hospital' && <div className="space-y-5"><StatStrip items={[{ label: 'Staff', value: todayStats.total }, { label: 'Average attendance', value: '87.2%', tone: 'ok', meter: 87.2 }, { label: 'Overtime in September', value: '1,420 h', tone: 'warn' }, pay ? { label: 'Net payroll', value: lakh(payrollSummary.netPayroll) } : { label: 'On leave today', value: todayStats.onLeave, tone: 'info' }]} /><div className="grid gap-5 xl:grid-cols-2"><AttendanceWeek /><LeaveTrend />{pay && <PayTrend />}{pay && <Spend />}</div>{!pay && <DepartmentCover />}</div>}
        {tab === 'departments' && <div className="space-y-5"><DepartmentCover />{pay && <Spend />}</div>}
        {tab === 'attendance' && <AttendanceWeek tall />}
        {tab === 'leave' && <LeaveTrend tall />}
        {tab === 'payroll' && pay && <PayrollView canProcess={canProcessPayroll()} />}
        {tab === 'shifts' && <ShiftsView />}
      </TabPanel>
    </div>
  );
}
