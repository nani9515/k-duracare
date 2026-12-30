import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, Users, Download, Sparkles, CheckCircle, AlertTriangle, Eye, Printer, X, Cpu } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { employees } from '../data/employees';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import { useRouteTab } from '../components/ui/extras';
import { useAuth } from '../context/AuthContext';

const SALARY_STRUCTURES = [
  { grade: 'Senior Doctor / Consultant', basic: 85000, hra: 25500, da: 8500, allowances: 12000, gross: 131000, pf: 10200, esi: 0, net: 120800, staff: 6 },
  { grade: 'Junior Doctor / MO', basic: 55000, hra: 16500, da: 5500, allowances: 8000, gross: 85000, pf: 6600, esi: 0, net: 78400, staff: 8 },
  { grade: 'Senior Nurse / Matron', basic: 32000, hra: 9600, da: 3200, allowances: 5000, gross: 49800, pf: 3840, esi: 0, net: 45960, staff: 14 },
  { grade: 'Staff Nurse', basic: 22000, hra: 6600, da: 2200, allowances: 3500, gross: 34300, pf: 2640, esi: 693, net: 30967, staff: 32 },
  { grade: 'Lab Technician', basic: 18000, hra: 5400, da: 1800, allowances: 2500, gross: 27700, pf: 2160, esi: 567, net: 24973, staff: 8 },
  { grade: 'Receptionist / Admin', basic: 15000, hra: 4500, da: 1500, allowances: 2000, gross: 23000, pf: 1800, esi: 473, net: 20727, staff: 12 },
  { grade: 'Security Staff', basic: 12000, hra: 3600, da: 1200, allowances: 1500, gross: 18300, pf: 1440, esi: 378, net: 16482, staff: 10 },
  { grade: 'Housekeeping Services', basic: 9500, hra: 2850, da: 950, allowances: 1000, gross: 14300, pf: 1140, esi: 297, net: 12863, staff: 20 },
];

const PAYROLL_MONTHS = ['Aug 2026', 'Jul 2026', 'Jun 2026', 'May 2026', 'Apr 2026'];

const TREND_DATA = [
  { month: 'Apr', gross: 38.2, net: 34.1 },
  { month: 'May', gross: 38.8, net: 34.5 },
  { month: 'Jun', gross: 39.1, net: 34.9 },
  { month: 'Jul', gross: 39.4, net: 35.1 },
  { month: 'Aug', gross: 39.8, net: 35.5 },
  { month: 'Sep', gross: 40.2, net: 35.9 },
];

