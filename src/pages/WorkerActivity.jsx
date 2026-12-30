import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity, Video, Users, Clock, AlertTriangle, Sparkles, MapPin, Shield,
  CheckCircle, ArrowRight, Eye, Filter, Search, Check, X, Info, Flame,
  Coffee, UserCheck, ChevronRight, Sliders, FileText, PieChart as PieIcon, RefreshCw
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis } from 'recharts';
import { toast } from 'react-hot-toast';
import {
  ACTIVITY_STATES,
  LIVE_ACTIVITY_METRICS,
  DEPARTMENT_ACTIVITY_STATS,
  HOUSEKEEPING_BREAKDOWN,
  SHIFT_ACTIVITY_STATS,
  LIVE_CAMERA_SUBJECTS,
  HOSPITAL_ZONE_HEATMAP,
  IDLE_EVENTS_LOG,
  SITTING_ANALYSIS_DATA,
  POSSIBLE_GROUP_INTERACTIONS,
  EMPLOYEE_ACTIVITY_360,
  ROLE_ACTIVITY_POLICIES,
} from '../data/workerActivity';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

const DONUT_COLORS = ['#10B981', '#4E686B', '#F59E0B', '#14313A', '#B7DAD7', '#EC4899', '#64748B'];

const tooltipStyle = {
  contentStyle: { backgroundColor: '#14313A', border: 'none', borderRadius: '0.75rem', color: '#FFFFFF', fontSize: '12px' },
};

