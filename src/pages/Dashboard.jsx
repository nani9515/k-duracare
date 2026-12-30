import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Scan, ScrollText, Siren, Sliders, Users, Video } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { getAllEmployees } from '../services/employeeService';
import { alerts as alertStore, clockText, leaves, nowMinutes, toMinutes, useCameras, useCorrections, useHospital, useShiftPatterns, useToday, useWeek } from '../data/live';
import { ago } from '../utils/time';
import { Avatar, Card, DataTable, Pill, Ring, TONES } from '../components/ui';
import { axis, ChartTip, grid, Legend } from '../components/charts';
import AIChat from '../components/AIChat';
import DashboardHero from '../components/dashboards/DashboardHero';
import EmployeeSelfServiceDashboard from '../components/dashboards/EmployeeSelfServiceDashboard';
import DoctorDashboard from '../components/dashboards/DoctorDashboard';
import NurseDashboard from '../components/dashboards/NurseDashboard';
import { LabStaffDashboard, OpdStaffDashboard, OtStaffDashboard, PhysioStaffDashboard, ReceptionDashboard, useDuty } from '../components/dashboards/ClinicalAlliedDashboards';
import {
  AttendanceOfficerDashboard, CoverageList, DhobiDashboard, HodDashboard, HousekeepingSupervisorDashboard, LeaveQueue, ManagementDashboard,
  PayrollOfficerDashboard, SecurityGuardDashboard, SecuritySupervisorDashboard,
} from '../components/dashboards/OperationsSupportDashboards';
import { cn } from '@/utils';

const TASKS = {
  Aayah: { customTitle: 'Ward assistance', assignedArea: 'Ward B Inpatient', tasksList: [{ name: 'Linen change and bed-making in Ward B' }, { name: 'Bedside assistance for Patient 1024' }, { name: 'Pantry meal tray delivery' }] },
  Sweeper: { customTitle: 'Floors and corridors', assignedArea: 'Corridor A and Ward B', tasksList: [{ name: 'Corridor A floor scrubbing' }, { name: 'Ward B wet mop and sanitizer refill' }, { name: 'Emergency entry dry mop' }] },
  Scavenger: { customTitle: 'Biomedical waste', assignedArea: 'Waste Storage Yard', tasksList: [{ name: 'Yellow biohazard bag collection from OT' }, { name: 'Red plastic sharps bin audit' }, { name: 'Puncture-proof needle burner check' }] },
};

const More = ({ to, children }) => <Link to={to} className="btn-ghost btn-sm">{children}<ArrowRight className="h-4 w-4" aria-hidden /></Link>;
const Photo = ({ person, className = 'h-12 w-12' }) => (person.photo ? <img src={person.photo} alt="" loading="lazy" className={cn('shrink-0 rounded-2xl object-cover object-top', className)} /> : <Avatar name={person.name} />);
const isDoctor = (e) => e.category === 'Doctors' || e.name.startsWith('Dr.');

function ShiftsNow({ today }) {
  const shifts = useShiftPatterns().filter((s) => today?.byShift[s.id]);
  const now = nowMinutes();
  const state = (s) => {
    const from = toMinutes(s.start); const to = toMinutes(s.end);
    const on = to <= from ? now >= from || now < to : now >= from && now < to;
    if (on) return ['On now', 'ok'];
    const wait = (from - now + 1440) % 1440;
    return [`In ${wait >= 60 ? `${Math.floor(wait / 60)}h ` : ''}${wait % 60}m`, 'neutral'];
  };
  return (
    <Card title="Shifts today" action={<More to="/shifts/roster">Weekly roster</More>} flush>
      <ul className="divide-y divide-line">
        {shifts.map((s) => { const [text, tone] = state(s); return (
          <li key={s.id} className="flex items-center gap-4 px-5 py-3.5 sm:px-6"><span className={cn('h-9 w-1.5 rounded-full', TONES[s.tone].solid)} aria-hidden /><span className="min-w-0 flex-1"><span className="block font-semibold">{s.name}</span><span className="block text-sm tabular-nums text-ink-2">{clockText(s.start)} to {clockText(s.end)}, {today.byShift[s.id]} people</span></span><Pill tone={tone} dot>{text}</Pill></li>
        ); })}
      </ul>
    </Card>
  );
}

function PeopleList({ title, description, people, note, action }) {
  return (
    <Card title={title} description={description} action={action} flush>
      <ul className="divide-y divide-line">
        {people.map((p) => (
          <li key={p.id}><Link to={`/employees/${p.id}`} className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-well sm:px-6"><Photo person={p} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-sm text-ink-2">{p.designation}, {p.department}</span></span><span className="shrink-0 text-right text-sm">{note(p)}</span></Link></li>
        ))}
      </ul>
    </Card>
  );
}

