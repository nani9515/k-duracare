import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Video, WifiOff, Sparkles, AlertTriangle, Settings, RefreshCw, Search, Shield, CheckCircle } from 'lucide-react';
import { cameras, cameraAlerts } from '../data/cameras';
import { toast } from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

const STATUS_CFG = {
  Online: { badgeColor: 'success', dot: '#10B981' },
  Degraded: { badgeColor: 'warning', dot: '#F59E0B' },
  Offline: { badgeColor: 'error', dot: '#EF4444' },
};

const ALERT_BADGE = {
  Critical: 'error',
  High: 'warning',
  Medium: 'warning',
  Low: 'info',
};

function CameraFeedCard({ camera, onClick }) {
  const [blink, setBlink] = useState(false);
  const s = STATUS_CFG[camera.status] || STATUS_CFG.Offline;
  const isOn = camera.status === 'Online' || Boolean(camera.videoUrl);

  useEffect(() => {
    if (!isOn || !camera.aiActive) return;
    const t = setInterval(() => setBlink(b => !b), 3000 + Math.random() * 4000);
    return () => clearInterval(t);
  }, [isOn, camera.aiActive]);

  return (
    <div
      onClick={() => onClick(camera)}
      className="group cursor-pointer overflow-hidden rounded-2xl border border-line bg-surface shadow-theme-xs transition-all hover:-translate-y-1 hover:border-accent hover:shadow-theme-md"
    >
      {/* Video surface */}
      <div className="relative aspect-video overflow-hidden bg-gray-950">
        {/* Demo Video Stream */}
        {camera.videoUrl ? (
          <video
            src={camera.videoUrl}
            autoPlay
            loop
            muted
            playsInline
            className={`absolute inset-0 h-full w-full object-cover ${camera.status === 'Degraded' ? 'opacity-80 contrast-125' : ''}`}
          />
        ) : null}

        {/* Scan lines */}
        {isOn && (
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.05]"
            style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.15) 0px, rgba(255,255,255,0.15) 1px, transparent 1px, transparent 3px)' }}
          />
        )}
        {/* Grid overlay */}
        {isOn && (
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{ backgroundImage: 'linear-gradient(rgba(183,218,215,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(183,218,215,0.4) 1px, transparent 1px)', backgroundSize: '25% 25%' }}
          />
        )}
        {/* AI detection bounding box */}
        {isOn && camera.aiActive && blink && camera.persons > 0 && (
          <div className="absolute" style={{ top: '30%', left: '20%', width: '35%', height: '40%', border: '1.5px solid rgba(183,218,215,0.9)', borderRadius: 2, boxShadow: '0 0 8px rgba(46,78,85,0.5)' }}>
            <span className="absolute -top-2 left-1 rounded bg-accent px-1 text-[7px] font-bold uppercase text-on-accent tracking-wide">STAFF TRACKED</span>
          </div>
        )}
        {/* Corner brackets */}
        {isOn && (
          <>
            {[['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']].map(([v, h]) => (
              <div key={`${v}${h}`} style={{
                position: 'absolute', width: 14, height: 14, [v]: 6, [h]: 6,
                borderTop: v === 'top' ? '2px solid rgba(183,218,215,0.8)' : 'none',
                borderBottom: v === 'bottom' ? '2px solid rgba(183,218,215,0.8)' : 'none',
                borderLeft: h === 'left' ? '2px solid rgba(183,218,215,0.8)' : 'none',
                borderRight: h === 'right' ? '2px solid rgba(183,218,215,0.8)' : 'none',
              }} />
            ))}
          </>
        )}
        {/* Offline overlay */}
        {!isOn && !camera.videoUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
            <WifiOff className="h-5 w-5 text-ink-2" />
            <span className="text-[9px] font-bold uppercase tracking-widest text-white/80">Offline</span>
          </div>
        )}
        {/* Camera ID */}
        <span className="absolute bottom-1.5 left-2 font-mono text-[8px] text-white/90 drop-shadow-sm">{camera.id}</span>
        {/* Status pill */}
        <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 backdrop-blur-sm">
          <div style={{ width: 5, height: 5, borderRadius: '50%', background: (STATUS_CFG[camera.status] || STATUS_CFG.Offline).dot, boxShadow: isOn ? `0 0 6px ${(STATUS_CFG[camera.status] || STATUS_CFG.Offline).dot}` : 'none' }} />
          <span className="text-[8px] font-bold uppercase tracking-wide text-white/80">{camera.status}</span>
        </div>
        {camera.aiActive && (
          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-accent px-1.5 py-0.5 backdrop-blur-sm">
            <Sparkles className="h-2.5 w-2.5 text-accent-ink" />
            <span className="text-[7px] font-bold uppercase tracking-wide text-white">AI</span>
          </div>
        )}
      </div>

      {/* Meta */}
      <div className="p-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-ink truncate">{camera.name}</h4>
          <span className="text-[10px] text-ink-2 font-mono">{camera.fps} fps</span>
        </div>
        <p className="mt-0.5 text-[11px] text-ink-2 truncate">{camera.location}</p>
      </div>
    </div>
  );
}