export default function WorkerActivity() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.includes('/presence') || location.pathname.includes('/heatmap')) return 'heatmap';
    if (location.pathname.includes('/patterns') || location.pathname.includes('/shifts')) return 'shifts';
    return 'overview';
  });

  useEffect(() => {
    if (location.pathname.includes('/presence') || location.pathname.includes('/heatmap')) setActiveTab('heatmap');
    else if (location.pathname.includes('/patterns') || location.pathname.includes('/shifts')) setActiveTab('shifts');
    else if (location.pathname === '/activity') setActiveTab('overview');
  }, [location.pathname]);
  const [selectedCamera, setSelectedCamera] = useState(LIVE_CAMERA_SUBJECTS[0]);
  const [idleEvents, setIdleEvents] = useState(IDLE_EVENTS_LOG);
  const [interactions, setInteractions] = useState(POSSIBLE_GROUP_INTERACTIONS);
  const [reviewModalEvent, setReviewModalEvent] = useState(null);
  const [reviewReason, setReviewReason] = useState('Patient-related clinical assistance');
  const [reviewNotes, setReviewNotes] = useState('');
  const [selectedShift, setSelectedShift] = useState('SHIFT-A');

  const distributionData = [
    { name: 'Active Work Zone',        value: 68, color: '#10B981' },
    { name: 'Walking Movement',        value: 9,  color: '#4E686B' },
    { name: 'Stationary (Observed)',   value: 7,  color: '#F59E0B' },
    { name: 'Sitting Posture',         value: 5,  color: '#14313A' },
    { name: 'Break Area',              value: 4,  color: '#B7DAD7' },
    { name: 'Possible Interaction',    value: 3,  color: '#EC4899' },
    { name: 'Occluded / Unknown',      value: 4,  color: '#64748B' },
  ];

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!reviewModalEvent) return;
    if (reviewModalEvent.id.startsWith('IDL')) {
      setIdleEvents(prev => prev.map(ev =>
        ev.id === reviewModalEvent.id
          ? { ...ev, status: 'Reviewed', explanation: `${reviewReason} — ${reviewNotes || 'Supervisor verified'}` }
          : ev
      ));
    } else {
      setInteractions(prev => prev.map(ev =>
        ev.id === reviewModalEvent.id
          ? { ...ev, status: 'Supervisor Verified', notes: `${reviewReason} — ${reviewNotes || 'Normal clinical coordination'}` }
          : ev
      ));
    }
    toast.success(`Event ${reviewModalEvent.id} reviewed and recorded.`);
    setReviewModalEvent(null);
    setReviewNotes('');
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="Workforce Activity AI & Surveillance Telemetry"
        items={[{ label: 'Workforce Operations', path: '/activity' }, { label: 'Activity Monitoring' }]}
      />

      {/* AI Pipeline badge */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="flex items-center gap-2 rounded-full border border-ok/35 bg-ok-soft px-4 py-1.5 text-xs font-semibold text-ok-ink">
          <span className="h-2 w-2 rounded-full bg-ok animate-pulse" />
          AI Vision Activity Pipeline Active (YOLO-Pose & Temporal Analysis)
        </span>
        <p className="text-xs text-ink-2">
          Observable postures & work zones • Kanaka Durga Hospital Clinical Units
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'On-Premises Workforce',      value: LIVE_ACTIVITY_METRICS.presentNow,          sub: `Out of ${LIVE_ACTIVITY_METRICS.totalEmployees} enrolled staff`, icon: Users, valColor: 'text-ink' },
          { label: 'Active In Work Zones',        value: LIVE_ACTIVITY_METRICS.activeOperational,   sub: '86.7% operational presence',               icon: UserCheck, valColor: 'text-ok-ink' },
          { label: 'Break-Zone Presence',         value: LIVE_ACTIVITY_METRICS.breakArea,           sub: 'Staff Room & Canteen timers',               icon: Coffee, valColor: 'text-accent-ink' },
          { label: 'Stationary / Inactivity Alerts', value: LIVE_ACTIVITY_METRICS.idleAlerts,      sub: 'Exceeds zone temporal threshold',           icon: AlertTriangle, valColor: 'text-warn-ink' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border border-line bg-surface p-5 shadow-theme-xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-medium text-ink-2">{s.label}</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-well text-accent-ink">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className={`text-3xl font-extrabold font-mono ${s.valColor}`}>{s.value}</p>
              <p className="mt-1 text-[11px] text-ink-2">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {[
          { id: 'overview',      label: 'Activity Overview' },
          { id: 'live',          label: 'Live Camera Tracking' },
          { id: 'heatmap',       label: 'Floor Blueprint Heatmap' },
          { id: 'posture',       label: 'Sitting & Inactivity Analysis' },
          { id: 'interactions',  label: 'Clinical Interactions' },
          { id: 'policies',      label: 'Role Activity Policies' },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === t.id
                ? 'bg-accent text-on-accent shadow-theme-xs'
                : 'text-ink-2 hover:text-ink hover:bg-well'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ───── TAB 1: OVERVIEW ───── */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl border border-line bg-well p-4">
            <Info className="h-5 w-5 flex-shrink-0 mt-0.5 text-accent-ink" />
            <div className="text-xs">
              <p className="font-bold text-ink">Objective Clinical Activity Measurement Principle</p>
              <p className="mt-0.5 leading-relaxed text-accent-ink">
                K-DuraCare records <strong>observable physical states</strong> (posture, location, movement, temporal duration). It does not label staff subjectively as "productive vs unproductive". Sitting at a nursing station, chart review, or attending patients are verified clinical functions.
              </p>
            </div>
          </div>

          {/* Live state gauges + donut */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* State breakdown */}
            <div className="lg:col-span-2 rounded-2xl border border-line bg-surface p-6 shadow-theme-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-ink uppercase tracking-wider">Live Observable Workforce States</h2>
                  <p className="mt-0.5 text-xs text-ink-2">Real-time breakdown of 278 staff detected across hospital premises</p>
                </div>
                <span className="rounded-full border border-ok/35 bg-ok-soft px-2.5 py-1 text-xs font-mono text-ok-ink">Updated 2s ago</span>
              </div>
              <div className="space-y-3 pt-2">
                {[
                  { label: 'Active in Designated Work Zone',       count: LIVE_ACTIVITY_METRICS.activeOperational, total: 278, bar: 'bg-ok',  text: 'text-ok-ink' },
                  { label: 'Walking / Inter-Zone Movement',        count: LIVE_ACTIVITY_METRICS.walking,           total: 278, bar: 'bg-accent',    text: 'text-accent-ink' },
                  { label: 'Observed Stationary (Within Limits)',  count: LIVE_ACTIVITY_METRICS.stationary,        total: 278, bar: 'bg-warn',    text: 'text-warn-ink' },
                  { label: 'Observed Sitting Posture',             count: LIVE_ACTIVITY_METRICS.sitting,           total: 278, bar: 'bg-accent',    text: 'text-accent-ink' },
                  { label: 'Possible Group Interaction (Proximity)', count: LIVE_ACTIVITY_METRICS.possibleInteraction, total: 278, bar: 'bg-plum', text: 'text-plum-ink' },
                  { label: 'Designated Break Area Presence',       count: LIVE_ACTIVITY_METRICS.breakArea,         total: 278, bar: 'bg-plum',  text: 'text-plum-ink' },
                  { label: 'Occluded / Low Camera Visibility',     count: LIVE_ACTIVITY_METRICS.unknown,           total: 278, bar: 'bg-gray-400',    text: 'text-ink-2' },
                ].map(item => {
                  const pct = Math.round((item.count / item.total) * 100);
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-accent-ink font-medium">{item.label}</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-bold font-mono ${item.text}`}>{item.count} staff</span>
                          <span className="text-ink-2 font-mono text-[11px]">({pct}%)</span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-well-2">
                        <div className={`h-full rounded-full transition-all duration-500 ${item.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Donut chart */}
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-ink uppercase tracking-wider">Activity Ratio</h3>
                <p className="mt-0.5 text-xs text-ink-2">Aggregated today's sensor coverage</p>
                <div className="my-2 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={distributionData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                        {distributionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip {...tooltipStyle} formatter={(val) => [`${val}%`, 'Share']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-3 text-[11px] border-t border-line">
                {distributionData.map(d => (
                  <div key={d.name} className="flex items-center gap-1.5 truncate">
                    <div className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="truncate text-accent-ink">{d.name}</span>
                    <span className="ml-auto font-mono text-ink-2">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Department matrix */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink uppercase tracking-wider">Departmental Operational Presence</h3>
              <span className="text-xs text-ink-2">Contextual metrics across hospital floors</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {DEPARTMENT_ACTIVITY_STATS.map(dept => (
                <div key={dept.dept} className="rounded-2xl border border-line bg-surface p-5 shadow-theme-xs transition-shadow hover:shadow-theme-md space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-ink">{dept.dept}</h4>
                      <p className="text-[11px] text-ink-2">{dept.present} on duty / {dept.total} staff</p>
                    </div>
                    <Badge
                      color={dept.activePct >= 85 ? 'success' : dept.activePct >= 75 ? 'soft-teal' : 'warning'}
                      size="sm"
                    >
                      {dept.activePct}% Active
                    </Badge>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    {[
                      { label: 'Sitting',    value: dept.sitting,     color: 'text-accent-ink' },
                      { label: 'Walking',    value: dept.walking,     color: 'text-accent-ink' },
                      { label: 'Groups',     value: dept.interaction, color: 'text-plum-ink' },
                      { label: 'Away Zone',  value: dept.away,        color: dept.away > 0 ? 'text-warn-ink' : 'text-ink-3' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="rounded-xl border border-line bg-well p-2">
                        <p className={`text-sm font-bold font-mono ${color}`}>{value}</p>
                        <p className="text-[10px] text-ink-2 uppercase">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 2: LIVE CAMERA TRACKING ───── */}
      {activeTab === 'live' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Camera list */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-ink uppercase tracking-wider">Authorized Hospital Feeds</h3>
            <div className="space-y-3">
              {LIVE_CAMERA_SUBJECTS.map(cam => (
                <div
                  key={cam.camId}
                  onClick={() => setSelectedCamera(cam)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-all hover:shadow-theme-md ${
                    selectedCamera.camId === cam.camId
                      ? 'border-accent bg-well shadow-theme-xs'
                      : 'border-line bg-surface hover:border-accent'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-accent-ink">{cam.camId}</span>
                    <Badge color="success" size="sm">{cam.totalDetected} Subjects</Badge>
                  </div>
                  <h4 className="text-sm font-bold text-ink">{cam.name}</h4>
                  <p className="text-xs text-ink-2">{cam.zone} • {cam.floor}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Feed HUD + subjects */}
          <div className="lg:col-span-2 space-y-4">
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-theme-xs">
              {/* Simulated video */}
              <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-gray-950 border-b border-[#E5EAF0] dark:border-gray-800">
                <div className="text-center space-y-2">
                  <Video className="mx-auto h-12 w-12 text-accent-ink" />
                  <p className="text-sm font-bold text-ink-2">{selectedCamera.name}</p>
                  <p className="font-mono text-xs text-ink-2">RTSP Stream 1080p • YOLO-Pose Bounding Boxes Active</p>
                </div>
                {/* HUD badges */}
                <div className="absolute left-3 top-3 flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-black/70 px-3 py-1 text-xs font-bold text-emerald-400 backdrop-blur-sm">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> LIVE
                  </div>
                  <span className="rounded-full border border-gray-700 bg-black/70 px-3 py-1 font-mono text-xs text-gray-300 backdrop-blur-sm">{selectedCamera.camId}</span>
                </div>
              </div>

              {/* Subject list */}
              <div className="space-y-3 p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-ink-2">Tracked Individuals in Camera Frustum</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedCamera.subjects.map(sub => (
                    <div key={sub.id} className="rounded-xl border border-line bg-well p-3.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink">{sub.id}</span>
                        <span className="font-mono text-[10px] text-ok-ink">{sub.confidence}% Confidence</span>
                      </div>
                      <p className="font-medium text-accent-ink">{sub.role}</p>
                      <p className="text-[11px] text-ink-2">Posture: <span className="text-accent-ink font-semibold">{sub.posture}</span></p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 3: HEATMAP ───── */}
      {activeTab === 'heatmap' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-ink uppercase tracking-wider">Kanaka Durga Hospital Floor Activity Blueprint</h3>
              <p className="text-xs text-ink-2">Visual mapping of personnel density, stationary clusters, and corridor flow</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {HOSPITAL_ZONE_HEATMAP.map(zone => (
                <div key={zone.zone} className="rounded-2xl border border-line bg-well p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-ink">{zone.zone}</h4>
                      <p className="text-[11px] text-ink-2">{zone.floor}</p>
                    </div>
                    <Badge color={zone.alertLevel === 'normal' ? 'success' : 'warning'}>
                      {zone.alertLevel}
                    </Badge>
                  </div>
                  <div className="text-xs space-y-1 text-accent-ink">
                    <p>Occupancy: <strong className="text-ink font-mono">{zone.count} staff</strong></p>
                    <p>Dominant: <strong>{zone.activity}</strong></p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 4: POSTURE ───── */}
      {activeTab === 'posture' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs space-y-4">
            <h3 className="text-base font-bold text-ink">Sitting & Prolonged Inactivity Audit</h3>
            <p className="text-xs text-ink-2">Audit trail of stationary intervals exceeding zone thresholds</p>
            <div className="divide-y divide-line">
              {idleEvents.map(ev => (
                <div key={ev.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-accent-ink">{ev.id}</span>
                      <span className="font-semibold text-xs text-ink">{ev.name}</span>
                      <span className="text-xs text-ink-2">• {ev.role} • {ev.zone}</span>
                    </div>
                    <p className="text-xs text-ink-2 mt-0.5">Observed: {ev.duration} ({ev.time})</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge color={ev.status === 'Reviewed' ? 'success' : 'warning'}>{ev.status}</Badge>
                    {ev.status !== 'Reviewed' && (
                      <Button variant="outline" size="sm" onClick={() => setReviewModalEvent(ev)}>
                        Review
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 5: INTERACTIONS ───── */}
      {activeTab === 'interactions' && (
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs space-y-4">
          <h3 className="text-base font-bold text-ink">Staff Clinical Interactions</h3>
          <p className="text-xs text-ink-2">Proximity groupings detected during clinical handovers</p>
          <div className="divide-y divide-line">
            {interactions.map(inter => (
              <div key={inter.id} className="py-3.5 flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs font-bold text-accent-ink">{inter.id}</span>
                  <p className="text-xs font-semibold text-ink mt-0.5">{inter.participants.join(' • ')}</p>
                  <p className="text-xs text-ink-2">{inter.zone} • Duration: {inter.duration}</p>
                </div>
                <Badge color="soft-teal">{inter.status}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ───── TAB 6: POLICIES ───── */}
      {activeTab === 'policies' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {ROLE_ACTIVITY_POLICIES.map(pol => (
            <div key={pol.role} className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">{pol.role}</h3>
                <Badge color="soft-teal" size="sm">Policy Active</Badge>
              </div>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-line bg-well p-3">
                  <span className="text-[11px] text-ink-2 block">Authorized Work Zones:</span>
                  <p className="mt-0.5 font-semibold text-ink">{pol.workZones.join(' • ')}</p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Idle Threshold',  value: `>${pol.maxIdleMinutes}m`, color: 'text-warn-ink' },
                    { label: 'Max Sitting',      value: `>${pol.maxSittingDurationMinutes}m`, color: 'text-accent-ink' },
                    { label: 'Group Threshold',  value: `>${pol.maxGroupInteractionMinutes}m`, color: 'text-plum-ink' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="rounded-xl border border-line bg-well p-2.5 text-center">
                      <span className="block text-[10px] text-ink-2">{label}</span>
                      <span className={`font-bold font-mono text-sm ${color}`}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Modal */}
      {reviewModalEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-theme-xl space-y-4">
            <button
              onClick={() => setReviewModalEvent(null)}
              className="absolute right-5 top-5 rounded-lg p-1.5 text-ink-3 hover:bg-well-2 hover:text-ink-2"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-base font-bold text-ink">Review Inactivity Exception</h3>
            <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Operational Justification</label>
                <select value={reviewReason} onChange={e => setReviewReason(e.target.value)} className="tail-input text-xs">
                  <option>Patient-related clinical assistance</option>
                  <option>Clinical briefing / Team handover</option>
                  <option>Emergency OT / ICU assistance</option>
                  <option>Authorized break period</option>
                </select>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setReviewModalEvent(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm">Confirm & Resolve</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
