import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Car, Check, Cpu, LogOut, Minus, Plus, ShieldCheck, Ticket, Undo2, Video, Wallet, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { HOUSEKEEPING_ZONES, LAUNDRY_INVENTORY, SECURITY_POSTS } from '../../data/clinicalData';
import { alerts as alertStore, decideLeave, leaves, payrollRuns, useCameras, useCorrections, useDayLog, useHospital, useToday, useWorklist } from '../../data/live';
import { monthId, monthName, payTotals, rupees } from '../../data/pay';
import { getAllEmployees } from '../../services/employeeService';
import { faceAttendanceApi } from '../../services/faceAttendanceApi';
import { ago } from '../../utils/time';
import CameraFeed from '../CameraFeed';
import { Avatar, Card, EmptyState, Meter, Pill, Ring, toneFor } from '../ui';
import { useDuty } from './ClinicalAlliedDashboards';
import DashboardHero, { WorkRow } from './DashboardHero';
import { cn } from '@/utils';

const coverTone = (v) => (v >= 90 ? 'ok' : v >= 82 ? 'warn' : 'crit');
const coverOf = (d) => (d?.present + d?.absent ? Math.round((d.present / (d.present + d.absent)) * 100) : 100);
const More = ({ to, children }) => <Link to={to} className="btn-ghost btn-sm">{children}<ArrowRight className="h-4 w-4" aria-hidden /></Link>;
const time = (at) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const zoneId = (z) => z.zone;
const itemId = (i) => i.item;

function FrsDeviceOverview() {
  const [kpis, setKpis] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => faceAttendanceApi.getFrsDevicesDashboard().then((r) => { if (live) setKpis(r.kpis); }).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => { live = false; clearInterval(t); };
  }, []);
  return (
    <Card title="Face recognition devices" description="Punches sent by the reception and entrance terminals" icon={Cpu} action={<More to="/attendance/frs-device">Open devices</More>}>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-4 md:grid-cols-4">
        {[['Online', kpis && `${kpis.onlineDevices} of ${kpis.totalDevices}`], ['Punches today', kpis?.punchesSyncedToday], ['Checked in', kpis?.checkedInToday], ['Shifts completed', kpis?.checkedOutToday]].map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{v ?? '–'}</dd></div>)}
      </dl>
    </Card>
  );
}

