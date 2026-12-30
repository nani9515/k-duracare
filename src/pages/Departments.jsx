import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, Video, ChevronRight, Sparkles, Activity, X, Bed, ShieldCheck, Stethoscope, Plus, Sliders } from 'lucide-react';
import { departments as initialDepartments } from '../data/employees';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import ComponentCard from '../components/common/ComponentCard';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { toast } from 'react-hot-toast';

const DEPT_META = {
  'ICU': { color: 'error', desc: 'Intensive Care Unit — 24/7 critical patient monitoring', head: 'Dr. Ramesh Babu', cameras: 8, beds: 12, staff: 42, coverage: 96, icon: '🫀' },
  'OPD': { color: 'info', desc: 'Outpatient Department — consultations, screening & follow-ups', head: 'Dr. Srinivas Rao', cameras: 6, beds: 0, staff: 35, coverage: 88, icon: '🏥' },
  'OT': { color: 'purple', desc: 'Sterile surgical suites — elective & emergency operations', head: 'Dr. Anand Sharma', cameras: 4, beds: 6, staff: 22, coverage: 92, icon: '🔬' },
  'Nursing': { color: 'success', desc: 'Central Nursing Services & General Inpatient Wards', head: 'Mrs. Lakshmi Devi', cameras: 10, beds: 60, staff: 68, coverage: 91, icon: '🛏️' },
  'Laboratory': { color: 'info', desc: 'Clinical Diagnostics — pathology, biochemistry & hematology', head: 'Mr. Venkat Kumar', cameras: 4, beds: 0, staff: 18, coverage: 94, icon: '🧪' },
  'Physiotherapy': { color: 'success', desc: 'Rehabilitation, post-op mobility & physiotherapy services', head: 'Mr. Ravi Teja', cameras: 2, beds: 6, staff: 12, coverage: 92, icon: '💪' },
  'Reception': { color: 'warning', desc: 'Front desk, triage admissions, patient billing & IPD registry', head: 'Mrs. Priya Nair', cameras: 5, beds: 0, staff: 14, coverage: 86, icon: '🗃️' },
  'HR & Administration': { color: 'light', desc: 'Hospital administration, regulatory compliance & personnel', head: 'Mrs. Sunitha Reddy', cameras: 2, beds: 0, staff: 8, coverage: 100, icon: '📋' },
  'Housekeeping': { color: 'purple', desc: 'Infection control, sterile cleaning & sanitization', head: 'Mr. Suresh Yadav', cameras: 3, beds: 0, staff: 54, coverage: 81, icon: '🧹' },
  'Security': { color: 'light', desc: 'Perimeter protection, ICU access control & 24/7 CCTV vigilance', head: 'Mr. Nagaraju', cameras: 8, beds: 0, staff: 28, coverage: 100, icon: '🛡️' },
  'Dhobi': { color: 'light', desc: 'Hospital linen processing & autoclave sterilization laundry', head: 'Mr. Balaiah', cameras: 2, beds: 0, staff: 11, coverage: 91, icon: '🧺' },
  'Doctors': { color: 'soft-teal', desc: 'Specialist Medical Board & Senior Consultant Physicians', head: 'Dr. K. B. Chowdary', cameras: 4, beds: 0, staff: 14, coverage: 95, icon: '🩺' },
};

