import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  ChevronRight,
  ChevronLeft,
  Phone,
  Mail,
  User,
  Stethoscope,
  Users,
  Activity,
  Bed,
  HeartPulse,
  Calendar,
  Filter,
  LayoutGrid,
  List,
  X,
  FileText,
  ShieldCheck,
  Building,
  Download,
  Award,
  Sparkles,
  ArrowUpDown,
  RefreshCw,
} from 'lucide-react';
import { departments as staticDepts, shifts as staticShifts, STAFF_CATEGORIES } from '../data/employees';
import { patients as initialPatients } from '../data/patients';
import { toast } from 'react-hot-toast';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import ComponentCard from '../components/common/ComponentCard';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import StaffCard from '../components/employee/StaffCard';
import AddEditEmployeeModal from '../components/employee/AddEditEmployeeModal';
import {
  getAllEmployees,
  exportStaffRosterCSV,
  saveEmployee,
} from '../services/employeeService';

const shiftColorMap = {
  Morning: 'warning',
  Evening: 'info',
  Night: 'purple',
  General: 'success',
};

const statusColorMap = {
  Available: 'success',
  'On Duty': 'soft-teal',
  'In Surgery': 'error',
  'On Leave': 'warning',
  Active: 'success',
  Inactive: 'error',
  'In Treatment': 'info',
  'Post-Operative': 'warning',
  Observation: 'purple',
  'Scheduled Surgery': 'primary',
  'Discharge Planned': 'success',
  Critical: 'error',
  Recovering: 'success',
};

