import { useState } from 'react';
import { Check, RefreshCw, Settings, ShieldCheck, Undo2, Users, Video } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { alerts as alertStore, cameraConfig, put, useCameras } from '../data/live';
import { ago } from '../utils/time';
import LiveFeed, { ownCameras } from '../components/LiveFeed';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { EmptyState, Field, Modal, Pill, Ring, Segmented, StatStrip, Switch, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox, usePager, useRouteTab } from '../components/ui/extras';
import { cn } from '@/utils';

const PATHS = { cameras: '/monitor/cameras', alerts: '/monitor/alerts', zones: '/monitor/zones' };
const STATUS = { Online: 'ok', Degraded: 'warn', Offline: 'crit' };
const DOT = { Online: 'bg-ok', Degraded: 'bg-warn', Offline: 'bg-crit' };
const SEVERITY = { Critical: 'crit', High: 'warn', Medium: 'warn', Low: 'info' };
const GRID = { 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', 5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5', 6: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6' };
const PAGE = { 3: 12, 4: 16, 5: 20, 6: 24 };
const ZONES = [
  ['Operation theatre', ['OT_ENTRANCE', 'OTC'], 'Critical'], ['ICU and critical care', ['ICU_ENTRANCE', 'ICU_STAFF', 'ICU_MONITOR'], 'High'],
  ['OPD and radiology', ['OPD_ENTRANCE', 'RAD'], 'Medium'], ['Wards and patient rooms', ['WRD', 'WRB', 'PRV', 'NURSE_STATION'], 'Medium'],
  ['Laboratory and pharmacy', ['LABORATORY', 'PHA'], 'Medium'], ['Reception, billing and entrances', ['RECEPTION', 'EMERGENCY_ENTRANCE', 'BIL'], 'Low'],
  ['Staff, stores and laundry', ['STAFF_ENTRANCE', 'STR', 'LDY', 'STW'], 'Low'], ['Gate, parking and perimeter', ['SECURITY_GATE', 'PARKING', 'PRK', 'PER'], 'Low'],
];
const sentence = (s = '') => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

function CameraCard({ cam, small, onOpen }) {
  const offline = cam.status === 'Offline';
  return (
    <li>
      <button type="button" onClick={() => onOpen(cam.id)} className="surface group block w-full overflow-hidden text-left transition-transform duration-300 ease-out-soft hover:-translate-y-1 active:scale-[0.985]">
        <LiveFeed cam={cam} clock={!small}>
          <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium"><span className={cn('h-2 w-2 rounded-full', DOT[cam.status])} aria-hidden />{cam.status}</span>
          {!offline && <span className="absolute bottom-3 right-3 flex items-center gap-1.5 text-sm font-semibold tabular-nums"><Users className="h-4 w-4" aria-hidden />{cam.persons}<span className="sr-only"> people</span></span>}
          <span className="absolute bottom-3 left-3 text-xs tabular-nums">{cam.id}{!small && !offline && `, ${cam.fps} fps`}</span>
        </LiveFeed>
        <span className={cn('flex items-start justify-between gap-3', small ? 'p-3' : 'p-4')}><span className="min-w-0"><span className="block truncate font-semibold">{cam.name}</span><span className="block truncate text-sm text-ink-2">{cam.location}, {cam.floor}</span></span>{!small && cam.aiActive && <Pill tone="accent">AI</Pill>}</span>
      </button>
    </li>
  );
}

function CameraDetail({ cam, onClose, canConfigure }) {
  const own = ownCameras.use()[cam.id];
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: cam.name, enabled: cam.config.enabled !== false, aiActive: cam.aiActive, fps: cam.config.fps || 25, source: own ? 'webcam' : cam.config.source || 'demo', url: cam.config.url || '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const rtsp = form.source === 'stream' && /^rtsp:/i.test(form.url.trim());
  const save = (e) => {
    e.preventDefault();
    if (rtsp) return;
    ownCameras.set((all) => ({ ...all, [cam.id]: form.source === 'webcam' }));
    cameraConfig.set((all) => ({ ...all, [cam.id]: { name: form.name.trim() || cam.name, enabled: form.enabled, aiActive: form.aiActive, fps: Number(form.fps), source: form.source === 'stream' ? 'stream' : 'demo', url: form.source === 'stream' ? form.url.trim() : '' } }));
    toast.success(`${form.name} saved.`);
    setEditing(false);
  };
  const reset = () => { cameraConfig.set((all) => { const next = { ...all }; delete next[cam.id]; return next; }); ownCameras.set((all) => ({ ...all, [cam.id]: false })); toast.success('Back to the original settings.'); onClose(); };
  return (
    <Modal open size="lg" onClose={onClose} icon={Video} title={cam.name} description={`${cam.id}. ${cam.location}, ${cam.floor}. ${cam.ip}`}
      footer={editing
        ? <><button type="button" className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button><button type="submit" form="camera-form" disabled={rtsp} className="btn-primary"><Check className="h-4 w-4" aria-hidden />Save settings</button></>
        : <><button type="button" className="btn-secondary" onClick={onClose}>Close</button>{canConfigure && <button type="button" className="btn-primary" onClick={() => setEditing(true)}><Settings className="h-4 w-4" aria-hidden />Configure</button>}</>}>
      <LiveFeed cam={cam} className="rounded-2xl"><span className="absolute left-4 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-medium">{own ? 'This computer’s camera' : cam.source === 'stream' && cam.url ? 'Network stream' : cam.status === 'Offline' ? cam.reason : 'Sample footage'}</span></LiveFeed>
      {editing ? (
        <form id="camera-form" onSubmit={save} className="mt-5 grid animate-fade-in gap-4 sm:grid-cols-2">
          <Field label="Name"><input className="input-field" value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Frames per second"><select className="input-field" value={form.fps} onChange={(e) => set({ fps: e.target.value })}>{[10, 15, 25, 30].map((f) => <option key={f}>{f}</option>)}</select></Field>
          <div className="sm:col-span-2"><p className="input-label">Where the picture comes from</p><Segmented label="Picture source" value={form.source} onChange={(source) => set({ source })} options={[{ id: 'demo', label: 'Sample clip' }, { id: 'webcam', label: 'This computer' }, { id: 'stream', label: 'Network stream' }]} /></div>
          {form.source === 'webcam' && <p className="text-sm text-ink-2 sm:col-span-2">Your browser asks before it uses the camera. The picture stays on this computer and other people keep seeing the sample clip.</p>}
          {form.source === 'stream' && <div className="sm:col-span-2"><Field label="Stream address" error={rtsp ? 'Browsers cannot play rtsp addresses. Use the camera’s http address, or put a gateway in between.' : undefined} hint="MJPEG, MP4 or WebM over http or https"><input type="url" required className="input-field" placeholder="http://192.168.1.101/video.mjpg" value={form.url} onChange={(e) => set({ url: e.target.value })} /></Field></div>}
          <Switch checked={form.enabled} onChange={(enabled) => set({ enabled })} label="Camera on" description="Off shows it as offline for everyone." />
          <Switch checked={form.aiActive} onChange={(aiActive) => set({ aiActive })} label="AI detection" description="Counts people and flags possible safety events." />
          {Object.keys(cam.config).length > 0 && <button type="button" className="btn-ghost btn-sm justify-self-start" onClick={reset}><Undo2 className="h-4 w-4" aria-hidden />Original settings</button>}
        </form>
      ) : (
        <dl className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">{[['Status', cam.reason ? `${cam.status}, ${cam.reason.toLowerCase()}` : cam.status], ['Picture', `${cam.resolution || '1080p'}, ${cam.fps} fps`], ['People seen', cam.persons], ['AI detection', cam.aiActive ? 'On' : 'Off']].map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-0.5 font-semibold tabular-nums">{v}</dd></div>)}</dl>
      )}
      {!editing && cam.securityFeatures && <section className="mt-6 rounded-2xl bg-well p-5"><h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-accent" aria-hidden />{cam.securityType}</h3><p className="mt-1 text-sm text-ink-2">{sentence(cam.securityStatus)}. {cam.accessMode}.</p><ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{cam.securityFeatures.map((f) => <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-ok-ink" aria-hidden />{f}</li>)}</ul></section>}
    </Modal>
  );
}

