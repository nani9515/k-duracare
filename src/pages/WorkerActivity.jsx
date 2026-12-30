import { useMemo, useState } from 'react';
import { Eye, Info } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  LIVE_ACTIVITY_METRICS as SAMPLE, DEPARTMENT_ACTIVITY_STATS, HOUSEKEEPING_BREAKDOWN, SHIFT_ACTIVITY_STATS, LIVE_CAMERA_SUBJECTS, HOSPITAL_ZONE_HEATMAP,
  IDLE_EVENTS_LOG, SITTING_ANALYSIS_DATA, POSSIBLE_GROUP_INTERACTIONS, EMPLOYEE_ACTIVITY_360 as PERSON, ROLE_ACTIVITY_POLICIES,
} from '../data/workerActivity';
import CameraFeed from '../components/CameraFeed';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { axis, ChartTip, cursor, Fades, grid } from '../components/charts';
import { AnimatedNumber, Avatar, Card, DataTable, Field, Meter, Modal, Pill, StatStrip, TabPanel, Tabs, TONES } from '../components/ui';
import { useRouteTab } from '../components/ui/extras';
import { activityReviews, put, useCameras, useTick, useToday } from '../data/live';
import { chance } from '../data/cameraLife';
import { ago } from '../utils/time';
import { cn } from '@/utils';

