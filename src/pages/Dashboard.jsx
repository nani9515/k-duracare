import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, BarChart, Bar, Cell } from 'recharts';
import {
  Users,
  UserCheck,
  Calendar,
  AlertTriangle,
  Video,
  Sparkles,
  Send,
  Bot,
  ChevronRight,
  Activity,
  Clock,
  ArrowUpRight,
  ArrowRight,
  Stethoscope,
  Bed,
  Scan,
  ShieldAlert,
  Building2,
  CheckCircle2,
  FileCheck,
  Plus,
  TrendingUp,
  Sliders,
  HeartPulse,
} from 'lucide-react';
import { todayStats, departmentCoverage, employees } from '../data/employees';
import { getAllEmployees } from '../services/employeeService';
import { cameraAlerts, cameras } from '../data/cameras';
import { leaveRequests } from '../data/leaves';
import { askAI, getStaffingInsights } from '../services/aiService';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

// Specialized role-specific dashboards
import EmployeeSelfServiceDashboard from '../components/dashboards/EmployeeSelfServiceDashboard';
import DoctorDashboard from '../components/dashboards/DoctorDashboard';
import NurseDashboard from '../components/dashboards/NurseDashboard';
import {
  OpdStaffDashboard,
  LabStaffDashboard,
  OtStaffDashboard,
  PhysioStaffDashboard,
  ReceptionDashboard,
} from '../components/dashboards/ClinicalAlliedDashboards';
import {
  HousekeepingSupervisorDashboard,
  DhobiDashboard,
  SecuritySupervisorDashboard,
  SecurityGuardDashboard,
  AttendanceOfficerDashboard,
  PayrollOfficerDashboard,
  ManagementDashboard,
  HodDashboard,
} from '../components/dashboards/OperationsSupportDashboards';

const attendanceTrend = [
  { day: 'Mon', present: 271, absent: 18 },
  { day: 'Tue', present: 280, absent: 12 },
  { day: 'Wed', present: 275, absent: 15 },
  { day: 'Thu', present: 283, absent: 10 },
  { day: 'Fri', present: 278, absent: 14 },
  { day: 'Sat', present: 256, absent: 12 },
  { day: 'Today', present: 278, absent: 12 },
];

const departmentStaffBreakdown = [
  { name: 'ICU', staff: 36, doctors: 6, fill: '#14313A' },
  { name: 'Nursing', staff: 68, doctors: 0, fill: '#1F2D3D' },
  { name: 'OPD', staff: 28, doctors: 8, fill: '#2A2A33' },
  { name: 'OT', staff: 18, doctors: 4, fill: '#14313A' },
  { name: 'Laboratory', staff: 12, doctors: 2, fill: '#1F2D3D' },
  { name: 'Reception', staff: 10, doctors: 0, fill: '#2A2A33' },
  { name: 'Housekeeping', staff: 22, doctors: 0, fill: '#14313A' },
  { name: 'Security', staff: 12, doctors: 0, fill: '#1F2D3D' },
];

/* Minimal Enterprise Chart Tooltip */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface p-3 shadow-md">
      <p className="mb-1 text-[11px] font-bold text-ink-2">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs font-bold" style={{ color: p.color }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
}

/* Enterprise Hospital KPI Card Component */
function MedlinkKpiCard({ title, value, change, isPositive, icon: Icon, note, onClick, colorScheme = 'teal' }) {
  const iconBgs = {
    teal: 'bg-well text-accent-ink border border-line',
    blue: 'bg-info-soft text-info-ink border border-info/35',
    green: 'bg-ok-soft text-ok-ink border border-ok/35',
    amber: 'bg-well text-warn-ink border border-warn/35',
    purple: 'bg-well text-accent-ink border border-line',
  };

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border border-line bg-surface p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:shadow-md hover:border-line ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBgs[colorScheme] || iconBgs.teal}`}>
          <Icon className="h-5 w-5" />
        </div>
        {change && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isPositive
                ? 'bg-ok-soft text-ok-ink'
                : 'bg-crit-soft text-crit-ink'
            }`}
          >
            <TrendingUp className={`h-3 w-3 ${!isPositive ? 'rotate-180' : ''}`} />
            {change}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-xs font-bold text-ink-2 uppercase tracking-wider">
          {title}
        </p>
        <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          {value}
        </p>
        {note && (
          <p className="text-[11px] text-accent-ink pt-0.5 truncate">
            {note}
          </p>
        )}
      </div>
    </div>
  );
}

