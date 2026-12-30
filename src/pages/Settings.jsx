import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings as SettingsIcon, User, Lock, Bell, Video, Cpu,
  Building2, Save, Check, Eye, EyeOff, Shield, Sliders, ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

const TABS = [
  { id: 'profile',       label: 'My Profile',     icon: User },
  { id: 'security',      label: 'Security & Auth', icon: Lock },
  { id: 'notifications', label: 'Notifications',   icon: Bell },
  { id: 'hospital',      label: 'Hospital Info',   icon: Building2 },
  { id: 'ai',            label: 'AI Automation',   icon: Cpu },
  { id: 'cameras',       label: 'Camera Config',   icon: Video },
];

function ToggleSwitch({ value, onChange, label }) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b border-line">
      <span className="text-xs sm:text-sm font-medium text-accent-ink">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
          value ? 'bg-accent' : 'bg-well-2'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
            value ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function SettingSection({ title, children }) {
  return (
    <div className="rounded-xl border border-line bg-well p-4 mb-4">
      <p className="text-xs font-bold text-ink-2 uppercase tracking-wider mb-2">
        {title}
      </p>
      <div className="divide-y divide-line">
        {children}
      </div>
    </div>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('profile');
  const [saved, setSaved]         = useState(false);
  const [showPass, setShowPass]   = useState(false);

  // Profile form
  const [profile, setProfile] = useState({
    name: user?.name || 'Dr. K. B. Chowdary',
    email: user?.email || 'director@kduracare.in',
    phone: '98480 12345',
    role: user?.role || 'Administrator',
    bio: 'Chief Medical Director & Healthcare Administrator at Kanaka Durga Hospital.',
  });

  // Notification settings
  const [notifSettings, setNotifSettings] = useState({
    emailAlerts: true,
    smsAlerts: true,
    cameraAlerts: true,
    attendanceAlerts: true,
    leaveNotifs: true,
    payrollNotifs: true,
    aiInsightsSummary: false,
    dailyDigest: true,
  });

  // AI settings
  const [aiSettings, setAiSettings] = useState({
    anomalyDetection: true,
    staffingInsights: true,
    leaveImpactAnalysis: true,
    payrollAnomalyScan: true,
    cctvAIMonitoring: true,
    activityClassification: false,
    autoAlertResolution: false,
    weeklyAIReport: true,
  });

  // Hospital settings
  const [hospital, setHospital] = useState({
    name: 'Kanaka Durga Hospital',
    parentGroup: 'A Unit of Dr K B Chowdary Healthcare Providers',
    regNo: 'APMC-KNH-2003-1284',
    nabh: 'NABH-2019-0458',
    address: 'Near Benz Circle, MG Road, Vijayawada, Andhra Pradesh — 520010',
    beds: '120',
    icu: '12',
    email: 'info@kanakadurgahospital.in',
    phone: '0866-2345678',
  });

  const handleSave = async () => {
    setSaved(true);
    await new Promise(r => setTimeout(r, 600));
    setSaved(false);
    toast.success('Configuration parameters updated successfully!');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Hospital Configuration & Settings"
          items={[
            { label: 'Admin Console', path: '/settings' },
            { label: 'Settings' }
          ]}
        />
        <Button
          variant="primary"
          size="sm"
          startIcon={saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          onClick={handleSave}
        >
          {saved ? 'Saved!' : 'Save Parameters'}
        </Button>
      </div>

      {/* Hospital Configuration Center Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 sm:p-5 rounded-2xl bg-accent text-on-accent shadow-md gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 border border-white/20 text-on-accent shrink-0">
            <Sliders className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <span>Hospital Configuration Center</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-on-accent/15 text-on-accent font-extrabold uppercase">
                14 Live Modules
              </span>
            </h3>
            <p className="text-xs text-on-accent/85 mt-0.5">
              Configure hospital branding, departments, 16+ staff categories, custom profile builder (12 types), shifts, biometric face AI, and RBAC permissions.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/hospital-config')}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface text-accent-ink font-bold text-xs hover:bg-well transition-all shrink-0 shadow-sm"
        >
          <span>Open Config Center</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Navigation Sidebar */}
        <div className="rounded-2xl border border-line bg-surface p-2 shadow-theme-xs lg:col-span-1 h-fit">
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-all mb-1 ${
                  isActive
                    ? 'bg-accent text-on-accent shadow-theme-xs'
                    : 'text-ink-2 hover:bg-well hover:text-ink'
                }`}
              >
                <tab.icon className={`w-4 h-4 ${isActive ? 'text-[#B7DAD7]' : 'text-[#2A2A33]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content area */}
        <div className="lg:col-span-3">
          {/* PROFILE */}
          {activeTab === 'profile' && (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
              <div className="flex items-center gap-4 mb-6 pb-6 border-b border-line">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-2xl font-bold text-on-accent shadow-theme-xs">
                  {profile.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ink">{profile.name}</h3>
                  <p className="text-xs text-ink-2 mt-0.5">{profile.role} • Kanaka Durga Hospital</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Full Legal Name</label>
                  <input
                    className="tail-input text-xs"
                    value={profile.name}
                    onChange={e => setProfile(p => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Email Address</label>
                  <input
                    type="email"
                    className="tail-input text-xs"
                    value={profile.email}
                    onChange={e => setProfile(p => ({ ...p, email: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Contact Number</label>
                  <input
                    className="tail-input text-xs font-mono"
                    value={profile.phone}
                    onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Assigned Role</label>
                  <input
                    className="tail-input text-xs bg-well cursor-not-allowed opacity-80"
                    value={profile.role}
                    disabled
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">Administrative Bio</label>
                  <textarea
                    className="tail-input text-xs"
                    value={profile.bio}
                    onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                    rows={3}
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECURITY */}
          {activeTab === 'security' && (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
              <h3 className="text-base font-bold text-ink mb-4">Credentials & Password Policy</h3>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Current Password</label>
                  <input type="password" className="tail-input text-xs" placeholder="••••••••" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">New Password</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      className="tail-input text-xs pr-10"
                      placeholder="Min. 8 characters with numbers & symbols"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(p => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-2"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <SettingSection title="Session & Encryption Controls">
                <ToggleSwitch value={true} onChange={() => {}} label="Two-Factor Authentication (2FA) for Admin Logins" />
                <ToggleSwitch value={true} onChange={() => {}} label="Auto-logout inactive sessions after 30 minutes" />
                <ToggleSwitch value={true} onChange={() => {}} label="Enforce role-based IP whitelisting for critical wards" />
              </SettingSection>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
              <h3 className="text-base font-bold text-ink mb-4">Dispatch Channels & Alert Subscriptions</h3>
              <SettingSection title="Critical Hospital Alerts">
                <ToggleSwitch
                  value={notifSettings.cameraAlerts}
                  onChange={v => setNotifSettings(p => ({ ...p, cameraAlerts: v }))}
                  label="Urgent Patient Fall / Medical Emergency Detection"
                />
                <ToggleSwitch
                  value={notifSettings.attendanceAlerts}
                  onChange={v => setNotifSettings(p => ({ ...p, attendanceAlerts: v }))}
                  label="Biometric Discrepancy & Missing Exit Punch Alerts"
                />
                <ToggleSwitch
                  value={notifSettings.leaveNotifs}
                  onChange={v => setNotifSettings(p => ({ ...p, leaveNotifs: v }))}
                  label="Leave Requests requiring Admin Approval"
                />
              </SettingSection>
            </div>
          )}

          {/* HOSPITAL INFO */}
          {activeTab === 'hospital' && (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
              <h3 className="text-base font-bold text-ink mb-4">Institutional Profile & Facility Setup</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Hospital Name</label>
                  <input
                    className="tail-input text-xs font-semibold"
                    value={hospital.name}
                    onChange={e => setHospital(p => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Parent Healthcare Trust</label>
                  <input
                    className="tail-input text-xs"
                    value={hospital.parentGroup}
                    onChange={e => setHospital(p => ({ ...p, parentGroup: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">APMC Registration No.</label>
                  <input
                    className="tail-input text-xs font-mono"
                    value={hospital.regNo}
                    onChange={e => setHospital(p => ({ ...p, regNo: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">NABH Accreditation ID</label>
                  <input
                    className="tail-input text-xs font-mono"
                    value={hospital.nabh}
                    onChange={e => setHospital(p => ({ ...p, nabh: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Licensed Inpatient Beds</label>
                  <input
                    className="tail-input text-xs font-mono"
                    value={hospital.beds}
                    onChange={e => setHospital(p => ({ ...p, beds: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">ICU Critical Care Beds</label>
                  <input
                    className="tail-input text-xs font-mono"
                    value={hospital.icu}
                    onChange={e => setHospital(p => ({ ...p, icu: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">Hospital Physical Address</label>
                  <input
                    className="tail-input text-xs"
                    value={hospital.address}
                    onChange={e => setHospital(p => ({ ...p, address: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* AI SETTINGS */}
          {activeTab === 'ai' && (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
              <h3 className="text-base font-bold text-ink mb-4">K-DuraCare AI Engine Preferences</h3>
              <SettingSection title="Workforce & Clinical Telemetry">
                <ToggleSwitch
                  value={aiSettings.staffingInsights}
                  onChange={v => setAiSettings(p => ({ ...p, staffingInsights: v }))}
                  label="Live Department Coverage & Understaffing Prediction"
                />
                <ToggleSwitch
                  value={aiSettings.leaveImpactAnalysis}
                  onChange={v => setAiSettings(p => ({ ...p, leaveImpactAnalysis: v }))}
                  label="Predictive Shift Impact Analysis on Leave Submission"
                />
                <ToggleSwitch
                  value={aiSettings.payrollAnomalyScan}
                  onChange={v => setAiSettings(p => ({ ...p, payrollAnomalyScan: v }))}
                  label="Automated Anomaly Audit in Salary Computations"
                />
                <ToggleSwitch
                  value={aiSettings.weeklyAIReport}
                  onChange={v => setAiSettings(p => ({ ...p, weeklyAIReport: v }))}
                  label="Weekly Synthesis Digest by Google Gemini"
                />
              </SettingSection>

              <SettingSection title="Surveillance Vision Pipelines">
                <ToggleSwitch
                  value={aiSettings.cctvAIMonitoring}
                  onChange={v => setAiSettings(p => ({ ...p, cctvAIMonitoring: v }))}
                  label="Edge Vision Person Presence Detection (YOLO)"
                />
                <ToggleSwitch
                  value={aiSettings.activityClassification}
                  onChange={v => setAiSettings(p => ({ ...p, activityClassification: v }))}
                  label="Observable Posture & Sitting Duration Tracking"
                />
              </SettingSection>
            </div>
          )}

          {/* CAMERA CONFIG */}
          {activeTab === 'cameras' && (
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
              <h3 className="text-base font-bold text-ink mb-4">VMS Stream Encoding & Storage</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">RTSP Video Resolution</label>
                  <select className="tail-input text-xs">
                    <option>1080p Full HD (1920x1080)</option>
                    <option>4K Ultra HD (3840x2160)</option>
                    <option>720p HD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Stream Frame Rate</label>
                  <select className="tail-input text-xs">
                    <option>30 FPS (Standard)</option>
                    <option>25 FPS</option>
                    <option>15 FPS (Bandwidth Saver)</option>
                  </select>
                </div>
              </div>

              <SettingSection title="Vision Analytics Features">
                <ToggleSwitch value={true} onChange={() => {}} label="Crowd Density & Corridor Bottleneck Alerts" />
                <ToggleSwitch value={true} onChange={() => {}} label="Restricted Sterile Zone Access Protection" />
                <ToggleSwitch value={true} onChange={() => {}} label="Emergency Ramp Obstruction Detection" />
              </SettingSection>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
