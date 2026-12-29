import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Siren, TriangleAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { departmentCoverage, todayStats } from '../data/employees';
import { cameraAlerts, cameras } from '../data/cameras';
import { leaveRequests } from '../data/leaves';
import { getStaffingInsights } from '../services/aiService';
import { Card, Meter, Pill, Ring, TONES } from '../components/ui';
import { axis, ChartTip, grid, Legend } from '../components/charts';
import DashboardHero from '../components/dashboards/DashboardHero';
import AIChat from '../components/AIChat';
import EmployeeSelfServiceDashboard from '../components/dashboards/EmployeeSelfServiceDashboard';
import DoctorDashboard from '../components/dashboards/DoctorDashboard';
import NurseDashboard from '../components/dashboards/NurseDashboard';
import { LabStaffDashboard, OpdStaffDashboard, OtStaffDashboard, PhysioStaffDashboard, ReceptionDashboard } from '../components/dashboards/ClinicalAlliedDashboards';
import {
  AttendanceOfficerDashboard, DhobiDashboard, HodDashboard, HousekeepingSupervisorDashboard, ManagementDashboard,
  PayrollOfficerDashboard, SecurityGuardDashboard, SecuritySupervisorDashboard,
} from '../components/dashboards/OperationsSupportDashboards';
import { cn } from '@/utils';

const attendanceTrend = [
  { day: 'Mon', present: 271, absent: 18 }, { day: 'Tue', present: 280, absent: 12 }, { day: 'Wed', present: 275, absent: 15 },
  { day: 'Thu', present: 283, absent: 10 }, { day: 'Fri', present: 278, absent: 14 }, { day: 'Sat', present: 256, absent: 12 },
  { day: 'Today', present: 278, absent: 12 },
];

const FEED = [
  { time: '07:02', event: 'Shift A check-in sweep completed', source: 'Biometric', tone: 'neutral' },
  { time: '09:12', event: 'OPD high footfall detected by AI', source: 'CAM-OPD-01', tone: 'warn' },
  { time: '10:05', event: 'Possible unauthorized zone entry', source: 'CAM-ICU-03', tone: 'warn' },
  { time: '10:42', event: 'Fall event detected — paramedic alerted', source: 'CAM-ICU-03', tone: 'crit' },
  { time: '11:30', event: 'Camera offline — OT Entrance', source: 'CAM-OT-01', tone: 'crit' },
  { time: '13:22', event: 'Restricted zone proximity alert', source: 'CAM-ICU-01', tone: 'warn' },
];

const TASKS = {
  Aayah: { customTitle: 'Ward assistance', assignedArea: 'Ward B Inpatient', tasksList: [{ name: 'Linen change & bed-making in Ward B', done: true }, { name: 'Bedside assistance for Patient 1024', done: true }, { name: 'Pantry meal tray delivery', done: false }] },
  Sweeper: { customTitle: 'Floors and corridors', assignedArea: 'Corridor A & Ward B', tasksList: [{ name: 'Corridor A floor scrubbing', done: true }, { name: 'Ward B wet mop & sanitizer refill', done: true }, { name: 'Emergency entry dry mop', done: false }] },
  Scavenger: { customTitle: 'Biomedical waste', assignedArea: 'Waste Storage Yard', tasksList: [{ name: 'Yellow biohazard bag collection from OT', done: true }, { name: 'Red plastic sharps bin audit', done: true }, { name: 'Puncture-proof needle burner check', done: false }] },
};

const More = ({ to, children }) => <Link to={to} className="btn-ghost btn-sm">{children}<ArrowRight className="h-4 w-4" aria-hidden /></Link>;

