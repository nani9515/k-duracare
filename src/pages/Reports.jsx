import { useState } from 'react';
import { Check, Download, FileSpreadsheet, FileText, Printer, Sparkles } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { employees, departmentCoverage } from '../data/employees';
import { attendanceHistory } from '../data/attendance';
import { leaveRequests } from '../data/leaves';
import { payrollRecords } from '../data/payroll';
import { cameraAlerts } from '../data/cameras';
import { SHIFT_PATTERNS } from '../data/shiftPatterns';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Card, StatStrip, Tabs } from '../components/ui';
import { downloadFile, printTable, toCsv, toXlsx } from '../utils/download';

const by = (rows, key) => rows.reduce((m, r) => m.set(r[key], [...(m.get(r[key]) || []), r]), new Map());
const gap = (d) => Math.max(0, d.required - d.present);

// Each `make` gets a filter that keeps a department head to their own team.
const REPORTS = [
  { id: 'monthly-attendance', title: 'Monthly attendance', desc: 'Days present, late, absent and on leave for each person', category: 'Attendance', permission: 'attendance_team', formats: ['PDF', 'XLSX', 'CSV'],
    make: (mine) => [['Staff ID', 'Name', 'Department', 'Present', 'Late', 'Absent', 'Leave', 'Attendance %'], [...by(attendanceHistory.filter(mine), 'employeeId')].map(([id, days]) => { const n = (s) => days.filter((d) => d.status === s).length; return [id, days[0].employeeName, days[0].department, n('Present'), n('Late'), n('Absent'), n('Leave'), Math.round(((n('Present') + n('Late')) / days.length) * 100)]; })] },
  { id: 'shift-roster', title: 'Shift roster', desc: 'Who works which shift, in every department', category: 'Shifts', permission: 'attendance_team', formats: ['PDF', 'XLSX'],
    make: (mine) => [['Staff ID', 'Name', 'Department', 'Shift', 'Hours'], employees.filter(mine).map((e) => { const s = SHIFT_PATTERNS.find((p) => String(e.shift).includes(p.name)); return [e.id, e.name, e.department, s?.name || e.shift || '', s ? `${s.start} to ${s.end}` : '']; })] },
  { id: 'payroll-summary', title: 'Payroll summary', desc: 'Gross, deductions and net pay for each person', category: 'Payroll', permission: 'payroll', formats: ['PDF', 'XLSX'],
    make: () => [['Staff ID', 'Name', 'Department', 'Gross', 'PF', 'ESI', 'Professional tax', 'Loss of pay', 'Advance', 'Net'], payrollRecords.map((r) => [r.empId, r.name, r.dept, r.gross, r.pf, r.esi, r.pt, r.lop, r.advance, r.netPay])] },
  { id: 'leave-analysis', title: 'Leave analysis', desc: 'Every request, by type, department and decision', category: 'Leave', permission: 'attendance_team', formats: ['PDF', 'XLSX', 'CSV'],
    make: (mine) => [['Name', 'Department', 'Type', 'From', 'To', 'Days', 'Status'], leaveRequests.filter(mine).map((r) => [r.employeeName, r.department, r.leaveType, r.from, r.to, r.days, r.status])] },
  { id: 'department-coverage', title: 'Department coverage', desc: 'Required against present, with the gap to fill', category: 'Analytics', permission: 'attendance_team', formats: ['PDF', 'XLSX'],
    make: (mine) => [['Department', 'Required', 'Present', 'Cover %', 'People short'], departmentCoverage.filter(mine).map((d) => [d.dept, d.required, d.present, d.coverage, gap(d)])] },
  { id: 'cctv-incidents', title: 'Safety events', desc: 'Camera events with time, place and status', category: 'Security', permission: 'monitor', formats: ['PDF', 'CSV'],
    make: () => [['Event', 'Time', 'Severity', 'Type', 'Camera', 'What happened', 'Status'], cameraAlerts.map((a) => [a.id, a.time, a.severity, a.type, a.camera, a.message, a.status])] },
  { id: 'nabh-compliance', title: 'NABH readiness', desc: 'Staffing against the required number, ready for an auditor to check', category: 'Compliance', permission: 'analytics', formats: ['PDF'],
    make: (mine) => [['Department', 'Required staff', 'Present', 'Cover %', 'Meets 85%'], departmentCoverage.filter(mine).map((d) => [d.dept, d.required, d.present, d.coverage, d.coverage >= 85 ? 'Yes' : 'No'])] },
  { id: 'ai-insights', title: 'AI suggestions', desc: 'Departments that may need help, most urgent first', category: 'AI', permission: 'analytics', formats: ['PDF', 'XLSX'],
    make: (mine) => [['Department', 'Cover %', 'Suggestion'], [...departmentCoverage].filter(mine).sort((a, b) => a.coverage - b.coverage).map((d) => [d.dept, d.coverage, d.coverage < 85 ? `Find ${gap(d)} more people or a floater` : d.coverage < 90 ? 'Watch the next shift change' : 'No action needed'])] },
  { id: 'hr-analytics', title: 'Workforce summary', desc: 'Headcount and job titles in each department', category: 'HR', permission: 'workforce', formats: ['PDF', 'XLSX', 'CSV'],
    make: (mine) => [['Department', 'Staff', 'Share %', 'Job titles'], [...by(employees.filter(mine), 'department')].map(([dept, list]) => [dept, list.length, Math.round((list.length / employees.length) * 100), [...new Set(list.map((e) => e.designation))].join('; ')])] },
];
const ICON = { PDF: Printer, XLSX: FileSpreadsheet, CSV: Download };