function PayslipModal({ emp, onClose }) {
  const struct = emp?.struct || SALARY_STRUCTURES[2];
  const handlePrint = () => {
    toast.success('Payslip queued for printing');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs" onClick={onClose}>
      <div className="w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-theme-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">Confidential Payslip</h3>
            <p className="text-xs text-ink-2 font-mono">Kanaka Durga Hospital • Month: September 2026</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" startIcon={<Printer className="w-4 h-4" />} onClick={handlePrint}>
              Print Slip
            </Button>
            <button onClick={onClose} className="text-ink-3 hover:text-ink-2 p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Employee Summary Card */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-line bg-well p-3 text-xs">
          <div>
            <span className="text-ink-2 block text-[10px] uppercase font-semibold">Employee</span>
            <p className="font-semibold text-ink">{emp?.name || 'Dr. Ravi Shankar'}</p>
          </div>
          <div>
            <span className="text-ink-2 block text-[10px] uppercase font-semibold">Staff ID</span>
            <p className="font-mono text-accent-ink font-semibold">{emp?.id || 'KD-EMP-0001'}</p>
          </div>
          <div>
            <span className="text-ink-2 block text-[10px] uppercase font-semibold">Department</span>
            <p className="text-accent-ink font-medium">{emp?.department || 'ICU'}</p>
          </div>
          <div>
            <span className="text-ink-2 block text-[10px] uppercase font-semibold">Designation</span>
            <p className="text-accent-ink font-medium">{emp?.designation || 'Senior Doctor'}</p>
          </div>
        </div>

        {/* Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <div className="rounded-xl border border-line p-3.5 bg-well">
            <p className="text-xs font-bold text-ok-ink uppercase tracking-wider mb-2.5">
              Gross Earnings
            </p>
            <div className="space-y-2 text-xs">
              {[
                { label: 'Basic Salary', amt: struct.basic },
                { label: 'House Rent Allowance (HRA)', amt: struct.hra },
                { label: 'Dearness Allowance (DA)', amt: struct.da },
                { label: 'Special Medical Allowance', amt: struct.allowances },
              ].map(({ label, amt }) => (
                <div key={label} className="flex justify-between py-1 border-b border-line">
                  <span className="text-ink-2">{label}</span>
                  <span className="font-mono font-medium text-ink">₹{amt.toLocaleString('en-IN')}</span>
                </div>
              ))}
              <div className="flex justify-between pt-1.5 font-bold">
                <span className="text-ink">Gross Amount</span>
                <span className="font-mono text-ok-ink">₹{struct.gross.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line p-3.5 bg-well">
            <p className="text-xs font-bold text-crit-ink uppercase tracking-wider mb-2.5">
              Statutory Deductions
            </p>
            <div className="space-y-2 text-xs">
              {[
                { label: 'Provident Fund (PF)', amt: struct.pf },
                { label: 'ESI Medical Insurance', amt: struct.esi },
                { label: 'Professional Tax', amt: 200 },
              ].map(({ label, amt }) => (
                <div key={label} className="flex justify-between py-1 border-b border-line">
                  <span className="text-ink-2">{label}</span>
                  <span className="font-mono font-medium text-crit-ink">- ₹{amt.toLocaleString('en-IN')}</span>
                </div>
              ))}
              <div className="flex justify-between pt-1.5 font-bold">
                <span className="text-ink">Total Deductions</span>
                <span className="font-mono text-crit-ink">₹{(struct.pf + struct.esi + 200).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Net Pay Callout */}
        <div className="mt-4 rounded-xl border border-line bg-well p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-accent-ink uppercase">Net Salary Take-Home</p>
            <p className="text-[11px] text-ink-2">Disbursed to Bank Account ending 8912</p>
          </div>
          <p className="font-mono text-2xl font-bold text-accent-ink">
            ₹{struct.net.toLocaleString('en-IN')}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Payroll() {
  const navigate = useNavigate();
  const { canProcessPayroll, hasPermission } = useAuth();
  const [activeTab, setActiveTab]         = useRouteTab({ structure: '/payroll/structure', process: '/payroll/process', payslips: '/payroll/payslips', trends: '/payroll/reports' });
  const [selectedMonth, setSelectedMonth] = useState('September 2026');
  const [processing, setProcessing]       = useState(false);
  const [processed, setProcessed]         = useState(false);
  const [selectedEmp, setSelectedEmp]     = useState(null);
  const [showPayslip, setShowPayslip]     = useState(false);

  const totalGross = SALARY_STRUCTURES.reduce((s, r) => s + r.gross * r.staff, 0);
  const totalNet   = SALARY_STRUCTURES.reduce((s, r) => s + r.net * r.staff, 0);
  const totalStaff = SALARY_STRUCTURES.reduce((s, r) => s + r.staff, 0);

  const handleProcess = async () => {
    setProcessing(true);
    await new Promise(r => setTimeout(r, 1400));
    setProcessing(false);
    setProcessed(true);
    toast.success(`${selectedMonth} payroll processed & queued for NEFT transfer!`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Payroll & Compensation Accounting"
          items={[{ label: 'Finance & Workforce', path: '/payroll' }, { label: 'Payroll' }]}
        />
        <div className="flex items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={e => { setSelectedMonth(e.target.value); setProcessed(false); }}
            className="tail-input text-xs w-auto border-line"
          >
            <option value="September 2026">September 2026</option>
            {PAYROLL_MONTHS.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          {hasPermission('frs_device_attendance') && (
            <Button
              variant="teal"
              size="sm"
              startIcon={<Cpu className="w-4 h-4" />}
              onClick={() => navigate('/attendance/frs-device')}
            >
              FRS Device Attendance
            </Button>
          )}
          <Button variant="outline" size="sm" startIcon={<Download className="w-4 h-4" />}>
            Export Reports
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Gross Payroll', value: `₹${(totalGross / 100000).toFixed(1)}L`, color: 'text-accent-ink' },
          { label: 'Net Disbursement', value: `₹${(totalNet / 100000).toFixed(1)}L`, color: 'text-ok-ink' },
          { label: 'Statutory Deductions', value: `₹${((totalGross - totalNet) / 100000).toFixed(1)}L`, color: 'text-crit-ink' },
          { label: 'Active Roster Staff', value: totalStaff, color: 'text-accent-ink' },
        ].map(item => (
          <div key={item.label} className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
            <p className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider mb-1">
              {item.label}
            </p>
            <p className={`text-2xl sm:text-3xl font-bold font-mono tracking-tight ${item.color}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {[
          { id: 'structure', label: 'Salary Structure' },
          { id: 'process', label: 'Batch Processing' },
          { id: 'payslips', label: 'Employee Payslips' },
          { id: 'trends', label: 'Historical Trends' },
        ].map(tab => (
          <button
            key={tab.id}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-accent text-on-accent shadow-theme-xs'
                : 'text-ink-2 hover:text-ink hover:bg-well'
            }`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SALARY STRUCTURE */}
      {activeTab === 'structure' && (
        <div className="rounded-2xl border border-line bg-surface shadow-theme-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-well text-ink-2 uppercase font-semibold text-xs tracking-wider">
                  {['Grade / Designation', 'Staff', 'Basic', 'HRA', 'DA', 'Allowances', 'Gross', 'PF', 'ESI', 'Net Pay'].map(h => (
                    <th key={h} className={`py-3 px-3 ${h === 'Grade / Designation' ? 'text-left' : 'text-right'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {SALARY_STRUCTURES.map(s => (
                  <tr key={s.grade} className="hover:bg-well transition-colors">
                    <td className="py-3 px-3 font-semibold text-ink text-xs">{s.grade}</td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-accent-ink">{s.staff}</td>
                    {[s.basic, s.hra, s.da, s.allowances, s.gross, s.pf, s.esi, s.net].map((val, i) => (
                      <td key={i} className="py-3 px-3 text-right font-mono text-xs">
                        <span className={
                          i === 7 ? 'font-bold text-ok-ink' :
                          i >= 5 ? 'text-crit-ink' :
                          i === 4 ? 'font-semibold text-warn-ink' :
                          'text-accent-ink'
                        }>
                          {val > 0 ? `₹${val.toLocaleString('en-IN')}` : '—'}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-well font-bold">
                  <td className="py-3 px-3 text-ink">Hospital Total</td>
                  <td className="py-3 px-3 text-right font-mono text-accent-ink">{totalStaff}</td>
                  <td colSpan={4} className="py-3 px-3" />
                  <td className="py-3 px-3 text-right font-mono text-warn-ink font-bold">
                    ₹{(totalGross / 100000).toFixed(2)}L
                  </td>
                  <td colSpan={2} className="py-3 px-3" />
                  <td className="py-3 px-3 text-right font-mono text-ok-ink font-bold">
                    ₹{(totalNet / 100000).toFixed(2)}L
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* PROCESS PAYROLL */}
      {activeTab === 'process' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
            <h3 className="text-base font-bold text-ink mb-2">Process {selectedMonth} Payroll</h3>
            <p className="text-xs text-ink-2 mb-6">Comprehensive automated validation checks</p>

            <div className="space-y-3 mb-6">
              {[
                { label: 'Biometric muster & attendance locked', done: true },
                { label: 'Leave deductions & loss of pay (LOP) computed', done: true },
                { label: 'Overtime & emergency OT verified by supervisors', done: true },
                { label: 'Statutory compliance (PF & ESI) verified against salary caps', done: true },
                { label: 'AI salary anomaly scan executed', done: !processed, ai: true },
                { label: 'Bank disbursement NEFT batch ready', done: processed },
              ].map((item, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-xs transition-all ${
                    item.done
                      ? 'border-ok/35 bg-ok-soft text-ok-ink'
                      : 'border-line bg-well text-ink-2'
                  }`}
                >
                  <CheckCircle className={`w-4 h-4 flex-shrink-0 ${item.done ? 'text-ok-ink' : 'text-ink-2'}`} />
                  <span className="font-medium flex-1">{item.label}</span>
                  {item.ai && <Sparkles className="w-3.5 h-3.5 text-accent-ink" />}
                </div>
              ))}
            </div>

            {canProcessPayroll() ? (
              <Button
                variant={processed ? "success" : "primary"}
                className="w-full justify-center py-3"
                disabled={processing || processed}
                onClick={handleProcess}
              >
                {processing ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-transparent" />
                    Processing Roster Deductions...
                  </span>
                ) : processed ? (
                  <span className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Payroll Finalized for {selectedMonth}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Wallet className="w-4 h-4" />
                    Execute {selectedMonth} Payroll Batch
                  </span>
                )}
              </Button>
            ) : (
              <div className="rounded-xl border border-warn/35 bg-warn-soft p-3 text-xs text-warn-ink text-center font-medium">
                🔒 Payroll Execution Restricted — Finance Clearance Required
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-accent-ink" />
              <h3 className="text-base font-bold text-ink">AI Payroll Anomaly Warnings</h3>
            </div>
            <div className="space-y-3">
              {[
                { type: 'Overtime Spike', emp: 'Nurse Kavitha Nair • ICU', detail: 'OT hours 340% above baseline this month', color: 'error', sev: 'Requires Review' },
                { type: 'Duplicate Disbursement', emp: 'KD-EMP-0034 • Admin', detail: 'Two salary disbursement requests detected for same period', color: 'error', sev: 'Disbursement Blocked' },
                { type: 'Grade Mismatch', emp: 'Kumar Swamy • ICU', detail: 'Salary grade does not match verified designation in HRMS', color: 'warning', sev: 'Audit Warning' },
              ].map((anomaly, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-line bg-well p-4"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-ink">{anomaly.type}</span>
                    <Badge color={anomaly.color} size="sm">{anomaly.sev}</Badge>
                  </div>
                  <p className="text-xs font-semibold text-accent-ink">{anomaly.emp}</p>
                  <p className="text-xs text-ink-2 mt-1">{anomaly.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PAYSLIPS TABLE */}
      {activeTab === 'payslips' && (
        <div className="rounded-2xl border border-line bg-surface shadow-theme-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-well text-ink-2 uppercase font-semibold text-xs tracking-wider">
                  {['Hospital Personnel', 'Department', 'Designation', 'Gross Pay', 'Deductions', 'Net Disbursed', 'Payslip'].map(h => (
                    <th key={h} className={`py-3 px-4 ${h === 'Payslip' ? 'text-center' : 'text-left'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {employees.slice(0, 15).map((emp, i) => {
                  const struct = SALARY_STRUCTURES[i % SALARY_STRUCTURES.length];
                  return (
                    <tr key={emp.id} className="hover:bg-well transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-on-accent font-bold text-xs flex-shrink-0">
                            {emp.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-ink text-xs">{emp.name}</p>
                            <p className="font-mono text-[10px] text-ink-2">{emp.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-accent-ink font-medium">{emp.department}</td>
                      <td className="py-3 px-4 text-xs text-ink-2">{emp.designation}</td>
                      <td className="py-3 px-4 font-mono text-xs text-warn-ink font-semibold">
                        ₹{struct.gross.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-crit-ink">
                        ₹{(struct.pf + struct.esi + 200).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ok-ink font-bold">
                        ₹{struct.net.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          className="px-2 py-1"
                          onClick={() => { setSelectedEmp({ ...emp, struct }); setShowPayslip(true); }}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TRENDS */}
      {activeTab === 'trends' && (
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
          <h3 className="text-base font-bold text-ink mb-1">6-Month Disbursement Trajectory</h3>
          <p className="text-xs text-ink-2 mb-6">Gross vs Net salary expenditure (₹ in Lakhs)</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={TREND_DATA}>
                <XAxis dataKey="month" stroke="#97ABAE" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#97ABAE" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14313A',
                    border: 'none',
                    borderRadius: '0.75rem',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                />
                <Line type="monotone" dataKey="gross" stroke="#4E686B" strokeWidth={2.5} dot={{ fill: '#4E686B', r: 4 }} name="Gross Expenditure" />
                <Line type="monotone" dataKey="net" stroke="#10b981" strokeWidth={2.5} dot={{ fill: '#10b981', r: 4 }} name="Net Take Home" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {showPayslip && <PayslipModal emp={selectedEmp} onClose={() => setShowPayslip(false)} />}
    </div>
  );
}