const PATHS = { overview: '/activity', live: '/activity/live', heatmap: '/activity/heatmap', posture: '/activity/posture', interactions: '/activity/interactions', employee: '/activity/employee', shifts: '/activity/shifts', policies: '/activity/policies' };
const SHARE = [['In their work zone', 68, 'accent'], ['Walking', 9, 'info'], ['Standing still', 7, 'warn'], ['Sitting', 5, 'ok'], ['On a break', 4, 'plum'], ['With colleagues', 3, 'crit'], ['Out of view', 4, 'ink-3']];
const STATES = [['In their work zone', 'activeOperational', 'accent'], ['Walking between zones', 'walking', 'info'], ['Standing still, within limits', 'stationary', 'warn'], ['Sitting', 'sitting', 'ok'], ['Possibly with colleagues', 'possibleInteraction', 'plum'], ['In a break area', 'breakArea', 'plum'], ['Out of view', 'unknown', 'neutral']];
const REASONS = ['Helping a patient', 'Clinical briefing or handover', 'Emergency help in OT or ICU', 'Approved break', 'Sent elsewhere by the in-charge', 'Camera blocked or mistaken', 'Another reason, checked by a supervisor'];
const FOOTAGE = { 'CAM-ICU-01': 'cam-icu-01', 'CAM-OPD-02': 'cam-opd-02', 'CAM-OT-02': 'cam-ot-01', 'CAM-GATE-01': 'cam-sec-01' };
const FLOORS = ['Floor 3', 'Floor 2', 'Floor 1', 'Floor 0', 'Basement 1'];
const LEVEL = { normal: ['ok', 'Normal'], attention: ['warn', 'Busy'], alert: ['crit', 'Check now'] };
const words = (s) => { const t = s.replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

/** People come from today's check-ins. What they are doing is the demo cameras' estimate, which drifts every 15 seconds. */
function useActivity() {
  const today = useToday();
  const slot = Math.floor(useTick(15000) / 15000);
  return useMemo(() => {
    const presentNow = today?.onDuty ?? 0;
    const share = presentNow / SAMPLE.presentNow;
    const drift = (key) => Math.min(presentNow, Math.round(SAMPLE[key] * share * (0.92 + 0.16 * chance(`${key}:${slot}`))));
    const M = { totalEmployees: today?.total ?? 0, presentNow };
    ['activeOperational', 'walking', 'sitting', 'stationary', 'possibleInteraction', 'breakArea', 'unknown'].forEach((k) => { M[k] = drift(k); });
    const departments = DEPARTMENT_ACTIVITY_STATS.map((d) => {
      const live = today?.byDept[d.dept];
      if (!live) return d;
      const part = live.onDuty / d.present;
      return { ...d, total: live.staff, present: live.onDuty, walking: Math.round(d.walking * part), sitting: Math.round(d.sitting * part), interaction: Math.round(d.interaction * part), away: Math.round(d.away * part), activePct: live.onDuty ? Math.min(99, Math.round(d.activePct - 3 + 6 * chance(`${d.dept}:${slot}`))) : 0 };
    });
    return { M, departments };
  }, [today, slot]);
}

function Overview({ M, departments }) {
  return (
    <div className="space-y-5">
      <p className="flex gap-3 rounded-2xl bg-info-soft px-5 py-4 text-sm"><Info className="mt-0.5 h-5 w-5 shrink-0 text-info-ink" aria-hidden /><span><strong className="font-semibold">This records what a camera can see, not how well someone works.</strong> Sitting at a nursing station or standing at a security post is a normal part of the job.</span></p>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Right now" description={`${M.presentNow} people on site. One person can be counted in more than one row.`}>
          <ul className="space-y-4">{STATES.map(([label, key, tone]) => [label, M[key], tone]).map(([label, n, tone]) => <li key={label}><p className="mb-1.5 flex justify-between gap-4"><span>{label}</span><span className="font-semibold tabular-nums"><AnimatedNumber value={n} /></span></p><Meter value={(n / (M.presentNow || 1)) * 100} tone={tone} label={label} className="h-2.5" /></li>)}</ul>
        </Card>
        <Card title="Today so far" description="Share of time seen">
          <div className="relative h-56" role="img" aria-label="68% of time was spent in work zones"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={SHARE.map(([name, value]) => ({ name, value }))} dataKey="value" innerRadius="68%" outerRadius="98%" paddingAngle={3} cornerRadius={7} stroke="none">{SHARE.map(([n, , c]) => <Cell key={n} fill={`var(--${c})`} />)}</Pie><Tooltip content={<ChartTip format={(v) => `${v}%`} />} /></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><span className="text-4xl font-semibold tracking-tight tabular-nums">68%</span><span className="text-sm text-ink-2">in work zones</span></div></div>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">{SHARE.map(([n, v, c]) => <li key={n} className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--${c})` }} aria-hidden /><span className="min-w-0 flex-1 truncate">{n}</span><span className="tabular-nums text-ink-2">{v}%</span></li>)}</ul>
        </Card>
      </div>
      <Card title="By department" flush><DataTable caption="Activity by department" rows={departments} rowKey={(d) => d.dept} columns={[
        { key: 'dept', label: 'Department', render: (d) => <span><span className="block font-semibold">{d.dept}</span><span className="text-xs text-ink-2">{d.present} of {d.total} on duty</span></span> },
        { key: 'activePct', label: 'In work zone', render: (d) => <span className="flex min-w-48 items-center gap-3"><Meter value={d.activePct} tone={d.activePct >= 85 ? 'ok' : d.activePct >= 75 ? 'accent' : 'warn'} label={d.dept} className="h-2 flex-1" /><span className="w-10 font-semibold tabular-nums">{d.activePct}%</span></span> },
        ...[['walking', 'Walking'], ['sitting', 'Sitting'], ['interaction', 'With colleagues'], ['away', 'Away from zone']].map(([key, label]) => ({ key, label, className: 'text-right', render: (d) => <span className={cn('tabular-nums', key === 'away' && d.away > 0 && 'font-semibold text-warn-ink')}>{d[key]}</span> })),
      ]} /></Card>
      <Card title="Housekeeping teams" flush><ul className="grid sm:grid-cols-2 xl:grid-cols-4">{HOUSEKEEPING_BREAKDOWN.map((h) => <li key={h.role} className="border-t border-line px-5 py-4 sm:px-6"><p className="font-semibold">{h.role}</p><p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{h.active}<span className="text-base font-normal text-ink-2"> of {h.present} active</span></p><p className="mt-1 text-sm text-ink-2">{h.assignedArea}. {h.idle} standing still, {h.break} on a break.</p></li>)}</ul></Card>
    </div>
  );
}

function Live() {
  const [cam, setCam] = useState(LIVE_CAMERA_SUBJECTS[0]);
  const feeds = useCameras();
  const clock = new Date().toLocaleTimeString('en-IN');
  useTick(1000);
  const people = feeds.find((c) => c.id === cam.camId)?.persons ?? cam.totalDetected;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.7fr_1fr]">
      <div className="surface overflow-hidden">
        <CameraFeed src={`/videos/${FOOTAGE[cam.camId]}.mp4`} label={`${cam.name} sample footage`}>
          <span className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-xs font-medium tabular-nums">Sample footage, {clock}</span>
          <div className="absolute inset-x-4 bottom-4"><p className="text-lg font-semibold">{cam.name}</p><p className="text-sm tabular-nums">{people} people in view, {cam.subjects.length} staff followed</p></div>
        </CameraFeed>
        <ul className="divide-y divide-line">{cam.subjects.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3.5 sm:px-6"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} aria-hidden /><span className="min-w-52 flex-1"><span className="block font-semibold">{s.role}</span><span className="text-sm text-ink-2">{s.posture}</span></span><span className="text-sm">{words(s.state)}, {s.duration}</span><span className="text-sm tabular-nums text-ink-2">{s.confidence}% sure</span></li>)}</ul>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">{LIVE_CAMERA_SUBJECTS.map((c) => <li key={c.camId}><button type="button" aria-pressed={c === cam} onClick={() => setCam(c)} className={cn('surface flex w-full items-center gap-4 overflow-hidden p-3 text-left transition-[box-shadow,transform] duration-300 active:scale-[0.98]', c === cam && 'ring-2 ring-accent')}><CameraFeed src={`/videos/${FOOTAGE[c.camId]}.mp4`} label="" className="w-28 shrink-0 rounded-xl" /><span className="min-w-0"><span className="block font-semibold leading-snug">{c.name}</span><span className="text-sm text-ink-2">{c.totalDetected} people</span></span></button></li>)}</ul>
    </div>
  );
}

