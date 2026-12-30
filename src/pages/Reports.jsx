import { useState } from 'react';
import { Activity, AlertTriangle, BarChart3, Building2, Calendar, Check, Clock, Download, FileSpreadsheet, Plane, Printer, Shield, Sparkles, UserCheck, Users, Video, Wallet } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { getAllEmployees } from '../services/employeeService';
import { alerts, leaves, plannedShift, summariseToday, useShiftPatterns } from '../data/live';
import { slipsFor } from '../data/pay';
import { useAuth } from '../context/AuthContext';
import { createStore } from '../utils/store';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Card, EmptyState, Field, StatStrip, Tabs } from '../components/ui';
import { downloadFile, printTable, toCsv, toXlsx } from '../utils/download';
import { ago, isoDay } from '../utils/time';

const downloads = createStore('kd_report_downloads', []);
const time = (at) => (at ? new Date(at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');
const monthOf = (day) => day.slice(0, 7);
const PUNCH = ['Staff ID', 'Name', 'Department', 'Job', 'Date', 'Shift', 'In', 'Out', 'Status', 'Late (min)', 'Overtime (min)', 'Worked (min)', 'Method', 'Match %'];
const punch = (r) => [r.employee_id, r.employee_name, r.department, r.designation, r.attendance_date, r.shift_name, time(r.check_in), time(r.check_out), r.check_out ? r.attendance_status : `${r.attendance_status}, not checked out`, r.late_minutes || 0, r.overtime_minutes || 0, r.work_minutes || 0, r.check_in_method, r.confidence ?? ''];
const group = (rows, key) => rows.reduce((m, r) => m.set(r[key], [...(m.get(r[key]) || []), r]), new Map());
const day = async (d) => (await faceAttendanceApi.getAttendanceRecords({ date: d })).items;
const month = async (d) => (await faceAttendanceApi.getAttendanceRecords({ month: monthOf(d) })).items;
const punches = (load, keep = () => true) => async ({ date, mine }) => [PUNCH, (await load(date)).filter(mine).filter(keep).map(punch)];
const cover = (d) => (d.present + d.absent ? Math.round((d.present / (d.present + d.absent)) * 100) : 100);
const today = async (mine) => Object.entries(summariseToday(await day(isoDay())).byDept).filter(([department]) => mine({ department }));
const ALL = ['PDF', 'XLSX', 'CSV'];

// `period` says what the date picker means for a report. Every row comes from the records in the system.
const REPORTS = [
  { id: 'daily-attendance', title: 'Daily attendance', desc: 'Every check-in and check-out on one day, with how it was verified', icon: UserCheck, category: 'Attendance', permission: 'attendance_team', period: 'day', make: punches(day) },
  { id: 'monthly-attendance', title: 'Monthly attendance', desc: 'Days present, late and overtime for each person', icon: Users, category: 'Attendance', permission: 'attendance_team', period: 'month',
    make: async ({ date, mine }) => [['Staff ID', 'Name', 'Department', 'Days present', 'Late days', 'Late (min)', 'Overtime (hours)', 'Worked (hours)'], [...group((await month(date)).filter(mine), 'employee_id')].map(([id, r]) => { const add = (k) => r.reduce((n, x) => n + (x[k] || 0), 0); return [id, r[0].employee_name, r[0].department, r.length, r.filter((x) => x.late_minutes > 0).length, add('late_minutes'), (add('overtime_minutes') / 60).toFixed(1), (add('work_minutes') / 60).toFixed(1)]; })] },
  { id: 'department-wise', title: 'Attendance by department', desc: 'Present, late and overtime in each department', icon: BarChart3, category: 'Attendance', permission: 'attendance_team', period: 'day',
    make: async ({ date, mine }) => [['Department', 'Present', 'Late', 'Still on duty', 'Overtime (min)'], [...group((await day(date)).filter(mine), 'department')].map(([d, r]) => [d, r.length, r.filter((x) => x.late_minutes > 0).length, r.filter((x) => !x.check_out).length, r.reduce((n, x) => n + (x.overtime_minutes || 0), 0)])] },
  { id: 'shift-wise', title: 'Attendance by shift', desc: 'Everyone who came in, sorted by shift. Night shifts count on the day they start.', icon: Clock, category: 'Shifts', permission: 'attendance_team', period: 'day', make: async (o) => { const [h, r] = await punches(day)(o); return [h, r.sort((a, b) => String(a[5]).localeCompare(b[5]))]; } },
  { id: 'shift-roster', title: 'Shift roster', desc: 'Who is planned on which shift that day', icon: Calendar, category: 'Shifts', permission: 'attendance_team', period: 'day', make: async ({ date, mine, shifts }) => [['Staff ID', 'Name', 'Department', 'Shift', 'Hours'], getAllEmployees().filter(mine).map((e) => { const id = plannedShift(e.id, e.shift, date); const s = shifts.find((x) => x.id === id); return [e.id, e.name, e.department, s?.name || id, s ? `${s.start} to ${s.end}` : '']; })] },
  { id: 'late-arrival', title: 'Late arrivals', desc: 'Who came after the grace period, and by how much', icon: AlertTriangle, category: 'Attendance', permission: 'attendance_team', period: 'month', make: punches(month, (r) => r.late_minutes > 0) },
  { id: 'missing-checkout', title: 'Missing check-outs', desc: 'Check-ins with no check-out, for a supervisor to follow up', icon: Activity, category: 'Attendance', permission: 'attendance_team', period: 'month', make: punches(month, (r) => r.check_in && !r.check_out) },
  { id: 'overtime-report', title: 'Overtime', desc: 'Time worked past the end of a shift', icon: Wallet, category: 'Payroll', permission: 'attendance_team', period: 'month', make: punches(month, (r) => r.overtime_minutes > 0) },
  { id: 'payroll-summary', title: 'Payroll summary', desc: 'Gross, deductions and net pay for each person', icon: Wallet, category: 'Payroll', permission: 'payroll', period: 'month', make: async ({ date }) => [['Staff ID', 'Name', 'Department', 'Gross', 'PF', 'ESI', 'Professional tax', 'Loss of pay', 'Net'], slipsFor(getAllEmployees(), monthOf(date)).map((s) => [s.id, s.name, s.department, s.pay.gross, s.pay.pf, s.pay.esi, s.pay.pt, s.pay.lop, s.pay.net])] },
  { id: 'employee-history', title: 'Staff attendance history', desc: 'Every punch in the month, person by person', icon: Calendar, category: 'HR', permission: 'attendance_team', period: 'month', make: async (o) => { const [h, r] = await punches(month)(o); return [h, r.sort((a, b) => String(a[1]).localeCompare(b[1]) || String(a[4]).localeCompare(b[4]))]; } },
  { id: 'hr-analytics', title: 'Workforce summary', desc: 'Headcount and job titles in each department', icon: Users, category: 'HR', permission: 'workforce', make: async ({ mine }) => { const all = getAllEmployees(); return [['Department', 'Staff', 'Share %', 'Job titles'], [...group(all.filter(mine), 'department')].map(([d, l]) => [d, l.length, Math.round((l.length / all.length) * 100), [...new Set(l.map((e) => e.designation))].join('; ')])]; } },
  { id: 'leave-analysis', title: 'Leave analysis', desc: 'Every request, with its type, dates and decision', icon: Plane, category: 'Leave', permission: 'leave_approvals', make: async ({ mine }) => [['Name', 'Department', 'Type', 'From', 'To', 'Days', 'Status'], leaves.get().filter(mine).map((r) => [r.employeeName, r.department, r.leaveType, r.from, r.to, r.days, r.status])] },
  { id: 'department-coverage', title: 'Department coverage', desc: 'People due so far today against people here, with the gap to fill', icon: Building2, category: 'Attendance', permission: 'attendance_team', make: async ({ mine }) => [['Department', 'Staff', 'Due so far', 'Present', 'Cover %', 'People short'], (await today(mine)).map(([d, x]) => [d, x.staff, x.present + x.absent, x.present, cover(x), x.absent])] },
  { id: 'cctv-incidents', title: 'Safety events', desc: 'Camera events with time, place and who resolved them', icon: Video, category: 'Security', permission: 'monitor', make: async () => [['Event', 'Time', 'Severity', 'Type', 'Camera', 'What happened', 'Status', 'Handled by'], alerts.get().map((a) => [a.id, a.at ? new Date(a.at).toLocaleString('en-IN') : a.time, a.severity, a.type, a.camera, a.message, a.status, a.by || ''])] },
  { id: 'nabh-compliance', title: 'NABH readiness', desc: 'Today’s staffing against the 85% line, for an auditor to check', icon: Shield, category: 'Compliance', permission: 'attendance_team', make: async ({ mine }) => [['Department', 'Staff', 'Present', 'Cover %', 'Meets 85%'], (await today(mine)).map(([d, x]) => [d, x.staff, x.present, cover(x), cover(x) >= 85 ? 'Yes' : 'No'])] },
  { id: 'ai-insights', title: 'Staffing suggestions', desc: 'Departments that may need help, most urgent first', icon: Sparkles, category: 'AI', permission: 'attendance_team', make: async ({ mine }) => [['Department', 'Cover %', 'Suggestion'], (await today(mine)).sort((a, b) => cover(a[1]) - cover(b[1])).map(([d, x]) => [d, cover(x), cover(x) < 85 ? `Find ${x.absent} more people or a floater` : cover(x) < 92 ? 'Watch the next shift change' : 'No action needed'])] },
];
const ICON = { PDF: Printer, XLSX: FileSpreadsheet, CSV: Download };

export default function Reports() {
  const { user, hasPermission } = useAuth();
  const [category, setCategory] = useState('All');
  const [date, setDate] = useState(isoDay());
  const [busy, setBusy] = useState('');
  const shifts = useShiftPatterns();
  const recent = downloads.use().filter((d) => d.user === user.id);
  const allowed = REPORTS.filter((r) => hasPermission(r.permission));
  const mine = (row) => !user.deptScope || String(row.department).includes(user.deptScope);
  const last = recent[0];

  const get = async (report, format) => {
    setBusy(report.id + format);
    try {
      const [headers, rows] = await report.make({ date, mine, shifts });
      if (!rows.length) { toast(`Nothing to report in ${report.title.toLowerCase()} for this ${report.period || 'period'}.`); return; }
      const when = report.period === 'month' ? monthOf(date) : report.period === 'day' ? date : isoDay();
      if (format === 'PDF') printTable(`${report.title}, ${when}`, headers, rows);
      else downloadFile(format === 'CSV' ? toCsv(headers, rows) : toXlsx(headers, rows), `${report.id}-${when}.${format.toLowerCase()}`);
      downloads.set((list) => [{ key: Date.now(), user: user.id, id: report.id, title: report.title, format, rows: rows.length, at: new Date().toISOString() }, ...list].slice(0, 40));
      toast.success(format === 'PDF' ? 'Choose “Save as PDF” in the print window.' : `${report.title} downloaded, ${rows.length} rows.`);
    } catch (e) { toast.error(e.message || 'That report could not be made. Please try again.'); } finally { setBusy(''); }
  };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Reports" description={user.deptScope ? `Limited to the ${user.deptScope} team` : 'Made from the live records when you ask'} items={[{ label: 'Insight' }, { label: 'Reports' }]} action={<div className="w-48"><Field label="Day or month"><input type="date" className="input-field" value={date} max={isoDay()} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field></div>} />
      <StatStrip items={[{ label: 'Reports for you', value: allowed.length }, { label: 'Made today', value: recent.filter((d) => d.at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length, tone: 'ok' }, { label: 'Formats', value: 'PDF, Excel, CSV' }, { label: 'Last made', value: last ? ago(last.at) : 'Not yet', note: last?.title }]} />
      <Tabs label="Report types" id="reports" value={category} onChange={setCategory} tabs={['All', ...new Set(allowed.map((r) => r.category))].map((c) => ({ id: c, label: c }))} />
      <ul id="reports-panel" className="surface divide-y divide-line overflow-hidden">
        {allowed.filter((r) => category === 'All' || r.category === category).map((r) => (
          <li key={r.id} className="flex animate-fade-in flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors hover:bg-well sm:px-6">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent-ink"><r.icon className="h-5 w-5" aria-hidden /></span>
            <div className="min-w-60 flex-1"><h2 className="font-semibold">{r.title}</h2><p className="text-sm text-ink-2">{r.desc}</p></div>
            <span className="text-sm tabular-nums text-ink-2">{r.period === 'month' ? new Date(`${date}T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : r.period === 'day' ? new Date(`${date}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Now'}</span>
            <div className="flex flex-wrap gap-2">{ALL.map((f) => { const done = last?.id === r.id && last.format === f; const Icon = done ? Check : ICON[f]; return <button key={f} type="button" disabled={Boolean(busy)} onClick={() => get(r, f)} className="btn-secondary btn-sm" aria-label={`${r.title} as ${f}`}><Icon key={done} className={`h-4 w-4 ${done ? 'animate-scale-in text-ok-ink' : ''}`} aria-hidden />{busy === r.id + f ? 'Making…' : f}</button>; })}</div>
          </li>
        ))}
        {!allowed.length && <li><EmptyState title="No reports for your role" /></li>}
      </ul>
      {recent.length > 0 && <Card title="Recently made" flush><ul className="divide-y divide-line">{recent.slice(0, 6).map((d) => <li key={d.key} className="flex items-center gap-3 px-5 py-3 sm:px-6"><Check className="h-4 w-4 text-ok-ink" aria-hidden /><span className="flex-1">{d.title}</span><span className="text-sm text-ink-2">{d.format}, {d.rows} rows, {ago(d.at)}</span></li>)}</ul></Card>}
    </div>
  );
}