function HospitalDashboard() {
  const { hasPermission } = useAuth();
  const { config } = useHospitalConfig();
  const duty = useDuty();
  const seesCameras = hasPermission('monitor');
  const today = useToday();
  const week = useWeek();
  const cams = useCameras(5000);
  const { inpatients, occupancy, beds } = useHospital();
  const corrections = useCorrections();
  const pending = leaves.use().filter((l) => l.status === 'Pending');
  const alerts = alertStore.use().filter((a) => a.status !== 'Resolved');
  const urgent = seesCameras && alerts.find((a) => a.severity === 'Critical');
  const staff = getAllEmployees();
  const doctors = staff.filter(isDoctor);
  const punches = today?.rows || [];
  const hereNow = new Map(punches.filter((r) => !r.check_out).map((r) => [r.employee_id, r]));
  const since = (p) => (hereNow.has(p.id) ? <><span className="block font-semibold text-ok-ink">Here now</span><span className="text-xs tabular-nums text-ink-2">since {hereNow.get(p.id).check_in_ist_time}</span></> : <><span className="block text-ink-2">Not in</span><span className="text-xs text-ink-2">{p.shift} shift</span></>);
  const onDuty = staff.filter((e) => hereNow.has(e.id) && !isDoctor(e) && e.department !== 'Nursing').sort((a, b) => hereNow.get(b.id).check_in.localeCompare(hereNow.get(a.id).check_in)).slice(0, 5);
  const heads = staff.filter((e) => e.department === 'Nursing' || e.category === 'Nurses');
  const nurses = [...heads.filter((e) => hereNow.has(e.id)), ...heads.filter((e) => !hereNow.has(e.id))].slice(0, 5);

  const events = [
    ...punches.flatMap((r) => [
      { at: r.check_in, who: r.employee_name, dept: r.department, what: 'Checked in', status: r.late_minutes > 0 ? `Late ${r.late_minutes} min` : 'On time', tone: r.late_minutes > 0 ? 'warn' : 'ok' },
      r.check_out && { at: r.check_out, who: r.employee_name, dept: r.department, what: `Checked out after ${r.total_working_duration}`, status: 'Complete', tone: 'info' },
    ]),
    ...(seesCameras ? alerts.filter((a) => a.at).map((a) => ({ at: a.at, who: a.camera, dept: 'Cameras', what: a.message, status: a.severity, tone: a.severity === 'Critical' ? 'crit' : 'warn' })) : []),
  ].filter((e) => e && e.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

  return (
    <div className="space-y-5">
      <DashboardHero title={config?.hospitalInfo?.name || 'Kanaka Durga Hospital'} detail="Here is how the hospital is running today"
        action={(
          <>
            {hasPermission('hospital_config') && <Link to="/hospital-config" className="btn-secondary"><Sliders className="h-4 w-4" aria-hidden />Config Studio</Link>}
            {hasPermission('frs_device_attendance') && <Link to="/attendance/frs-device" className="btn-secondary"><Scan className="h-4 w-4" aria-hidden />FRS devices</Link>}
            <Link to="/employees" className="btn-secondary"><Users className="h-4 w-4" aria-hidden />Staff directory</Link>
            {seesCameras && <Link to="/monitor" className="btn-secondary"><Video className="h-4 w-4" aria-hidden />CCTV grid</Link>}
            {hasPermission('audit') && <Link to="/audit" className="btn-secondary"><ScrollText className="h-4 w-4" aria-hidden />Audit trail</Link>}
            {duty.punch}
          </>
        )}
        stats={[
          hasPermission('patients') ? { label: 'Inpatients', value: inpatients.length, note: `${occupancy}% of ${beds.length} beds in use` } : { label: 'Late today', value: today?.late ?? 0, note: 'More than the grace time', tone: 'warn' },
          { label: 'Doctors here now', value: today?.byDept.Doctors?.onDuty ?? 0, note: `of ${doctors.length} on staff`, tone: 'ok' },
          { label: 'Waiting for approval', value: pending.length + corrections.pending.length, note: `${pending.length} leave, ${corrections.pending.length} corrections`, tone: pending.length ? 'warn' : 'neutral' },
          seesCameras
            ? { label: 'Open camera alerts', value: alerts.length, note: `${cams.filter((c) => c.status !== 'Offline').length} of ${cams.length} cameras online`, tone: alerts.length ? 'crit' : 'ok' }
            : { label: 'On leave', value: today?.onLeave ?? 0, note: `${today?.off ?? 0} on weekly off`, tone: 'info' },
        ]}>
        <div className="flex items-center gap-6">
          <Ring size={148} stroke={13} value={today?.cover ?? 0} label={`${today?.cover ?? 0}% of the staff due so far have come in`}><span className="text-4xl font-semibold leading-none tracking-tight tabular-nums">{today?.onDuty ?? 0}</span><span className="mt-1.5 text-sm text-ink-2">here now</span></Ring>
          <dl className="space-y-2.5 text-sm">{[['Came in today', today?.present ?? 0], ['Absent', today?.absent ?? 0], ['Start later', today?.notDue ?? 0]].map(([k, v]) => <div key={k}><dt className="text-ink-2">{k}</dt><dd className="text-lg font-semibold leading-tight tabular-nums">{v}</dd></div>)}</dl>
        </div>
      </DashboardHero>

      {urgent && (
        <Link to="/monitor/alerts" className="surface surface-link flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 sm:px-6">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-crit-soft text-crit-ink"><Siren className="h-6 w-6" aria-hidden /></span>
          <span className="min-w-0 flex-1 basis-60"><span className="block text-lg font-semibold">{urgent.message}</span><span className="block text-sm text-ink-2">{urgent.camera}, {urgent.at ? ago(urgent.at) : urgent.time}. Someone needs to check this.</span></span>
          <span className="font-semibold text-accent-ink">Review</span>
        </Link>
      )}

      <div className="grid items-stretch gap-5 lg:grid-cols-3">
        <Card title="Attendance this week" description="People present, late and absent each day" className="lg:col-span-2" action={<More to="/attendance">Attendance</More>}>
          <div className="mb-4"><Legend items={[{ label: 'Present', color: 'var(--accent)' }, { label: 'Late', color: 'var(--warn)' }, { label: 'Absent', color: 'var(--crit)' }]} /></div>
          <div className="h-64" role="img" aria-label={`People present each day: ${week.map((d) => `${d.day} ${d.present}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={week} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <defs><linearGradient id="present" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.32} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid {...grid} /><XAxis {...axis} dataKey="day" /><YAxis {...axis} tickCount={5} />
                <Tooltip content={<ChartTip />} cursor={{ stroke: 'var(--line-2)' }} />
                <Area type="monotone" dataKey="present" name="Present" stroke="var(--accent)" strokeWidth={3} fill="url(#present)" activeDot={{ r: 5, stroke: 'var(--raised)', strokeWidth: 2 }} />
                <Area type="monotone" dataKey="late" name="Late" stroke="var(--warn)" strokeWidth={2.5} fill="none" />
                <Area type="monotone" dataKey="absent" name="Absent" stroke="var(--crit)" strokeWidth={2.5} fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <ShiftsNow today={today} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Department staffing" description="People who came in against people due so far, lowest first" action={<More to="/departments">Departments</More>}><CoverageList today={today} /></Card>
        <div className="space-y-5">
          <AIChat />
          <Card title="Leave to decide" flush action={<More to="/leave/pending">All</More>}><LeaveQueue rows={pending.slice(0, 4)} /></Card>
        </div>
      </div>

      <Card title="Doctors and specialists" action={<More to="/employees">{`All ${doctors.length} doctors`}</More>}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {doctors.slice(0, 4).map((d) => (
            <li key={d.id}><Link to={`/employees/${d.id}`} className="block h-full rounded-2xl bg-well p-4 transition-colors hover:bg-well-2">
              <span className="flex items-center gap-3.5"><Photo person={d} className="h-16 w-16" /><span className="min-w-0"><span className="block font-semibold leading-snug">{d.name}</span><span className="line-clamp-2 text-sm text-ink-2">{d.specialization}</span></span></span>
              <span className="mt-3 flex items-center justify-between gap-2 text-sm"><Pill tone={hereNow.has(d.id) ? 'ok' : 'neutral'} dot>{hereNow.has(d.id) ? 'Here now' : 'Not in'}</Pill><span className="text-ink-2">{d.experience}</span></span>
              <span className="mt-2 block text-xs text-ink-2">{d.roomNumber}</span>
            </Link></li>
          ))}
        </ul>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <PeopleList title="Nursing and ward heads" people={nurses} note={since} action={<More to="/employees">Directory</More>} />
        <PeopleList title="Staff on duty" description="Latest to check in" people={onDuty} note={since} action={<Pill tone="ok" dot>{`${today?.onDuty ?? 0} here now`}</Pill>} />
      </div>

      <Card title="Recent events" description="Check-ins, check-outs and camera alerts as they happen" flush action={hasPermission('audit') && <More to="/audit">Full audit log</More>}>
        <DataTable caption="Recent events" rows={events} rowKey={(e) => `${e.at}${e.who}${e.what}`} columns={[
          { key: 'at', label: 'Time', render: (e) => <span className="whitespace-nowrap tabular-nums">{ago(e.at)}</span> },
          { key: 'who', label: 'Who', render: (e) => <span className="whitespace-nowrap font-semibold">{e.who}</span> }, { key: 'dept', label: 'Department' }, { key: 'what', label: 'What happened', className: 'min-w-56' },
          { key: 'status', label: 'Status', render: (e) => <Pill tone={e.tone} dot>{e.status}</Pill> },
        ]} />
      </Card>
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
