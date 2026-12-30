import { useState } from 'react';
import { Check, RefreshCw, Settings, ShieldCheck, Users, Video } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cameras, cameraAlerts } from '../data/cameras';
import { useAuth } from '../context/AuthContext';
import CameraFeed from '../components/CameraFeed';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { EmptyState, Field, Modal, Pill, Ring, Segmented, StatStrip, Switch, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox, usePager, useRouteTab } from '../components/ui/extras';
import { cn } from '@/utils';

const PATHS = { cameras: '/monitor/cameras', alerts: '/monitor/alerts', zones: '/monitor/zones' };
const STATUS = { Online: 'ok', Degraded: 'warn', Offline: 'crit' };
const SEVERITY = { Critical: 'crit', High: 'warn', Medium: 'warn', Low: 'info' };
const SIZE = { large: 'md:grid-cols-2', medium: 'sm:grid-cols-2 xl:grid-cols-3', small: 'grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5' };
// Zone figures are counted from the camera list, so the two can never disagree.
const ZONES = [
  ['Operation theatre', ['OT_ENTRANCE', 'OTC'], 'Critical'], ['ICU and critical care', ['ICU_ENTRANCE', 'ICU_STAFF', 'ICU_MONITOR'], 'High'],
  ['OPD and radiology', ['OPD_ENTRANCE', 'RAD'], 'Medium'], ['Wards and patient rooms', ['WRD', 'WRB', 'PRV', 'NURSE_STATION'], 'Medium'],
  ['Laboratory and pharmacy', ['LABORATORY', 'PHA'], 'Medium'], ['Reception, billing and entrances', ['RECEPTION', 'EMERGENCY_ENTRANCE', 'BIL'], 'Low'],
  ['Staff, stores and laundry', ['STAFF_ENTRANCE', 'STR', 'LDY', 'STW'], 'Low'], ['Gate, parking and perimeter', ['SECURITY_GATE', 'PARKING', 'PRK', 'PER'], 'Low'],
].map(([zone, codes, risk]) => {
  const list = cameras.filter((c) => codes.includes(c.zone));
  return { zone, risk, cameras: list.length, online: list.filter((c) => c.status === 'Online').length, ai: list.filter((c) => c.aiActive).length };
});
const sentence = (s = '') => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

function CameraCard({ cam, onOpen }) {
  const offline = cam.status === 'Offline';
  return (
    <li>
      <button type="button" onClick={() => onOpen(cam)} className="surface group block w-full overflow-hidden text-left transition-transform duration-300 ease-out-soft hover:-translate-y-1 active:scale-[0.985]">
        <CameraFeed src={cam.videoUrl} offline={offline} label={`${cam.name} sample footage`}>
          <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium"><span className={cn('h-2 w-2 rounded-full', { Online: 'bg-ok', Degraded: 'bg-warn', Offline: 'bg-crit' }[cam.status])} aria-hidden />{cam.status}</span>
          {!offline && cam.persons > 0 && <span className="absolute bottom-3 right-3 flex items-center gap-1.5 text-sm font-semibold tabular-nums"><Users className="h-4 w-4" aria-hidden />{cam.persons}<span className="sr-only"> people</span></span>}
          <span className="absolute bottom-3 left-3 text-xs tabular-nums">{cam.id}</span>
        </CameraFeed>
        <span className="flex items-start justify-between gap-3 p-4"><span className="min-w-0"><span className="block truncate font-semibold">{cam.name}</span><span className="block truncate text-sm text-ink-2">{cam.location}, {cam.floor}</span></span>{cam.threatLevel === 'High Priority' && <Pill tone="crit">High priority</Pill>}</span>
      </button>
    </li>
  );
}