function CameraDetailModal({ camera, onClose }) {
  if (!camera) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-2xl border border-line bg-surface p-6 shadow-theme-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">{camera.name}</h3>
            <p className="text-xs text-ink-2 font-mono">{camera.id} • {camera.location}</p>
          </div>
          <Badge color={camera.status === 'Online' ? 'success' : 'error'}>{camera.status}</Badge>
        </div>

        {/* Feed container */}
        <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-950 mb-5">
          {camera.videoUrl ? (
            <video src={camera.videoUrl} autoPlay loop muted playsInline className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-ink-2 font-mono text-xs">NO ACTIVE SIGNAL</div>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { label: 'Resolution', value: camera.resolution || '1080p' },
            { label: 'FPS Rate', value: `${camera.fps} fps` },
            { label: 'Persons Observed', value: camera.persons || 0 },
            { label: 'AI Optical Tracking', value: camera.aiActive ? 'Active' : 'Off' },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl border border-line bg-well p-3 text-center">
              <p className="text-[10px] text-ink-2 uppercase">{label}</p>
              <p className="mt-1 text-sm font-bold text-ink font-mono">{value}</p>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
          <Button variant="outline" size="sm" onClick={onClose}>Close Camera</Button>
          <Button variant="primary" size="sm" startIcon={<Settings className="h-4 w-4" />} onClick={() => { toast.success('Camera parameters configured'); onClose(); }}>
            Configure Stream
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Monitor() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.includes('/alerts')) return 'alerts';
    if (location.pathname.includes('/zones')) return 'zones';
    return 'cameras';
  });

  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedCam, setSelectedCam] = useState(null);
  const [alerts, setAlerts] = useState(cameraAlerts);
  const [gridCols, setGridCols] = useState(4);

  const floors = ['All', ...new Set(cameras.map(c => c.floor).filter(Boolean))];
  const filteredCams = cameras.filter(c =>
    (floorFilter === 'All' || c.floor === floorFilter) &&
    (statusFilter === 'All' || c.status === statusFilter) &&
    (c.name.toLowerCase().includes(search.toLowerCase()) || c.id.toLowerCase().includes(search.toLowerCase()))
  );

  const onlineCount = cameras.filter(c => c.status === 'Online').length;
  const offlineCount = cameras.filter(c => c.status === 'Offline').length;
  const aiCount = cameras.filter(c => c.aiActive && c.status === 'Online').length;

  const resolveAlert = (id) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'Resolved' } : a));
    toast.success('Alert resolved and marked in audit ledger');
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="Surveillance & CCTV Monitoring"
        items={[{ label: 'Operations & Security', path: '/monitor' }, { label: 'CCTV Surveillance' }]}
      />

      {/* Live pill + refresh */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-2 rounded-full border border-ok/35 bg-ok-soft px-4 py-1.5 text-xs font-semibold text-ok-ink">
            <span className="h-2 w-2 rounded-full bg-ok animate-pulse" />
            Live Hospital Feeds Active
          </span>
          <p className="text-xs text-ink-2">Optical telemetry • {cameras.length} CCTV nodes across Kanaka Durga Hospital</p>
        </div>
        <Button variant="outline" size="sm" startIcon={<RefreshCw className="h-4 w-4" />} onClick={() => toast.success('Surveillance streams refreshed')}>
          Refresh Stream
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Cameras', value: cameras.length, color: 'text-ink' },
          { label: 'Online Streams', value: onlineCount, color: 'text-ok-ink' },
          { label: 'Offline', value: offlineCount, color: 'text-crit-ink' },
          { label: 'AI Trackers', value: aiCount, color: 'text-accent-ink' },
        ].map(item => (
          <div key={item.label} className="rounded-2xl border border-line bg-surface p-5 text-center shadow-theme-xs">
            <p className={`text-3xl font-extrabold font-mono ${item.color}`}>{item.value}</p>
            <p className="mt-1 text-xs font-medium text-ink-2">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {[
          { id: 'cameras', label: `Live Feeds (${filteredCams.length})` },
          { id: 'alerts', label: `AI Alerts (${alerts.filter(a => a.status !== 'Resolved').length})` },
          { id: 'zones', label: 'Hospital Zones' },
        ].map(tab => (
          <button
            key={tab.id}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${activeTab === tab.id
              ? 'bg-accent text-on-accent shadow-theme-xs'
              : 'text-ink-2 hover:text-ink hover:bg-well'
              }`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* CAMERAS TAB */}
      {activeTab === 'cameras' && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
            <div className="relative flex-1" style={{ minWidth: 200 }}>
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-2" />
              <input
                className="tail-input pl-9 text-xs border-line"
                placeholder="Search camera ID or zone location..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <select value={floorFilter} onChange={e => setFloorFilter(e.target.value)} className="tail-input w-auto text-xs border-line">
              {floors.map(f => <option key={f} value={f}>{f === 'All' ? 'All Floors' : f}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="tail-input w-auto text-xs border-line">
              <option value="All">All Status</option>
              <option value="Online">Online</option>
              <option value="Offline">Offline</option>
              <option value="Degraded">Degraded</option>
            </select>
            {/* Grid density toggles */}
            <div className="ml-auto flex gap-1">
              {[3, 4, 5, 6].map(n => (
                <button
                  key={n}
                  onClick={() => setGridCols(n)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold transition-colors ${gridCols === n
                    ? 'bg-accent text-on-accent shadow-theme-xs'
                    : 'bg-well-2 text-ink-2 hover:bg-well-2'
                    }`}
                >{n}</button>
              ))}
            </div>
          </div>

          <div className={`grid grid-cols-1 gap-3.5 sm:grid-cols-2 ${gridCols === 3 ? 'lg:grid-cols-3' : gridCols === 5 ? 'lg:grid-cols-4 xl:grid-cols-5' : gridCols === 6 ? 'lg:grid-cols-4 xl:grid-cols-6' : 'lg:grid-cols-3 xl:grid-cols-4'}`}>
            {filteredCams.map(cam => (
              <CameraFeedCard key={cam.id} camera={cam} onClick={setSelectedCam} />
            ))}
          </div>
        </>
      )}

      {/* ALERTS TAB */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          {alerts.map(alert => {
            const isResolved = alert.status === 'Resolved';
            return (
              <div
                key={alert.id}
                className={`rounded-2xl border border-line bg-surface p-5 shadow-theme-xs transition-opacity ${isResolved ? 'opacity-50' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge color={ALERT_BADGE[alert.severity] || 'info'} size="sm">{alert.severity}</Badge>
                      <span className="text-sm font-bold text-ink">{alert.type}</span>
                      <span className="font-mono text-xs text-ink-2">{alert.cameraId || alert.camera}</span>
                    </div>
                    <p className="text-xs text-accent-ink mb-2">{alert.message}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
                      <span>{alert.time}</span>
                      {alert.aiNote && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-accent-ink font-medium">
                            <Sparkles className="h-3.5 w-3.5" />
                            {alert.aiNote}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  {!isResolved ? (
                    <Button variant="success" size="sm" onClick={() => resolveAlert(alert.id)}>Resolve Alert</Button>
                  ) : (
                    <Badge color="success" size="sm">Resolved</Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ZONES TAB */}
      {activeTab === 'zones' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { zone: 'ICU & Critical Care', cameras: 8, online: 8, aiEnabled: 8, risk: 'High' },
            { zone: 'OPD & Waiting Area', cameras: 6, online: 5, aiEnabled: 5, risk: 'Medium' },
            { zone: 'Operation Theatre', cameras: 4, online: 3, aiEnabled: 4, risk: 'Critical' },
            { zone: 'Wards & Patient Rooms', cameras: 10, online: 10, aiEnabled: 7, risk: 'Medium' },
            { zone: 'Laboratory & Pharmacy', cameras: 4, online: 4, aiEnabled: 3, risk: 'Low' },
            { zone: 'Reception & Entrance', cameras: 5, online: 5, aiEnabled: 4, risk: 'Low' },
            { zone: 'Staff Areas', cameras: 6, online: 5, aiEnabled: 4, risk: 'Medium' },
            { zone: 'Parking & Perimeter', cameras: 8, online: 6, aiEnabled: 3, risk: 'Low' },
          ].map(zone => {
            const riskBadge = { Critical: 'error', High: 'warning', Medium: 'warning', Low: 'success' }[zone.risk] || 'info';
            const barColor = { Critical: 'bg-crit', High: 'bg-warn', Medium: 'bg-warn', Low: 'bg-ok' }[zone.risk];
            const coveragePct = Math.round((zone.online / zone.cameras) * 100);
            return (
              <div key={zone.zone} className="rounded-2xl border border-line bg-surface p-5 shadow-theme-xs transition-shadow hover:shadow-theme-md">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-bold text-ink">{zone.zone}</p>
                  <Badge color={riskBadge} size="sm">{zone.risk} Priority</Badge>
                </div>
                <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-well-2">
                  <div className={`h-full rounded-full transition-all duration-700 ${barColor}`} style={{ width: `${coveragePct}%` }} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: 'Total', value: zone.cameras, color: 'text-ink' },
                    { label: 'Online', value: zone.online, color: 'text-ok-ink' },
                    { label: 'AI Telemetry', value: zone.aiEnabled, color: 'text-accent-ink' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="rounded-xl border border-line bg-well py-2">
                      <p className={`text-lg font-bold font-mono ${color}`}>{value}</p>
                      <p className="text-[10px] text-ink-2 uppercase">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedCam && <CameraDetailModal camera={selectedCam} onClose={() => setSelectedCam(null)} />}
    </div>
  );
}