function Alerts({ cams, onOpen, canResolve }) {
  const all = alertStore.use();
  const [kind, setKind] = useState('');
  const shown = all.filter((a) => !kind || a.severity === kind);
  const { rows, pager } = usePager([...shown.filter((a) => a.status !== 'Resolved'), ...shown.filter((a) => a.status === 'Resolved')], 10);
  const mark = (a, status) => { put(alertStore, { ...a, status }); toast.success(status === 'Resolved' ? `${a.type} resolved.` : 'Marked as being looked at.'); };
  return (
    <div className="surface overflow-hidden">
      <div className="flex justify-end border-b border-line p-4 sm:px-6"><Pick label="Severity" value={kind} onChange={setKind} options={[['', 'Any severity'], ...Object.keys(SEVERITY)]} /></div>
      {rows.length ? <ul className="divide-y divide-line">
        {rows.map((a) => {
          const done = a.status === 'Resolved';
          const cam = cams.find((c) => c.id === a.camera);
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-5 px-5 py-4 sm:flex-nowrap sm:px-6">
              {cam && <button type="button" onClick={() => onOpen(cam.id)} aria-label={`Open ${cam.name}`} className="w-full shrink-0 overflow-hidden rounded-2xl sm:w-44"><LiveFeed cam={cam} clock={false} /></button>}
              <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2.5"><span className="text-lg font-semibold">{a.type}</span><Pill tone={done ? 'ok' : SEVERITY[a.severity]} dot>{done ? 'Resolved' : a.severity}</Pill>{!done && a.status !== 'Unresolved' && <Pill tone="info">{a.status}</Pill>}</p><p className="mt-1">{a.message}</p><p className="mt-1 text-sm tabular-nums text-ink-2">{a.at ? ago(a.at) : a.time} on {a.camera}{done && a.by ? `. Resolved by ${a.by}, ${ago(a.byAt)}` : a.confidence < 1 ? `. AI is ${Math.round(a.confidence * 100)}% sure, so check the footage` : ''}.</p></div>
              {!done && canResolve && <span className="flex shrink-0 gap-2">{a.status !== 'Under Review' && <button type="button" className="btn-ghost" onClick={() => mark(a, 'Under Review')}>Looking at it</button>}<button type="button" className="btn-primary" onClick={() => mark(a, 'Resolved')}><Check className="h-4 w-4" aria-hidden />Resolve</button></span>}
            </li>
          );
        })}
      </ul> : <EmptyState icon={ShieldCheck} title="No alerts" />}
      {pager}
    </div>
  );
}