function CameraDetail({ cam, onClose, canConfigure }) {
  const [configuring, setConfiguring] = useState(false);
  const [ai, setAi] = useState(cam.aiActive);
  return (
    <Modal open size="lg" onClose={onClose} icon={Video} title={cam.name} description={`${cam.id}. ${cam.location}, ${cam.floor}`}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Close</button>{canConfigure && <button type="button" className="btn-primary" onClick={() => { if (configuring) { toast.success('Camera settings saved.'); onClose(); } else setConfiguring(true); }}>{configuring ? <Check className="h-4 w-4" aria-hidden /> : <Settings className="h-4 w-4" aria-hidden />}{configuring ? 'Save settings' : 'Configure'}</button>}</>}>
      <CameraFeed src={cam.videoUrl} offline={cam.status === 'Offline'} label={`${cam.name} sample footage`} className="rounded-2xl"><span className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-xs font-medium">Sample footage</span></CameraFeed>
      {configuring ? (
        <div className="mt-5 grid animate-fade-in gap-4 sm:grid-cols-2">
          <Field label="Picture quality"><select className="input-field" defaultValue={cam.resolution}><option>1080p</option><option>4K</option><option>720p</option></select></Field>
          <Field label="Frames per second"><select className="input-field" defaultValue={cam.fps}><option>{cam.fps}</option>{[15, 25, 30].filter((f) => f !== cam.fps).map((f) => <option key={f}>{f}</option>)}</select></Field>
          <div className="sm:col-span-2"><Switch checked={ai} onChange={setAi} label="AI detection" description="Counts people and flags possible safety events." /></div>
        </div>
      ) : (
        <dl className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">{[['Status', cam.status], ['Picture', `${cam.resolution || '1080p'}, ${cam.fps} fps`], ['People seen', cam.persons], ['AI detection', cam.aiActive ? 'On' : 'Off']].map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-0.5 font-semibold tabular-nums">{v}</dd></div>)}</dl>
      )}
      {!configuring && cam.securityFeatures && (
        <section className="mt-6 rounded-2xl bg-well p-5"><h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-accent" aria-hidden />{cam.securityType}</h3><p className="mt-1 text-sm text-ink-2">{sentence(cam.securityStatus)}. {cam.accessMode}.</p><ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{cam.securityFeatures.map((f) => <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-ok-ink" aria-hidden />{f}</li>)}</ul></section>
      )}
    </Modal>
  );
}

