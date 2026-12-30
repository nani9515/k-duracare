import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Sparkles, User, Calendar, Clock, Wallet, Activity,
  Briefcase, TrendingUp, AlertCircle, Phone, Mail, MapPin, CheckCircle, Sliders
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { employees } from '../data/employees';
import { getAllEmployees } from '../services/employeeService';
import { generateEmployeeSummary } from '../services/aiService';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

const TABS = ['Profile', 'Attendance', 'Leave', 'Shift', 'Payroll', 'AI Insights'];

const attendanceMonthData = [
  { week: 'W1', present: 6, absent: 0, leave: 0 },
  { week: 'W2', present: 5, absent: 1, leave: 0 },
  { week: 'W3', present: 6, absent: 0, leave: 0 },
  { week: 'W4', present: 5, absent: 0, leave: 1 },
];

const shiftData = [
  { name: 'Morning', value: 12, color: '#f59e0b' },
  { name: 'Evening', value: 5, color: '#0ea5e9' },
  { name: 'Night', value: 3, color: '#8b5cf6' },
];

const operationalEvents = [
  { time: '07:02', zone: 'Staff Entrance', event: 'Zone Entry', cam: 'CAM-STAFF-01' },
  { time: '07:08', zone: 'ICU Entrance', event: 'Zone Entry', cam: 'CAM-ICU-01' },
  { time: '08:42', zone: 'Nurse Station', event: 'Zone Entry', cam: 'CAM-NK-01' },
  { time: '10:12', zone: 'ICU Staff Area', event: 'Prolonged Presence', cam: 'CAM-ICU-02' },
  { time: '12:03', zone: 'Staff Area', event: 'Zone Entry', cam: 'CAM-ICU-02' },
  { time: '14:04', zone: 'Exit', event: 'Zone Exit', cam: 'CAM-STAFF-01' },
];

