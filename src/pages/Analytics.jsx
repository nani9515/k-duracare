import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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

const COLORS = ['#14313A', '#10B981', '#4E686B', '#B7DAD7', '#F59E0B', '#8B5CF6'];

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
          { label: 'Overtime (Sep)', value: '1,420h', icon: Clock, color: 'text-accent-ink' },
        ].map(m => (
          <div key={m.label} className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-ink-2 uppercase tracking-wider">{m.label}</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-well text-accent-ink">
                <m.icon className="w-4 h-4" />
              </div>
            </div>
            <p className={`text-2xl sm:text-3xl font-bold font-mono ${m.color}`}>{m.value}</p>
          </div>
        ))}
      </div>

      {/* Primary Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
          <h3 className="text-base font-bold text-ink mb-1">Monthly Payroll Trend</h3>
          <p className="text-xs text-ink-2 mb-4">Gross vs Net salary expenditure (in ₹ Lakhs)</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyPayrollTrend}>
                <defs>
                  <linearGradient id="grossGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14313A" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#14313A" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#97ABAE" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#97ABAE" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₹${(v / 100000).toFixed(0)}L`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14313A',
                    border: 'none',
                    borderRadius: '0.75rem',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                  formatter={v => [`₹${(v / 100000).toFixed(1)}L`]}
                />
                <Area type="monotone" dataKey="gross" stroke="#14313A" strokeWidth={2} fill="url(#grossGrad)" name="Gross" />
                <Area type="monotone" dataKey="net" stroke="#10b981" strokeWidth={2} fill="url(#netGrad)" name="Net" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
          <h3 className="text-base font-bold text-ink mb-1">7-Day Attendance Trajectory</h3>
          <p className="text-xs text-ink-2 mb-4">Overall hospital presence rate (%)</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceTrend7}>
                <XAxis dataKey="day" stroke="#97ABAE" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#97ABAE" fontSize={11} tickLine={false} axisLine={false} domain={[70, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14313A',
                    border: 'none',
                    borderRadius: '0.75rem',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                  formatter={v => [`${v}%`, 'Attendance Rate']}
                />
                <Bar dataKey="rate" fill="#14313A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function PayrollPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-line bg-surface shadow-theme-xs overflow-hidden">
        <div className="p-4 border-b border-line">
          <h3 className="text-base font-bold text-ink">Hospital Payroll Ledger</h3>
          <p className="text-xs text-ink-2">Monthly breakdown for September 2026</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-well text-ink-2 uppercase font-semibold text-xs tracking-wider">
                <th className="py-3 px-4 text-left">Hospital Personnel</th>
                <th className="py-3 px-3 text-left">Department</th>
                <th className="py-3 px-3 text-right">Basic</th>
                <th className="py-3 px-3 text-right">Gross</th>
                <th className="py-3 px-3 text-right">Deductions</th>
                <th className="py-3 px-3 text-right">Net Pay</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payrollRecords.map(r => (
                <tr key={r.empId} className="hover:bg-well transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-ink text-xs">{r.name}</p>
                    <p className="text-[10px] text-ink-2 font-mono">{r.empId}</p>
                  </td>
                  <td className="py-3 px-3 text-xs text-accent-ink font-medium">{r.dept}</td>
                  <td className="py-3 px-3 text-right font-mono text-xs text-accent-ink">
                    ₹{r.basic.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-warn-ink">
                    ₹{r.gross.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs text-crit-ink">
                    -₹{(r.pf + r.esi + r.pt + r.lop).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs font-bold text-ok-ink">
                    ₹{r.netPay.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <Badge color={r.status === 'Calculated' ? 'info' : 'warning'} size="sm">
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
    { code: 'SHIFT-C', name: 'Night Shift', start: '19:00', end: '08:00+1', duration: '13h', employees: 86, color: 'text-accent-ink', bar: 'bg-accent' },
    { code: 'GENERAL', name: 'General Shift', start: '09:00', end: '17:30', duration: '8.5h', employees: 30, color: 'text-ok-ink', bar: 'bg-ok' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shifts.map(s => (
          <div key={s.code} className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2.5 h-2.5 rounded-full ${s.bar}`} />
              <p className="text-xs font-bold text-ink">{s.name}</p>
            </div>
            <p className={`font-mono text-xs font-semibold ${s.color}`}>{s.start} → {s.end}</p>
            <p className="text-xs text-ink-2 mt-1">{s.employees} staff rostered</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const PAGE_TABS = ['Hospital Analytics', 'Payroll', 'Shifts'];

export default function Analytics() {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.includes('/departments') || location.pathname.includes('/attendance')) return 'Shifts';
    if (location.pathname.includes('/employee360') || location.pathname.includes('/leave')) return 'Payroll';
    return 'Hospital Analytics';
  });

  useEffect(() => {
    if (location.pathname.includes('/departments') || location.pathname.includes('/attendance')) setActiveTab('Shifts');
    else if (location.pathname.includes('/employee360') || location.pathname.includes('/leave')) setActiveTab('Payroll');
    else if (location.pathname.includes('/hospital') || location.pathname === '/analytics') setActiveTab('Hospital Analytics');
  }, [location.pathname]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'Hospital Analytics') navigate('/analytics/hospital');
    else if (tab === 'Payroll') navigate('/analytics/leave');
    else if (tab === 'Shifts') navigate('/analytics/departments');
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="Operational Analytics & Hospital Intelligence"
        items={[
          { label: 'Intelligence', path: '/analytics' },
          { label: 'Analytics' }
        ]}
      />

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {PAGE_TABS.map(tab => (
          <button
            key={tab}
            onClick={() => handleTabChange(tab)}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === tab
                ? 'bg-accent text-on-accent shadow-theme-xs'
                : 'text-ink-2 hover:text-ink hover:bg-well'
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
