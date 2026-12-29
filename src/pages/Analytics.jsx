import { useState } from 'react';
import {
  Sparkles, AlertTriangle, CheckCircle, Download, TrendingUp,
  Users, Calendar, Wallet, Clock, Activity, BarChart2
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, ResponsiveContainer,
  Tooltip, PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import { payrollSummary, payrollRecords, monthlyPayrollTrend } from '../data/payroll';
import { detectPayrollAnomalies } from '../services/aiService';
import { departmentCoverage, todayStats } from '../data/employees';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

const COLORS = ['#465fff', '#12b76a', '#f79009', '#9e77ed', '#f04438', '#0ba5ec'];

const deptExpenseData = [
  { dept: 'Nursing', amount: 2100000 },
  { dept: 'ICU', amount: 1800000 },
  { dept: 'Doctors', amount: 1400000 },
  { dept: 'OT', amount: 900000 },
  { dept: 'Housekeeping', amount: 620000 },
  { dept: 'Security', amount: 480000 },
  { dept: 'Others', amount: 732500 },
];

const attendanceTrend7 = [
  { day: 'Mon', rate: 92 }, { day: 'Tue', rate: 94 }, { day: 'Wed', rate: 91 },
  { day: 'Thu', rate: 95 }, { day: 'Fri', rate: 93 }, { day: 'Sat', rate: 88 }, { day: 'Sun', rate: 85 },
];

const leaveTrendData = [
  { month: 'Apr', casual: 45, sick: 30, earned: 20 },
  { month: 'May', casual: 52, sick: 25, earned: 18 },
  { month: 'Jun', casual: 48, sick: 40, earned: 22 },
  { month: 'Jul', casual: 55, sick: 35, earned: 30 },
  { month: 'Aug', casual: 50, sick: 28, earned: 25 },
  { month: 'Sep', casual: 58, sick: 32, earned: 28 },
];

function HospitalAnalytics() {
  return (
    <div className="space-y-6">
      {/* Top Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Enrolled', value: todayStats.total, icon: Users, color: 'text-accent-ink' },
          { label: 'Avg Attendance', value: '87.2%', icon: Calendar, color: 'text-ok-ink' },
          { label: 'Monthly Payroll', value: '₹79.6L', icon: Wallet, color: 'text-warn-ink' },
          { label: 'Overtime (Sep)', value: '1,420h', icon: Clock, color: 'text-plum-ink' },
        ].map(m => (
          <div key={m.label} className="surface p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-ink-2">{m.label}</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-well text-ink-2">
                <m.icon className="w-4 h-4" />
              </div>
            </div>
            <p className={`text-2xl sm:text-3xl font-semibold font-mono ${m.color}`}>{m.value}</p>
          </div>
        ))}
      </div>

      {/* Primary Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface p-6">
          <h3 className="text-base font-semibold text-ink mb-1">Monthly Payroll Trend</h3>
          <p className="text-xs text-ink-2 mb-4">Gross vs Net salary expenditure (in ₹ Lakhs)</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyPayrollTrend}>
                <defs>
                  <linearGradient id="grossGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#465fff" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#465fff" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#12b76a" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#12b76a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₹${(v / 100000).toFixed(0)}L`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #374151',
                    borderRadius: '0.75rem',
                    color: '#f9fafb',
                    fontSize: '12px',
                  }}
                  formatter={v => [`₹${(v / 100000).toFixed(1)}L`]}
                />
                <Area type="monotone" dataKey="gross" stroke="#465fff" strokeWidth={2} fill="url(#grossGrad)" name="Gross" />
                <Area type="monotone" dataKey="net" stroke="#12b76a" strokeWidth={2} fill="url(#netGrad)" name="Net" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface p-6">
          <h3 className="text-base font-semibold text-ink mb-1">Department Expense Allocation</h3>
          <p className="text-xs text-ink-2 mb-4">Relative salary budget split across hospital units</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={deptExpenseData} cx="50%" cy="50%" innerRadius={48} outerRadius={80} dataKey="amount" paddingAngle={3}>
                  {deptExpenseData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #374151',
                    borderRadius: '0.75rem',
                    color: '#f9fafb',
                    fontSize: '12px',
                  }}
                  formatter={v => [`₹${(v / 100000).toFixed(1)}L`]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface p-6">
          <h3 className="text-base font-semibold text-ink mb-1">Weekly Attendance Rate</h3>
          <p className="text-xs text-ink-2 mb-4">Past 7 days physical punch fulfillment (%)</p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceTrend7}>
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={[75, 100]} stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #374151',
                    borderRadius: '0.75rem',
                    color: '#f9fafb',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="rate" fill="#465fff" radius={[4, 4, 0, 0]} name="Attendance %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface p-6">
          <h3 className="text-base font-semibold text-ink mb-1">Leave Utilization — 6 Months</h3>
          <p className="text-xs text-ink-2 mb-4">Historical leave volume by type</p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={leaveTrendData}>
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #374151',
                    borderRadius: '0.75rem',
                    color: '#f9fafb',
                    fontSize: '12px',
                  }}
                />
                <Line type="monotone" dataKey="casual" stroke="#465fff" strokeWidth={2} dot={false} name="Casual" />
                <Line type="monotone" dataKey="sick" stroke="#12b76a" strokeWidth={2} dot={false} name="Sick" />
                <Line type="monotone" dataKey="earned" stroke="#f79009" strokeWidth={2} dot={false} name="Earned" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function PayrollPage() {
  const anomalies = detectPayrollAnomalies(payrollRecords);

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-ink">September 2026 Payroll Summary</h3>
            <Badge variant="light" color="warning" size="sm">{payrollSummary.status}</Badge>
          </div>
          <Button variant="outline" size="sm" startIcon={<Download className="w-4 h-4" />}>
            Export CSV
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ['Active Employees', payrollSummary.totalEmployees, 'text-ink'],
            ['Gross Total', `₹${(payrollSummary.grossPayroll / 100000).toFixed(1)}L`, 'text-accent-ink'],
            ['Overtime Pay', `₹${(payrollSummary.overtime / 100000).toFixed(2)}L`, 'text-warn-ink'],
            ['Total Deductions', `₹${(payrollSummary.deductions / 100000).toFixed(2)}L`, 'text-crit-ink'],
            ['Net Disbursed', `₹${(payrollSummary.netPayroll / 100000).toFixed(1)}L`, 'text-ok-ink'],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-xl border border-line bg-well p-3.5 text-center">
              <p className={`text-xl font-semibold font-mono ${c}`}>{v}</p>
              <p className="text-xs text-ink-2 mt-1">{l}</p>
            </div>
          ))}
        </div>
      </div>

      {/* AI Anomaly Detection */}
      {anomalies.length > 0 && (
        <div className="rounded-2xl border border-warn/30 bg-warn-soft p-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-warn-ink" />
            <h4 className="text-sm font-semibold text-warn-ink">AI Payroll Anomaly Engine</h4>
          </div>
          <div className="space-y-2.5">
            {anomalies.map((a, i) => (
              <div
                key={i}
                className="rounded-xl border border-warn/30 bg-raised p-3 text-xs"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-ink font-mono">{a.empId} — {a.name}</span>
                  <Badge variant="light" color={a.severity === 'High' ? 'error' : 'warning'} size="sm">
                    {a.type}
                  </Badge>
                </div>
                <p className="text-ink-2">{a.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payroll Records */}
      <div className="surface overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between">
          <h4 className="text-sm font-semibold text-ink">Individual Employee Records</h4>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">Verify Register</Button>
            <Button variant="primary" size="sm">Execute Transfer</Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-well">
                <th className="table-header">Employee</th>
                <th className="table-header">Department</th>
                <th className="table-header text-right">Basic</th>
                <th className="table-header text-right">Gross</th>
                <th className="table-header text-right">Deductions</th>
                <th className="table-header text-right">Net Pay</th>
                <th className="table-header">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payrollRecords.map(r => (
                <tr key={r.empId} className="table-row">
                  <td className="table-cell">
                    <p className="font-semibold text-ink text-xs">{r.name}</p>
                    <p className="text-2xs text-ink-3 font-mono">{r.empId}</p>
                  </td>
                  <td className="table-cell text-xs text-ink-2">{r.dept}</td>
                  <td className="table-cell text-right font-mono text-xs text-ink">
                    ₹{r.basic.toLocaleString('en-IN')}
                  </td>
                  <td className="table-cell text-right font-mono text-xs font-semibold text-warn-ink">
                    ₹{r.gross.toLocaleString('en-IN')}
                  </td>
                  <td className="table-cell text-right font-mono text-xs text-crit-ink">
                    -₹{(r.pf + r.esi + r.pt + r.lop).toLocaleString('en-IN')}
                  </td>
                  <td className="table-cell text-right font-mono text-xs font-semibold text-ok-ink">
                    ₹{r.netPay.toLocaleString('en-IN')}
                  </td>
                  <td className="table-cell">
                    <Badge variant="light" color={r.status === 'Calculated' ? 'info' : 'warning'} size="sm">
                      {r.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ShiftsPage() {
  const shifts = [
    { code: 'SHIFT-A', name: 'Morning Shift', start: '07:00', end: '14:00', duration: '7h', employees: 112, color: 'text-warn-ink', bar: 'bg-warn' },
    { code: 'SHIFT-B', name: 'Evening Shift', start: '13:00', end: '20:00', duration: '7h', employees: 98, color: 'text-accent-ink', bar: 'bg-accent' },
    { code: 'SHIFT-C', name: 'Night Shift', start: '19:00', end: '08:00+1', duration: '13h', employees: 86, color: 'text-plum-ink', bar: 'bg-plum' },
    { code: 'GENERAL', name: 'General Shift', start: '09:00', end: '17:30', duration: '8.5h', employees: 30, color: 'text-ok-ink', bar: 'bg-ok' },
  ];

  const roster = [
    { emp: 'Nurse 001', dept: 'Nursing', d1: 'A', d2: 'A', d3: 'B', d4: 'B', d5: 'C', d6: 'C', d7: 'OFF' },
    { emp: 'Nurse 002', dept: 'Nursing', d1: 'B', d2: 'B', d3: 'C', d4: 'C', d5: 'A', d6: 'A', d7: 'OFF' },
    { emp: 'ICU Nurse 001', dept: 'ICU', d1: 'C', d2: 'C', d3: 'A', d4: 'A', d5: 'B', d6: 'B', d7: 'OFF' },
    { emp: 'Security 001', dept: 'Security', d1: 'C', d2: 'C', d3: 'C', d4: 'C', d5: 'C', d6: 'C', d7: 'C' },
    { emp: 'Reception 001', dept: 'Reception', d1: 'G', d2: 'G', d3: 'G', d4: 'G', d5: 'G', d6: 'G', d7: 'OFF' },
  ];

  const days = ['Sep 20', 'Sep 21', 'Sep 22', 'Sep 23', 'Sep 24', 'Sep 25', 'Sep 26'];
  const shiftColors = {
    A: 'bg-warn-soft text-warn-ink border border-warn/30',
    B: 'bg-accent-soft text-accent-ink border border-accent/30',
    C: 'bg-plum-soft text-plum-ink border border-plum/30',
    G: 'bg-ok-soft text-ok-ink border border-ok/30',
    OFF: 'bg-well-2 text-ink-2',
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shifts.map(s => (
          <div key={s.code} className="surface p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2.5 h-2.5 rounded-full ${s.bar}`} />
              <p className="text-xs font-semibold text-ink">{s.name}</p>
            </div>
            <p className={`font-mono text-xs font-semibold ${s.color}`}>{s.start} → {s.end}</p>
            <p className="text-xs text-ink-2 mt-1">{s.employees} staff rostered</p>
          </div>
        ))}
      </div>

      <div className="surface overflow-hidden">
        <div className="p-4 border-b border-line">
          <h4 className="text-sm font-semibold text-ink">Sample Roster Distribution — Sep 20–26</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-well">
                <th className="table-header">Employee</th>
                <th className="table-header">Dept</th>
                {days.map(d => <th key={d} className="table-header text-center">{d}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {roster.map((r, i) => (
                <tr key={i} className="table-row">
                  <td className="table-cell font-semibold text-ink text-xs">{r.emp}</td>
                  <td className="table-cell text-xs text-ink-2">{r.dept}</td>
                  {['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'].map(d => (
                    <td key={d} className="table-cell text-center">
                      <span className={`inline-block font-mono text-2xs font-semibold px-2 py-0.5 rounded ${shiftColors[r[d]]}`}>
                        {r[d]}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const PAGE_TABS = ['Hospital Analytics', 'Payroll', 'Shifts'];

export default function Analytics() {
  const [activeTab, setActiveTab] = useState('Hospital Analytics');

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="Operational Analytics & Statistical Reports"
        breadcrumbs={[
          { label: 'Workforce', path: '/employees' },
          { label: 'Analytics' }
        ]}
      />

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-well-2 p-1.5 w-fit">
        {PAGE_TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition ${
              activeTab === tab
                ? 'bg-raised text-accent-ink'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Hospital Analytics' && <HospitalAnalytics />}
      {activeTab === 'Payroll' && <PayrollPage />}
      {activeTab === 'Shifts' && <ShiftsPage />}
    </div>
  );
}