function AddPatientModal({ onClose, onAdd }) {
  const [pForm, setPForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    department: 'ICU',
    ward: 'Intensive Care Unit',
    bed: 'ICU-Bed 12',
    attendingDoctor: 'Dr. Ramesh Babu',
    condition: '',
    status: 'In Treatment',
    contact: '',
    relativeName: '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pForm.name || !pForm.age || !pForm.condition) {
      toast.error('Please enter patient name, age, and clinical condition');
      return;
    }
    setSaving(true);
    await new Promise((r) => setTimeout(r, 400));
    onAdd({
      ...pForm,
      id: `KD-IP-${Math.floor(4020 + Math.random() * 80)}`,
      admissionDate: new Date().toISOString().split('T')[0],
      bloodGroup: 'B+',
      vitals: { bp: '120/80', pulse: '76 bpm', spo2: '98%', temp: '98.6°F' },
      dailyCharges: '₹3,500/day',
    });
    toast.success(`Patient ${pForm.name} admitted successfully!`);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <div>
            <h3 className="text-lg font-bold text-ink">Admit New Inpatient</h3>
            <p className="text-xs text-ink-2">Kanaka Durga Hospital • Bed Admission & Clinical Triage</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-ink-3 hover:text-ink-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink mb-1">Patient Full Name *</label>
              <input
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.name}
                onChange={(e) => setPForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Rama Rao"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Age *</label>
              <input
                type="number"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.age}
                onChange={(e) => setPForm((p) => ({ ...p, age: e.target.value }))}
                placeholder="45"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Gender</label>
              <select
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.gender}
                onChange={(e) => setPForm((p) => ({ ...p, gender: e.target.value }))}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Assigned Ward & Bed *</label>
              <input
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.bed}
                onChange={(e) => setPForm((p) => ({ ...p, bed: e.target.value }))}
                placeholder="ICU-Bed 05"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Attending Doctor</label>
              <select
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.attendingDoctor}
                onChange={(e) => setPForm((p) => ({ ...p, attendingDoctor: e.target.value }))}
              >
                <option value="Dr. Ramesh Babu">Dr. Ramesh Babu (Pulm/ICU)</option>
                <option value="Dr. Anand Sharma">Dr. Anand Sharma (Surgery)</option>
                <option value="Dr. Srinivas Rao">Dr. Srinivas Rao (Cardiology)</option>
                <option value="Dr. Kavitha Murthy">Dr. Kavitha Murthy (Pediatrics)</option>
                <option value="Dr. Rajesh Kumar">Dr. Rajesh Kumar (Neurology)</option>
                <option value="Dr. K. B. Chowdary">Dr. K. B. Chowdary (Chief)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink mb-1">Primary Diagnosis / Condition *</label>
              <input
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.condition}
                onChange={(e) => setPForm((p) => ({ ...p, condition: e.target.value }))}
                placeholder="e.g. Acute exacerbation of COPD"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Emergency Contact Number</label>
              <input
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.contact}
                onChange={(e) => setPForm((p) => ({ ...p, contact: e.target.value }))}
                placeholder="+91 98480 12345"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Relative / Guardian Name</label>
              <input
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink focus:border-accent outline-none"
                value={pForm.relativeName}
                onChange={(e) => setPForm((p) => ({ ...p, relativeName: e.target.value }))}
                placeholder="e.g. S. Kumar (Brother)"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-accent text-on-accent text-xs font-bold hover:bg-accent"
            >
              {saving ? 'Admitting...' : 'Admit & Assign Bed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Employees() {
  const navigate = useNavigate();
  const { canAddEmployee } = useAuth();
  const { config } = useHospitalConfig();
  const [empList, setEmpList] = useState(() => getAllEmployees());
  const [patientList, setPatientList] = useState(initialPatients);
  const [activeTab, setActiveTab] = useState('All'); // 'All', 'Doctors', 'Nurses', ... or 'Patients'
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [shiftFilter, setShiftFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('name-asc');
  const [viewMode, setViewMode] = useState('grid'); // Default to Medlink photo grid mode!
  const [showAddModal, setShowAddModal] = useState(false);
  const [employeeToEdit, setEmployeeToEdit] = useState(null);
  const [showPatientModal, setShowPatientModal] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = viewMode === 'grid' ? 12 : 10;

  const dynamicCategories = config?.employeeCategories?.filter((c) => c.active) || [];
  const dynamicDepartments = config?.departments?.filter((d) => d.status === 'Active') || staticDepts;
  const dynamicShifts = config?.shifts?.filter((s) => s.active) || staticShifts;

  // Listen to staff updates from storage or other components
  useEffect(() => {
    const handleUpdate = () => {
      setEmpList(getAllEmployees());
    };
    window.addEventListener('kduracare:staff_updated', handleUpdate);
    return () => window.removeEventListener('kduracare:staff_updated', handleUpdate);
  }, []);

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    let list = empList.filter((e) => {
      const q = search.toLowerCase();
      const matchSearch =
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q) ||
        (e.specialization && e.specialization.toLowerCase().includes(q));

      const matchDept = deptFilter === 'ALL' || e.department === deptFilter;
      const matchShift = shiftFilter === 'ALL' || e.shift === shiftFilter;
      const matchStatus =
        statusFilter === 'ALL' ||
        e.availabilityStatus === statusFilter ||
        e.status === statusFilter;

      // Dynamic Category tab filtering
      let matchCategory = true;
      if (activeTab === 'All' || activeTab === 'Patients') {
        matchCategory = true;
      } else if (activeTab === 'Doctors') {
        matchCategory = e.category === 'Doctors' || e.name.startsWith('Dr.') || e.department === 'Doctors';
      } else if (activeTab === 'Nurses') {
        matchCategory = e.category === 'Nurses' || e.department === 'Nursing';
      } else {
        matchCategory =
          e.category === activeTab ||
          e.department === activeTab ||
          (e.designation && e.designation.toLowerCase().includes(activeTab.toLowerCase()));
      }

      return matchSearch && matchDept && matchShift && matchStatus && matchCategory;
    });

    // Sorting
    list = [...list].sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'department') return a.department.localeCompare(b.department);
      if (sortBy === 'designation') return a.designation.localeCompare(b.designation);
      if (sortBy === 'experience') {
        const expA = parseInt(a.experience || '0', 10);
        const expB = parseInt(b.experience || '0', 10);
        return expB - expA;
      }
      return 0;
    });

    return list;
  }, [empList, search, deptFilter, shiftFilter, statusFilter, activeTab, sortBy]);

  // Filtered patients
  const filteredPatients = useMemo(() => {
    return patientList.filter((p) => {
      const q = search.toLowerCase();
      const matchSearch =
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.condition.toLowerCase().includes(q) ||
        p.attendingDoctor.toLowerCase().includes(q);
      const matchDept = deptFilter === 'ALL' || p.department === deptFilter;
      return matchSearch && matchDept;
    });
  }, [patientList, search, deptFilter]);

  const currentDataset = activeTab === 'Patients' ? filteredPatients : filteredEmployees;
  const totalPages = Math.ceil(currentDataset.length / perPage);
  const paginatedData = currentDataset.slice((page - 1) * perPage, page * perPage);

  // Stats counters
  const totalStaffCount = empList.length;
  const doctorsCount = empList.filter(
    (e) => e.category === 'Doctors' || e.name.startsWith('Dr.')
  ).length;
  const nursesCount = empList.filter(
    (e) => e.category === 'Nurses' || e.department === 'Nursing'
  ).length;
  const supportCount = empList.filter((e) =>
    ['Housekeeping', 'Aayah', 'Scavengers & Sweepers', 'Security', 'Dhobi & Laundry'].includes(e.category) ||
    ['Housekeeping', 'Security', 'Dhobi'].includes(e.department)
  ).length;
  const onDutyCount = empList.filter((e) => e.availabilityStatus === 'On Duty' || e.availabilityStatus === 'In Surgery' || e.availabilityStatus === 'Available').length;

  return (
    <div className="space-y-6">
      {/* Page Breadcrumb & Header Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <PageBreadcrumb
            pageTitle="Hospital Staff Directory"
            breadcrumbs={[
              { label: 'Hospital Operations', path: '/employees' },
              { label: activeTab === 'Patients' ? 'Patient Care' : 'Staff Directory' },
            ]}
          />
          <p className="text-xs text-ink-2 mt-1">
            Manage and explore doctors, nurses, and all hospital employees across Kanaka Durga Hospital.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => exportStaffRosterCSV(empList)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-line text-accent-ink hover:bg-well shadow-xs transition-all"
          >
            <Download className="w-3.5 h-3.5 text-accent-ink" />
            Export Staff Roster
          </button>

          {canAddEmployee && (
            activeTab === 'Patients' ? (
              <button
                onClick={() => setShowPatientModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-accent text-on-accent hover:bg-accent shadow-sm transition-all"
              >
                <Plus className="w-4 h-4 text-accent-ink" />
                Admit Inpatient
              </button>
            ) : (
              <button
                onClick={() => {
                  setEmployeeToEdit(null);
                  setShowAddModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-accent text-on-accent hover:bg-accent shadow-sm transition-all"
              >
                <Plus className="w-4 h-4 text-accent-ink" />
                {activeTab === 'Doctors' ? 'Add New Doctor' : 'Add Hospital Staff'}
              </button>
            )
          )}
        </div>
      </div>

      {/* Medlink Top KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <div
          onClick={() => { setActiveTab('All'); setPage(1); }}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
            activeTab === 'All'
              ? 'bg-well border-accent shadow-xs'
              : 'bg-surface border-line hover:border-accent'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Total Workforce</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-well text-accent-ink">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{totalStaffCount}</span>
            <span className="text-[11px] text-accent-ink font-medium">12 Depts</span>
          </div>
        </div>

        <div
          onClick={() => { setActiveTab('Doctors'); setPage(1); }}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
            activeTab === 'Doctors'
              ? 'bg-well border-accent shadow-xs'
              : 'bg-surface border-line hover:border-accent'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Doctors & Specialists</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-on-accent">
              <Stethoscope className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{doctorsCount}</span>
            <span className="text-[11px] text-ok-ink font-semibold">24 On Duty</span>
          </div>
        </div>

        <div
          onClick={() => { setActiveTab('Nurses'); setPage(1); }}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
            activeTab === 'Nurses'
              ? 'bg-well border-accent shadow-xs'
              : 'bg-surface border-line hover:border-accent'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Nursing Staff</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-well text-accent-ink">
              <HeartPulse className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{nursesCount}</span>
            <span className="text-[11px] text-accent-ink font-medium">96% Coverage</span>
          </div>
        </div>

        <div
          onClick={() => { setActiveTab('Housekeeping'); setPage(1); }}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
            ['Housekeeping', 'Aayah', 'Security'].includes(activeTab)
              ? 'bg-well border-accent shadow-xs'
              : 'bg-surface border-line hover:border-accent'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Support, Aayah & Security</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-well text-accent-ink">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{supportCount}</span>
            <span className="text-[11px] text-accent-ink font-medium">Active Facility</span>
          </div>
        </div>

        <div
          onClick={() => { setActiveTab('Patients'); setPage(1); }}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 ${
            activeTab === 'Patients'
              ? 'bg-well border-accent shadow-xs'
              : 'bg-surface border-line hover:border-accent'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Inpatients Admitted</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-on-accent">
              <Bed className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{patientList.length}</span>
            <span className="text-[11px] text-accent-ink font-medium">85% Occupancy</span>
          </div>
        </div>
      </div>

      {/* Category Pills Navigation Bar (Dynamic from Hospital Configuration) */}
      <div className="rounded-2xl border border-line bg-surface p-3 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          {[
            { id: 'All', label: `All Staff (${totalStaffCount})` },
            ...dynamicCategories.map((c) => {
              const count = empList.filter((e) =>
                c.name === 'Doctors'
                  ? e.category === 'Doctors' || e.name.startsWith('Dr.')
                  : e.category === c.name || e.department === c.name
              ).length;
              return {
                id: c.name,
                label: `${c.name} (${count})`,
              };
            }),
            { id: 'Patients', label: `Inpatient Care (${patientList.length})` },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setActiveTab(cat.id);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap ${
                activeTab === cat.id
                  ? 'bg-accent text-on-accent shadow-xs font-bold'
                  : 'text-ink-2 hover:text-ink hover:bg-well'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Search, Filter Toolbar & View Toggle */}
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="relative flex-1 max-w-lg">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                activeTab === 'Patients'
                  ? 'Search by patient name, ID, condition, or doctor...'
                  : 'Search by staff name, ID, designation, specialization...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line text-xs text-ink placeholder-[#97ABAE] focus:border-accent outline-none shadow-xs transition-all"
            />
          </div>

          {/* Filters & View Modes */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {/* Department Filter (Dynamic from Hospital Configuration) */}
            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-line bg-surface text-xs font-semibold text-ink outline-none focus:border-accent shadow-xs"
            >
              <option value="ALL">All Departments ({dynamicDepartments.length})</option>
              {dynamicDepartments.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>

            {/* Shift Filter (Dynamic from Hospital Configuration) */}
            {activeTab !== 'Patients' && (
              <select
                value={shiftFilter}
                onChange={(e) => {
                  setShiftFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-line bg-surface text-xs font-semibold text-ink outline-none focus:border-accent shadow-xs"
              >
                <option value="ALL">All Shifts ({dynamicShifts.length})</option>
                {dynamicShifts.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            )}

            {/* Status Filter */}
            {activeTab !== 'Patients' && (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-line bg-surface text-xs font-semibold text-ink outline-none focus:border-accent shadow-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="Available">Available Only</option>
                <option value="On Duty">On Duty Only</option>
                <option value="In Surgery">In Surgery Only</option>
                <option value="On Leave">On Leave Only</option>
              </select>
            )}

            {/* Sort Dropdown */}
            {activeTab !== 'Patients' && (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-xl border border-line bg-surface text-xs font-semibold text-ink outline-none focus:border-accent shadow-xs"
              >
                <option value="name-asc">Sort: Name (A-Z)</option>
                <option value="name-desc">Sort: Name (Z-A)</option>
                <option value="experience">Sort: Highest Experience</option>
                <option value="department">Sort: Department</option>
                <option value="designation">Sort: Designation</option>
              </select>
            )}

            {/* View Mode Switcher */}
            <div className="flex rounded-xl border border-line p-1 bg-well">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'grid'
                    ? 'bg-surface text-accent-ink shadow-xs font-bold'
                    : 'text-ink-2 hover:text-ink'
                }`}
                title="Photo Grid View"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'list'
                    ? 'bg-surface text-accent-ink shadow-xs font-bold'
                    : 'text-ink-2 hover:text-ink'
                }`}
                title="Detailed Table View"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ink-2 pt-1 border-t border-line">
          <span>
            Showing <strong className="text-ink">{currentDataset.length}</strong> {activeTab === 'Patients' ? 'patients' : 'hospital personnel'}
          </span>
          {(search || deptFilter !== 'ALL' || shiftFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearch('');
                setDeptFilter('ALL');
                setShiftFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="text-accent-ink hover:underline font-semibold"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* MAIN CONTENT DISPLAY */}
      {activeTab === 'Patients' ? (
        /* ================= INPATIENTS VIEW ================= */
        viewMode === 'list' ? (
          <div className="rounded-2xl border border-line bg-surface overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-well text-ink-2 uppercase font-semibold tracking-wider border-b border-line">
                  <tr>
                    <th className="py-3.5 px-4 sm:px-6">Patient Info</th>
                    <th className="py-3.5 px-4">Ward / Bed</th>
                    <th className="py-3.5 px-4">Attending Doctor</th>
                    <th className="py-3.5 px-4">Condition / Diagnosis</th>
                    <th className="py-3.5 px-4">Vitals</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Emergency Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paginatedData.map((pt) => (
                    <tr key={pt.id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent font-bold text-on-accent text-xs">
                            {pt.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-ink">{pt.name}</p>
                            <p className="text-[11px] text-ink-2">
                              {pt.id} • {pt.age} yrs • {pt.gender} • <span className="font-mono">{pt.bloodGroup}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-medium text-ink">
                          <Bed className="h-3.5 w-3.5 text-accent-ink" />
                          <span>{pt.bed}</span>
                        </div>
                        <span className="text-[11px] text-ink-2">{pt.ward}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-semibold text-accent-ink">
                          <Stethoscope className="h-3.5 w-3.5 text-accent-ink" />
                          <span>{pt.attendingDoctor}</span>
                        </div>
                        <span className="text-[10px] text-ink-2">{pt.doctorSpecialty}</span>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-ink truncate">{pt.condition}</p>
                        <p className="text-[11px] text-ink-2">Admitted {pt.admissionDate}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-0.5 text-[11px]">
                          <span className="text-ink font-mono">BP: {pt.vitals.bp}</span>
                          <span className="text-ok-ink font-mono">SpO2: {pt.vitals.spo2}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge color={statusColorMap[pt.status] || 'light'} size="sm">
                          {pt.status}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <p className="text-xs font-medium text-ink">{pt.relativeName}</p>
                        <p className="text-[11px] text-ink-2 font-mono">{pt.contact}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-line px-4 py-3 sm:px-6">
              <span className="text-xs text-ink-2">
                Showing {(page - 1) * perPage + 1} to {Math.min(page * perPage, currentDataset.length)} of {currentDataset.length} inpatients
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs text-accent-ink disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </button>
                <span className="text-xs text-ink font-semibold">{page} / {totalPages || 1}</span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs text-accent-ink disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Patients Grid View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5">
            {paginatedData.map((pt) => (
              <div
                key={pt.id}
                className="rounded-3xl border border-line bg-surface p-5 shadow-sm hover:border-accent transition-all hover:shadow-md"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-on-accent font-bold text-sm shadow-xs">
                    {pt.name.charAt(0)}
                  </div>
                  <Badge color={statusColorMap[pt.status] || 'light'} size="sm">
                    {pt.status}
                  </Badge>
                </div>

                <h4 className="text-sm font-bold text-ink truncate">{pt.name}</h4>
                <p className="text-xs text-ink-2 mt-0.5">{pt.id} • {pt.age} yrs • {pt.bed}</p>

                <div className="my-3 py-2 px-3 rounded-xl bg-well border border-line">
                  <div className="text-[11px] font-medium text-accent-ink truncate">
                    👨‍⚕️ {pt.attendingDoctor}
                  </div>
                  <div className="text-[11px] text-ink-2 truncate mt-0.5">
                    {pt.condition}
                  </div>
                </div>

                <div className="pt-2 border-t border-line flex items-center justify-between text-[11px]">
                  <span className="font-mono text-ok-ink font-semibold">SpO2: {pt.vitals.spo2}</span>
                  <span className="text-ink-2">{pt.ward}</span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* ================= HOSPITAL STAFF DIRECTORY (DOCTORS, NURSES, AAYAH, SUPPORT) ================= */
        viewMode === 'grid' ? (
          /* Medlink Photo-Based Staff Grid */
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {paginatedData.map((emp) => (
                <StaffCard
                  key={emp.id}
                  employee={emp}
                  onEdit={(empToEdit) => {
                    setEmployeeToEdit(empToEdit);
                    setShowAddModal(true);
                  }}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-surface border border-line shadow-xs">
              <span className="text-xs text-ink-2">
                Showing <strong className="text-ink">{(page - 1) * perPage + 1}</strong> to{' '}
                <strong className="text-ink">{Math.min(page * perPage, currentDataset.length)}</strong> of{' '}
                <strong className="text-ink">{currentDataset.length}</strong> hospital employees
              </span>

              <div className="flex items-center gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </button>
                <span className="text-xs text-ink font-bold px-2">
                  Page {page} of {totalPages || 1}
                </span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well disabled:opacity-40 transition-colors"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Detailed Table View */
          <div className="rounded-2xl border border-line bg-surface overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-well text-ink-2 uppercase font-semibold tracking-wider border-b border-line">
                  <tr>
                    <th className="py-3.5 px-4 sm:px-6">Staff Member</th>
                    <th className="py-3.5 px-4">Category & Specialization</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Shift & Time</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Experience</th>
                    <th className="py-3.5 px-4">Contact Phone</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paginatedData.map((emp) => (
                    <tr
                      key={emp.id}
                      onClick={() => navigate(`/employees/${emp.id}`)}
                      className="hover:bg-well cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl overflow-hidden bg-well border border-line shrink-0">
                            {emp.photo ? (
                              <img src={emp.photo} alt={emp.name} className="h-full w-full object-cover object-top" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-bold text-xs text-accent-ink">
                                {emp.name.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-ink">{emp.name}</p>
                            <p className="text-[11px] text-ink-2">{emp.id} • {emp.designation}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-ink block">{emp.category || emp.department}</span>
                        <span className="text-[10px] text-ink-2 truncate max-w-[160px] block">{emp.specialization}</span>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-accent-ink">
                        {emp.department}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-ink block">{emp.shift} Shift</span>
                        <span className="text-[10px] text-ink-2 font-mono">{emp.shiftTime || 'Duty Roster'}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          emp.availabilityStatus === 'In Surgery'
                            ? 'bg-crit-soft text-crit-ink border border-crit/35'
                            : emp.availabilityStatus === 'On Duty'
                            ? 'bg-well text-accent-ink border border-line'
                            : 'bg-ok-soft text-ok-ink border border-ok/35'
                        }`}>
                          {emp.availabilityStatus || emp.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-accent-ink">
                        {emp.experience || '4 years'}
                      </td>

                      <td className="py-3.5 px-4 text-ink-2 font-mono">
                        {emp.phone}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/employees/${emp.id}`);
                          }}
                          className="p-1.5 rounded-lg text-ink-2 hover:text-accent-ink hover:bg-well transition-colors"
                          title="View 360 Profile"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-line px-4 py-3 sm:px-6">
              <span className="text-xs text-ink-2">
                Showing {(page - 1) * perPage + 1} to {Math.min(page * perPage, currentDataset.length)} of {currentDataset.length} staff
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs text-accent-ink disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </button>
                <span className="text-xs text-ink font-bold">{page} / {totalPages || 1}</span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-xs text-accent-ink disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* Add / Edit Staff Modal */}
      <AddEditEmployeeModal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEmployeeToEdit(null);
        }}
        employeeToEdit={employeeToEdit}
        defaultCategory={activeTab === 'Doctors' ? 'Doctors' : activeTab === 'Nurses' ? 'Nurses' : 'Doctors'}
        onSaved={(savedEmp, updatedCatalog) => {
          setEmpList(updatedCatalog);
        }}
      />

      {/* Add Inpatient Modal */}
      {showPatientModal && (
        <AddPatientModal
          onClose={() => setShowPatientModal(false)}
          onAdd={(newPatient) => setPatientList((prev) => [newPatient, ...prev])}
        />
      )}
    </div>
  );
}