export function HousekeepingSupervisorDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const today = useToday('Housekeeping');
  const [zones, update] = useWorklist('clean', HOUSEKEEPING_ZONES, zoneId);
  const { cleaning } = useHospital();
  const verified = zones.filter((z) => z.verified).length;
  const score = (z) => (z.verified ? 100 : parseInt(z.rating, 10));
  return (
    <div className="space-y-5">
      <DashboardHero title="Housekeeping" detail={`${user.title}, NABH infection control standard`} shift={duty.shift} action={duty.punch}
        stats={[
          { label: 'Sanitation staff', value: today?.total ?? 0, note: `${today?.onDuty ?? 0} here now` },
          { label: 'Came in today', value: today?.present ?? 0, note: today && `${today.cover}% of those due`, tone: 'ok' },
          { label: 'Away', value: (today?.absent ?? 0) + (today?.onLeave ?? 0), note: today && `${today.absent} absent, ${today.onLeave} on leave`, tone: 'warn' },
          { label: 'Average audit score', value: Math.round(zones.reduce((n, z) => n + score(z), 0) / zones.length), unit: '%', note: cleaning ? `${cleaning} beds waiting for cleaning` : `${verified} of ${zones.length} zones verified today` },
        ]} />
      <Card title="Cleaning rounds" description="Verify a zone once you have checked it" flush>
        <ul className="divide-y divide-line">
          {zones.map((z) => (
            <WorkRow key={z.zone} lead={<Ring size={56} stroke={5} value={score(z)} tone={score(z) >= 95 ? 'ok' : 'warn'} label={`${score(z)}% audit score`}><span className="text-sm font-semibold tabular-nums">{score(z)}</span></Ring>}
              title={z.zone} detail={z.staff} meta={z.verified ? `Verified by ${z.doneBy}, ${ago(z.doneAt)}` : `${z.frequency}. Last ${z.lastCleaned}, next ${z.nextDue}`}
              trailing={<><Pill dot>{z.verified ? 'Clean and certified' : z.status}</Pill><button type="button" onClick={() => update(z, { verified: !z.verified })} aria-label={`${z.verified ? 'Undo' : 'Verify'} ${z.zone}`} className={cn('min-w-28', z.verified ? 'btn-ghost' : 'btn-secondary')}>{z.verified ? <><Undo2 className="h-4 w-4" aria-hidden />Undo</> : <><Check className="h-4 w-4" aria-hidden />Verify</>}</button></>} />
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function DhobiDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const [items, update] = useWorklist('laundry', LAUNDRY_INVENTORY, itemId);
  const total = (k) => items.reduce((n, i) => n + i[k], 0);
  const wash = (i, by) => {
    const processed = Math.max(0, Math.min(i.received, i.processed + by));
    update(i, { processed, pending: i.received - processed, status: processed === i.received ? 'Ready for collection' : 'Active Wash Cycle' });
  };
  return (
    <div className="space-y-5">
      <DashboardHero title="Laundry and linen" detail={`${user.title}, basement laundry complex`} shift={duty.shift} action={duty.punch}
        stats={[
          { label: 'Received today', value: total('received'), unit: 'pieces' }, { label: 'Washed', value: total('processed'), note: 'Disinfected', tone: 'ok' },
          { label: 'Still to wash', value: total('pending'), tone: 'warn' }, { label: 'OT sterile packs', value: items.find((i) => /OT/.test(i.item))?.processed ?? 0, note: 'Ready for the autoclave' },
        ]} />
      <Card title="Today’s linen" description="Count pieces as they come out of the wash" flush>
        <ul className="divide-y divide-line">
          {items.map((i) => {
            const pct = (i.processed / i.received) * 100;
            return (
              <li key={i.item} className="grid items-center gap-x-8 gap-y-3 px-5 py-4 sm:px-6 md:grid-cols-[1.1fr_1fr_auto_10rem]">
                <div><p className="font-semibold">{i.item}</p><p className="text-sm text-ink-2">{i.received} received, {i.pending ? `${i.pending} still to wash` : 'all washed'}{i.rejected ? `, ${i.rejected} rejected` : ''}</p></div>
                <div className="flex items-center gap-4"><Meter value={pct} tone={pct === 100 ? 'ok' : 'accent'} label={`${i.item} washed`} className="h-2.5 flex-1" /><span className="w-16 text-right text-sm font-semibold tabular-nums">{i.processed} / {i.received}</span></div>
                <div className="flex gap-1"><button type="button" className="icon-btn" disabled={!i.processed} onClick={() => wash(i, -1)} aria-label={`One less ${i.item} washed`}><Minus className="h-4 w-4" /></button><button type="button" className="icon-btn" disabled={!i.pending} onClick={() => wash(i, 1)} aria-label={`One more ${i.item} washed`}><Plus className="h-4 w-4" /></button><button type="button" className="btn-secondary btn-sm" disabled={!i.pending} onClick={() => wash(i, i.pending)}>All done</button></div>
                <div className="md:text-right"><Pill tone={pct === 100 ? 'ok' : toneFor(i.status)}>{i.status}</Pill></div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

const GATE = SECURITY_POSTS[0].post;

export function SecuritySupervisorDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const cams = useCameras();
  const guards = useToday('Security');
  const [log] = useDayLog('gate');
  const open = alertStore.use().filter((a) => a.status !== 'Resolved');
  const restricted = open.filter((a) => /restrict|unauthor|zone/i.test(`${a.type} ${a.message}`)).length;
  const offline = cams.filter((c) => c.status === 'Offline');
  const visitors = log.filter((r) => r.kind === 'visitor').length;
  const vehicles = log.filter((r) => r.kind === 'vehicle').length;
  const passed = log.filter((r) => r.patch?.passed).length;
  const line = (p) => (p.post === GATE ? `${visitors} visitors, ${vehicles} vehicle checks today` : p.visitorsLogged !== undefined ? 'Triage door, staffed all day' : p.checkpointsDone ? `${passed} of 24 checkpoints` : `Watching ${cams.length - offline.length} feeds`);
  return (
    <div className="space-y-5">
      <DashboardHero title="Security operations" detail={user.title} shift={duty.shift}
        action={<><Link to="/monitor/cameras" className="btn-primary min-h-13 px-6 text-base"><Video className="h-5 w-5" aria-hidden />Open cameras</Link>{duty.punch}</>}
        stats={[
          { label: 'Cameras online', value: cams.length - offline.length, note: offline.length ? `${offline.map((c) => c.id).slice(0, 2).join(', ')} offline` : `All ${cams.length} working`, tone: offline.length ? 'warn' : 'ok' },
          { label: 'Open alerts', value: open.length, note: open[0]?.type || 'Nothing to review', tone: open.length ? 'warn' : 'ok' },
          { label: 'Restricted entries', value: restricted, note: 'Waiting for review', tone: restricted ? 'crit' : 'neutral' },
          { label: 'Guards here now', value: guards?.onDuty ?? 0, note: guards && `${guards.present} came in today` },
        ]} />
      <Card title="Live cameras" action={<More to="/monitor/cameras">All cameras</More>}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cams.filter((c) => c.videoUrl).slice(0, 4).map((c) => (
            <Link key={c.id} to="/monitor/cameras" className="group overflow-hidden rounded-2xl">
              <CameraFeed src={c.status === 'Offline' ? null : c.videoUrl} offline={c.status === 'Offline'} label={c.name}><span className="absolute inset-x-3 bottom-2.5 flex items-center justify-between text-xs font-medium"><span>{c.name}</span><span className="tabular-nums">{c.status === 'Offline' ? 'Offline' : `${c.persons} people`}</span></span></CameraFeed>
            </Link>
          ))}
        </div>
      </Card>
      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Guard posts" flush>
          <ul className="divide-y divide-line">{SECURITY_POSTS.map((p) => <WorkRow key={p.post} lead={<Avatar name={p.guard} />} title={p.post} detail={`${p.guard}, ${p.shift}`} meta={line(p)} trailing={<Pill dot>{/Monitoring/.test(p.status) ? 'Monitoring' : p.status}</Pill>} />)}</ul>
        </Card>
        <Card title="Needs review" action={<More to="/monitor/alerts">All events</More>} flush>
          {open.length ? <ul className="divide-y divide-line">{open.slice(0, 5).map((a) => <WorkRow key={a.id} title={a.type} detail={a.message} meta={`${a.camera}, ${a.at ? ago(a.at) : a.time}`} trailing={<Pill tone={a.severity === 'Critical' ? 'crit' : 'warn'}>{a.severity}</Pill>} />)}</ul> : <EmptyState icon={ShieldCheck} title="Nothing to review" />}
        </Card>
      </div>
    </div>
  );
}

const CHECKPOINTS = Array.from({ length: 24 }, (_, i) => ({ id: `cp-${i + 1}`, n: i + 1 }));

export function SecurityGuardDashboard() {
  const duty = useDuty();
  const [log, add, change] = useDayLog('gate');
  const [points, update] = useWorklist('gate', CHECKPOINTS);
  const visitors = log.filter((r) => r.kind === 'visitor');
  const vehicles = log.filter((r) => r.kind === 'vehicle');
  const inside = visitors.filter((v) => !v.leftAt).length;
  const passed = points.filter((p) => p.passed).length;
  const issue = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = new FormData(form).get('visitor').trim();
    if (!name) return;
    add({ kind: 'visitor', name, pass: `V-${String(visitors.length + 1).padStart(3, '0')}` });
    toast.success(`Gate pass issued to ${name}.`);
    form.reset();
    form.elements.visitor.focus();
  };
  return (
    <div className="space-y-5">
      <DashboardHero title="Main gate" detail="Gate duty and patrol" shift={duty.shift} action={duty.punch}
        stats={[
          { label: 'Visitors today', value: visitors.length, note: `${inside} still inside` }, { label: 'Vehicle checks', value: vehicles.length },
          { label: 'Patrol checkpoints', value: passed, unit: 'of 24', tone: passed === 24 ? 'ok' : 'info' }, { label: 'Last pass', value: visitors[0] ? time(visitors[0].at) : 'None', note: visitors[0]?.name || 'No passes yet today' },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          <Card title="Log a visitor" action={<button type="button" onClick={() => { add({ kind: 'vehicle' }); toast.success('Vehicle check logged.'); }} className="btn-secondary"><Car className="h-4 w-4" aria-hidden />Log a vehicle check</button>}>
            <form onSubmit={issue} className="space-y-4">
              <label className="block"><span className="mb-2 block text-ink-2">Visitor’s name, and the patient they are visiting</span><input name="visitor" required autoComplete="off" className="input-field min-h-14 text-lg" /></label>
              <button type="submit" className="btn-primary min-h-14 w-full text-lg sm:w-auto sm:px-10"><Ticket className="h-5 w-5" aria-hidden />Issue gate pass</button>
            </form>
          </Card>
          <Card title="Patrol round" description="Tap each checkpoint as you pass it" action={<span className="text-sm tabular-nums text-ink-2">{passed} of 24</span>}>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 xl:grid-cols-12">
              {points.map((p) => <button key={p.id} type="button" aria-pressed={Boolean(p.passed)} aria-label={`Checkpoint ${p.n}`} onClick={() => update(p, { passed: !p.passed })} className={cn('grid aspect-square place-items-center rounded-xl text-sm font-semibold tabular-nums transition-[background-color,color,scale] active:scale-95', p.passed ? 'bg-ok-soft text-ok-ink' : 'bg-well text-ink-2 hover:bg-well-2')}>{p.passed ? <Check className="h-4 w-4 animate-scale-in" strokeWidth={3} aria-hidden /> : p.n}</button>)}
            </div>
          </Card>
        </div>
        <Card title="Passes today" flush>
          {visitors.length ? <ul className="divide-y divide-line">{visitors.slice(0, 12).map((v) => <WorkRow key={v.id} title={v.name} detail={v.leftAt ? `Left at ${time(v.leftAt)}` : 'Inside'} meta={`${v.pass}, in at ${time(v.at)}`} trailing={!v.leftAt && <button type="button" onClick={() => change(v, { leftAt: new Date().toISOString() })} className="btn-ghost btn-sm" aria-label={`${v.name} has left`}><LogOut className="h-4 w-4" aria-hidden />Left</button>} />)}</ul>
            : <EmptyState icon={Ticket} title="No passes yet">Each pass you issue is listed here with its time.</EmptyState>}
        </Card>
      </div>
    </div>
  );
}

/** Corrections waiting for a decision. */
export function CorrectionQueue({ corrections }) {
  const [busy, setBusy] = useState('');
  const decide = async (c, action) => {
    setBusy(c.correction_id);
    try { await corrections.decide(c, action); toast.success(`${c.employee_name}’s request was ${action === 'approve' ? 'approved' : 'declined'}.`); } catch (err) { toast.error(err.message); }
    setBusy('');
  };
  if (!corrections.pending.length) return <EmptyState icon={Check} title="All corrections are decided">New requests appear here by themselves.</EmptyState>;
  return (
    <ul className="divide-y divide-line">
      {corrections.pending.map((c) => (
        <WorkRow key={c.correction_id} lead={<Avatar name={c.employee_name} />} title={`${c.employee_name}, ${c.department}`} detail={c.reason} meta={[c.request_type, c.attendance_date, c.requested_value && `asks for ${c.requested_value}`].filter(Boolean).join(', ')}
          trailing={<><button type="button" disabled={Boolean(busy)} onClick={() => decide(c, 'reject')} className="btn-ghost" aria-label={`Decline ${c.employee_name}`}><X className="h-4 w-4" aria-hidden />Decline</button><button type="button" disabled={Boolean(busy)} onClick={() => decide(c, 'approve')} className="btn-primary" aria-label={`Approve ${c.employee_name}`}><Check className="h-4 w-4" aria-hidden />Approve</button></>} />
      ))}
    </ul>
  );
}

export function AttendanceOfficerDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const today = useToday();
  const corrections = useCorrections();
  const late = (today?.rows || []).filter((r) => r.late_minutes > 0).slice(0, 6);
  return (
    <div className="space-y-5">
      <DashboardHero title="Attendance operations" detail={user.title} shift={duty.shift}
        action={<><Link to="/attendance" className="btn-primary min-h-13 px-6 text-base">Open today’s muster</Link>{duty.punch}</>}
        stats={[
          { label: 'Came in', value: today?.present ?? 0, note: today && `${today.onDuty} here now`, tone: 'ok' }, { label: 'Absent', value: today?.absent ?? 0, tone: 'crit' }, { label: 'Late', value: today?.late ?? 0, tone: 'warn' },
          { label: 'Shift not started', value: today?.notDue ?? 0, note: today && `${today.off} on weekly off` }, { label: 'To decide', value: corrections.pending.length, tone: 'info' },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Corrections to decide" flush action={<More to="/attendance/corrections">All corrections</More>}><CorrectionQueue corrections={corrections} /></Card>
        <Card title="Late today" flush>{late.length ? <ul className="divide-y divide-line">{late.map((r) => <WorkRow key={r.attendance_id} title={r.employee_name} detail={r.department} trailing={<span className="text-sm font-semibold tabular-nums text-warn-ink">{r.late_minutes} min</span>} />)}</ul> : <EmptyState icon={Check} title="Nobody is late" />}</Card>
      </div>
    </div>
  );
}

export function PayrollOfficerDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const staff = getAllEmployees();
  const totals = payTotals(staff);
  const month = monthId();
  const run = payrollRuns.use().find((r) => r.id === month);
  const waiting = useCorrections().pending.length;
  const steps = [['Salaries on file', staff.filter((e) => e.basic).length], ['Attendance settled', staff.length - waiting], ['Payroll processed', run ? run.staff : 0]];
  return (
    <div className="space-y-5">
      <DashboardHero title="Payroll" detail={`${user.title}, ${monthName(month)} batch`} shift={duty.shift}
        action={<><Link to="/payroll/process" className="btn-primary min-h-13 px-6 text-base"><Wallet className="h-5 w-5" aria-hidden />{run ? 'See this month’s run' : 'Continue this month’s run'}</Link>{duty.punch}</>}
        stats={[{ label: 'Employees in cycle', value: staff.length }, { label: 'Corrections open', value: waiting, note: 'Settle before processing', tone: waiting ? 'warn' : 'ok' }, { label: 'Net to pay', value: rupees(totals.net) }, { label: 'Status', value: run ? 'Processed' : 'Draft', note: run ? `By ${run.by}` : 'Not processed yet', tone: run ? 'ok' : 'warn' }]} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Where the batch stands">
          <ol className="space-y-5">{steps.map(([label, n]) => <li key={label}><div className="mb-2 flex justify-between text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-ink-2">{n} of {staff.length}</span></div><Meter value={(n / staff.length) * 100} label={label} className="h-3" /></li>)}</ol>
        </Card>
        <Card title={`${monthName(month, { month: 'long' })} in rupees`}>
          <dl className="divide-y divide-line">{[['Gross salary', rupees(totals.gross - totals.overtime)], ['Overtime', `+ ${rupees(totals.overtime)}`, 'text-ok-ink'], ['Loss of pay and deductions', `− ${rupees(totals.deductions)}`, 'text-crit-ink'], ['Net payroll', rupees(totals.net)]].map(([k, v, c]) => <div key={k} className="flex items-baseline justify-between gap-4 py-3.5 first:pt-0"><dt className="text-ink-2">{k}</dt><dd className={cn('text-xl font-semibold tabular-nums tracking-tight', c)}>{v}</dd></div>)}</dl>
        </Card>
      </div>
      <FrsDeviceOverview />
    </div>
  );
}

/** Staff here against staff due, lowest first. */
export function CoverageList({ today, limit = 20 }) {
  const rows = Object.entries(today?.byDept || {}).map(([dept, d]) => ({ dept, ...d, cover: coverOf(d) })).sort((a, b) => a.cover - b.cover || b.staff - a.staff).slice(0, limit);
  return (
    <ul className="space-y-4">
      {rows.map((d) => <li key={d.dept}><div className="mb-1.5 flex justify-between gap-4 text-sm"><span className="font-medium">{d.dept}</span><span className="tabular-nums text-ink-2">{d.present} of {d.present + d.absent} due<strong className="ml-3 inline-block w-11 text-right font-semibold text-ink">{d.cover}%</strong></span></div><Meter value={d.cover} tone={coverTone(d.cover)} label={`${d.dept} cover`} className="h-2.5" /></li>)}
    </ul>
  );
}

export function ManagementDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const today = useToday();
  const { beds, taken, free, occupancy, inpatients, visits } = useHospital();
  const doctors = today?.byDept.Doctors;
  const thin = Object.entries(today?.byDept || {}).filter(([, d]) => coverOf(d) < 90);
  return (
    <div className="space-y-5">
      <DashboardHero title="Hospital overview" detail={`${user.title}. ${beds.length} beds, NABH accredited`} action={duty.punch}
        stats={[
          { label: 'Workforce', value: today?.total ?? 0, note: today && `${today.present} came in today` }, { label: 'Inpatients', value: inpatients.length, note: `${occupancy}% of beds in use` },
          { label: 'Doctors here now', value: doctors?.onDuty ?? 0, note: doctors && `of ${doctors.staff} on staff`, tone: 'ok' }, { label: 'Departments short', value: thin.length, note: thin[0]?.[0] || 'All covered', tone: thin.length ? 'warn' : 'ok' },
        ]}>
        <div className="flex items-center gap-5"><Ring size={120} value={today?.cover ?? 0} tone={coverTone(today?.cover ?? 0)} label={`${today?.cover ?? 0}% of staff due today came in`}><span className="text-3xl font-semibold leading-none tabular-nums">{today?.cover ?? 0}%</span></Ring><p className="max-w-32 text-sm text-ink-2">of the staff due so far today have come in</p></div>
      </DashboardHero>
      <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Cover by department" action={<More to="/departments">Departments</More>}><CoverageList today={today} limit={8} /></Card>
        <div className="space-y-5">
          <Card title="Department summary" flush>
            <ul className="divide-y divide-line">
              {[['Intensive Care Unit', 'ICU', `${taken} beds in use, ${free} free`], ['Outpatients', 'OPD', `${visits.length} visits on record`], ['Diagnostic Laboratory', 'Laboratory', 'Open day and night']].map(([t, key, m]) => {
                const d = today?.byDept[key]; const v = d ? coverOf(d) : 0;
                return <WorkRow key={t} lead={<Ring size={60} stroke={6} value={v} tone={coverTone(v)} label={`${v}% cover`}><span className="text-sm font-semibold tabular-nums">{v}%</span></Ring>} title={t} detail={d ? `${d.onDuty} here now, ${d.staff} on staff` : 'Loading'} meta={m} />;
              })}
            </ul>
          </Card>
        </div>
      </div>
      <FrsDeviceOverview />
    </div>
  );
}

export function LeaveQueue({ rows }) {
  const decide = (l, status) => { decideLeave(l, status); toast.success(`${l.employeeName}’s leave was ${status.toLowerCase()}.`); };
  if (!rows.length) return <EmptyState icon={ShieldCheck} title="Nothing waiting" />;
  return <ul className="divide-y divide-line">{rows.map((l) => <WorkRow key={l.id} lead={<Avatar name={l.employeeName} />} title={l.employeeName} detail={`${l.leaveType}, ${l.days} ${l.days === 1 ? 'day' : 'days'} from ${l.from}`} meta={`${l.department}. ${l.reason}`} trailing={<><button type="button" onClick={() => decide(l, 'Rejected')} className="btn-ghost btn-sm" aria-label={`Decline ${l.employeeName}`}>Decline</button><button type="button" onClick={() => decide(l, 'Approved')} className="btn-secondary btn-sm" aria-label={`Approve ${l.employeeName}`}>Approve</button></>} />)}</ul>;
}

export function HodDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const today = useToday(user.deptScope);
  const corrections = useCorrections();
  const pending = leaves.use().filter((l) => l.status === 'Pending' && l.employeeId !== user.empId);
  const mine = { ...corrections, pending: corrections.pending.filter((c) => String(c.department).includes(user.deptScope)) };
  const cover = today?.cover ?? 0;
  return (
    <div className="space-y-5">
      <DashboardHero title={user.dept} detail={user.title} shift={duty.shift} action={duty.punch}
        stats={[{ label: 'Department staff', value: today?.total ?? 0 }, { label: 'Here now', value: today?.onDuty ?? 0, note: today && `${today.present} came in today`, tone: 'ok' }, { label: 'Away', value: (today?.absent ?? 0) + (today?.onLeave ?? 0), note: today && `${today.onLeave} on leave, ${today.absent} absent`, tone: 'warn' }, { label: 'Waiting for you', value: pending.length + mine.pending.length, note: 'Leave and corrections', tone: pending.length + mine.pending.length ? 'info' : 'neutral' }]} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Leave waiting for you" flush action={<More to="/leave/pending">All requests</More>}><LeaveQueue rows={pending} /></Card>
        <Card title="Your department today">
          <div className="flex flex-wrap items-center gap-8">
            <Ring size={150} stroke={13} value={cover} tone={coverTone(cover)} label={`${cover}% cover`}><span className="text-3xl font-semibold leading-none tabular-nums">{cover}%</span><span className="mt-1 text-xs text-ink-2">covered</span></Ring>
            <div className="min-w-48 flex-1 space-y-3 text-sm"><p>{today ? `${today.notDue} people start later today and ${today.off} are on their weekly off.` : 'Loading today’s attendance.'} Check the roster before approving more leave.</p><More to="/shifts/roster">Open the roster</More></div>
          </div>
        </Card>
      </div>
      <Card title="Attendance corrections" flush><CorrectionQueue corrections={mine} /></Card>
    </div>
  );
}
