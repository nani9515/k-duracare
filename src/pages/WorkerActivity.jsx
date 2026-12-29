import { useState } from 'react';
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

const DONUT_COLORS = ['#10B981', '#38BDF8', '#F59E0B', '#6366F1', '#A855F7', '#EC4899', '#64748B'];

const tooltipStyle = {
  contentStyle: { backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.75rem', color: '#f9fafb', fontSize: '12px' },
};

export default function WorkerActivity() {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedCamera, setSelectedCamera] = useState(LIVE_CAMERA_SUBJECTS[0]);
  const [idleEvents, setIdleEvents] = useState(IDLE_EVENTS_LOG);
  const [interactions, setInteractions] = useState(POSSIBLE_GROUP_INTERACTIONS);
  const [reviewModalEvent, setReviewModalEvent] = useState(null);
  const [reviewReason, setReviewReason] = useState('Patient-related task');
  const [reviewNotes, setReviewNotes] = useState('');
  const [selectedShift, setSelectedShift] = useState('SHIFT-A');

  const distributionData = [
    { name: 'Active Work Zone',        value: 68, color: '#10B981' },
    { name: 'Walking Movement',        value: 9,  color: '#38BDF8' },
    { name: 'Stationary (Observed)',   value: 7,  color: '#F59E0B' },
    { name: 'Sitting Posture',         value: 5,  color: '#6366F1' },
    { name: 'Break Area',              value: 4,  color: '#A855F7' },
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
        pageTitle="Worker Activity & Operational Intelligence"
        breadcrumbs={[{ label: 'Dashboard', path: '/' }, { label: 'Worker Activity' }]}
      />

      {/* AI Pipeline badge */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="flex items-center gap-2 rounded-full border border-ok/30 bg-ok-soft px-4 py-1.5 text-xs font-semibold text-ok-ink">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-ok opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-ok" />
          </span>
          AI Activity Pipeline Active (YOLO + Temporal Tracking)
        </span>
        <p className="text-sm text-ink-2">
          Real-time vision state analysis · Observable postures & zones · Kanakadurga Nursing Home
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'On-Premises Workforce',      value: LIVE_ACTIVITY_METRICS.presentNow,          sub: `Out of ${LIVE_ACTIVITY_METRICS.totalEmployees} enrolled staff`, icon: Users,       iconBg: 'bg-info-soft',    iconColor: 'text-info-ink', valColor: 'text-ink' },
          { label: 'Active In Work Zones',        value: LIVE_ACTIVITY_METRICS.activeOperational,   sub: '86.7% operational presence',               icon: UserCheck,   iconBg: 'bg-ok-soft', iconColor: 'text-ok-ink', valColor: 'text-ok-ink' },
          { label: 'Break-Zone Presence',         value: LIVE_ACTIVITY_METRICS.breakArea,           sub: 'Staff Room & Canteen timers',               icon: Coffee,      iconBg: 'bg-plum-soft',  iconColor: 'text-plum-ink', valColor: 'text-plum-ink' },
          { label: 'Stationary / Inactivity Alerts', value: LIVE_ACTIVITY_METRICS.idleAlerts,      sub: 'Exceeds zone temporal threshold',           icon: AlertTriangle, iconBg: 'bg-warn-soft', iconColor: 'text-warn-ink', valColor: 'text-warn-ink' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-medium text-ink-2">{s.label}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${s.iconBg}`}>
                  <Icon className={`h-4 w-4 ${s.iconColor}`} />
                </div>
              </div>
              <p className={`text-3xl font-semibold ${s.valColor}`}>{s.value}</p>
              <p className="mt-1 text-2xs text-ink-3">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="tab-bar">
        {[
          { id: 'overview',      label: 'Hospital Activity Overview' },
          { id: 'live',          label: 'Live Camera Tracking' },
          { id: 'heatmap',       label: 'Floor Activity Heatmap' },
          { id: 'posture',       label: 'Sitting & Inactivity Analysis' },
          { id: 'interactions',  label: 'Possible Group Interactions' },
          { id: 'employee',      label: 'Employee 360° Timeline' },
          { id: 'shifts',        label: 'Shift Activity Patterns' },
          { id: 'policies',      label: 'Role Activity Policies' },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} className={activeTab === t.id ? 'tab-active' : 'tab-item'}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ───── TAB 1: OVERVIEW ───── */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl border border-info/30 bg-info-soft p-4">
            <Info className="h-5 w-5 flex-shrink-0 mt-0.5 text-info-ink" />
            <div className="text-xs">
              <p className="font-semibold text-ink">Objective AI Vision Measurement Principle</p>
              <p className="mt-0.5 leading-relaxed text-ink-2">
                K-DuraCare records <strong>observable physical states</strong> (posture, location, movement, temporal duration). It does not label staff subjectively as "productive vs unproductive". Sitting at a nursing station or standing at a security post are normal contextual duties.
              </p>
            </div>
          </div>

          {/* Live state gauges + donut */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* State breakdown */}
            <div className="lg:col-span-2 surface p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Live Observable Workforce States</h2>
                  <p className="mt-0.5 text-xs text-ink-2">Real-time breakdown of 278 staff detected across hospital premises</p>
                </div>
                <span className="rounded-full border border-ok/30 bg-ok-soft px-2.5 py-1 text-xs font-mono text-ok-ink">Updated 2s ago</span>
              </div>
              <div className="space-y-3 pt-2">
                {[
                  { label: 'Active in Designated Work Zone',       count: LIVE_ACTIVITY_METRICS.activeOperational, total: 278, bar: 'bg-ok',  text: 'text-ok-ink' },
                  { label: 'Walking / Inter-Zone Movement',        count: LIVE_ACTIVITY_METRICS.walking,           total: 278, bar: 'bg-info',     text: 'text-info-ink' },
                  { label: 'Observed Stationary (Within Limits)',  count: LIVE_ACTIVITY_METRICS.stationary,        total: 278, bar: 'bg-warn',  text: 'text-warn-ink' },
                  { label: 'Observed Sitting Posture',             count: LIVE_ACTIVITY_METRICS.sitting,           total: 278, bar: 'bg-info',   text: 'text-info-ink' },
                  { label: 'Possible Group Interaction (Proximity)', count: LIVE_ACTIVITY_METRICS.possibleInteraction, total: 278, bar: 'bg-plum', text: 'text-plum-ink' },
                  { label: 'Designated Break Area Presence',       count: LIVE_ACTIVITY_METRICS.breakArea,         total: 278, bar: 'bg-plum',  text: 'text-plum-ink' },
                  { label: 'Occluded / Low Camera Visibility',     count: LIVE_ACTIVITY_METRICS.unknown,           total: 278, bar: 'bg-well-2',    text: 'text-ink-2' },
                ].map(item => {
                  const pct = Math.round((item.count / item.total) * 100);
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-2 font-medium">{item.label}</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold font-mono ${item.text}`}>{item.count} staff</span>
                          <span className="text-ink-3 font-mono text-2xs">({pct}%)</span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-well-2">
                        <div className={`h-full rounded-full transition duration-500 ${item.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Donut chart */}
            <div className="surface p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-ink">Activity Share (Donut)</h3>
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
              <div className="grid grid-cols-2 gap-2 pt-3 text-2xs border-t border-line">
                {distributionData.map(d => (
                  <div key={d.name} className="flex items-center gap-1.5 truncate">
                    <div className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="truncate text-ink-2">{d.name}</span>
                    <span className="ml-auto font-mono text-ink-3">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Department matrix */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Departmental Operational Presence</h3>
              <span className="text-xs text-ink-3">Contextual metrics across hospital floors</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {DEPARTMENT_ACTIVITY_STATS.map(dept => (
                <div key={dept.dept} className="surface p-5 transition-shadow space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-ink">{dept.dept}</h4>
                      <p className="text-2xs text-ink-3">{dept.present} on duty / {dept.total} staff</p>
                    </div>
                    <Badge
                      variant="light"
                      color={dept.activePct >= 85 ? 'success' : dept.activePct >= 75 ? 'info' : 'warning'}
                      size="sm"
                    >
                      {dept.activePct}% Active
                    </Badge>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    {[
                      { label: 'Sitting',    value: dept.sitting,     color: 'text-info-ink' },
                      { label: 'Walking',    value: dept.walking,     color: 'text-info-ink' },
                      { label: 'Groups',     value: dept.interaction, color: 'text-plum-ink' },
                      { label: 'Away Zone',  value: dept.away,        color: dept.away > 0 ? 'text-warn-ink' : 'text-ink-3' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="rounded-lg border border-line bg-well p-2">
                        <p className={`text-sm font-semibold ${color}`}>{value}</p>
                        <p className="text-2xs text-ink-3">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Housekeeping breakdown */}
            <div className="surface p-5 space-y-3 mt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-ink">Housekeeping Multi-Role Activity Breakdown</h4>
                  <p className="text-xs text-ink-2">Granular tracking for Aayah, Sweeper, Scavenger, and Laundry staff</p>
                </div>
                <Badge variant="light" color="warning" size="sm">Role Specific Evaluation</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1">
                {HOUSEKEEPING_BREAKDOWN.map(h => (
                  <div key={h.role} className="rounded-xl border border-line bg-well p-3.5 text-xs space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-ink text-sm">{h.role}</span>
                      <span className="font-mono font-semibold text-ok-ink">{h.active}/{h.present} Active</span>
                    </div>
                    <p className="truncate text-2xs text-ink-3">Zone: {h.assignedArea}</p>
                    <div className="flex justify-between text-2xs text-ink-3 pt-1 border-t border-line">
                      <span>Stationary: {h.idle}</span>
                      <span>Break: {h.break}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 2: LIVE CAMERA TRACKING ───── */}
      {activeTab === 'live' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Camera list */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">Authorized Hospital Feeds</h3>
            <div className="space-y-3">
              {LIVE_CAMERA_SUBJECTS.map(cam => (
                <div
                  key={cam.camId}
                  onClick={() => setSelectedCamera(cam)}
                  className={`cursor-pointer rounded-2xl border p-4 transition  ${
                    selectedCamera.camId === cam.camId
                      ? 'border-accent/30 bg-accent-soft ring-1 ring-accent/30'
                      : 'border-line bg-raised hover:border-line'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-accent-ink">{cam.camId}</span>
                    <Badge variant="light" color="success" size="sm">{cam.totalDetected} Subjects</Badge>
                  </div>
                  <h4 className="text-sm font-semibold text-ink">{cam.name}</h4>
                  <p className="text-xs text-ink-3">{cam.zone} · {cam.floor}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Feed HUD + subjects */}
          <div className="lg:col-span-2 space-y-4">
            <div className="overflow-hidden surface">
              {/* Simulated video */}
              <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-raised border-b border-line">
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.06]"
                  style={{ backgroundImage: 'radial-gradient(circle, #6366f1 1px, transparent 1px)', backgroundSize: '20px 20px' }}
                />
                <div className="text-center space-y-2">
                  <Video className="mx-auto h-12 w-12 text-info-ink" />
                  <p className="text-sm font-semibold text-ink-3">{selectedCamera.name}</p>
                  <p className="font-mono text-xs text-ink-2">RTSP Stream 1080p · AI Bounding Boxes Active</p>
                </div>
                {/* HUD badges */}
                <div className="absolute left-3 top-3 flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-full border border-ok/30 bg-black/70 px-3 py-1 text-xs font-semibold text-ok-ink">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> LIVE
                  </div>
                  <span className="rounded-full border border-line bg-black/70 px-3 py-1 font-mono text-xs text-ink-3">{selectedCamera.camId}</span>
                </div>
                <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-info px-3 py-1 text-xs font-semibold text-on-accent">
                  <Sparkles className="h-3.5 w-3.5" /> YOLO-Pose Tracking
                </div>
                {/* Bottom stats bar */}
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl border border-line bg-black/70 px-4 py-2 font-mono text-xs text-ink-3">
                  <span>Detected: {selectedCamera.totalDetected}</span>
                  <span>Active: {selectedCamera.activeCount}</span>
                  <span>Sitting: {selectedCamera.sittingCount}</span>
                  <span>Interactions: {selectedCamera.interactionCount}</span>
                </div>
              </div>

              {/* Subject list */}
              <div className="space-y-3 p-5">
                <h4 className="text-xs font-semibold text-ink-3">Tracked Individuals in Camera Frustum</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedCamera.subjects.map(sub => (
                    <div key={sub.id} className="rounded-xl border border-line bg-well p-3.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink">{sub.id}</span>
                        <span className="font-mono text-2xs text-ok-ink">{sub.confidence}% Confidence</span>
                      </div>
                      <p className="font-medium text-ink">{sub.role}</p>
                      <p className="text-2xs text-ink-3">Posture: <span className="text-info-ink">{sub.posture}</span></p>
                      <div className="flex justify-between items-center text-2xs text-ink-3 pt-1 border-t border-line">
                        <span>Duration: {sub.duration}</span>
                        <span className="font-mono text-ink-2">{sub.state.replace(/_/g, ' ')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 3: FLOOR HEATMAP ───── */}
      {activeTab === 'heatmap' && (
        <div className="space-y-4">
          <div className="surface p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Kanakadurga Hospital Floor Activity Blueprint</h3>
                <p className="text-xs text-ink-2">Visual mapping of personnel density, stationary clusters, and corridor flow</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-ok-ink"><span className="h-2 w-2 rounded-full bg-ok" /> Normal Activity</span>
                <span className="flex items-center gap-1 text-warn-ink"><span className="h-2 w-2 rounded-full bg-warn" /> Heightened Stationary</span>
                <span className="flex items-center gap-1 text-crit-ink"><span className="h-2 w-2 rounded-full bg-crit" /> Obstruction Alert</span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {HOSPITAL_ZONE_HEATMAP.map(zone => (
                <div key={zone.zone} className="rounded-2xl border border-line bg-well p-5 transition hover:border-accent/30 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-ink">{zone.zone}</h4>
                      <p className="text-2xs text-ink-3">{zone.floor}</p>
                    </div>
                    <Badge
                      variant="light"
                      color={zone.alertLevel === 'normal' ? 'success' : zone.alertLevel === 'attention' ? 'warning' : 'error'}
                      size="sm"
                    >
                      {zone.alertLevel.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-ink-2">
                      <span>Personnel Density:</span>
                      <span className="font-mono font-semibold text-ink">{zone.totalPpl} detected</span>
                    </div>
                    <div className="flex justify-between text-ink-2">
                      <span>Operational Movement:</span>
                      <span className="font-mono font-semibold text-ok-ink">{zone.activePct}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 4: POSTURE & INACTIVITY ───── */}
      {activeTab === 'posture' && (
        <div className="space-y-6">
          {/* Sitting analysis */}
          <div className="surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-ink">Observed Sitting Posture Intelligence</h3>
                <p className="text-xs text-ink-2">Contextual breakdown: Sitting at desks vs bedsides (Not classified as idle)</p>
              </div>
              <Badge variant="light" color="info" size="sm">Pose Geometry Classification</Badge>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {SITTING_ANALYSIS_DATA.map(s => (
                <div key={s.dept} className="rounded-xl border border-line bg-well p-4 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-ink text-sm">{s.dept}</span>
                    <span className="font-mono font-semibold text-info-ink">{s.currentlySitting} seated</span>
                  </div>
                  <div className="flex justify-between text-2xs text-ink-3">
                    <span>Today's Sessions: {s.todayEvents}</span>
                    <span>Avg Duration: {s.avgDuration}</span>
                  </div>
                  <p className="rounded-lg border border-line bg-raised p-2 text-2xs text-ink-2">
                    Clinical Context: <span className="text-info-ink">{s.acceptableContext}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Inactivity log */}
          <div className="surface p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Temporal Inactivity Exceptions (Requires Review)</h3>
              <p className="text-xs text-ink-2">Stationary &gt; 5 minutes outside authorized desk locations</p>
            </div>
            <div className="space-y-3">
              {idleEvents.map(ev => (
                <div key={ev.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-well p-4 text-xs">
                  <div>
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{ev.name}</span>
                      <span className="font-mono text-2xs text-ink-3">({ev.empId})</span>
                      <Badge variant="light" color="info" size="sm">{ev.dept}</Badge>
                      <Badge variant="light" color={ev.status === 'Reviewed' ? 'success' : 'warning'} size="sm">{ev.status}</Badge>
                    </div>
                    <p className="text-ink-2">{ev.observedState} in <span className="font-medium text-info-ink">{ev.zone}</span></p>
                    {ev.explanation && (
                      <p className="mt-1 italic text-ok-ink text-2xs">Reason: {ev.explanation}</p>
                    )}
                  </div>
                  {ev.status !== 'Reviewed' && (
                    <Button variant="outline" size="sm" startIcon={<Eye className="h-3.5 w-3.5" />} onClick={() => setReviewModalEvent(ev)}>
                      Explain / Review Event
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 5: GROUP INTERACTIONS ───── */}
      {activeTab === 'interactions' && (
        <div className="space-y-4">
          <div className="surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-ink">Possible Group Interaction Events</h3>
                <p className="text-xs text-ink-2">Classified by close proximity + facing orientation + sustained stationary duration</p>
              </div>
              <Badge variant="light" color="purple" size="sm">No Audio Required</Badge>
            </div>
            <div className="space-y-4">
              {interactions.map(item => (
                <div key={item.id} className="rounded-2xl border border-line bg-well p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink text-sm">{item.id}</span>
                        <span className="rounded border border-line bg-raised px-2.5 py-0.5 font-mono text-xs text-accent-ink">{item.camera}</span>
                        <span className="text-xs text-ink-2">{item.zone}</span>
                        <Badge variant="light" color="success" size="sm">{item.status}</Badge>
                      </div>
                      <p className="text-xs text-ink-3">Observed orientation: <span className="text-ink">{item.orientation}</span></p>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold font-mono text-base text-ink">{item.duration}</span>
                      <p className="font-mono text-2xs text-ink-3">Confidence: {item.confidence}%</p>
                    </div>
                  </div>
                  <div className="surface p-3 text-xs">
                    <p className="text-2xs text-ink-3 mb-0.5">Individuals in Proximity:</p>
                    <p className="font-mono text-ink">{item.participants.join(' · ')}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 6: EMPLOYEE 360° TIMELINE ───── */}
      {activeTab === 'employee' && (
        <div className="space-y-6">
          <div className="surface p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/30 bg-accent-soft text-xl font-semibold text-accent-ink">
                  RR
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-ink">{EMPLOYEE_ACTIVITY_360.name}</h3>
                  <p className="font-mono text-xs text-ink-3">{EMPLOYEE_ACTIVITY_360.employeeId} · {EMPLOYEE_ACTIVITY_360.department} · {EMPLOYEE_ACTIVITY_360.designation}</p>
                  <p className="mt-0.5 text-xs text-accent-ink">{EMPLOYEE_ACTIVITY_360.shift}</p>
                </div>
              </div>
              <div className="text-right text-xs text-ink-3">
                <p>Assigned Operational Area:</p>
                <p className="font-medium text-ok-ink">{EMPLOYEE_ACTIVITY_360.assignedWorkZones.join(' · ')}</p>
              </div>
            </div>

            {/* Summary pods */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-xs">
              {[
                { label: 'Work Zone',    value: EMPLOYEE_ACTIVITY_360.summary.activeWorkZone,      color: 'text-ok-ink' },
                { label: 'Walking',      value: EMPLOYEE_ACTIVITY_360.summary.walkingMovement,     color: 'text-info-ink' },
                { label: 'Sitting',      value: EMPLOYEE_ACTIVITY_360.summary.sittingPosture,      color: 'text-info-ink' },
                { label: 'Break Zone',   value: EMPLOYEE_ACTIVITY_360.summary.breakZone,           color: 'text-plum-ink' },
                { label: 'Stationary',   value: EMPLOYEE_ACTIVITY_360.summary.stationaryObserved,  color: 'text-warn-ink' },
                { label: 'Interaction',  value: EMPLOYEE_ACTIVITY_360.summary.possibleInteraction, color: 'text-plum-ink' },
                { label: 'Occluded',     value: EMPLOYEE_ACTIVITY_360.summary.occludedUnknown,     color: 'text-ink-3' },
              ].map(({ label, value, color }) => (
                <div key={label} className="rounded-xl border border-line bg-well p-2.5">
                  <span className="text-2xs text-ink-3 block">{label}</span>
                  <span className={`font-semibold text-sm ${color}`}>{value}</span>
                </div>
              ))}
            </div>

            {/* Timeline */}
            <div className="space-y-2 pt-3 border-t border-line">
              <h4 className="mb-3 text-xs font-semibold text-ink-3">Chronological Vision Event Sequence</h4>
              <div className="relative space-y-2 before:absolute before:bottom-2 before:left-[4.5rem] before:top-2 before:w-0.5 before:bg-well-2">
                {EMPLOYEE_ACTIVITY_360.timeline.map((item, i) => (
                  <div key={i} className="relative flex items-center gap-4 pl-2 text-xs">
                    <span className="w-16 text-right font-mono text-xs font-semibold text-ink-3">{item.time}</span>
                    <div className="z-10 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-accent border-2 border-line" />
                    <div className="flex flex-1 items-center justify-between rounded-xl border border-line bg-well p-2.5">
                      <div>
                        <span className="font-semibold text-ink">{item.zone}</span>
                        <p className="text-2xs text-ink-3">{item.detail}</p>
                      </div>
                      <span className="rounded border border-accent/30 bg-accent-soft px-2 py-0.5 font-mono text-2xs text-accent-ink">{item.event}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───── TAB 7: SHIFT ACTIVITY PATTERNS ───── */}
      {activeTab === 'shifts' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {SHIFT_ACTIVITY_STATS.map(s => (
              <div
                key={s.code}
                onClick={() => setSelectedShift(s.code)}
                className={`cursor-pointer rounded-2xl border p-5 transition  ${
                  selectedShift === s.code
                    ? 'border-accent/30 bg-accent-soft ring-1 ring-accent/30'
                    : 'border-line bg-raised'
                }`}
              >
                <div className="mb-2 flex justify-between items-center">
                  <span className="font-mono text-xs font-semibold text-accent-ink">{s.code}</span>
                  <Badge variant="light" color="success" size="sm">{s.activeRate} Active</Badge>
                </div>
                <h4 className="text-base font-semibold text-ink">{s.name}</h4>
                <p className="mt-0.5 font-mono text-xs text-ink-3">{s.time}</p>
                <div className="mt-4 space-y-1 border-t border-line pt-3 text-xs">
                  {[
                    { label: 'Present',    value: `${s.present} / ${s.scheduled}`, color: 'text-ink' },
                    { label: 'Work Zone',  value: s.activeOperational,              color: 'text-ok-ink' },
                    { label: 'Stationary', value: s.stationary,                     color: 'text-warn-ink' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="flex justify-between text-ink-2">
                      <span>{label}:</span>
                      <span className={`font-semibold ${color}`}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ───── TAB 8: ROLE ACTIVITY POLICIES ───── */}
      {activeTab === 'policies' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {ROLE_ACTIVITY_POLICIES.map(pol => (
            <div key={pol.role} className="surface p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-ink">{pol.role}</h3>
                <Badge variant="light" color="info" size="sm">Policy Configured</Badge>
              </div>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-line bg-well p-3">
                  <span className="text-2xs text-ink-3 block">Authorized Work Zones:</span>
                  <p className="mt-0.5 font-semibold text-ink">{pol.workZones.join(' · ')}</p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Idle Threshold',  value: `>${pol.maxIdleMinutes}m`,              color: 'text-warn-ink' },
                    { label: 'Max Sitting',      value: `>${pol.maxSittingDurationMinutes}m`,   color: 'text-info-ink' },
                    { label: 'Group Threshold',  value: `>${pol.maxGroupInteractionMinutes}m`,  color: 'text-plum-ink' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="rounded-xl border border-line bg-well p-2.5 text-center">
                      <span className="block text-2xs text-ink-3">{label}</span>
                      <span className={`font-semibold font-mono text-sm ${color}`}>{value}</span>
                    </div>
                  ))}
                </div>
                <p className="text-2xs text-ink-3">
                  Standing Rule: <span className="text-info-ink">{pol.standingPolicy}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ───── REVIEW MODAL ───── */}
      {reviewModalEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-well p-4">
          <div className="relative w-full max-w-lg surface p-6 space-y-4">
            <button
              onClick={() => setReviewModalEvent(null)}
              className="absolute right-5 top-5 rounded-lg p-1.5 text-ink-3 hover:bg-well-2 hover:text-ink-2"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warn-soft">
                <AlertTriangle className="h-5 w-5 text-warn-ink" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">Review Inactivity Exception</h2>
                <p className="text-xs text-ink-3">{reviewModalEvent.id} · {reviewModalEvent.name || reviewModalEvent.camera}</p>
              </div>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs">
              <div className="rounded-xl border border-line bg-well p-3 space-y-1">
                <p className="text-ink-3">Observed Condition: <span className="font-semibold text-ink">{reviewModalEvent.observedState || reviewModalEvent.duration}</span></p>
                <p className="text-ink-3">Location: <span className="font-semibold text-info-ink">{reviewModalEvent.zone}</span></p>
              </div>

              <div>
                <label className="mb-1.5 block font-medium text-ink-2">Select Operational Justification</label>
                <select value={reviewReason} onChange={e => setReviewReason(e.target.value)} className="input-field w-full text-xs">
                  <option>Patient-related clinical assistance</option>
                  <option>Clinical briefing / Team handover</option>
                  <option>Emergency OT / ICU assistance</option>
                  <option>Authorized break period</option>
                  <option>Assigned duty elsewhere by In-charge</option>
                  <option>Camera occlusion / Misclassification</option>
                  <option>Other supervisor verified reason</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block font-medium text-ink-2">Supervisor Audit Note</label>
                <textarea
                  rows="3"
                  value={reviewNotes}
                  onChange={e => setReviewNotes(e.target.value)}
                  placeholder="Enter confirmation details or staff discussion record..."
                  className="input-field w-full text-xs"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setReviewModalEvent(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm">Confirm & Resolve Event</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