export default function Monitor() {
  const { canManageCameras, canResolveAlerts } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const [q, setQ] = useState('');
  const [floor, setFloor] = useState('');
  const [status, setStatus] = useState('');
  const [cols, setCols] = useState(4);
  const [openId, setOpenId] = useState(null);
  const [round, setRound] = useState(0);
  const cams = useCameras();
  const active = alertStore.use().filter((a) => a.status !== 'Resolved').length;
  const count = (s) => cams.filter((c) => c.status === s).length;
  const shown = cams.filter((c) => (!floor || c.floor === floor) && (!status || c.status === status) && `${c.name} ${c.id} ${c.location}`.toLowerCase().includes(q.toLowerCase()));
  const paged = usePager(shown, PAGE[cols]);
  const open = cams.find((c) => c.id === openId);

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Facility monitoring" description="Cameras, safety events and zones. This build plays sample footage until real cameras are connected." items={[{ label: 'Safety' }, { label: 'Facility monitoring' }]} action={<button type="button" className="btn-secondary" onClick={() => { setRound((n) => n + 1); toast.success('Feeds reconnected.'); }}><RefreshCw className="h-4 w-4" aria-hidden />Refresh</button>} />
      <StatStrip items={[{ label: 'Cameras online', value: count('Online'), tone: 'ok', meter: (count('Online') / cams.length) * 100, note: `of ${cams.length}` }, { label: 'Weak signal', value: count('Degraded'), tone: 'warn' }, { label: 'Offline', value: count('Offline'), tone: count('Offline') ? 'crit' : 'neutral' }, { label: 'With AI detection', value: cams.filter((c) => c.aiActive && c.status !== 'Offline').length }]} />
      <Tabs label="Monitoring views" value={tab} onChange={setTab} tabs={[{ id: 'cameras', label: 'Live feeds', count: cams.length }, { id: 'alerts', label: 'AI alerts', count: active }, { id: 'zones', label: 'Hospital zones' }]} />
      <TabPanel value={tab}>
        {tab === 'cameras' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <SearchBox label="Search cameras" placeholder="Camera, ID or place" value={q} onChange={setQ} />
              <Pick label="Floor" value={floor} onChange={setFloor} options={[['', 'All floors'], ...new Set(cams.map((c) => c.floor).filter(Boolean))]} />
              <Pick label="Status" value={status} onChange={setStatus} options={[['', 'Any status'], ...Object.keys(STATUS)]} />
              <Segmented label="Cameras per row" value={cols} onChange={setCols} options={[3, 4, 5, 6].map((n) => ({ id: n, label: String(n) }))} />
            </div>
            {shown.length ? <ul key={round} className={cn('grid gap-4', GRID[cols])}>{paged.rows.map((c) => <CameraCard key={c.id} cam={c} small={cols > 4} onOpen={setOpenId} />)}</ul> : <div className="surface"><EmptyState icon={Video} title="No cameras match" /></div>}
            {paged.pager && <div className="surface overflow-hidden [&>nav]:border-t-0">{paged.pager}</div>}
          </div>
        )}
        {tab === 'alerts' && <Alerts cams={cams} onOpen={setOpenId} canResolve={canResolveAlerts()} />}
        {tab === 'zones' && (
          <ul className="surface grid overflow-hidden md:grid-cols-2">
            {ZONES.map(([zone, codes, risk]) => {
              const list = cams.filter((c) => codes.includes(c.zone)); const on = list.filter((c) => c.status !== 'Offline'); const pct = Math.round((on.length / list.length) * 100);
              return (
                <li key={zone} className="-mb-px -mr-px flex items-center gap-5 border-b border-r border-line p-5 sm:px-6"><Ring size={84} stroke={8} value={pct} tone={pct === 100 ? 'ok' : pct >= 80 ? 'warn' : 'crit'} label={`${on.length} of ${list.length} cameras online`}><span className="font-semibold tabular-nums">{on.length}/{list.length}</span></Ring><div className="min-w-0 flex-1"><h3 className="text-lg font-semibold">{zone}</h3><p className="text-sm tabular-nums text-ink-2">{on.reduce((n, c) => n + c.persons, 0)} people in view, {list.filter((c) => c.aiActive).length} with AI detection</p><Pill tone={SEVERITY[risk]} className="mt-2">{risk} priority</Pill></div><button type="button" className="btn-ghost btn-sm" onClick={() => { setQ(list[0].location); setFloor(''); setStatus(''); setTab('cameras'); }} aria-label={`See cameras in ${zone}`}>See</button></li>
              );
            })}
          </ul>
        )}
      </TabPanel>
      {open && <CameraDetail key={open.id} cam={open} onClose={() => setOpenId(null)} canConfigure={canManageCameras()} />}
    </div>
  );
}