function HospitalDashboard() {
  const { hasPermission } = useAuth();
  const seesCameras = hasPermission('monitor');
  const seesActivity = hasPermission('activity');
  const alerts = cameraAlerts.filter((a) => a.status !== 'Resolved');
  const pending = leaveRequests.filter((l) => l.status === 'Pending');
  const issues = getStaffingInsights(departmentCoverage).filter((i) => i.severity !== 'Info');
  const urgent = alerts.find((a) => a.severity === 'Critical');
  const coverage = [...departmentCoverage].sort((a, b) => a.coverage - b.coverage);
  const presentPct = Math.round((todayStats.present / todayStats.total) * 100);

  return (
    <div className="space-y-5">
      <DashboardHero title="Kanakadurga Nursing Home" detail="Here is how the hospital is running today"
        stats={[
          { label: 'Total staff', value: todayStats.total, note: 'All departments' },
          { label: 'On leave', value: todayStats.onLeave, note: `${pending.length} waiting for approval`, tone: 'info' },
          { label: 'Absent', value: todayStats.absent, note: 'Unplanned', tone: 'warn' },
          seesCameras
            ? { label: 'Open alerts', value: alerts.length, note: `${cameras.filter((c) => c.status === 'Online').length} of ${cameras.length} cameras online`, tone: 'crit' }
            : { label: 'Off or away on duty', value: todayStats.weeklyOff + todayStats.onDuty, note: `${todayStats.weeklyOff} weekly off, ${todayStats.onDuty} external duty` },
        ]}>
        <div className="flex items-center gap-6">
          <Ring size={148} stroke={13} value={presentPct} label={`${presentPct}% of staff present`}><span className="text-4xl font-semibold leading-none tracking-tight tabular-nums">{todayStats.present}</span><span className="mt-1.5 text-sm text-ink-2">present</span></Ring>
          <dl className="space-y-2.5 text-sm">{[['Of all staff', `${presentPct}%`], ['Weekly off', todayStats.weeklyOff], ['External duty', todayStats.onDuty]].map(([k, v]) => <div key={k}><dt className="text-ink-2">{k}</dt><dd className="text-lg font-semibold leading-tight tabular-nums">{v}</dd></div>)}</dl>
        </div>
      </DashboardHero>

      {seesCameras && urgent && (
        <Link to="/monitor/alerts" className="surface surface-link flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 sm:px-6">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-crit text-white"><Siren className="h-6 w-6" aria-hidden /></span>
          <span className="min-w-0 flex-1 basis-60"><span className="block text-lg font-semibold">{urgent.message}</span><span className="block text-sm text-ink-2">{urgent.camera}, {urgent.time}. Someone needs to check this.</span></span>
          <span className="font-semibold text-accent-ink">Review</span>
        </Link>
      )}

      <div className="grid items-stretch gap-5 lg:grid-cols-3">
        <Card title="Attendance this week" description="People present and absent each day" className="lg:col-span-2" action={<More to="/attendance">Attendance</More>}>
          <div className="mb-4"><Legend items={[{ label: 'Present', color: 'var(--accent)' }, { label: 'Absent', color: 'var(--crit)' }]} /></div>
          <div className="h-44" role="img" aria-label="Present staff per day this week, from 256 to 283">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrend} syncId="week" margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <defs><linearGradient id="present" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.32} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid {...grid} /><XAxis dataKey="day" hide /><YAxis {...axis} domain={[240, 290]} tickCount={3} />
                <Tooltip content={<ChartTip />} cursor={{ stroke: 'var(--line-2)' }} />
                <Area type="monotone" dataKey="present" name="Present" stroke="var(--accent)" strokeWidth={3} fill="url(#present)" activeDot={{ r: 5, stroke: 'var(--raised)', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 h-24" role="img" aria-label="Absent staff per day this week, from 10 to 18">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrend} syncId="week" margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid {...grid} /><XAxis {...axis} dataKey="day" /><YAxis {...axis} domain={[0, 20]} tickCount={3} />
                <Tooltip content={<ChartTip />} cursor={{ stroke: 'var(--line-2)' }} />
                <Area type="monotone" dataKey="absent" name="Absent" stroke="var(--crit)" strokeWidth={2.5} fill="var(--crit)" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        {seesCameras ? (
          <Card title="Active alerts" action={<Pill tone="crit">{`${alerts.length} open`}</Pill>} flush className="flex flex-col" bodyClassName="flex flex-1 flex-col">
            <ul className="flex-1 divide-y divide-line">
              {alerts.map((a) => (
                <li key={a.id} className="flex gap-3.5 px-5 py-3 sm:px-6"><span className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', a.severity === 'Critical' ? 'bg-crit' : a.severity === 'High' ? 'bg-warn' : 'bg-ink-3')} aria-hidden /><span className="min-w-0 flex-1"><span className="flex justify-between gap-2 text-sm font-semibold">{a.type}<span className="font-normal text-ink-2">{a.severity}</span></span><span className="block text-xs text-ink-2">{a.camera}, {a.time}</span></span></li>
              ))}
            </ul>
            <div className="border-t border-line p-3"><More to="/monitor/alerts">All incidents</More></div>
          </Card>
        ) : (
          <Card title="Leave to decide" action={<More to="/leave/pending">All</More>} flush><ul className="divide-y divide-line">{pending.map((l) => <li key={l.id} className="px-5 py-3 sm:px-6"><p className="text-sm font-semibold">{l.employeeName}</p><p className="text-xs text-ink-2">{l.department}, {l.leaveType}, {l.days} days</p></li>)}</ul></Card>
        )}
      </div>

      <div className={cn('grid items-start gap-5', seesActivity && 'lg:grid-cols-2')}>
        <Card title="Department staffing" description="People here compared with people needed, lowest first" action={<More to="/departments">Departments</More>}>
          <ul className={cn('gap-x-12 space-y-3.5', !seesActivity && 'lg:columns-2')}>
            {coverage.map((d) => {
              const tone = d.coverage >= 90 ? 'accent' : d.coverage >= 85 ? 'warn' : 'crit';
              return <li key={d.dept} className="flex items-center gap-4 text-sm"><span className="w-28 shrink-0 truncate font-medium">{d.dept}</span><Meter value={d.coverage} tone={tone} label={`${d.dept} coverage`} className="h-2.5 flex-1" /><span className="hidden w-14 text-right text-xs tabular-nums text-ink-2 sm:block">{d.present}/{d.required}</span><span className={cn('w-11 text-right font-semibold tabular-nums', TONES[tone].ink)}>{d.coverage}%</span></li>;
            })}
          </ul>
          {issues.length > 0 && <ul className="mt-5 space-y-2 rounded-2xl bg-warn-soft p-4 text-sm text-warn-ink">{issues.map((i) => <li key={i.dept} className="flex gap-2.5"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{i.message}</li>)}</ul>}
        </Card>
        {seesActivity && (
          <Card title="Today so far" description="Check-ins and camera events" action={<More to="/activity">Activity</More>}>
            <ol className="relative space-y-5 before:absolute before:bottom-3 before:left-[4.1rem] before:top-3 before:w-px before:bg-line-2">
              {FEED.map((e) => <li key={e.time} className="relative flex gap-8"><span className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums">{e.time}</span><span className={cn('absolute left-[3.78rem] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-raised', TONES[e.tone].solid)} aria-hidden /><span><span className="block text-sm font-medium">{e.event}</span><span className="block text-xs text-ink-2">{e.source}</span></span></li>)}
            </ol>
          </Card>
        )}
      </div>
      <AIChat />
    </div>
  );
}

export default function Dashboard() {
  const { user, ROLES } = useAuth();
  switch (user?.role) {
    case ROLES.DOCTOR: return <DoctorDashboard />;
    case ROLES.NURSE: return <NurseDashboard />;
    case ROLES.ICU_STAFF: return <NurseDashboard isIcu />;
    case ROLES.OPD_STAFF: return <OpdStaffDashboard />;
    case ROLES.LAB_STAFF: return <LabStaffDashboard />;
    case ROLES.OT_STAFF: return <OtStaffDashboard />;
    case ROLES.PHYSIO_STAFF: return <PhysioStaffDashboard />;
    case ROLES.RECEPTIONIST: return <ReceptionDashboard />;
    case ROLES.HOUSEKEEPING_SUPERVISOR: return <HousekeepingSupervisorDashboard />;
    case ROLES.DHOBI: return <DhobiDashboard />;
    case ROLES.SECURITY_SUPERVISOR: return <SecuritySupervisorDashboard />;
    case ROLES.SECURITY_GUARD: return <SecurityGuardDashboard />;
    case ROLES.ATTENDANCE_OFFICER: return <AttendanceOfficerDashboard />;
    case ROLES.PAYROLL_OFFICER: return <PayrollOfficerDashboard />;
    case ROLES.MANAGEMENT: return <ManagementDashboard />;
    case ROLES.HOD: return <HodDashboard />;
    case ROLES.AAYAH: return <EmployeeSelfServiceDashboard {...TASKS.Aayah} />;
    case ROLES.SWEEPER: return <EmployeeSelfServiceDashboard {...TASKS.Sweeper} />;
    case ROLES.SCAVENGER: return <EmployeeSelfServiceDashboard {...TASKS.Scavenger} />;
    case ROLES.EMPLOYEE: return <EmployeeSelfServiceDashboard />;
    default: return <HospitalDashboard />;
  }
}
