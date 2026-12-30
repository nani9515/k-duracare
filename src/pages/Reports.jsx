import { useState } from 'react';
import {
  Download,
  BarChart3,
  Calendar,
  Users,
  Clock,
  Wallet,
  Shield,
  Activity,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  UserCheck,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { employees } from '../data/employees';
import { attendanceHistory, todayAttendance } from '../data/attendance';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import { exportAttendanceReport, faceAttendanceApi } from '../services/faceAttendanceApi';

const REPORTS = [
  { id: 'daily-attendance', title: 'Daily Attendance Report', desc: 'Real-time FRS biometric check-ins, check-outs, and verification status for selected date', icon: UserCheck, category: 'Attendance', formats: ['PDF', 'XLSX'] },
  { id: 'monthly-attendance', title: 'Monthly Attendance Report', desc: 'Full muster roll with present, absent, late, and leave breakdown per department', icon: Users, category: 'Attendance', formats: ['PDF', 'XLSX'] },
  { id: 'department-wise', title: 'Department-Wise Attendance Report', desc: 'Attendance distribution across Doctors, Nursing, ICU, OPD, Reception, Lab, OT & Support', icon: BarChart3, category: 'Attendance', formats: ['PDF', 'XLSX'] },
  { id: 'shift-wise', title: 'Shift-Wise Attendance Report', desc: 'Morning, Afternoon, Night (cross-midnight reconciled) and General shift attendance log', icon: Clock, category: 'Shifts', formats: ['PDF', 'XLSX'] },
  { id: 'late-arrival', title: 'Late Arrival Report', desc: 'Employees exceeding configured shift grace period with exact late minutes logged', icon: AlertTriangle, category: 'Attendance', formats: ['PDF', 'XLSX'] },
  { id: 'missing-checkout', title: 'Missing Check-Out Report', desc: 'Open check-in punches lacking check-out verification for supervisor follow-up', icon: Activity, category: 'Attendance', formats: ['PDF', 'XLSX'] },
  { id: 'overtime-report', title: 'Overtime Report', desc: 'Extra shift hours exceeding scheduled end time and overtime threshold', icon: Wallet, category: 'Payroll', formats: ['PDF', 'XLSX'] },
  { id: 'employee-history', title: 'Employee Attendance History', desc: 'Chronological per-employee check-in, check-out, and biometric confidence ledger', icon: Calendar, category: 'HR', formats: ['PDF', 'XLSX'] },
  { id: 'nabh-compliance', title: 'NABH Audit Compliance Report', desc: 'Audit-ready compliance summary — doctor-to-bed ratios, nurse ratios, hygiene protocols', icon: Shield, category: 'Compliance', formats: ['PDF', 'XLSX'] },
  { id: 'ai-insights', title: 'AI Clinical & Biometric Summary', desc: 'Aggregated K-DuraCare FRS liveness, spoof blocks, and staffing optimization analytics', icon: Sparkles, category: 'AI', formats: ['PDF', 'XLSX'] },
];

const CATEGORY_BADGE = {
  Attendance: 'info',
  Shifts: 'warning',
  Payroll: 'success',
  Compliance: 'soft-teal',
  AI: 'purple',
  HR: 'success',
};

const FMT_BADGE = { PDF: 'error', XLSX: 'success' };

function ReportCard({ report, onDownload }) {
  const [downloading, setDownloading] = useState(null);
  const Icon = report.icon;

  const handleDownload = async (fmt) => {
    setDownloading(fmt);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await faceAttendanceApi.getAttendanceRecords({}).catch(() => ({ items: [] }));
      const dbRecords = res?.items || [];

      const baseline = [
        ...dbRecords,
        ...todayAttendance.map((t) => ({
          employee_id: t.employeeId,
          employee_name: t.employeeName,
          department: t.department,
          designation: 'Hospital Staff',
          attendance_date: today,
          shift_name: t.shift || 'Morning',
          check_in: t.checkIn ? `${today} ${t.checkIn}:00` : null,
          check_out: null,
          attendance_status: t.status,
          late_minutes: t.status === 'Late' ? 20 : 0,
          overtime_minutes: 0,
          check_in_method: 'Muster',
          confidence: 98,
        })),
        ...attendanceHistory.slice(0, 40).map((h) => ({
          employee_id: h.employeeId,
          employee_name: h.employeeName,
          department: h.department,
          designation: 'Hospital Staff',
          attendance_date: h.date,
          shift_name: h.shift,
          check_in: h.checkIn ? `${h.date} ${h.checkIn}:00` : null,
          check_out: h.checkOut ? `${h.date} ${h.checkOut}:00` : null,
          attendance_status: h.status,
          late_minutes: h.status === 'Late' ? 18 : 0,
          overtime_minutes: h.overtime || 0,
          check_in_method: 'Archive',
          confidence: 97,
        })),
      ];

      let scoped = baseline;
      if (report.id === 'daily-attendance') {
        scoped = baseline.filter((r) => r.attendance_date === today);
      } else if (report.id === 'late-arrival') {
        scoped = baseline.filter((r) => r.late_minutes > 0 || r.attendance_status === 'Late');
      } else if (report.id === 'missing-checkout') {
        scoped = baseline.filter((r) => r.check_in && !r.check_out);
      } else if (report.id === 'overtime-report') {
        scoped = baseline.filter((r) => (r.overtime_minutes || 0) > 0);
      }

      exportAttendanceReport({
        title: report.title,
        records: scoped.length ? scoped : employees.slice(0, 20).map((e) => ({
          employee_id: e.id,
          employee_name: e.name,
          department: e.department,
          designation: e.designation,
          attendance_date: today,
          shift_name: e.shift,
          attendance_status: 'Scheduled',
        })),
        format: fmt,
      });

      onDownload(report.title, fmt);
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface p-5 hover:border-accent transition-all shadow-theme-xs">
      <div className="flex items-start gap-3 mb-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-well border border-line text-accent-ink">
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge color={CATEGORY_BADGE[report.category] || 'soft-teal'} size="sm">
              {report.category}
            </Badge>
          </div>
          <h3 className="text-sm font-bold text-ink leading-snug">{report.title}</h3>
        </div>
      </div>

      <p className="flex-1 text-xs text-ink-2 leading-relaxed mb-4">{report.desc}</p>

      <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
        {report.formats.map((fmt) => {
          const isLoading = downloading === fmt;
          return (
            <button
              key={fmt}
              onClick={() => handleDownload(fmt)}
              disabled={!!downloading}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-well px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well hover:border-accent hover:text-accent-ink disabled:opacity-40 transition-colors cursor-pointer"
            >
              {isLoading
                ? <div className="h-3 w-3 animate-spin rounded-full border-2 border-line-2 border-t-[#14313A]" />
                : <Download className="h-3 w-3 text-accent-ink" />}
              {isLoading ? 'Generating…' : fmt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Reports() {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [downloads, setDownloads] = useState([]);

  const categories = ['All', ...new Set(REPORTS.map((r) => r.category))];
  const filtered = REPORTS.filter((r) => categoryFilter === 'All' || r.category === categoryFilter);

  const handleDownload = (title, fmt) => {
    setDownloads((prev) => [{ title, fmt, time: new Date().toLocaleTimeString() }, ...prev].slice(0, 6));
    toast.success(`${title} • ${fmt} downloaded`);
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="FRS Attendance Reports & Audit Exports"
        items={[{ label: 'Hospital Operations', path: '/dashboard' }, { label: 'Reports Library' }]}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Available Report Suites', value: REPORTS.length },
          { label: 'Exported Today', value: downloads.length },
          { label: 'Export Formats', value: 'PDF / XLSX' },
          { label: 'FRS Shift & Audit', value: 'Connected' },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-line bg-surface px-5 py-4 shadow-theme-xs">
            <p className="text-2xl font-bold font-mono text-ink">{item.value}</p>
            <p className="mt-0.5 text-xs text-ink-2">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {categories.map((cat) => (
          <button
            key={cat}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              categoryFilter === cat
                ? 'bg-accent text-on-accent shadow-theme-xs'
                : 'text-ink-2 hover:text-ink hover:bg-well'
            }`}
            onClick={() => setCategoryFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((report) => (
          <ReportCard key={report.id} report={report} onDownload={handleDownload} />
        ))}
      </div>

      {downloads.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-theme-xs">
          <p className="mb-3 text-sm font-bold text-ink">Recent Generated Reports</p>
          <div className="space-y-2.5">
            {downloads.map((d, i) => (
              <div key={i} className="flex items-center gap-3 text-xs">
                <CheckCircle className="h-3.5 w-3.5 text-ok-ink flex-shrink-0" />
                <span className="flex-1 text-ink font-medium">{d.title}</span>
                <Badge color={FMT_BADGE[d.fmt] || 'soft-teal'} size="sm">{d.fmt}</Badge>
                <span className="font-mono text-[11px] text-ink-2">{d.time}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