/* AI Copilot Panel */
function AIChat() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hello — I'm **K-DuraCare AI**. Ask me about hospital staffing, bed coverage, leave approvals, or reception biometric telemetry." },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatScrollRef = useRef(null);
  const historyRef = useRef([]);

  const QUICK = ["Today's staffing roster?", 'Any ICU coverage gaps?', 'Pending leave requests?', 'Reception terminal status'];

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  const send = async (text) => {
    const q = text || input;
    if (!q.trim() || loading) return;
    setInput('');
    setMessages((p) => [...p, { role: 'user', content: q }]);
    setLoading(true);
    try {
      const reply = await askAI(q, historyRef.current, user);
      historyRef.current = [...historyRef.current, { role: 'user', content: q }, { role: 'model', content: reply }];
      setMessages((p) => [...p, { role: 'assistant', content: reply }]);
    } catch {
      setMessages((p) => [...p, { role: 'assistant', content: 'Unable to reach AI service. Please try again.' }]);
    }
    setLoading(false);
  };

  // Bold text is built as elements, so typed markup is never run as HTML.
  const render = (content) =>
    content.split('\n').map((line, i) => (
      <span key={i} className="block">
        {line.split(/(\*\*.*?\*\*)/g).map((part, j) => (part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : part))}
      </span>
    ));

  return (
    <div className="flex flex-col h-full min-h-[360px]">
      <div className="flex items-center gap-2.5 pb-3 border-b border-line mb-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-on-accent">
          <Bot className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-bold text-ink">K-DuraCare AI Assistant</p>
          <p className="text-[10px] text-ink-2">Clinical Telemetry Grounded</p>
        </div>
        <span className="ml-auto flex items-center gap-1.5 text-[10px] font-bold text-ok-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-ok animate-pulse" /> Online
        </span>
      </div>

      <div ref={chatScrollRef} className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar max-h-56">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
              msg.role === 'user'
                ? 'bg-accent text-on-accent'
                : 'bg-well border border-line text-ink'
            }`}>
              {render(msg.content)}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-1.5 items-center px-3 py-2 bg-well rounded-xl w-fit">
            {[0, 200, 400].map((d) => (
              <span key={d} className="h-1.5 w-1.5 rounded-full bg-accent animate-bounce" style={{ animationDelay: `${d}ms` }} />
            ))}
          </div>
        )}
      </div>

      {messages.length < 3 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 pt-2.5 border-t border-line">
          {QUICK.map((q) => (
            <button
              key={q}
              onClick={() => send(q)}
              className="rounded-full border border-line bg-well px-2.5 py-1 text-[10px] font-semibold text-accent-ink hover:bg-well transition"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Ask hospital copilot..."
          disabled={loading}
          className="flex-1 h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent"
        />
        <button
          onClick={() => send()}
          disabled={loading || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-on-accent hover:bg-accent disabled:opacity-40 transition cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   MAIN HOSPITAL DASHBOARD
   ══════════════════════════════════════════════════════════ */
export default function Dashboard() {
  const { user, ROLES } = useAuth();
  const { config } = useHospitalConfig();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  // Dedicated role dashboards
  if (user?.role === ROLES.DOCTOR || user?.role === 'Doctor / Consultant' || user?.role === 'Doctor') return <DoctorDashboard />;
  if (user?.role === ROLES.NURSE || user?.role === 'Nurse') return <NurseDashboard isIcu={false} />;
  if (user?.role === ROLES.ICU_STAFF) return <NurseDashboard isIcu={true} />;
  if (user?.role === ROLES.OPD_STAFF) return <OpdStaffDashboard />;
  if (user?.role === ROLES.LAB_STAFF) return <LabStaffDashboard />;
  if (user?.role === ROLES.OT_STAFF) return <OtStaffDashboard />;
  if (user?.role === ROLES.PHYSIO_STAFF) return <PhysioStaffDashboard />;
  if (user?.role === ROLES.RECEPTIONIST) return <ReceptionDashboard />;
  if (user?.role === ROLES.HOUSEKEEPING_SUPERVISOR) return <HousekeepingSupervisorDashboard />;
  if (user?.role === ROLES.DHOBI) return <DhobiDashboard />;
  if (user?.role === ROLES.SECURITY_SUPERVISOR || user?.role === 'Security Operator') return <SecuritySupervisorDashboard />;
  if (user?.role === ROLES.SECURITY_GUARD) return <SecurityGuardDashboard />;
  if (user?.role === ROLES.ATTENDANCE_OFFICER) return <AttendanceOfficerDashboard />;
  if (user?.role === ROLES.PAYROLL_OFFICER) return <PayrollOfficerDashboard />;
  if (user?.role === ROLES.MANAGEMENT) return <ManagementDashboard />;
  if (user?.role === ROLES.HOD) return <HodDashboard />;
  if (user?.role === ROLES.AAYAH) return <EmployeeSelfServiceDashboard customTitle="Aayah Ward Assistance Portal" assignedArea="Ward B Inpatient" tasksList={[{ name: 'Linen change & bed-making in Ward B', done: true }, { name: 'Bedside assistance for Patient 1024', done: true }, { name: 'Pantry meal tray delivery', done: false }]} />;
  if (user?.role === ROLES.SWEEPER) return <EmployeeSelfServiceDashboard customTitle="Floor Sanitation & Corridor Portal" assignedArea="Corridor A & Ward B" tasksList={[{ name: 'Corridor A floor scrubbing', done: true }, { name: 'Ward B wet mop & sanitizer refill', done: true }, { name: 'Emergency entry dry mop', done: false }]} />;
  if (user?.role === ROLES.SCAVENGER) return <EmployeeSelfServiceDashboard customTitle="Biomedical Waste Disposal Portal" assignedArea="Waste Storage Yard" tasksList={[{ name: 'Yellow biohazard bag collection from OT', done: true }, { name: 'Red plastic sharps bin audit', done: true }, { name: 'Puncture-proof needle burner check', done: false }]} />;
  if (user?.role === ROLES.EMPLOYEE || user?.role === 'Staff Employee') return <EmployeeSelfServiceDashboard />;

  // ── Super Admin / HR / Management View ──
  const criticalAlerts = cameraAlerts.filter((a) => a.status !== 'Resolved');
  const pendingLeave = leaveRequests.filter((l) => l.status === 'Pending');

  const allStaff = getAllEmployees();
  const showcaseDoctors = allStaff.filter((e) => e.category === 'Doctors' || e.name.startsWith('Dr.')).slice(0, 4);
  const showcaseNurses = allStaff.filter((e) => e.category === 'Nurses' || e.department === 'Nursing').slice(0, 4);
  const staffOnDuty = allStaff.filter((e) => e.availabilityStatus === 'On Duty' || e.availabilityStatus === 'In Surgery' || e.availabilityStatus === 'Available').slice(0, 4);

  const todayActivities = [
    { time: '07:02 AM', staff: 'Dr. Ravi Shankar', dept: 'Cardiology', event: 'Shift A check-in at Reception Kiosk', status: 'Verified', statusColor: 'success' },
    { time: '07:15 AM', staff: 'Nurse Lakshmi Devi', dept: 'Nursing', event: 'Clocked IN · Morning Shift', status: 'On Time', statusColor: 'teal' },
    { time: '08:45 AM', staff: 'OPD Screening Gate', dept: 'OPD Bay', event: 'High patient footfall detected by AI (42 visitors)', status: 'Active', statusColor: 'info' },
    { time: '09:20 AM', staff: 'CAM-OT-01', dept: 'OT Suite', event: 'Camera offline alert dispatched to Bio-Med engineering', status: 'Warning', statusColor: 'warning' },
    { time: '10:05 AM', staff: 'Priya Sharma', dept: 'Reception', event: 'Patient discharge billing batch approved', status: 'Completed', statusColor: 'primary' },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* ── Welcome Banner ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-surface p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="rounded-full bg-well border border-line px-2.5 py-0.5 text-[10px] font-bold text-accent-ink">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-ok animate-pulse" />
            <span className="text-[11px] font-bold text-ok-ink">NABH ACCREDITED</span>
          </div>

          <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-ink">
            Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'},{' '}
            {user?.name || 'Administrator'}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Here's what's happening across {config?.hospitalInfo?.name || 'Kanaka Durga Hospital'} operations today.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            startIcon={<Sliders className="h-3.5 w-3.5 text-accent-ink" />}
            onClick={() => navigate('/hospital-config')}
          >
            Config Studio
          </Button>
          <Button
            variant="teal"
            size="sm"
            startIcon={<Scan className="h-3.5 w-3.5" />}
            onClick={() => navigate('/attendance/frs-device')}
          >
            FRS Device Attendance
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<Users className="h-3.5 w-3.5" />}
            onClick={() => navigate('/employees')}
          >
            Staff Directory
          </Button>
          <Button
            variant="primary"
            size="sm"
            startIcon={<Video className="h-3.5 w-3.5" />}
            onClick={() => navigate('/monitor')}
          >
            CCTV Grid
          </Button>
        </div>
      </div>

      {/* ── Medlink KPI Grid (Phase 4B) ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MedlinkKpiCard
          title="Total Inpatients"
          value="184"
          change="+4 Today"
          isPositive={true}
          icon={Bed}
          note="Across 12 specialized wards"
          colorScheme="teal"
          onClick={() => navigate('/departments')}
        />
        <MedlinkKpiCard
          title="Doctors On Duty"
          value="28 / 32"
          change="94% Active"
          isPositive={true}
          icon={Stethoscope}
          note="Cardiology, ICU, General & OT"
          colorScheme="blue"
          onClick={() => navigate('/employees')}
        />
        <MedlinkKpiCard
          title="Staff Present Today"
          value={`${todayStats.present}`}
          change={`${Math.round((todayStats.present / todayStats.total) * 100)}% Present`}
          isPositive={true}
          icon={UserCheck}
          note={`Of ${todayStats.total} total workforce`}
          colorScheme="green"
          onClick={() => navigate('/attendance')}
        />
        <MedlinkKpiCard
          title="Pending Approvals"
          value={`${pendingLeave.length}`}
          change={pendingLeave.length > 0 ? 'Requires Action' : 'Cleared'}
          isPositive={pendingLeave.length === 0}
          icon={Calendar}
          note="Leave & punch corrections"
          colorScheme="amber"
          onClick={() => navigate('/leave/requests')}
        />
      </div>

      {/* ── Hospital Attendance Trends & Operations Overview ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Attendance Trends Area Chart */}
        <div className="lg:col-span-2 rounded-xl border border-line bg-surface p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Workforce Attendance Trend
              </h2>
              <p className="text-xs text-ink-2 mt-0.5">
                Weekly present vs absent headcount
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                <span className="text-xs font-semibold text-accent-ink">Present</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-crit" />
                <span className="text-xs font-semibold text-ink-2">Absent</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/attendance')}
                className="inline-flex items-center gap-1 text-xs font-bold text-accent-ink hover:underline"
              >
                View Full Roster <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="medlinkPresent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14313A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#F5FAFA" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="medlinkAbsent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#667085" fontSize={11} axisLine={false} tickLine={false} />
                <YAxis stroke="#667085" fontSize={11} axisLine={false} tickLine={false} domain={[220, 300]} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="present" name="Present" stroke="#14313A" strokeWidth={2.5} fill="url(#medlinkPresent)" />
                <Area type="monotone" dataKey="absent" name="Absent" stroke="#ef4444" strokeWidth={1.5} fill="url(#medlinkAbsent)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Copilot & Operations Insights */}
        <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
          <AIChat />
        </div>
      </div>

      {/* ── Department Staff Distribution & Shift Allocation ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Department Workforce Breakdown */}
        <div className="lg:col-span-2 rounded-xl border border-line bg-surface p-6 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Department-Wise Workforce Allocation
              </h2>
              <p className="text-xs text-ink-2 mt-0.5">
                Staff & doctor headcount across active hospital wards
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/departments')}
            >
              All Departments
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {departmentStaffBreakdown.map((dept) => (
              <div
                key={dept.name}
                className="rounded-xl border border-line bg-well p-3.5 transition hover:border-accent"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink truncate">
                    {dept.name}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-accent-ink">
                    {dept.staff}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-ink-2">
                  <span>Doctors: {dept.doctors}</span>
                  <span className="text-ok-ink font-semibold">Ready</span>
                </div>
                {/* Progress bar */}
                <div className="mt-2 h-1.5 w-full rounded-full bg-well overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${Math.min(100, (dept.staff / 68) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Current Shift Status Card */}
        <div className="rounded-xl border border-line bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-ink">
                Active Hospital Shifts
              </h2>
              <Clock className="h-4 w-4 text-accent-ink" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-well p-3 border border-warn/35">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-warn animate-pulse" />
                  <div>
                    <span className="text-xs font-bold text-ink block">
                      Shift A (Morning)
                    </span>
                    <span className="text-[10px] text-warn-ink">
                      06:00 – 14:00 · 128 Assigned
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-extrabold text-warn-ink">
                  CURRENT
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-well p-3 border border-line">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-info" />
                  <div>
                    <span className="text-xs font-bold text-ink block">
                      Shift B (Evening)
                    </span>
                    <span className="text-[10px] text-ink-2">
                      14:00 – 22:00 · 96 Assigned
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-info-ink">
                  Next (2h)
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-well p-3 border border-line">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  <div>
                    <span className="text-xs font-bold text-ink block">
                      Shift C (Night OT)
                    </span>
                    <span className="text-[10px] text-ink-2">
                      22:00 – 06:00 · 64 Assigned
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-accent-ink">
                  Tonight
                </span>
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full mt-4"
            onClick={() => navigate('/shifts/roster')}
          >
            Manage Weekly Rosters
          </Button>
        </div>
      </div>

      {/* ── Hospital Staff & Clinical Specialists Showcase ── */}
      <div className="space-y-6">
        {/* Doctors Directory Preview */}
        <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-well border border-line text-accent-ink">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-bold text-ink">
                  Hospital Doctors & Clinical Specialists
                </h2>
              </div>
              <p className="text-xs text-ink-2 mt-0.5">
                Senior consultants on active OPD consultation and surgical duty
              </p>
            </div>

            <button
              onClick={() => navigate('/employees')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-ink hover:underline"
            >
              <span>View All Doctors ({allStaff.filter(e => e.category === 'Doctors' || e.name.startsWith('Dr.')).length})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {showcaseDoctors.map((doc) => (
              <div
                key={doc.id}
                onClick={() => navigate(`/employees/${doc.id}`)}
                className="group p-4 rounded-xl border border-line bg-well hover:bg-surface hover:border-accent hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start gap-3.5">
                  <div className="relative h-14 w-14 rounded-xl overflow-hidden bg-well border border-line shrink-0">
                    {doc.photo ? (
                      <img src={doc.photo} alt={doc.name} className="h-full w-full object-cover object-top" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-bold text-accent-ink">
                        {doc.name.charAt(0)}
                      </div>
                    )}
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <h3 className="text-xs font-bold text-accent-ink group-hover:text-accent-ink transition-colors truncate">
                      {doc.name}
                    </h3>
                    <p className="text-[11px] font-semibold text-accent-ink truncate">
                      {doc.specialization}
                    </p>
                    <p className="text-[10px] text-ink-2 font-mono">
                      {doc.roomNumber || 'OP Room 102'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between text-[10px]">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold ${
                    doc.availabilityStatus === 'In Surgery'
                      ? 'bg-crit-soft text-crit-ink'
                      : 'bg-ok-soft text-ok-ink'
                  }`}>
                    {doc.availabilityStatus || 'Available'}
                  </span>
                  <span className="text-ink-2 font-medium">{doc.experience || '12 yrs exp'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nursing Team & Staff On Duty Dual Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Nursing Team */}
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-well border border-line text-accent-ink">
                  <HeartPulse className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-accent-ink">Nursing Care & Ward Heads</h3>
                  <p className="text-[11px] text-ink-2">Inpatient care & ICU station management</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/employees')}
                className="text-xs font-semibold text-accent-ink hover:underline"
              >
                View Roster
              </button>
            </div>

            <div className="space-y-2.5">
              {showcaseNurses.map((nurse) => (
                <div
                  key={nurse.id}
                  onClick={() => navigate(`/employees/${nurse.id}`)}
                  className="flex items-center justify-between p-3 rounded-xl border border-line bg-well hover:bg-surface hover:border-accent cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-lg overflow-hidden bg-well border border-line shrink-0">
                      {nurse.photo ? (
                        <img src={nurse.photo} alt={nurse.name} className="h-full w-full object-cover object-top" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-bold text-accent-ink">
                          {nurse.name.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-ink">{nurse.name}</h4>
                      <p className="text-[11px] text-ink-2">{nurse.designation} • {nurse.department}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-well border border-line text-accent-ink">
                      {nurse.shift} Shift
                    </span>
                    <p className="text-[10px] text-ink-2 font-mono mt-0.5">{nurse.shiftTime || '07:00-14:00'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Staff On Duty & Support Roster */}
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-well border border-line text-accent-ink">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-accent-ink">Hospital Personnel On Active Duty</h3>
                  <p className="text-[11px] text-ink-2">Biometrically tracked at Reception & Wards</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-ok-soft text-ok-ink border border-ok/35">
                <span className="h-1.5 w-1.5 rounded-full bg-ok animate-pulse" />
                298 Present Today
              </span>
            </div>

            <div className="space-y-2.5">
              {staffOnDuty.map((s) => (
                <div
                  key={s.id}
                  onClick={() => navigate(`/employees/${s.id}`)}
                  className="flex items-center justify-between p-3 rounded-xl border border-line bg-well hover:bg-surface hover:border-accent cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-lg overflow-hidden bg-well border border-line shrink-0">
                      {s.photo ? (
                        <img src={s.photo} alt={s.name} className="h-full w-full object-cover object-top" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-bold text-accent-ink">
                          {s.name.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-ink">{s.name}</h4>
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-well-2 text-accent-ink">
                          {s.category || s.department}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-2">{s.designation}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] font-bold text-ok-ink">
                      {s.availabilityStatus || 'Active'}
                    </span>
                    <p className="text-[10px] text-ink-2 font-mono mt-0.5">{s.roomNumber || 'Hospital Floor'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Recent Activity & Operations Ledger ── */}
      <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Recent Clinical & Workforce Events
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Live chronological feed of attendance, security, and departmental operations
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/audit')}
          >
            Full Audit Logs
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-well text-accent-ink uppercase font-bold text-[11px]">
                <th className="py-3 px-3">Time</th>
                <th className="py-3 px-3">Staff / Origin</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Operational Event</th>
                <th className="py-3 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {todayActivities.map((act, i) => (
                <tr key={i} className="hover:bg-well transition-colors">
                  <td className="py-3.5 px-3 font-mono font-bold text-ink">
                    {act.time}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-ink">
                    {act.staff}
                  </td>
                  <td className="py-3.5 px-3 text-ink-2">
                    {act.dept}
                  </td>
                  <td className="py-3.5 px-3 text-ink-2">
                    {act.event}
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <Badge color={act.statusColor} size="sm">
                      {act.status}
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