export default function Monitor() {
  const { canManageCameras, canResolveAlerts } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const [q, setQ] = useState('');
  const [floor, setFloor] = useState('All');
  const [status, setStatus] = useState('All');
  const [size, setSize] = useState('medium');
  const [open, setOpen] = useState(null);
  const [alerts, setAlerts] = useState(cameraAlerts);
  const count = (s) => cameras.filter((c) => c.status === s).length;
  const shown = cameras.filter((c) => (floor === 'All' || c.floor === floor) && (status === 'All' || c.status === status) && `${c.name} ${c.id} ${c.location}`.toLowerCase().includes(q.toLowerCase()));
  const paged = usePager(shown, 12);
  const active = alerts.filter((a) => a.status !== 'Resolved');
  const resolve = (a) => { setAlerts((prev) => prev.map((x) => (x.id === a.id ? { ...x, status: 'Resolved' } : x))); toast.success(`${a.type} resolved.`); };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Facility monitoring" description="Cameras, safety events and zones" items={[{ label: 'Safety' }, { label: 'Facility monitoring' }]} action={<button type="button" className="btn-secondary" onClick={() => toast.success('Cameras refreshed.')}><RefreshCw className="h-4 w-4" aria-hidden />Refresh</button>} />
      <StatStrip items={[{ label: 'Cameras online', value: count('Online'), tone: 'ok', meter: (count('Online') / cameras.length) * 100, note: `of ${cameras.length}` }, { label: 'Weak signal', value: count('Degraded'), tone: 'warn' }, { label: 'Offline', value: count('Offline'), tone: 'crit' }, { label: 'With AI detection', value: cameras.filter((c) => c.aiActive && c.status === 'Online').length }]} />
      <Tabs label="Monitoring views" value={tab} onChange={setTab} tabs={[{ id: 'cameras', label: 'Cameras' }, { id: 'alerts', label: 'Safety events', count: active.length }, { id: 'zones', label: 'Zones' }]} />
      <TabPanel value={tab}>
        {tab === 'cameras' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <SearchBox label="Search cameras" placeholder="Camera, ID or place" value={q} onChange={setQ} />
              <Pick label="Floor" value={floor} onChange={setFloor} options={[['All', 'All floors'], ...new Set(cameras.map((c) => c.floor).filter(Boolean))]} />
              <Pick label="Status" value={status} onChange={setStatus} options={[['All', 'Any status'], ...Object.keys(STATUS)]} />
              <Segmented label="Picture size" value={size} onChange={setSize} options={[{ id: 'small', label: 'Small' }, { id: 'medium', label: 'Medium' }, { id: 'large', label: 'Large' }]} />
            </div>
            {shown.length ? <ul className={cn('grid gap-4', SIZE[size])}>{paged.rows.map((c) => <CameraCard key={c.id} cam={c} onOpen={setOpen} />)}</ul> : <div className="surface"><EmptyState icon={Video} title="No cameras match" /></div>}
            {paged.pager && <div className="surface overflow-hidden [&>nav]:border-t-0">{paged.pager}</div>}
          </div>
        )}
        {tab === 'alerts' && (
          <ul className="surface divide-y divide-line overflow-hidden">
            {[...active, ...alerts.filter((a) => a.status === 'Resolved')].map((a) => {
              const done = a.status === 'Resolved';
              const cam = cameras.find((c) => c.id === a.camera);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-5 px-5 py-4 sm:flex-nowrap sm:px-6">
                  {cam && <button type="button" onClick={() => setOpen(cam)} aria-label={`Open ${cam.name}`} className="w-full shrink-0 overflow-hidden rounded-2xl sm:w-44"><CameraFeed src={cam.videoUrl} offline={cam.status === 'Offline'} label={cam.name} /></button>}
                  <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2.5"><span className="text-lg font-semibold">{a.type}</span><Pill tone={done ? 'ok' : SEVERITY[a.severity]} dot>{done ? 'Resolved' : a.severity}</Pill></p><p className="mt-1">{a.message}</p><p className="mt-1 text-sm tabular-nums text-ink-2">{a.time} on {a.camera}{a.confidence < 1 && `. AI is ${Math.round(a.confidence * 100)}% sure, so please check the footage.`}</p></div>
                  {!done && canResolveAlerts() && <button type="button" className="btn-primary" onClick={() => resolve(a)}><Check className="h-4 w-4" aria-hidden />Resolve</button>}
                </li>
              );
            })}
          </ul>
        )}
        {tab === 'zones' && (
          <ul className="surface grid divide-line overflow-hidden md:grid-cols-2">
            {ZONES.map((z) => { const pct = Math.round((z.online / z.cameras) * 100); return (
              <li key={z.zone} className="-mb-px -mr-px flex items-center gap-5 border-b border-r border-line p-5 sm:px-6"><Ring size={84} stroke={8} value={pct} tone={pct === 100 ? 'ok' : pct >= 80 ? 'warn' : 'crit'} label={`${z.online} of ${z.cameras} cameras online`}><span className="font-semibold tabular-nums">{z.online}/{z.cameras}</span></Ring><div><h3 className="text-lg font-semibold">{z.zone}</h3><p className="text-sm text-ink-2">{z.ai} with AI detection</p><Pill tone={SEVERITY[z.risk]} className="mt-2">{z.risk} priority</Pill></div></li>
            ); })}
          </ul>
        )}
      </TabPanel>
      {open && <CameraDetail key={open.id} cam={open} onClose={() => setOpen(null)} canConfigure={canManageCameras()} />}
    </div>
  );
}