function AddDeptModal({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [head, setHead] = useState('');
  const [desc, setDesc] = useState('');
  const [staff, setStaff] = useState('');
  const [beds, setBeds] = useState('');
  const [cameras, setCameras] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !head) {
      toast.error('Please enter department name and department head');
      return;
    }
    onAdd({
      id: Math.floor(20 + Math.random() * 80),
      name,
      head,
      staff: parseInt(staff, 10) || 10,
      category: 'Medical',
      meta: {
        desc: desc || 'Hospital clinical facility wing',
        head,
        cameras: parseInt(cameras, 10) || 4,
        beds: parseInt(beds, 10) || 0,
        staff: parseInt(staff, 10) || 10,
        coverage: 90,
        icon: '🏥',
      }
    });
    toast.success(`Department "${name}" registered successfully`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-theme-xl">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <div>
            <h3 className="text-lg font-bold text-ink">Register Hospital Wing / Department</h3>
            <p className="text-xs text-ink-2">Kanaka Durga Hospital • Facility Infrastructure</p>
          </div>
          <button onClick={onClose} className="text-ink-3 hover:text-ink-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Department Name *
            </label>
            <input
              className="tail-input text-xs"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cardiology & Cath Lab"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Department In-Charge / Head Doctor *
            </label>
            <input
              className="tail-input text-xs"
              value={head}
              onChange={(e) => setHead(e.target.value)}
              placeholder="e.g. Dr. Srinivas Rao, MD"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Description / Clinical Purpose
            </label>
            <input
              className="tail-input text-xs"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="e.g. Specialized cardiac catheterization and interventions"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Staff Count
              </label>
              <input
                type="number"
                className="tail-input text-xs"
                value={staff}
                onChange={(e) => setStaff(e.target.value)}
                placeholder="16"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Bed Capacity
              </label>
              <input
                type="number"
                className="tail-input text-xs"
                value={beds}
                onChange={(e) => setBeds(e.target.value)}
                placeholder="8"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                CCTV Cameras
              </label>
              <input
                type="number"
                className="tail-input text-xs"
                value={cameras}
                onChange={(e) => setCameras(e.target.value)}
                placeholder="4"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-line">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Register Department
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeptCard({ dept, meta, onClick }) {
  const coverage = meta?.coverage || 85;
  const badgeColor = coverage >= 90 ? 'success' : coverage >= 75 ? 'warning' : 'error';
  const progressBg = coverage >= 90 ? 'bg-ok' : coverage >= 75 ? 'bg-warn' : 'bg-crit';

  return (
    <div
      className="group relative cursor-pointer rounded-2xl border border-line bg-surface p-5 shadow-theme-xs transition-all hover:border-accent hover:shadow-theme-md"
      onClick={() => onClick({ dept, meta })}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-well text-2xl border border-line shadow-theme-xs">
          {meta?.icon || '🏥'}
        </div>
        <Badge color={badgeColor} size="sm">
          {coverage}% Coverage
        </Badge>
      </div>

      <h3 className="text-base font-bold text-ink mb-1 group-hover:text-accent-ink transition-colors">
        {dept.name || dept}
      </h3>
      <p className="text-xs text-ink-2 line-clamp-2 mb-3 leading-relaxed">
        {meta?.desc || 'Hospital department facility'}
      </p>

      {/* Head In-charge */}
      <div className="flex items-center gap-1.5 text-xs font-semibold text-accent-ink mb-4">
        <Stethoscope className="w-3.5 h-3.5 text-accent-ink" />
        <span>Head: {meta?.head || dept.head || 'Dr. K. B. Chowdary'}</span>
      </div>

      {/* Coverage Progress Bar */}
      <div className="mb-4">
        <div className="h-1.5 w-full rounded-full bg-well-2 overflow-hidden">
          <div
            className={`h-full rounded-full ${progressBg} transition-all duration-500`}
            style={{ width: `${coverage}%` }}
          />
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-well p-2.5 text-center text-xs">
        <div>
          <p className="font-mono font-bold text-ink text-sm">
            {meta?.staff || dept.staff || '—'}
          </p>
          <p className="text-[10px] text-ink-2 uppercase mt-0.5">Staff</p>
        </div>
        <div>
          <p className="font-mono font-bold text-ink text-sm">
            {meta?.cameras || 2}
          </p>
          <p className="text-[10px] text-ink-2 uppercase mt-0.5">CCTV</p>
        </div>
        <div>
          <p className="font-mono font-bold text-ink text-sm">
            {meta?.beds != null ? meta.beds : '—'}
          </p>
          <p className="text-[10px] text-ink-2 uppercase mt-0.5">Beds</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs font-semibold text-accent-ink">
        <span>Wing Station Intelligence</span>
        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
      </div>
    </div>
  );
}

function DeptDetailModal({ data, onClose }) {
  if (!data) return null;
  const { dept, meta } = data;
  const name = dept.name || dept;
  const coverage = meta?.coverage || 80;

  const aiInsights = [
    `${name} has maintained a ${coverage}% average staffing fulfillment across all 3 active shifts this week.`,
    meta?.cameras > 4
      ? `${meta.cameras} optical video channels actively stream telemetry with AI motion analysis enabled.`
      : `${meta?.cameras || 2} operational cameras covering entry/exit points for this station.`,
    coverage < 85
      ? 'Alert: Staffing dropped below 85% safety baseline. Immediate roster re-balancing recommended.'
      : 'Optimal staffing compliance maintained. Zero consequential safety alerts logged.',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-theme-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <div className="flex items-center gap-3.5">
            <span className="text-3xl">{meta?.icon || '🏥'}</span>
            <div>
              <h3 className="text-lg font-bold text-ink">{name}</h3>
              <p className="text-xs text-ink-2">{meta?.desc}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-ink-3 hover:text-ink-2 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Staff Total', value: meta?.staff || dept.staff || '—', color: 'text-accent-ink' },
              { label: 'Bed Capacity', value: meta?.beds ?? '—', color: 'text-ok-ink' },
              { label: 'CCTV Feeds', value: meta?.cameras || 2, color: 'text-accent-ink' },
              { label: 'Staff Coverage', value: `${coverage}%`, color: coverage >= 90 ? 'text-ok-ink' : 'text-warn-ink' },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-xl border border-line bg-well p-3 text-center">
                <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
                <p className="text-[10px] text-ink-2 uppercase mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          {/* AI Insights Card */}
          <div className="rounded-2xl border border-line bg-well p-4">
            <div className="flex items-center gap-2 mb-2 font-bold text-accent-ink text-xs">
              <Sparkles className="w-4 h-4 text-accent-ink" />
              <span>Wing Telemetry & Safety Synthesis</span>
            </div>
            <div className="space-y-2 text-xs text-ink leading-relaxed">
              {aiInsights.map((insight, i) => (
                <p key={i} className="flex items-start gap-2">
                  <span className="text-accent-ink font-bold">•</span>
                  <span>{insight}</span>
                </p>
              ))}
            </div>
          </div>

          <Button variant="primary" className="w-full justify-center" onClick={onClose}>
            Close Wing Overview
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Departments() {
  const navigate = useNavigate();
  const { config, addDepartment } = useHospitalConfig();
  const [selectedDept, setSelectedDept] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');

  const deptList = config?.departments || initialDepartments;
  const filtered = deptList.filter(d => (d.name || d).toLowerCase().includes(search.toLowerCase()));

  const totalCams = Object.values(DEPT_META).reduce((s, m) => s + (m.cameras || 0), 0);
  const fullyStaffedCount = Object.values(DEPT_META).filter(m => m.coverage >= 90).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Hospital Clinical & Administrative Wings"
          items={[
            { label: 'Hospital Operations', path: '/departments' },
            { label: 'Departments & Wings' }
          ]}
        />
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            startIcon={<Sliders className="w-4 h-4 text-accent-ink" />}
            onClick={() => navigate('/hospital-config')}
            className="border-line text-accent-ink hover:bg-well"
          >
            Config Center
          </Button>
          <div className="relative min-w-[200px]">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
            <input
              className="tail-input pl-9 text-xs h-9 border-line"
              placeholder="Search wing..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Button
            variant="primary"
            size="sm"
            startIcon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAddModal(true)}
            className="bg-accent hover:bg-accent"
          >
            Add Wing
          </Button>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Departments', value: deptList.length, color: 'text-accent-ink' },
          { label: 'Fully Staffed (≥90%)', value: fullyStaffedCount, color: 'text-ok-ink' },
          { label: 'Needs Attention (<85%)', value: Object.values(DEPT_META).filter(m => m.coverage < 85).length, color: 'text-warn-ink' },
          { label: 'Surveillance CCTV Feeds', value: totalCams, color: 'text-accent-ink' },
        ].map(item => (
          <div key={item.label} className="rounded-2xl border border-line bg-surface p-4 text-center shadow-theme-xs">
            <p className={`text-2xl sm:text-3xl font-bold font-mono ${item.color}`}>{item.value}</p>
            <p className="mt-1 text-xs font-medium text-ink-2">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map(dept => {
          const name = dept.name || dept;
          const meta = dept.meta || DEPT_META[name] || {
            desc: 'Hospital clinical department',
            head: dept.head || 'Dr. K. B. Chowdary',
            cameras: 3,
            beds: 0,
            staff: dept.staff || 12,
            coverage: 88,
            icon: '🏥',
          };
          return <DeptCard key={dept.id || name} dept={dept} meta={meta} onClick={setSelectedDept} />;
        })}
      </div>

      {selectedDept && <DeptDetailModal data={selectedDept} onClose={() => setSelectedDept(null)} />}
      {showAddModal && (
        <AddDeptModal
          onClose={() => setShowAddModal(false)}
          onAdd={(newDept) => setDeptList(prev => [...prev, newDept])}
        />
      )}
    </div>
  );
}