/** The hospital cut open, floor by floor. Wider rooms hold more people. */
function Building() {
  return (
    <Card title="Who is where, floor by floor" description="Wider rooms have more people in them" action={<ul className="flex flex-wrap gap-4 text-sm">{Object.values(LEVEL).map(([tone, label]) => <li key={label} className="flex items-center gap-2"><span className={cn('h-2.5 w-2.5 rounded-full', TONES[tone].solid)} aria-hidden />{label}</li>)}</ul>}>
      <div className="mx-auto mt-3 max-w-5xl">
        <div className="mx-auto h-3 w-[94%] rounded-t-2xl bg-line-2" aria-hidden />
        <ol className="overflow-hidden rounded-2xl border-2 border-line-2">
          {FLOORS.map((f) => (
            <li key={f} className={cn('flex flex-col gap-2 border-b-2 border-line-2 p-2.5 last:border-b-0 sm:flex-row', f.startsWith('B') ? 'bg-well-2' : 'bg-well')}>
              <h3 className="flex w-24 shrink-0 items-center pl-2 text-sm font-semibold">{{ 'Floor 0': 'Ground', 'Basement 1': 'Basement' }[f] || f}</h3>
              <ul className="flex flex-1 flex-col gap-2 sm:flex-row">
                {HOSPITAL_ZONE_HEATMAP.filter((z) => z.floor === f).map((z) => { const [tone, label] = LEVEL[z.alertLevel]; return (
                  <li key={z.zone} style={{ flexGrow: z.totalPpl }} className={cn('min-w-0 basis-0 rounded-xl p-3.5', TONES[tone].soft)}><p className="font-semibold leading-snug text-ink">{z.zone}</p><p className="mt-1 flex flex-wrap gap-1" aria-hidden>{Array.from({ length: z.totalPpl }, (_, i) => <span key={i} className={cn('h-2 w-2 rounded-full', TONES[tone].solid)} />)}</p><p className="mt-1.5 text-sm tabular-nums">{z.totalPpl} people, {z.activePct}% moving. {label}.</p></li>
                ); })}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}

function Posture({ events, onReview }) {
  return (
    <div className="space-y-5">
      <Card title="Standing still for longer than usual" description="Ask first. There is usually a good reason." flush><ul className="divide-y divide-line">{events.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6"><Avatar name={e.name} tone={e.status === 'Reviewed' ? 'ok' : 'warn'} /><div className="min-w-56 flex-1"><p className="flex flex-wrap items-center gap-2.5 font-semibold">{e.name}<Pill tone={e.status === 'Reviewed' ? 'ok' : 'warn'} dot>{e.status}</Pill></p><p className="text-sm text-ink-2">{e.role}, {e.zone}. {e.duration}, usual limit {e.threshold}.</p>{e.explanation && <p className="mt-1 text-sm font-medium text-ok-ink">{e.explanation}</p>}</div>{e.status !== 'Reviewed' && <button type="button" className="btn-secondary" onClick={() => onReview(e)}><Eye className="h-4 w-4" aria-hidden />Review</button>}</li>)}</ul></Card>
      <Card title="Sitting, and why" description="Sitting at a desk or bedside is not idle time" flush><DataTable caption="Sitting by department" rows={SITTING_ANALYSIS_DATA} rowKey={(s) => s.dept} columns={[{ key: 'dept', label: 'Department', render: (s) => <strong className="font-semibold">{s.dept}</strong> }, { key: 'currentlySitting', label: 'Sitting now', className: 'text-right' }, { key: 'todayEvents', label: 'Times today', className: 'text-right' }, { key: 'avgDuration', label: 'Average', className: 'text-right' }, { key: 'acceptableContext', label: 'Usual reason' }]} /></Card>
    </div>
  );
}

const Interactions = ({ rows, onReview }) => (
  <Card title="Possibly working together" description="From distance and direction only. No sound is recorded." flush><ul className="divide-y divide-line">{rows.map((r) => { const open = r.status === 'Needs Review'; return <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-5 sm:px-6"><span className="flex -space-x-2.5">{r.participants.map((p) => <Avatar key={p} name={p.match(/\((.*)\)/)?.[1] || p} className="ring-2 ring-raised" />)}</span><div className="min-w-56 flex-1"><p className="font-semibold">{r.participants.map((p) => p.match(/\((.*)\)/)?.[1] || p).join(', ')}</p><p className="text-sm text-ink-2">{r.zone}, from {r.startTime} for {r.duration}. {r.orientation}. {r.confidence}% sure.</p>{r.notes && <p className="mt-1 text-sm font-medium text-ok-ink">{r.notes}</p>}</div><Pill tone={open ? 'warn' : 'ok'} dot>{r.status}</Pill>{open && <button type="button" className="btn-secondary" onClick={() => onReview(r)}><Eye className="h-4 w-4" aria-hidden />Review</button>}</li>; })}</ul></Card>
);

const Person = () => (
  <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.5fr]">
    <Card title={PERSON.name} description={`${PERSON.designation}, ${PERSON.department}. ${PERSON.employeeId}`}>
      <p className="text-sm">{PERSON.shift}</p><p className="mt-1 text-sm text-ink-2">Works in {PERSON.assignedWorkZones.join(', ')}.</p>
      <dl className="mt-5 divide-y divide-line">{[['In work zone', 'activeWorkZone'], ['Walking', 'walkingMovement'], ['Sitting', 'sittingPosture'], ['On a break', 'breakZone'], ['Standing still', 'stationaryObserved'], ['With colleagues', 'possibleInteraction'], ['Out of view', 'occludedUnknown']].map(([label, key], i) => <div key={key} className="flex items-baseline justify-between py-2.5"><dt className="text-ink-2">{label}</dt><dd className={cn('font-semibold tabular-nums', i === 0 && 'text-2xl text-accent-ink')}>{PERSON.summary[key]}</dd></div>)}</dl>
    </Card>
    <Card title="The shift, step by step"><ol>{PERSON.timeline.map((t, i) => { const pause = t.event.startsWith('BREAK'); return <li key={t.time} className="relative flex gap-5 pb-5 last:pb-0"><time className="w-12 shrink-0 pt-px text-right font-semibold tabular-nums">{t.time}</time>{i < PERSON.timeline.length - 1 && <span className="absolute bottom-0 left-[4.68rem] top-5 w-0.5 bg-line-2" aria-hidden />}<span className={cn('mt-1.5 h-3 w-3 shrink-0 rounded-full', pause ? 'bg-plum' : 'bg-accent')} aria-hidden /><div><p className="font-semibold">{t.zone}</p><p className="text-sm text-ink-2">{t.detail}</p></div></li>; })}</ol></Card>
  </div>
);

const Compare = () => (
  <div className="space-y-5">
    <Card title="Present against planned" description="People per shift"><div className="h-80" role="img" aria-label="Each shift is staffed at 90% or more of plan"><ResponsiveContainer width="100%" height="100%"><BarChart data={SHIFT_ACTIVITY_STATS} margin={{ left: -18, top: 10 }} barGap={6}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="name" tickFormatter={(n) => n.split(' ')[0]} /><YAxis {...axis} /><Tooltip cursor={cursor} content={<ChartTip />} /><Bar dataKey="scheduled" name="Planned" fill="var(--line-2)" radius={[10, 10, 4, 4]} maxBarSize={52} /><Bar dataKey="present" name="Present" fill="url(#hatch-accent)" stroke="var(--accent)" radius={[10, 10, 4, 4]} maxBarSize={52} /><Bar dataKey="activeOperational" name="In work zone" fill="var(--accent)" radius={[10, 10, 4, 4]} maxBarSize={52} /></BarChart></ResponsiveContainer></div></Card>
    <Card title="Shift details" flush><DataTable caption="Shift comparison" rows={SHIFT_ACTIVITY_STATS} rowKey={(s) => s.code} columns={[{ key: 'name', label: 'Shift', render: (s) => <span><strong className="block font-semibold">{s.name}</strong><span className="text-xs tabular-nums text-ink-2">{s.time.replace('+1', ' next day')}</span></span> }, { key: 'activeRate', label: 'In work zone', className: 'text-right', render: (s) => <strong className="font-semibold tabular-nums">{s.activeRate}</strong> }, ...[['present', 'Present'], ['scheduled', 'Planned'], ['stationary', 'Standing still'], ['sitting', 'Sitting'], ['breakArea', 'On a break'], ['unknown', 'Out of view']].map(([key, label]) => ({ key, label, className: 'text-right' }))]} /></Card>
  </div>
);

const Policies = () => (
  <Card title="What counts as usual for each role" description="Nothing is flagged until these limits pass" flush><DataTable caption="Activity limits by role" rows={ROLE_ACTIVITY_POLICIES} rowKey={(p) => p.role} columns={[{ key: 'role', label: 'Role', render: (p) => <span className="block min-w-60"><strong className="font-semibold">{p.role}</strong><span className="mt-0.5 block text-xs text-ink-2">{p.workZones.join(', ')}</span></span> }, ...[['maxIdleMinutes', 'Standing still'], ['maxSittingDurationMinutes', 'Sitting'], ['maxGroupInteractionMinutes', 'With colleagues']].map(([key, label]) => ({ key, label, className: 'text-right', render: (p) => <span className="whitespace-nowrap font-semibold tabular-nums">{p[key]} min</span> })), { key: 'standingPolicy', label: 'Standing' }]} /></Card>
);

export default function WorkerActivity() {
  const [tab, setTab] = useRouteTab(PATHS);
  const reviews = activityReviews.use();
  const [reviewing, setReviewing] = useState(null);
  const { M, departments } = useActivity();
  // A review is shared, so the next supervisor sees who checked and what they found.
  const reviewed = (row, status, field) => { const r = reviews.find((x) => x.id === row.id); return r ? { ...row, status, [field]: `${r.text} ${r.by ? `${r.by}, ${ago(r.byAt)}.` : ''}` } : row; };
  const idle = IDLE_EVENTS_LOG.map((e) => reviewed(e, 'Reviewed', 'explanation'));
  const groups = POSSIBLE_GROUP_INTERACTIONS.map((e) => reviewed(e, 'Supervisor Verified', 'notes'));
  const submit = (e) => {
    e.preventDefault();
    const { reason, note } = Object.fromEntries(new FormData(e.currentTarget));
    put(activityReviews, { id: reviewing.id, text: `${reason}. ${note.trim() || 'Checked by a supervisor.'}` });
    toast.success('Review saved.');
    setReviewing(null);
  };
  const waiting = idle.filter((e) => e.status !== 'Reviewed').length;
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Workforce activity" description="Where teams are, from camera counts" items={[{ label: 'Safety' }, { label: 'Workforce activity' }]} />
      <StatStrip items={[{ label: 'On site now', value: M.presentNow, note: `of ${M.totalEmployees} staff` }, { label: 'In work zones', value: M.activeOperational, tone: 'ok', meter: (M.activeOperational / (M.presentNow || 1)) * 100 }, { label: 'On a break', value: M.breakArea, tone: 'plum' }, { label: 'Still for longer than usual', value: waiting, tone: 'warn' }]} />
      <Tabs label="Activity views" value={tab} onChange={setTab} tabs={[{ id: 'overview', label: 'Activity overview' }, { id: 'live', label: 'Live tracking' }, { id: 'heatmap', label: 'Floor heatmap' }, { id: 'posture', label: 'Sitting and inactivity', count: waiting }, { id: 'interactions', label: 'Interactions' }, { id: 'employee', label: 'One person' }, { id: 'shifts', label: 'Shift comparison' }, { id: 'policies', label: 'Role policies' }]} />
      <TabPanel value={tab}>
        {tab === 'overview' && <Overview M={M} departments={departments} />}{tab === 'live' && <Live />}{tab === 'heatmap' && <Building />}
        {tab === 'posture' && <Posture events={idle} onReview={setReviewing} />}{tab === 'interactions' && <Interactions rows={groups} onReview={setReviewing} />}
        {tab === 'employee' && <Person />}{tab === 'shifts' && <Compare />}{tab === 'policies' && <Policies />}
      </TabPanel>
      {reviewing && <Modal open onClose={() => setReviewing(null)} icon={Eye} title={reviewing.name || 'People seen together'} description={`${reviewing.zone}, ${reviewing.duration}`} footer={<><button type="button" className="btn-secondary" onClick={() => setReviewing(null)}>Cancel</button><button type="submit" form="review" className="btn-primary">Save review</button></>}><form id="review" onSubmit={submit} className="space-y-4"><Field label="What was happening?"><select name="reason" className="input-field">{REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field><Field label="Note" hint="Add anything the next supervisor should know."><textarea name="note" rows={3} className="input-field" /></Field></form></Modal>}
    </div>
  );
}