export default function Employee360() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { config } = useHospitalConfig();
  const [activeTab, setActiveTab] = useState('Profile');
  const [aiSummary, setAiSummary] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const employee = getAllEmployees().find(e => e.id === id) || employees.find(e => e.id === id) || employees[0];

  useEffect(() => {
    if (activeTab === 'AI Insights' && !aiSummary) {
      setAiLoading(true);
      generateEmployeeSummary(employee).then(s => {
        setAiSummary(s);
        setAiLoading(false);
      });
    }
  }, [activeTab, employee, aiSummary]);

  const gross = employee.basic + employee.hra + employee.allowance;
  const pf = Math.round(employee.basic * 0.075);
  const esi = employee.basic <= 21000 ? Math.round(gross * 0.02) : 0;
  const net = gross - pf - esi - 200;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Employee 360°"
          breadcrumbs={[
            { label: 'Workforce', path: '/employees' },
            { label: employee.name }
          ]}
        />
        <Button
          variant="outline"
          size="sm"
          startIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate('/employees')}
        >
          Back to Directory
        </Button>
      </div>

      {/* Hero Profile Overview Card */}
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-accent text-2xl font-bold text-on-accent shadow-theme-xs">
              {employee.name.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-ink sm:text-2xl">
                  {employee.name}
                </h1>
                <Badge variant="light" color="primary" size="sm" startIcon={<Sparkles className="w-3 h-3" />}>
                  AI Monitored
                </Badge>
              </div>
              <p className="mt-1 text-sm text-ink-2">
                <span className="font-mono text-ink-2 font-semibold">{employee.id}</span> · {employee.designation} · {employee.department}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="light" color={employee.status === 'Active' ? 'success' : 'warning'}>
                  {employee.status}
                </Badge>
                <Badge variant="light" color="light">
                  {employee.employmentType}
                </Badge>
                <Badge
                  variant="light"
                  color={
                    employee.shift === 'Morning' ? 'warning' :
                    employee.shift === 'Evening' ? 'info' :
                    employee.shift === 'Night' ? 'purple' : 'success'
                  }
                >
                  {employee.shift} Shift
                </Badge>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
            <div className="rounded-xl border border-line bg-well p-3.5 text-center">
              <p className="text-xl font-bold text-ok-ink font-mono">
                {employee.attendancePercent}%
              </p>
              <p className="mt-0.5 text-xs font-medium text-ink-2">Attendance</p>
            </div>
            <div className="rounded-xl border border-line bg-well p-3.5 text-center">
              <p className="text-xl font-bold text-accent-ink font-mono">
                {12 - (employee.leaveUsed || 0)}d
              </p>
              <p className="mt-0.5 text-xs font-medium text-ink-2">Leaves Left</p>
            </div>
            <div className="rounded-xl border border-line bg-well p-3.5 text-center">
              <p className="text-xl font-bold text-warn-ink font-mono">
                {employee.overtimeHours}h
              </p>
              <p className="mt-0.5 text-xs font-medium text-ink-2">Overtime</p>
            </div>
            <div className="rounded-xl border border-line bg-well p-3.5 text-center">
              <p className="text-xl font-bold text-crit-ink font-mono">
                {employee.lateCount}
              </p>
              <p className="mt-0.5 text-xs font-medium text-ink-2">Late Incidents</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-well-2 p-1.5 w-fit">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === tab
                ? 'bg-surface text-accent-ink shadow-xs'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            {tab === 'AI Insights' && <Sparkles className="w-3.5 h-3.5 text-accent-ink" />}
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'Profile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Personal Information */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <div className="flex items-center gap-2.5 pb-4 border-b border-line">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
                <User className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-ink">Personal Information</h2>
            </div>
            <div className="mt-4 divide-y divide-line">
              {[
                { label: 'Full Legal Name', value: employee.name },
                { label: 'Blood Group', value: employee.bloodGroup },
                { label: 'Gender', value: employee.gender },
                { label: 'Phone Contact', value: employee.phone },
                { label: 'Official Email', value: employee.email },
                { label: 'Residential Address', value: employee.address },
                { label: 'Emergency Contact', value: employee.emergencyContact },
              ].map(f => (
                <div key={f.label} className="flex items-center justify-between py-3 text-xs sm:text-sm">
                  <span className="text-ink-2">{f.label}</span>
                  <span className="font-medium text-ink text-right max-w-[65%]">{f.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Employment Information */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <div className="flex items-center gap-2.5 pb-4 border-b border-line">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
                <Briefcase className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-ink">Hospital Placement & Roster</h2>
            </div>
            <div className="mt-4 divide-y divide-line">
              {[
                { label: 'Staff ID', value: employee.id, mono: true },
                { label: 'Assigned Department', value: employee.department },
                { label: 'Clinical Role', value: employee.designation },
                { label: 'Employment Status', value: employee.employmentType },
                { label: 'Date of Joining', value: employee.joiningDate },
                { label: 'Current Roster Shift', value: `${employee.shift} (${employee.shiftCode})` },
                { label: 'Provident Fund (PF)', value: employee.pfNumber, mono: true },
                { label: 'ESI Insurance No.', value: employee.esiNumber, mono: true },
              ].map(f => (
                <div key={f.label} className="flex items-center justify-between py-3 text-xs sm:text-sm">
                  <span className="text-ink-2">{f.label}</span>
                  <span className={`font-medium text-ink text-right ${f.mono ? 'font-mono' : ''}`}>
                    {f.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Hospital Custom Fields Card */}
          {(() => {
            const applicableCustomFields = (config?.customFields || []).filter(
              (f) =>
                f.active &&
                (f.appliesToCategories?.includes('ALL') ||
                  f.appliesToCategories?.includes(employee.category))
            );

            if (applicableCustomFields.length === 0) return null;

            return (
              <div className="lg:col-span-2 rounded-2xl border border-line bg-surface p-6 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
                      <Sliders className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-ink">
                        Hospital Custom Attributes & Operational Credentials
                      </h2>
                      <p className="text-xs text-ink-2">
                        Dynamic specifications configured for {employee.category || 'Hospital Staff'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-well text-accent-ink">
                    {applicableCustomFields.length} Attributes
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {applicableCustomFields.map((field) => {
                    const rawVal =
                      employee.customFieldValues?.[field.key] !== undefined
                        ? employee.customFieldValues[field.key]
                        : employee[field.key] ?? field.defaultValue;

                    let displayVal = rawVal;
                    if (typeof rawVal === 'boolean') {
                      displayVal = rawVal ? 'Yes (Verified)' : 'No';
                    } else if (rawVal === undefined || rawVal === null || rawVal === '') {
                      displayVal = 'Not Recorded';
                    }

                    return (
                      <div
                        key={field.id}
                        className="p-3.5 rounded-xl bg-well border border-line text-xs space-y-1"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-3 block truncate">
                          {field.label}
                        </span>
                        <p className="font-bold text-ink truncate">
                          {String(displayVal)}
                        </p>
                        {field.helperText && (
                          <p className="text-[10px] text-ink-3 italic truncate">
                            {field.helperText}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {activeTab === 'Attendance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Summary & Recharts */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <div className="mb-4">
              <h2 className="text-base font-bold text-ink">September 2026 — Attendance Summary</h2>
              <p className="text-xs text-ink-2">Weekly breakdown of presence, leave, and absence</p>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-6">
              {[
                { label: 'Present', value: employee.present, color: 'text-ok-ink' },
                { label: 'Absent', value: employee.absent, color: 'text-crit-ink' },
                { label: 'Leave', value: employee.leaveUsed, color: 'text-warn-ink' },
                { label: 'Late', value: employee.lateCount, color: 'text-warn-ink' },
                { label: 'Weekly Off', value: 4, color: 'text-ink-2' },
                { label: 'Holiday', value: 2, color: 'text-accent-ink' },
              ].map(m => (
                <div key={m.label} className="rounded-xl border border-line bg-well p-3 text-center">
                  <p className={`text-lg font-bold font-mono ${m.color}`}>{m.value}</p>
                  <p className="text-xs text-ink-2 mt-0.5">{m.label}</p>
                </div>
              ))}
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attendanceMonthData}>
                  <XAxis dataKey="week" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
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
                  <Bar dataKey="present" fill="#10b981" radius={[4, 4, 0, 0]} name="Present" />
                  <Bar dataKey="absent" fill="#ef4444" radius={[4, 4, 0, 0]} name="Absent" />
                  <Bar dataKey="leave" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Leave" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Attendance Log Table */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink mb-4">Detailed Shift Activity Log</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {Array.from({ length: 20 }, (_, i) => {
                const day = i + 1;
                const date = new Date(2026, 8, day);
                const isWeekend = date.getDay() === 0;
                const status = isWeekend ? 'Weekly Off' : (day === 14 ? 'Holiday' : (day === 2 || day === 19 ? 'Leave' : (day === 8 ? 'Late' : 'Present')));
                const checkIn = status === 'Present' ? '07:04' : status === 'Late' ? '07:42' : null;
                const checkOut = checkIn ? '14:08' : null;
                return (
                  <div key={day} className="flex items-center justify-between py-2 border-b border-line text-xs">
                    <span className="font-mono text-ink-2 w-16">Sep {String(day).padStart(2, '0')}</span>
                    <Badge
                      variant="light"
                      color={
                        status === 'Present' ? 'success' :
                        status === 'Late' ? 'warning' :
                        status === 'Leave' ? 'purple' :
                        status === 'Holiday' ? 'info' : 'light'
                      }
                      size="sm"
                    >
                      {status}
                    </Badge>
                    <span className="font-mono text-ink-2">
                      {checkIn ? `${checkIn} → ${checkOut}` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Leave' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Balances */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink mb-4">Annual Leave Quota Balance</h2>
            <div className="space-y-4">
              {[
                { type: 'Casual Leave (CL)', used: employee.leaveUsed, total: 12, color: 'bg-accent' },
                { type: 'Sick Leave (SL)', used: 2, total: 12, color: 'bg-crit' },
                { type: 'Earned Leave (EL)', used: 5, total: 15, color: 'bg-ok' },
                { type: 'Emergency / Duty Leave', used: 0, total: 3, color: 'bg-warn' },
              ].map(l => (
                <div key={l.type} className="rounded-xl border border-line bg-well p-3.5">
                  <div className="flex justify-between text-xs font-semibold mb-2">
                    <span className="text-ink-2">{l.type}</span>
                    <span className="font-mono text-ink-2">
                      {l.used} used / {l.total - l.used} available
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-well-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${l.color}`}
                      style={{ width: `${(l.used / l.total) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* History */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink mb-4">Leave Application Audit Trail</h2>
            <div className="divide-y divide-line">
              {[
                { date: '20 Sep', type: 'Casual Leave', status: 'Approved', days: 1 },
                { date: '02 Sep', type: 'Sick Leave', status: 'Approved', days: 2 },
                { date: '10 Aug', type: 'Casual Leave', status: 'Rejected', days: 2 },
                { date: '15 Jul', type: 'Earned Leave', status: 'Approved', days: 3 },
              ].map((l, i) => (
                <div key={i} className="flex items-center justify-between py-3 text-xs sm:text-sm">
                  <span className="font-mono text-ink-2">{l.date}</span>
                  <span className="font-medium text-ink">{l.type}</span>
                  <span className="font-mono text-ink-2">{l.days} day(s)</span>
                  <Badge variant="light" color={l.status === 'Approved' ? 'success' : 'error'} size="sm">
                    {l.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Shift' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Shift Distribution */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink mb-4">Shift Distribution — September</h2>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={shiftData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    dataKey="value"
                    paddingAngle={4}
                  >
                    {shiftData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1f2937',
                      border: '1px solid #374151',
                      borderRadius: '0.75rem',
                      color: '#f9fafb',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex gap-4 justify-center mt-3">
              {shiftData.map(s => (
                <div key={s.name} className="flex items-center gap-1.5 text-xs text-ink-2 font-medium">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                  {s.name}: <span className="font-mono font-bold text-ink">{s.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Shifts */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink mb-4">Assigned Shift Schedule</h2>
            <div className="divide-y divide-line">
              {[14, 15, 16, 17, 18, 19, 20].map(d => {
                const shift = d <= 17 ? 'Morning' : d === 18 ? 'Evening' : d === 19 ? 'Night' : 'Morning';
                const time = shift === 'Morning' ? '07:00–14:00' : shift === 'Evening' ? '13:00–20:00' : '19:00–08:00';
                return (
                  <div key={d} className="flex items-center justify-between py-2.5 text-xs sm:text-sm">
                    <span className="font-mono text-ink-2">Sep {d}</span>
                    <Badge
                      variant="light"
                      color={shift === 'Morning' ? 'warning' : shift === 'Evening' ? 'info' : 'purple'}
                      size="sm"
                    >
                      {shift}
                    </Badge>
                    <span className="font-mono text-ink-2">{time}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Payroll' && (
        <div className="max-w-2xl rounded-2xl border border-line bg-surface p-6 shadow-xs">
          <div className="mb-5 pb-4 border-b border-line">
            <h2 className="text-lg font-bold text-ink">September 2026 Payroll Statement</h2>
            <p className="text-xs text-ink-2">Calculated payslip conforming to Indian statutory deductions</p>
          </div>

          <div className="space-y-4">
            {/* Earnings */}
            <div className="rounded-xl border border-line bg-well p-4">
              <p className="text-xs font-bold text-ok-ink uppercase tracking-wider mb-3">Gross Earnings</p>
              {[
                ['Basic Salary', employee.basic],
                ['House Rent Allowance (HRA)', employee.hra],
                ['Special Allowance', employee.allowance],
                ['Overtime Pay', Math.round(employee.overtimeHours * 200)],
              ].map(([label, amount]) => (
                <div key={label} className="flex justify-between py-1.5 text-xs sm:text-sm border-b border-line">
                  <span className="text-ink-2">{label}</span>
                  <span className="font-mono font-medium text-ink">₹{amount.toLocaleString('en-IN')}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2.5 text-sm font-bold">
                <span className="text-ink">Gross Total</span>
                <span className="font-mono text-ok-ink">
                  ₹{(gross + Math.round(employee.overtimeHours * 200)).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Deductions */}
            <div className="rounded-xl border border-line bg-well p-4">
              <p className="text-xs font-bold text-crit-ink uppercase tracking-wider mb-3">Statutory Deductions</p>
              {[
                ['Employee PF Contribution', pf],
                ['ESI Medical Contribution', esi],
                ['Professional Tax', 200],
              ].map(([label, amount]) => (
                <div key={label} className="flex justify-between py-1.5 text-xs sm:text-sm border-b border-line">
                  <span className="text-ink-2">{label}</span>
                  <span className="font-mono font-medium text-crit-ink">- ₹{amount.toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>

            {/* Net Total */}
            <div className="rounded-xl border border-line bg-accent-soft p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-accent-ink uppercase">Net Disbursable Salary</p>
                <p className="text-xs text-ink-2">Direct NEFT to registered account</p>
              </div>
              <p className="text-2xl font-bold font-mono text-accent-ink">
                ₹{(net + Math.round(employee.overtimeHours * 200)).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'AI Insights' && (
        <div className="space-y-6">
          {/* AI Workforce Summary */}
          <div className="rounded-2xl border border-line bg-accent-soft p-6 shadow-xs">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-on-accent shadow-theme-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-ink">AI Workforce Summary & Recommendations</h3>
                <p className="text-xs text-accent-ink">Gemini Telemetry Synthesis · September 2026</p>
              </div>
            </div>

            {aiLoading ? (
              <div className="flex items-center gap-3 py-6 text-sm text-ink-2">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                Synthesizing multi-modal telemetry and roster records...
              </div>
            ) : (
              <div className="space-y-2 text-sm text-ink-2 leading-relaxed">
                {aiSummary.split('\n').map((line, i) => {
                  const parts = line.split(/(\*\*.*?\*\*)/g);
                  return (
                    <p key={i}>
                      {parts.map((part, j) =>
                        part.startsWith('**') && part.endsWith('**') ? (
                          <strong key={j} className="font-semibold text-ink">
                            {part.replace(/\*\*/g, '')}
                          </strong>
                        ) : (
                          part
                        )
                      )}
                    </p>
                  );
                })}
              </div>
            )}
          </div>

          {/* Workplace Events */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-4">
              <Activity className="w-5 h-5 text-accent-ink" />
              <h3 className="text-base font-bold text-ink">Workplace Telemetry Events — Sep 20</h3>
              <span className="text-xs text-ink-2 ml-auto hidden sm:inline">
                AI observed · Supervisor review required
              </span>
            </div>
            <div className="divide-y divide-line">
              {operationalEvents.map((ev, i) => (
                <div key={i} className="flex items-center gap-4 py-3 text-xs sm:text-sm">
                  <span className="font-mono text-ink-2 w-14">{ev.time}</span>
                  <div className="h-2 w-2 rounded-full bg-accent flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-ink">{ev.zone}</p>
                    <p className="text-xs text-ink-2 font-mono">{ev.event} · {ev.cam}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-2 italic">
              Hospital compliance notice: Telemetry is advisory and not utilized for unconfirmed punitive measures.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
