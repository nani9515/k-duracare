import { useState } from 'react';
import { BookOpen, Shield, Cpu, ExternalLink, Layers, Key, Server, CheckCircle2, Activity } from 'lucide-react';
import PageBreadcrumb from '../components/common/PageBreadcrumb';

export default function Documentation() {
  const [activeTab, setActiveTab] = useState('overview');

  const docSections = [
    { id: 'overview', label: '1. Executive Overview', icon: BookOpen },
    { id: 'architecture', label: '2. System Architecture', icon: Layers },
    { id: 'rbac', label: '3. 22-Role RBAC Matrix', icon: Shield },
    { id: 'ai', label: '4. AI CCTV & Gemini Engine', icon: Cpu },
    { id: 'credentials', label: '5. Demo Credentials', icon: Key },
    { id: 'deployment', label: '6. Deployment Guide', icon: Server },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-surface shadow-xs border border-line">
            <img src="/images/logo/kanakadurga-hospital.jpg" alt="Kanakadurga Hospital logo" className="h-full w-full object-cover" />
          </div>
          <PageBreadcrumb
            pageTitle="System Documentation & Architecture Guide"
            breadcrumbs={[
              { label: 'System', path: '/dashboard' },
              { label: 'Documentation' }
            ]}
          />
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/docs.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-accent hover:bg-accent text-on-accent px-4 py-2 text-xs font-semibold shadow-xs transition-all"
          >
            <span>Open Standalone Web Portal</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden />
          </a>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Documentation sections" className="flex items-center gap-2 border-b border-line overflow-x-auto pb-1">
        {docSections.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-11 items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-surface text-accent-ink border-t-2 border-accent shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content Area */}
      <div className="bg-surface rounded-2xl border border-line p-6 shadow-sm space-y-6">
        
        {activeTab === 'overview' && (
          <div className="space-y-4 text-xs sm:text-sm text-accent-ink leading-relaxed">
            <h2 className="text-xl font-bold text-ink">K-DuraCare System Overview</h2>
            <p>
              <strong className="text-ink">K-DuraCare</strong> is an integrated Healthcare Workforce Management and Operational Surveillance Platform developed for <strong className="text-ink">Kanaka Durga Hospital (A Unit of Dr K B Chowdary Healthcare Providers)</strong>.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl border border-line bg-well">
                <div className="text-2xl font-bold text-accent-ink font-mono">326</div>
                <div className="text-xs font-semibold text-ink mt-1">Enrolled Staff</div>
                <div className="text-xs text-ink-2 mt-1">Across 12 hospital departments & clinical wards.</div>
              </div>
              <div className="p-4 rounded-xl border border-line bg-well">
                <div className="text-2xl font-bold text-ok-ink font-mono">22</div>
                <div className="text-xs font-semibold text-ink mt-1">Role Tiers</div>
                <div className="text-xs text-ink-2 mt-1">Granular access clearance levels Level 1–5.</div>
              </div>
              <div className="p-4 rounded-xl border border-line bg-well">
                <div className="text-2xl font-bold text-accent-ink font-mono">12</div>
                <div className="text-xs font-semibold text-ink mt-1">Surveillance Cameras</div>
                <div className="text-xs text-ink-2 mt-1">Real-time CCTV posture & fall detection.</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'architecture' && (
          <div className="space-y-4 text-xs sm:text-sm text-accent-ink">
            <h2 className="text-xl font-bold text-ink">Architecture & Technology Stack</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-line bg-well space-y-2">
                <h3 className="font-bold text-ink">Frontend Core</h3>
                <ul className="space-y-1 text-xs text-ink-2">
                  <li>• React 18 & Vite 8 SPA Architecture</li>
                  <li>• React Router v7 with ProtectedRoutes</li>
                  <li>• Tailwind CSS v4 styling system</li>
                  <li>• Recharts & Lucide Icon set</li>
                </ul>
              </div>
              <div className="p-4 rounded-xl border border-line bg-well space-y-2">
                <h3 className="font-bold text-ink">Security & AI Engine</h3>
                <ul className="space-y-1 text-xs text-ink-2">
                  <li>• AuthContext 22-Role Permission Guard</li>
                  <li>• Clinical Patient Scope Protection</li>
                  <li>• Google Gemini 2.5 Flash Integration</li>
                  <li>• Mock Engine Fallback for Offline Execution</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'rbac' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-ink">22-Role RBAC Clearance Matrix</h2>
            <p className="text-xs text-ink-2">Strict clearance levels enforced across all hospital data endpoints.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-well text-ink-2 font-semibold border-b border-line">
                  <tr>
                    <th className="p-3">Role</th>
                    <th className="p-3">Clearance</th>
                    <th className="p-3">Scope</th>
                    <th className="p-3">Accessible Modules</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr className="hover:bg-well transition-colors">
                    <td className="p-3 font-bold text-ink">Super Administrator</td>
                    <td className="p-3 text-crit-ink font-bold">Level 5</td>
                    <td className="p-3 font-mono text-accent-ink">HOSPITAL_ALL</td>
                    <td className="p-3 text-accent-ink">Unrestricted Command</td>
                  </tr>
                  <tr className="hover:bg-well transition-colors">
                    <td className="p-3 font-bold text-ink">HR Administrator</td>
                    <td className="p-3 text-accent-ink font-bold">Level 4</td>
                    <td className="p-3 font-mono text-accent-ink">WORKFORCE_OPS</td>
                    <td className="p-3 text-accent-ink">Staff, Attendance, Leave, Rosters</td>
                  </tr>
                  <tr className="hover:bg-well transition-colors">
                    <td className="p-3 font-bold text-ink">Doctor / Consultant</td>
                    <td className="p-3 text-accent-ink font-bold">Level 3</td>
                    <td className="p-3 font-mono text-accent-ink">AUTHORIZED_PATIENTS</td>
                    <td className="p-3 text-accent-ink">Clinical Patients, Shifts, Self-Service</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-4 text-xs sm:text-sm text-accent-ink">
            <h2 className="text-xl font-bold text-ink">AI CCTV & Gemini Engine</h2>
            <p>
              Integrated vision camera sensors monitor posture, fall events, restricted zone intrusions, and employee break duration limits across Kanaka Durga Hospital.
            </p>
          </div>
        )}

        {activeTab === 'credentials' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-ink">Quick Demo Credentials</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 bg-well border border-line rounded-xl space-y-1">
                <div className="font-bold text-ink">Super Admin</div>
                <div className="font-mono text-accent-ink">User: admin | Pass: admin123</div>
              </div>
              <div className="p-3.5 bg-well border border-line rounded-xl space-y-1">
                <div className="font-bold text-ink">Doctor</div>
                <div className="font-mono text-accent-ink">User: doctor | Pass: doc123</div>
              </div>
              <div className="p-3.5 bg-well border border-line rounded-xl space-y-1">
                <div className="font-bold text-ink">Nurse</div>
                <div className="font-mono text-accent-ink">User: nurse | Pass: nurse123</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'deployment' && (
          <div className="space-y-3 font-mono text-xs bg-[#212B30] text-ink p-4 rounded-xl">
            <div className="text-accent-ink">// Development Command</div>
            <div className="text-ok-ink">npm run dev</div>
            <div className="text-accent-ink pt-2">// Production Build</div>
            <div className="text-ok-ink">npm run build</div>
          </div>
        )}

      </div>
    </div>
  );
}