export default function Reports() {
  const { user, hasPermission } = useAuth();
  const [category, setCategory] = useState('All');
  const [recent, setRecent] = useState([]);
  const allowed = REPORTS.filter((r) => hasPermission(r.permission));
  const mine = (row) => !user.deptScope || (row.department || row.dept) === user.deptScope;

  const get = (report, format) => {
    const [headers, rows] = report.make(mine);
    const name = `${report.id}-${new Date().toISOString().slice(0, 10)}`;
    try {
      if (format === 'PDF') printTable(report.title, headers, rows);
      else downloadFile(format === 'CSV' ? toCsv(headers, rows) : toXlsx(headers, rows), `${name}.${format.toLowerCase()}`);
    } catch { toast.error('That report could not be made. Please try again.'); return; }
    setRecent((prev) => [{ key: Date.now(), title: report.title, format, id: report.id, time: new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) }, ...prev].slice(0, 5));
    toast.success(format === 'PDF' ? 'Choose “Save as PDF” in the print window.' : `${report.title} downloaded.`);
  };
  const last = recent[0];

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Reports" description={user.deptScope ? `Limited to the ${user.deptScope} team` : 'Only the reports your role can open'} items={[{ label: 'Insight' }, { label: 'Reports' }]} />
      <StatStrip items={[{ label: 'Reports for you', value: allowed.length }, { label: 'Downloaded this visit', value: recent.length, tone: 'ok' }, { label: 'Scheduled', value: 3 }, { label: 'Made with AI', value: allowed.filter((r) => r.category === 'AI').length }]} />
      <Tabs label="Report types" id="reports" value={category} onChange={setCategory} tabs={['All', ...new Set(allowed.map((r) => r.category))].map((c) => ({ id: c, label: c }))} />
      <ul id="reports-panel" className="surface divide-y divide-line overflow-hidden">
        {allowed.filter((r) => category === 'All' || r.category === category).map((r) => (
          <li key={r.id} className="flex animate-fade-in flex-wrap items-center gap-x-6 gap-y-3 px-5 py-5 sm:px-6">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent-ink">{r.category === 'AI' ? <Sparkles className="h-6 w-6" aria-hidden /> : <FileText className="h-6 w-6" aria-hidden />}</span>
            <div className="min-w-60 flex-1"><h2 className="text-lg font-semibold">{r.title}</h2><p className="text-sm text-ink-2">{r.desc}</p></div>
            <div className="flex flex-wrap gap-2">{r.formats.map((f) => { const done = last?.id === r.id && last.format === f; const Icon = done ? Check : ICON[f]; return <button key={f} type="button" onClick={() => get(r, f)} className="btn-secondary btn-sm" aria-label={`${r.title} as ${f}`}><Icon key={done} className={`h-4 w-4 ${done ? 'animate-scale-in text-ok-ink' : ''}`} aria-hidden />{f}</button>; })}</div>
          </li>
        ))}
      </ul>
      {recent.length > 0 && <Card title="Recent" flush><ul className="divide-y divide-line">{recent.map((d) => <li key={d.key} className="flex items-center gap-3 px-5 py-3 sm:px-6"><Check className="h-4 w-4 text-ok-ink" aria-hidden /><span className="flex-1">{d.title}</span><span className="text-sm text-ink-2">{d.format}, {d.time}</span></li>)}</ul></Card>}
    </div>
  );
}
