import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ShieldCheck, Ticket, TriangleAlert, Video, Wallet, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { HOUSEKEEPING_ZONES, LAUNDRY_INVENTORY, SECURITY_POSTS } from '../../data/clinicalData';
import { departmentCoverage } from '../../data/employees';
import { leaveRequests } from '../../data/leaves';
import { cameraAlerts, cameras } from '../../data/cameras';
import { Avatar, Card, EmptyState, Meter, Pill, Ring, toneFor } from '../ui';
import DashboardHero, { SHIFT, WorkRow } from './DashboardHero';
import { cn } from '@/utils';

const coverTone = (v) => (v >= 90 ? 'ok' : v >= 82 ? 'warn' : 'crit');
const More = ({ to, children }) => <Link to={to} className="btn-ghost btn-sm">{children}<ArrowRight className="h-4 w-4" aria-hidden /></Link>;

export function HousekeepingSupervisorDashboard() {
  const { user } = useAuth();
  const [zones, setZones] = useState(HOUSEKEEPING_ZONES);
  const verify = (name) => {
    setZones((prev) => prev.map((z) => (z.zone === name ? { ...z, status: 'Clean & Certified', rating: '100% Sterile' } : z)));
    toast.success(`${name} verified.`);
  };
  return (
    <div className="space-y-5">
      <DashboardHero title="Housekeeping" detail={`${user?.title}, NABH Infection Control Standard`} shift={SHIFT.A}
        stats={[
          { label: 'Sanitation staff', value: 54 }, { label: 'On shift', value: 48, note: '89% of the team', tone: 'ok' },
          { label: 'Away today', value: 6, note: '4 absent, 2 on leave', tone: 'warn' }, { label: 'Average audit score', value: '96.8%' },
        ]} />
      <Card title="Cleaning rounds" description="Verify a zone once you have checked it" flush>
        <ul className="divide-y divide-line">
          {zones.map((z) => {
            const certified = z.status === 'Clean & Certified';
            const score = parseInt(z.rating, 10);
            return (
              <WorkRow key={z.zone} lead={<Ring size={56} stroke={5} value={score} tone={score >= 95 ? 'ok' : 'warn'} label={z.rating}><span className="text-sm font-semibold tabular-nums">{score}</span></Ring>}
                title={z.zone} detail={z.staff} meta={`${z.frequency}. Last ${z.lastCleaned}, next ${z.nextDue}`}
                trailing={<><Pill dot>{z.status}</Pill>{certified ? <span className="flex min-w-24 items-center justify-center gap-1.5 text-sm font-semibold text-ok-ink"><Check className="h-4 w-4" aria-hidden />Verified</span> : <button type="button" onClick={() => verify(z.zone)} aria-label={`Verify ${z.zone}`} className="btn-secondary min-w-24">Verify</button>}</>} />
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

export function DhobiDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-5">
      <DashboardHero title="Laundry and linen" detail={`${user?.title}, basement laundry complex`} shift={SHIFT.G}
        stats={[
          { label: 'Received today', value: 150, unit: 'pieces' }, { label: 'Washed', value: 130, note: 'Disinfected', tone: 'ok' },
          { label: 'Drying or pressing', value: 20, tone: 'warn' }, { label: 'OT sterile packs', value: 18, note: 'Dispatched' },
        ]} />
      <Card title="Today’s linen" flush>
        <ul className="divide-y divide-line">
          {LAUNDRY_INVENTORY.map((i) => {
            const pct = (i.processed / i.received) * 100;
            return (
              <li key={i.item} className="grid items-center gap-x-8 gap-y-2 px-5 py-4 sm:px-6 md:grid-cols-[1.1fr_1fr_11rem]">
                <div><p className="font-semibold">{i.item}</p><p className="text-sm text-ink-2">{i.received} received, {i.pending ? `${i.pending} still to wash` : 'all washed'}{i.rejected ? `, ${i.rejected} rejected` : ''}</p></div>
                <div className="flex items-center gap-4"><Meter value={pct} tone={pct === 100 ? 'ok' : 'accent'} label={`${i.item} washed`} className="h-2.5 flex-1" /><span className="w-16 text-right text-sm font-semibold tabular-nums">{i.processed} / {i.received}</span></div>
                <div className="md:text-right"><Pill tone={pct === 100 ? 'ok' : toneFor(i.status)}>{i.status}</Pill></div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

export function SecuritySupervisorDashboard() {
  const { user } = useAuth();
  const open = cameraAlerts.filter((a) => a.status !== 'Resolved');
  return (
    <div className="space-y-5">
      <DashboardHero title="Security operations" detail={user?.title} shift={SHIFT.G}
        action={<Link to="/monitor/cameras" className="btn-primary min-h-13 px-6 text-base"><Video className="h-5 w-5" aria-hidden />Open cameras</Link>}
        stats={[
          { label: 'Cameras online', value: cameras.filter((c) => c.status === 'Online').length, note: `of ${cameras.length}`, tone: 'ok' }, { label: 'Active AI alerts', value: 3, note: 'Corridor loitering', tone: 'warn' },
          { label: 'Restricted entries', value: 2, note: 'ICU after hours', tone: 'crit' }, { label: 'Guards present', value: '11 of 12', note: '100% post coverage' },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Guard posts" flush>
          <ul className="divide-y divide-line">
            {SECURITY_POSTS.map((p) => <WorkRow key={p.post} lead={<Avatar name={p.guard} />} title={p.post} detail={`${p.guard}, ${p.shift}`}
              meta={p.visitorsLogged !== undefined ? `${p.visitorsLogged} visitors, ${p.vehicleChecks} vehicle checks` : p.checkpointsDone ? `${p.checkpointsDone} checkpoints` : p.alertStatus} trailing={<Pill dot>{p.status}</Pill>} />)}
          </ul>
        </Card>
        <Card title="Needs review" action={<More to="/monitor/alerts">All events</More>} flush>
          <ul className="divide-y divide-line">{open.slice(0, 4).map((a) => <WorkRow key={a.id} title={a.type} detail={a.message} meta={`${a.camera}, ${a.time}`} trailing={<Pill tone={a.severity === 'Critical' ? 'crit' : 'warn'}>{a.severity}</Pill>} />)}</ul>
        </Card>
      </div>
    </div>
  );
}

export function SecurityGuardDashboard() {
  const [count, setCount] = useState(84);
  const [passes, setPasses] = useState([]);
  const issue = (e) => {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get('visitor');
    setCount((c) => c + 1);
    setPasses((p) => [{ name, time: new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) }, ...p]);
    toast.success(`Gate pass issued to ${name}.`);
    e.currentTarget.reset();
    e.currentTarget.elements.visitor.focus();
  };
  return (
    <div className="space-y-5">
      <DashboardHero title="Main gate" detail="Shift C, 07:00 PM – 08:00 AM" shift={SHIFT.C}
        stats={[
          { label: 'Post status', value: 'On duty', tone: 'ok' }, { label: 'Visitors logged', value: count },
          { label: 'Vehicle checks', value: 32 }, { label: 'Patrol checkpoints', value: '18 of 24', tone: 'info' },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Log a visitor">
          <form onSubmit={issue} className="space-y-4">
            <label className="block"><span className="mb-2 block text-ink-2">Visitor’s name, and the patient they are visiting</span><input name="visitor" required autoComplete="off" className="input-field min-h-14 text-lg" /></label>
            <button type="submit" className="btn-primary min-h-14 w-full text-lg sm:w-auto sm:px-10"><Ticket className="h-5 w-5" aria-hidden />Issue gate pass</button>
          </form>
        </Card>
        <Card title="Passes this session" flush>
          {passes.length ? <ul className="divide-y divide-line">{passes.map((p, i) => <WorkRow key={passes.length - i} title={p.name} trailing={<span className="text-sm text-ink-2">{p.time}</span>} />)}</ul>
            : <EmptyState icon={Ticket} title="No passes yet">Each pass you issue is listed here with its time.</EmptyState>}
        </Card>
      </div>
    </div>
  );
}

export function AttendanceOfficerDashboard() {
  const [corrections, setCorrections] = useState([
    { id: 'COR-001', name: 'Priya Sharma', dept: 'Reception', type: 'Punch Missing', reason: 'Biometric terminal 2 offline' },
    { id: 'COR-002', name: 'Kavitha Nair', dept: 'OT', type: 'Late Regularization', reason: 'Emergency Cesarean section call' },
    { id: 'COR-003', name: 'Kumar Swamy', dept: 'ICU', type: 'Shift Correction', reason: 'Substituted for nurse on sick leave' },
  ]);
  const decide = (c, approved) => {
    setCorrections((prev) => prev.filter((x) => x.id !== c.id));
    toast.success(`${c.name}’s request was ${approved ? 'approved' : 'declined'}.`);
  };
  return (
    <div className="space-y-5">
      <DashboardHero title="Attendance operations" detail="3 biometric gateways active" shift={SHIFT.G}
        action={<Link to="/attendance" className="btn-primary">Open today’s muster</Link>}
        stats={[
          { label: 'Present', value: 278, tone: 'ok' }, { label: 'Absent', value: 12, tone: 'crit' }, { label: 'Late', value: 18, tone: 'warn' },
          { label: 'Missing punches', value: 7 }, { label: 'To decide', value: corrections.length, tone: 'info' },
        ]} />
      <Card title="Corrections to decide" flush action={<More to="/attendance/corrections">All corrections</More>}>
        {corrections.length ? (
          <ul className="divide-y divide-line">
            {corrections.map((c) => <WorkRow key={c.id} lead={<Avatar name={c.name} />} title={`${c.name}, ${c.dept}`} detail={c.reason} meta={`${c.type}, ${c.id}`}
              trailing={<><button type="button" onClick={() => decide(c, false)} className="btn-ghost" aria-label={`Decline ${c.name}`}><X className="h-4 w-4" aria-hidden />Decline</button><button type="button" onClick={() => decide(c, true)} className="btn-primary" aria-label={`Approve ${c.name}`}><Check className="h-4 w-4" aria-hidden />Approve</button></>} />)}
          </ul>
        ) : <EmptyState icon={Check} title="All corrections are decided">New requests will appear here.</EmptyState>}
      </Card>
    </div>
  );
}

export function PayrollOfficerDashboard() {
  const stages = [['In this cycle', 326], ['Reviewed', 300], ['Approved by management', 280], ['Finalised and paid', 260]];
  return (
    <div className="space-y-5">
      <DashboardHero title="Payroll" detail="September 2026 batch" shift={SHIFT.G}
        action={<Link to="/payroll/process" className="btn-primary min-h-13 px-6 text-base"><Wallet className="h-5 w-5" aria-hidden />Continue this month’s run</Link>}
        stats={[{ label: 'Employees in cycle', value: 326 }, { label: 'Reviewed', value: 300, tone: 'info' }, { label: 'Approved', value: 280, note: 'By management', tone: 'warn' }, { label: 'Finalised', value: 260, note: 'Paid out', tone: 'ok' }]} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Where the batch stands">
          <ol className="space-y-5">{stages.map(([label, n]) => <li key={label}><div className="mb-2 flex justify-between text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-ink-2">{n} staff</span></div><Meter value={(n / 326) * 100} label={label} className="h-3" /></li>)}</ol>
        </Card>
        <Card title="September in rupees">
          <dl className="divide-y divide-line">{[['Gross salary', '₹78,40,000'], ['Approved overtime', '+ ₹12,84,000', 'text-ok-ink'], ['LOP and deductions', '− ₹8,20,000', 'text-crit-ink']].map(([k, v, c]) => <div key={k} className="flex items-baseline justify-between gap-4 py-4 first:pt-0"><dt className="text-ink-2">{k}</dt><dd className={cn('text-2xl font-semibold tabular-nums tracking-tight', c)}>{v}</dd></div>)}</dl>
        </Card>
      </div>
    </div>
  );
}

function CoverageList({ rows }) {
  return <ul className="space-y-4">{rows.map((d) => <li key={d.dept}><div className="mb-1.5 flex justify-between gap-4 text-sm"><span className="font-medium">{d.dept}</span><span className="tabular-nums text-ink-2">{d.present} of {d.required}<strong className="ml-3 inline-block w-10 text-right font-semibold text-ink">{d.coverage}%</strong></span></div><Meter value={d.coverage} tone={coverTone(d.coverage)} label={`${d.dept} coverage`} className="h-2.5" /></li>)}</ul>;
}

export function ManagementDashboard() {
  return (
    <div className="space-y-5">
      <DashboardHero title="Hospital overview" detail="120 Beds, NABH Accredited"
        stats={[
          { label: 'Workforce', value: 326, note: '278 present (85%)' }, { label: 'Inpatients', value: 142, note: '88% bed occupancy' },
          { label: 'Doctors available', value: 18, note: 'All specialties staffed', tone: 'ok' }, { label: 'Staffing alerts', value: 4, note: 'Need a decision', tone: 'warn' },
        ]}>
        <div className="flex items-center gap-5"><Ring size={120} value={85} tone="ok" label="85% of staff present"><span className="text-3xl font-semibold leading-none tabular-nums">85%</span></Ring><p className="max-w-32 text-sm text-ink-2">of the workforce is here today</p></div>
      </DashboardHero>
      <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Cover by department" action={<More to="/departments">Departments</More>}><CoverageList rows={[...departmentCoverage].sort((a, b) => a.coverage - b.coverage).slice(0, 7)} /></Card>
        <Card title="Department summary" flush>
          <ul className="divide-y divide-line">
            {[['Intensive Care Unit (ICU)', '36 of 42 present', '18 beds active', 86], ['Outpatient (OPD)', '31 of 38 present', '74 consultations', 82], ['Diagnostic Laboratory', '15 of 16 present', '28 samples', 94]].map(([t, d, m, v]) => (
              <WorkRow key={t} lead={<Ring size={60} stroke={6} value={v} tone={coverTone(v)} label={`${v}% coverage`}><span className="text-sm font-semibold tabular-nums">{v}%</span></Ring>} title={t} detail={d} meta={m} />
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export function HodDashboard() {
  const { user } = useAuth();
  const pending = leaveRequests.filter((l) => l.department === user?.deptScope && l.status === 'Pending');
  return (
    <div className="space-y-5">
      <DashboardHero title={user?.dept} detail={user?.title} shift={SHIFT.G}
        stats={[{ label: 'Department staff', value: 42 }, { label: 'On duty', value: 36, tone: 'ok' }, { label: 'Away', value: 6, note: '4 on leave, 2 absent', tone: 'warn' }, { label: 'Shift coverage', value: '86%', note: 'Optimal' }]} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Leave waiting for you" flush action={<More to="/leave/pending">All requests</More>}>
          {pending.length ? <ul className="divide-y divide-line">{pending.map((l) => <WorkRow key={l.id} lead={<Avatar name={l.employeeName} />} title={l.employeeName} detail={`${l.leaveType}, ${l.days} days`} meta={l.reason} trailing={<Link to="/leave/pending" className="btn-secondary btn-sm">Review</Link>} />)}</ul>
            : <EmptyState icon={ShieldCheck} title="Nothing waiting" />}
        </Card>
        <Card title="Your department today">
          <div className="flex flex-wrap items-center gap-8">
            <Ring size={150} stroke={13} value={86} tone="warn" label="86% shift coverage"><span className="text-3xl font-semibold leading-none tabular-nums">86%</span><span className="mt-1 text-xs text-ink-2">covered</span></Ring>
            <div className="min-w-48 flex-1 space-y-3 text-sm"><p className="flex gap-2.5"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn-ink" aria-hidden />Six people are away today. Check tonight’s roster before approving more leave.</p><More to="/shifts/roster">Open the roster</More></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
