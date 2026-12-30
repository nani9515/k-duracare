import { useState, useMemo } from 'react';
import {
  Building2, Users, Shield, Clock, Calendar, Bell, Sliders,
  Download, Upload, RefreshCw, Plus, Trash2, Edit3, Check, X,
  Save, Eye, AlertTriangle, Sparkles, FileText, CheckCircle2,
  FolderTree, Layers, Cpu, Palette, Phone, Mail, MapPin, Search,
  ChevronRight, ArrowUp, ArrowDown, HelpCircle, Lock, ShieldCheck,
  CheckSquare, ToggleLeft, ToggleRight, Info, AlertCircle, Database
} from 'lucide-react';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import toast from 'react-hot-toast';

const CONFIG_TABS = [
  { id: 'profile', label: 'Hospital Profile', icon: Building2, desc: 'Branding, contact details & working hours' },
  { id: 'departments', label: 'Departments', icon: FolderTree, desc: 'Hospital wings, bed capacities & HODs' },
  { id: 'categories', label: 'Staff Categories', icon: Users, desc: 'Doctors, Nurses, Aayah, Sweepers & more' },
  { id: 'designations', label: 'Designations', icon: Layers, desc: 'Job titles, salary bands & levels' },
  { id: 'custom-fields', label: 'Profile Builder', icon: Sliders, desc: 'Visual 12-type custom field creator' },
  { id: 'dashboard', label: 'Dashboard Builder', icon: Cpu, desc: 'Widgets order, visibility & role presets' },
  { id: 'shifts', label: 'Shift Masters', icon: Clock, desc: 'Timings, break rules & overnight shifts' },
  { id: 'attendance', label: 'Attendance & Biometrics', icon: CheckSquare, desc: 'Face recognition %, grace & cooldown' },
  { id: 'leaves', label: 'Leave Policies', icon: Calendar, desc: 'Leave types, annual allowances & rules' },
  { id: 'roles', label: 'Roles & Clearances', icon: Shield, desc: 'RBAC granular module permissions (1-5)' },
  { id: 'workflows', label: 'Approval Workflows', icon: CheckCircle2, desc: 'Multi-stage leave & punch approvals' },
  { id: 'notifications', label: 'Notification Rules', icon: Bell, desc: 'Alert triggers, SMS/Email/In-App' },
  { id: 'branding', label: 'UI & Theme', icon: Palette, desc: 'Theme colors, date/time formats' },
  { id: 'audit-backup', label: 'Audit & Backup', icon: Database, desc: 'Audit trail, JSON export, import & reset' },
];

export default function HospitalConfigCenter() {
  const {
    config,
    auditLogs,
    updateHospitalInfo,
    updateDepartments,
    addDepartment,
    deleteDepartment,
    updateCategories,
    addCategory,
    deleteCategory,
    updateDesignations,
    updateCustomFields,
    addCustomField,
    deleteCustomField,
    updateDashboardConfig,
    updateShifts,
    updateAttendancePolicy,
    updateLeavePolicies,
    updateRolesPermissions,
    updateWorkflows,
    updateNotificationRules,
    updateBrandingTheme,
    exportConfig,
    importConfig,
    resetConfig,
    clearAuditLogs,
  } = useHospitalConfig();

  const [activeTab, setActiveTab] = useState('profile');
  const [searchFilter, setSearchFilter] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Filter tabs by search
  const filteredTabs = useMemo(() => {
    if (!searchFilter.trim()) return CONFIG_TABS;
    const q = searchFilter.toLowerCase();
    return CONFIG_TABS.filter(
      (t) => t.label.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q)
    );
  }, [searchFilter]);

  // Handle JSON file upload
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        importConfig(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div>
          <PageBreadcrumb pageTitle="Hospital Configuration Center" />
          <div className="flex items-center gap-2 mt-1">
            <span className="flex h-2.5 w-2.5 rounded-full bg-ok animate-pulse" />
            <span className="text-xs font-semibold text-accent-ink">
              Dynamic Enterprise Configuration Engine
            </span>
            <span className="text-xs text-ink-3">•</span>
            <span className="text-xs text-ink-2">
              Version {config.version || '2.4.0'}
            </span>
          </div>
          <p className="text-xs text-ink-2 mt-1 max-w-2xl">
            Configure hospital identity, clinical departments, staff categories, profile custom fields, shifts, biometric policies and RBAC permissions in real time without code redeployment.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            size="sm"
            variant="outline"
            onClick={exportConfig}
            className="flex items-center gap-1.5 border-line text-accent-ink hover:bg-well"
          >
            <Download className="w-4 h-4" />
            <span>Export Backup</span>
          </Button>

          <label className="cursor-pointer">
            <input
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-line text-ink-2 hover:bg-well transition-colors">
              <Upload className="w-4 h-4" />
              <span>Import JSON</span>
            </span>
          </label>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowResetConfirm(true)}
            className="flex items-center gap-1.5 border-crit/35 text-crit-ink hover:bg-crit-soft"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </Button>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl border border-crit/35">
            <div className="flex items-center gap-3 text-crit-ink mb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-crit-soft">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-ink">
                  Reset to Factory Defaults?
                </h3>
                <p className="text-xs text-ink-2">Kanaka Durga Hospital Default Preset</p>
              </div>
            </div>
            <p className="text-xs text-ink-2 mb-6 leading-relaxed">
              This will restore all departments, categories, custom fields, shifts, and attendance policies back to the official default seed settings. This action is logged in the audit trail.
            </p>
            <div className="flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowResetConfirm(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="bg-crit hover:bg-crit text-white"
                onClick={() => {
                  resetConfig();
                  setShowResetConfirm(false);
                }}
              >
                Yes, Restore Defaults
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Sidebar Tab Selector + Content Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Tab Navigation */}
        <div className="lg:col-span-3 rounded-3xl bg-surface p-4 border border-line shadow-xs">
          <div className="mb-3 relative">
            <Search className="w-4 h-4 text-ink-3 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search settings..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-line bg-well focus:bg-surface focus:outline-none focus:border-accent transition-all dark:text-white"
            />
          </div>

          <div className="space-y-1">
            {filteredTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-start gap-3 p-3 rounded-2xl text-left transition-all ${
                    isActive
                      ? 'bg-accent text-on-accent shadow-xs'
                      : 'text-ink-2 hover:bg-well'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-[#B7DAD7]' : 'text-ink-3'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate leading-tight">
                      {tab.label}
                    </p>
                    <p
                      className={`text-[10px] truncate mt-0.5 ${
                        isActive ? 'text-on-accent/85' : 'text-ink-3'
                      }`}
                    >
                      {tab.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Config Stats Card */}
          <div className="mt-6 p-3.5 rounded-2xl bg-well border border-line">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-3">
              Live System Status
            </span>
            <div className="mt-2 space-y-1.5 text-xs text-ink-2">
              <div className="flex justify-between">
                <span>Active Depts:</span>
                <span className="font-bold text-accent-ink">
                  {config.departments?.filter((d) => d.status === 'Active')?.length || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Staff Categories:</span>
                <span className="font-bold text-accent-ink">
                  {config.employeeCategories?.filter((c) => c.active)?.length || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Custom Profile Fields:</span>
                <span className="font-bold text-accent-ink">
                  {config.customFields?.length || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Audit Logs:</span>
                <span className="font-bold text-ink-2">{auditLogs.length} entries</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Active Tab Content */}
        <div className="lg:col-span-9 space-y-6">
          {activeTab === 'profile' && <TabHospitalProfile config={config} onUpdate={updateHospitalInfo} />}
          {activeTab === 'departments' && (
            <TabDepartments
              departments={config.departments}
              onUpdate={updateDepartments}
              onAdd={addDepartment}
              onDelete={deleteDepartment}
            />
          )}
          {activeTab === 'categories' && (
            <TabCategories
              categories={config.employeeCategories}
              onUpdate={updateCategories}
              onAdd={addCategory}
              onDelete={deleteCategory}
            />
          )}
          {activeTab === 'designations' && (
            <TabDesignations
              designations={config.designations}
              categories={config.employeeCategories}
              departments={config.departments}
              onUpdate={updateDesignations}
            />
          )}
          {activeTab === 'custom-fields' && (
            <TabCustomFields
              fields={config.customFields}
              categories={config.employeeCategories}
              onUpdate={updateCustomFields}
              onAdd={addCustomField}
              onDelete={deleteCustomField}
            />
          )}
          {activeTab === 'dashboard' && (
            <TabDashboardBuilder
              dashboardConfig={config.dashboardConfig}
              onUpdate={updateDashboardConfig}
            />
          )}
          {activeTab === 'shifts' && (
            <TabShifts shifts={config.shifts} onUpdate={updateShifts} />
          )}
          {activeTab === 'attendance' && (
            <TabAttendancePolicy
              policy={config.attendancePolicy}
              onUpdate={updateAttendancePolicy}
            />
          )}
          {activeTab === 'leaves' && (
            <TabLeavePolicies
              policies={config.leavePolicies}
              onUpdate={updateLeavePolicies}
            />
          )}
          {activeTab === 'roles' && (
            <TabRolesPermissions
              rolesConfig={config.rolesPermissions}
              onUpdate={updateRolesPermissions}
            />
          )}
          {activeTab === 'workflows' && (
            <TabWorkflows
              workflows={config.workflows}
              onUpdate={updateWorkflows}
            />
          )}
          {activeTab === 'notifications' && (
            <TabNotifications
              rules={config.notificationRules}
              onUpdate={updateNotificationRules}
            />
          )}
          {activeTab === 'branding' && (
            <TabBranding
              branding={config.brandingTheme}
              hospitalInfo={config.hospitalInfo}
              onUpdate={updateBrandingTheme}
            />
          )}
          {activeTab === 'audit-backup' && (
            <TabAuditBackup
              auditLogs={auditLogs}
              onClearAudit={clearAuditLogs}
              onExport={exportConfig}
              onReset={() => setShowResetConfirm(true)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 1: HOSPITAL PROFILE & CONTACTS
========================================================================= */
function TabHospitalProfile({ config, onUpdate }) {
  const info = config.hospitalInfo || {};
  const [form, setForm] = useState({ ...info });
  const [logoPreview, setLogoPreview] = useState(info.logoUrl);

  const handleChange = (field, val) => {
    setForm((p) => ({ ...p, [field]: val }));
  };

  const handleAddressChange = (field, val) => {
    setForm((p) => ({
      ...p,
      address: { ...(p.address || {}), [field]: val },
    }));
  };

  const handleContactChange = (field, val) => {
    setForm((p) => ({
      ...p,
      contact: { ...(p.contact || {}), [field]: val },
    }));
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const url = event.target?.result;
      setLogoPreview(url);
      setForm((p) => ({ ...p, logoUrl: url }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    onUpdate(form);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Hospital Identity & Branding
            </h3>
            <p className="text-xs text-ink-2">
              Official hospital legal entity, registration certificates and contact information
            </p>
          </div>
          <Button type="submit" size="sm" variant="primary" className="bg-accent hover:bg-accent">
            <Save className="w-4 h-4 mr-1.5" />
            Save Profile Changes
          </Button>
        </div>

        {/* Logo and Hospital Name Banner */}
        <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-2xl bg-well border border-line mb-6">
          <div className="relative group">
            <div className="h-24 w-24 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-surface flex items-center justify-center">
              <img
                src={logoPreview || '/images/logo/kanakadurga-hospital.jpg'}
                alt="Hospital Logo"
                className="h-full w-full object-cover"
              />
            </div>
            <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-[10px] font-bold">
              <span>Change Logo</span>
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
          </div>

          <div className="flex-1 space-y-1 text-center sm:text-left">
            <h4 className="text-lg font-extrabold text-ink">
              {form.name}
            </h4>
            <p className="text-xs text-accent-ink font-semibold">
              {form.unitOf}
            </p>
            <p className="text-xs text-ink-2 italic">
              "{form.tagline}"
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1 justify-center sm:justify-start">
              {(form.accreditations || []).map((acc, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-well text-accent-ink border border-line"
                >
                  ✓ {acc}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Hospital Legal Name *
            </label>
            <input
              type="text"
              value={form.name || ''}
              onChange={(e) => handleChange('name', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Parent Entity / Unit Of *
            </label>
            <input
              type="text"
              value={form.unitOf || ''}
              onChange={(e) => handleChange('unitOf', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Hospital Tagline / Motto
            </label>
            <input
              type="text"
              value={form.tagline || ''}
              onChange={(e) => handleChange('tagline', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              State Hospital Registration / License No.
            </label>
            <input
              type="text"
              value={form.licenseNumber || ''}
              onChange={(e) => handleChange('licenseNumber', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Operating Hours Specification
            </label>
            <input
              type="text"
              value={form.operatingHours || ''}
              onChange={(e) => handleChange('operatingHours', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Time Zone
            </label>
            <input
              type="text"
              value={form.timezone || ''}
              onChange={(e) => handleChange('timezone', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {/* Contact & Helpline Info */}
        <div className="mt-6 pt-6 border-t border-line">
          <h4 className="text-xs font-bold text-ink-2 uppercase tracking-wider mb-4">
            Direct Helpline & Emergency Contacts
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                Main Reception Phone
              </label>
              <input
                type="text"
                value={form.contact?.phone || ''}
                onChange={(e) => handleContactChange('phone', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                24x7 Emergency Helpline
              </label>
              <input
                type="text"
                value={form.contact?.emergencyHelpline || ''}
                onChange={(e) => handleContactChange('emergencyHelpline', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 focus:outline-none font-bold text-crit-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                Ambulance Rapid Response
              </label>
              <input
                type="text"
                value={form.contact?.ambulanceHotline || ''}
                onChange={(e) => handleContactChange('ambulanceHotline', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                Official Administration Email
              </label>
              <input
                type="email"
                value={form.contact?.email || ''}
                onChange={(e) => handleContactChange('email', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                Appointments & Queries Email
              </label>
              <input
                type="email"
                value={form.contact?.appointmentsEmail || ''}
                onChange={(e) => handleContactChange('appointmentsEmail', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                Hospital Portal Website
              </label>
              <input
                type="text"
                value={form.contact?.website || ''}
                onChange={(e) => handleContactChange('website', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Physical Address */}
        <div className="mt-6 pt-6 border-t border-line">
          <h4 className="text-xs font-bold text-ink-2 uppercase tracking-wider mb-4">
            Hospital Physical Address & Location
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-2 mb-1">
                Street Address / Landmark
              </label>
              <input
                type="text"
                value={form.address?.street || ''}
                onChange={(e) => handleAddressChange('street', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                City
              </label>
              <input
                type="text"
                value={form.address?.city || ''}
                onChange={(e) => handleAddressChange('city', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">
                State & Pincode
              </label>
              <input
                type="text"
                value={`${form.address?.state || ''} - ${form.address?.pincode || ''}`}
                onChange={(e) => {
                  const parts = e.target.value.split('-');
                  handleAddressChange('state', parts[0]?.trim() || '');
                  if (parts[1]) handleAddressChange('pincode', parts[1]?.trim() || '');
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

/* =========================================================================
   TAB 2: DEPARTMENTS MANAGEMENT
========================================================================= */
function TabDepartments({ departments = [], onUpdate, onAdd, onDelete }) {
  const [editingDept, setEditingDept] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');

  const filtered = useMemo(() => {
    if (!filterQuery) return departments;
    const q = filterQuery.toLowerCase();
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.headOfDepartment?.toLowerCase().includes(q)
    );
  }, [departments, filterQuery]);

  const handleToggleStatus = (dept) => {
    const nextStatus = dept.status === 'Active' ? 'Inactive' : 'Active';
    const updated = departments.map((d) =>
      d.id === dept.id ? { ...d, status: nextStatus } : d
    );
    onUpdate(updated);
    toast.success(`Department "${dept.name}" marked as ${nextStatus}`);
  };

  const handleSaveEdit = (edited) => {
    const updated = departments.map((d) => (d.id === edited.id ? edited : d));
    onUpdate(updated);
    setEditingDept(null);
    toast.success(`Department "${edited.name}" updated`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Hospital Departments & Clinical Wings
            </h3>
            <p className="text-xs text-ink-2">
              Manage clinical facilities, assigned heads of department, bed capacities and telemetry
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Filter departments..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 focus:outline-none"
              />
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setShowAddModal(true)}
              className="bg-accent hover:bg-accent"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add Department
            </Button>
          </div>
        </div>

        {/* Departments Grid / List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((dept) => {
            const isActive = dept.status === 'Active';
            return (
              <div
                key={dept.id}
                className="rounded-2xl border border-line p-4 bg-well transition-all hover:border-accent hover:shadow-xs"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white font-bold text-xs shadow-xs"
                      style={{ backgroundColor: dept.color || '#14313A' }}
                    >
                      {dept.code}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-ink">
                        {dept.name}
                      </h4>
                      <p className="text-[11px] text-ink-2">
                        {dept.floor} • Ext: {dept.contactExt || 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleToggleStatus(dept)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-ok-soft text-ok-ink'
                          : 'bg-well-2 text-ink-2'
                      }`}
                    >
                      {dept.status}
                    </button>
                    <button
                      onClick={() => setEditingDept(dept)}
                      className="p-1 rounded-lg text-ink-3 hover:text-accent-ink hover:bg-surface"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(dept.id)}
                      className="p-1 rounded-lg text-ink-3 hover:text-crit-ink hover:bg-surface"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-ink-2 mt-3 line-clamp-2">
                  {dept.description}
                </p>

                <div className="mt-3 pt-3 border-t border-line flex items-center justify-between text-xs text-ink-2">
                  <span>
                    Head: <strong className="text-ink-2">{dept.headOfDepartment}</strong>
                  </span>
                  {dept.bedCapacity > 0 ? (
                    <span className="font-semibold text-ok-ink">
                      {dept.activeBeds}/{dept.bedCapacity} Beds
                    </span>
                  ) : (
                    <span className="text-ink-3">Day Facility</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Department Modal */}
      {showAddModal && (
        <DepartmentFormModal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          onSave={(newDept) => {
            onAdd({ ...newDept, id: `DEPT-${newDept.code || Date.now()}` });
            setShowAddModal(false);
          }}
        />
      )}

      {/* Edit Department Modal */}
      {editingDept && (
        <DepartmentFormModal
          isOpen={Boolean(editingDept)}
          initialData={editingDept}
          onClose={() => setEditingDept(null)}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
}

function DepartmentFormModal({ isOpen, onClose, onSave, initialData = null }) {
  const [form, setForm] = useState(
    initialData || {
      name: '',
      code: '',
      category: 'Clinical',
      headOfDepartment: '',
      status: 'Active',
      floor: '1st Floor',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#100',
      description: '',
      color: '#14313A',
    }
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name || !form.code) {
      toast.error('Please enter department name and code');
      return;
    }
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-lg rounded-3xl bg-surface p-6 shadow-2xl border border-line">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-line">
          <h3 className="text-sm font-bold text-ink">
            {initialData ? 'Edit Department' : 'Create New Hospital Department'}
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg text-ink-3 hover:text-ink-2">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Department Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Cardiology"
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Code (Acronym) *
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. CARD"
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Head of Department (HOD)
              </label>
              <input
                type="text"
                value={form.headOfDepartment}
                onChange={(e) => setForm({ ...form, headOfDepartment: e.target.value })}
                placeholder="Dr. / Mr. Name"
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Wing / Floor Location
              </label>
              <input
                type="text"
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
                placeholder="e.g. 2nd Floor, Wing A"
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Bed Capacity
              </label>
              <input
                type="number"
                min="0"
                value={form.bedCapacity}
                onChange={(e) => setForm({ ...form, bedCapacity: parseInt(e.target.value, 10) || 0 })}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Intercom Ext
              </label>
              <input
                type="text"
                value={form.contactExt}
                onChange={(e) => setForm({ ...form, contactExt: e.target.value })}
                placeholder="#101"
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Accent Color
              </label>
              <input
                type="color"
                value={form.color || '#14313A'}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="h-8 w-full rounded-xl border border-line p-0 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Description & Clinical Scope
            </label>
            <textarea
              rows="2"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Primary facilities, clinical scope, patient intake..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <Button size="sm" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" type="submit" variant="primary" className="bg-accent hover:bg-accent">
              Save Department
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 3: STAFF CATEGORIES MANAGEMENT
========================================================================= */
function TabCategories({ categories = [], onUpdate, onAdd, onDelete }) {
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatClinical, setNewCatClinical] = useState(false);

  const handleToggleActive = (catId) => {
    const updated = categories.map((c) =>
      c.id === catId ? { ...c, active: !c.active } : c
    );
    onUpdate(updated);
    toast.success('Category status updated');
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newCatName) return;
    const code = newCatCode.toUpperCase() || newCatName.slice(0, 3).toUpperCase();
    onAdd({
      id: `CAT-${code}`,
      name: newCatName,
      code,
      description: `Hospital ${newCatName} personnel`,
      active: true,
      color: '#4E686B',
      badgeBg: '#F0F4F4',
      isClinical: newCatClinical,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 1,
      allowedDesignations: [`${newCatName} In-Charge`, `Staff ${newCatName}`],
    });
    setNewCatName('');
    setNewCatCode('');
    setShowAddCat(false);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Hospital Employee Categories
            </h3>
            <p className="text-xs text-ink-2">
              Doctors, Nurses, Aayahs, Sweepers/Scavengers, Security, Lab, ICU, OT, Dhobi, etc.
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowAddCat(true)}
            className="bg-accent hover:bg-accent"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Staff Category
          </Button>
        </div>

        {/* Categories List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between p-3.5 rounded-2xl border border-line bg-well"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-xs text-white"
                  style={{ backgroundColor: cat.color || '#14313A' }}
                >
                  {cat.code}
                </div>
                <div className="truncate">
                  <p className="text-xs font-bold text-ink truncate">
                    {cat.name}
                  </p>
                  <p className="text-[10px] text-ink-3 flex items-center gap-1.5">
                    {cat.isClinical ? (
                      <span className="text-ok-ink font-semibold">Clinical Staff</span>
                    ) : (
                      <span>Non-Clinical</span>
                    )}
                    <span>• Lvl {cat.clearanceLevel || 1}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleActive(cat.id)}
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    cat.active
                      ? 'bg-ok-soft text-ok-ink'
                      : 'bg-well-2 text-ink-2'
                  }`}
                >
                  {cat.active ? 'Active' : 'Off'}
                </button>
                <button
                  onClick={() => onDelete(cat.id)}
                  className="text-ink-3 hover:text-crit-ink p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Category Modal */}
      {showAddCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl border border-line">
            <h3 className="text-sm font-bold text-ink mb-3">
              Add New Staff Category
            </h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Biomedical Engineers"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Short Code (3 Letters)
                </label>
                <input
                  type="text"
                  placeholder="e.g. BME"
                  value={newCatCode}
                  onChange={(e) => setNewCatCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="catClin"
                  checked={newCatClinical}
                  onChange={(e) => setNewCatClinical(e.target.checked)}
                  className="rounded text-accent-ink focus:ring-0"
                />
                <label htmlFor="catClin" className="text-xs text-ink-2">
                  Is this a clinical/patient-care category?
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                <Button size="sm" variant="outline" onClick={() => setShowAddCat(false)}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" variant="primary" className="bg-accent hover:bg-accent">
                  Create Category
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   TAB 4: DESIGNATIONS & SALARY BANDS
========================================================================= */
function TabDesignations({ designations = [], categories = [], departments = [], onUpdate }) {
  const [desList, setDesList] = useState(designations);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('DOC');
  const [newDept, setNewDept] = useState('Doctors');
  const [newMin, setNewMin] = useState(25000);
  const [newMax, setNewMax] = useState(40000);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTitle) return;
    const newItem = {
      id: `DES-${Date.now()}`,
      title: newTitle,
      categoryCode: newCat,
      department: newDept,
      level: 'Mid',
      baseSalaryMin: Number(newMin),
      baseSalaryMax: Number(newMax),
      active: true,
    };
    const updated = [...desList, newItem];
    setDesList(updated);
    onUpdate(updated);
    setShowAdd(false);
    setNewTitle('');
    toast.success(`Designation "${newTitle}" created`);
  };

  const handleDelete = (id) => {
    const updated = desList.filter((d) => d.id !== id);
    setDesList(updated);
    onUpdate(updated);
    toast.success('Designation removed');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Designation Master & Salary Bands
            </h3>
            <p className="text-xs text-ink-2">
              Configure job titles, department assignments, and pay compensation ranges
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowAdd(true)}
            className="bg-accent hover:bg-accent"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Designation
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3">Designation Title</th>
                <th className="p-3">Category Code</th>
                <th className="p-3">Department</th>
                <th className="p-3">Pay Scale Range</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {desList.map((item) => (
                <tr key={item.id} className="hover:bg-well">
                  <td className="p-3 font-bold text-ink">
                    {item.title}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full font-mono font-bold text-[10px] bg-well-2 text-ink-2">
                      {item.categoryCode}
                    </span>
                  </td>
                  <td className="p-3 text-ink-2">
                    {item.department}
                  </td>
                  <td className="p-3 font-semibold text-ok-ink">
                    ₹{item.baseSalaryMin?.toLocaleString()} – ₹{item.baseSalaryMax?.toLocaleString()}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-1 text-ink-3 hover:text-crit-ink"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl border border-line">
            <h3 className="text-sm font-bold text-ink mb-3">
              Add New Designation
            </h3>
            <form onSubmit={handleAdd} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Designation Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Pediatrician"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Category
                  </label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Department
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Min Base Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={newMin}
                    onChange={(e) => setNewMin(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Max Base Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={newMax}
                    onChange={(e) => setNewMax(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                <Button size="sm" variant="outline" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" variant="primary" className="bg-accent hover:bg-accent">
                  Create Designation
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   TAB 5: VISUAL CUSTOM FIELD BUILDER (12 Field Types)
========================================================================= */
const FIELD_TYPES = [
  { value: 'text', label: 'Single-line Text', icon: '🔤' },
  { value: 'number', label: 'Numeric Number', icon: '🔢' },
  { value: 'email', label: 'Email Address', icon: '📧' },
  { value: 'phone', label: 'Phone Number', icon: '📞' },
  { value: 'date', label: 'Date Picker', icon: '📅' },
  { value: 'dropdown', label: 'Dropdown Select', icon: '🔽' },
  { value: 'multiselect', label: 'Multi-Select', icon: '📑' },
  { value: 'checkbox', label: 'Boolean Checkbox', icon: '☑️' },
  { value: 'radio', label: 'Radio Button Group', icon: '🔘' },
  { value: 'file', label: 'Document / File Upload', icon: '📎' },
  { value: 'image', label: 'Photo / Image', icon: '🖼️' },
  { value: 'textarea', label: 'Multi-line Text Area', icon: '📝' },
];

function TabCustomFields({ fields = [], categories = [], onUpdate, onAdd, onDelete }) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedFieldForPreview, setSelectedFieldForPreview] = useState(fields[0] || null);

  const handleToggleActive = (fieldId) => {
    const updated = fields.map((f) =>
      f.id === fieldId ? { ...f, active: !f.active } : f
    );
    onUpdate(updated);
    toast.success('Field status updated');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <span>Visual Custom Field Builder</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-well text-accent-ink">
                12 Field Types Supported
              </span>
            </h3>
            <p className="text-xs text-ink-2">
              Add specialized attributes to employee profiles (e.g. Medical Council No., BLS expiry, Uniform size)
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowAddModal(true)}
            className="bg-accent hover:bg-accent"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Custom Field
          </Button>
        </div>

        {/* Two Column Layout: Fields List + Interactive Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Field Table / Cards */}
          <div className="lg:col-span-7 space-y-3">
            {fields.map((field) => {
              const isSelected = selectedFieldForPreview?.id === field.id;
              const typeMeta = FIELD_TYPES.find((t) => t.value === field.type) || FIELD_TYPES[0];

              return (
                <div
                  key={field.id}
                  onClick={() => setSelectedFieldForPreview(field)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-accent bg-well shadow-xs'
                      : 'border-line bg-well hover:border-line-2'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{typeMeta.icon}</span>
                      <div>
                        <h4 className="text-xs font-bold text-ink">
                          {field.label}
                        </h4>
                        <p className="text-[10px] text-ink-3 font-mono">
                          key: {field.key} • {typeMeta.label}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {field.mandatory && (
                        <span className="text-[10px] font-bold text-crit-ink bg-crit-soft px-2 py-0.5 rounded-full">
                          Required
                        </span>
                      )}
                      <button
                        onClick={() => handleToggleActive(field.id)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          field.active
                            ? 'bg-ok-soft text-ok-ink'
                            : 'bg-well-2 text-ink-2'
                        }`}
                      >
                        {field.active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        onClick={() => onDelete(field.id)}
                        className="text-ink-3 hover:text-crit-ink p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-2">
                    <span>Applies to:</span>
                    {(field.appliesToCategories || ['ALL']).map((cat, i) => (
                      <span
                        key={i}
                        className="px-1.5 py-0.5 rounded-md bg-surface border border-line font-semibold text-ink-2"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Live Preview Box */}
          <div className="lg:col-span-5 rounded-3xl bg-well p-5 border border-line sticky top-4">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-line">
              <span className="text-xs font-bold text-accent-ink flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                Live Form Input Preview
              </span>
              <span className="text-[10px] font-mono text-ink-3">Add/Edit Modal</span>
            </div>

            {selectedFieldForPreview ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-surface border border-line shadow-xs">
                  <label className="block text-xs font-bold text-ink mb-1">
                    {selectedFieldForPreview.label}{' '}
                    {selectedFieldForPreview.mandatory && <span className="text-crit-ink">*</span>}
                  </label>

                  {/* Render based on field type */}
                  {selectedFieldForPreview.type === 'text' && (
                    <input
                      type="text"
                      placeholder={selectedFieldForPreview.placeholder || 'Enter text...'}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    />
                  )}
                  {selectedFieldForPreview.type === 'number' && (
                    <input
                      type="number"
                      placeholder="0"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    />
                  )}
                  {selectedFieldForPreview.type === 'email' && (
                    <input
                      type="email"
                      placeholder="employee@kanakadurgahospital.com"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    />
                  )}
                  {selectedFieldForPreview.type === 'phone' && (
                    <input
                      type="tel"
                      placeholder="+91 98480 XXXXX"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    />
                  )}
                  {selectedFieldForPreview.type === 'date' && (
                    <input
                      type="date"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    />
                  )}
                  {selectedFieldForPreview.type === 'dropdown' && (
                    <select
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    >
                      {(selectedFieldForPreview.options || []).map((opt, i) => (
                        <option key={i}>{opt}</option>
                      ))}
                    </select>
                  )}
                  {selectedFieldForPreview.type === 'radio' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {(selectedFieldForPreview.options || ['Option 1', 'Option 2']).map((opt, i) => (
                        <label key={i} className="inline-flex items-center gap-1.5 text-xs text-ink-2">
                          <input type="radio" name="preview_radio" defaultChecked={i === 0} disabled />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {selectedFieldForPreview.type === 'checkbox' && (
                    <div className="flex items-center gap-2 pt-1">
                      <input type="checkbox" defaultChecked disabled className="rounded text-accent-ink" />
                      <span className="text-xs text-ink-2">
                        {selectedFieldForPreview.label} confirmation
                      </span>
                    </div>
                  )}
                  {selectedFieldForPreview.type === 'textarea' && (
                    <textarea
                      rows="3"
                      placeholder={selectedFieldForPreview.placeholder || 'Enter multi-line notes...'}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                      disabled
                    />
                  )}
                  {selectedFieldForPreview.type === 'file' && (
                    <div className="p-3 border-2 border-dashed border-line rounded-xl text-center text-xs text-ink-3">
                      Drag & Drop Document (PDF, JPEG, max 5MB)
                    </div>
                  )}
                  {selectedFieldForPreview.type === 'image' && (
                    <div className="p-3 border-2 border-dashed border-line rounded-xl text-center text-xs text-ink-3">
                      Upload Badge Photo or Certificate Scan
                    </div>
                  )}

                  {selectedFieldForPreview.helperText && (
                    <p className="mt-1.5 text-[11px] text-ink-3 italic">
                      ℹ️ {selectedFieldForPreview.helperText}
                    </p>
                  )}
                </div>

                <div className="text-[11px] text-ink-2 space-y-1 bg-surface p-3.5 rounded-xl border border-line">
                  <p><strong>Database Key:</strong> <code>{selectedFieldForPreview.key}</code></p>
                  <p><strong>Validation:</strong> {selectedFieldForPreview.mandatory ? 'Strict Mandatory' : 'Optional'}</p>
                  <p><strong>Target Visibility:</strong> {selectedFieldForPreview.appliesToCategories?.join(', ')}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-ink-3 text-center py-8">
                Select a field on the left to see live rendering
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Add Custom Field Modal */}
      {showAddModal && (
        <CustomFieldFormModal
          isOpen={showAddModal}
          categories={categories}
          onClose={() => setShowAddModal(false)}
          onSave={(newField) => {
            onAdd(newField);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

function CustomFieldFormModal({ isOpen, onClose, onSave, categories = [] }) {
  const [label, setLabel] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState('text');
  const [mandatory, setMandatory] = useState(false);
  const [targetCat, setTargetCat] = useState('ALL');
  const [optionsStr, setOptionsStr] = useState('');
  const [helperText, setHelperText] = useState('');
  const [placeholder, setPlaceholder] = useState('');

  const handleLabelChange = (val) => {
    setLabel(val);
    if (!key) {
      setKey(val.toLowerCase().replace(/[^a-zA-Z0-9]/g, ''));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label || !key) return;
    const opts = optionsStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave({
      id: `CF-${Date.now()}`,
      key,
      label,
      type,
      mandatory,
      appliesToCategories: targetCat === 'ALL' ? ['ALL'] : [targetCat],
      options: opts.length ? opts : undefined,
      helperText,
      placeholder,
      active: true,
      order: Date.now(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-lg rounded-3xl bg-surface p-6 shadow-2xl border border-line">
        <h3 className="text-sm font-bold text-ink mb-3">
          Create Custom Employee Profile Field
        </h3>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Field Label *
              </label>
              <input
                type="text"
                placeholder="e.g. Vaccination Status"
                value={label}
                onChange={(e) => handleLabelChange(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Database Key *
              </label>
              <input
                type="text"
                placeholder="e.g. vaccinationStatus"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Field Type (12 Options)
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.icon} {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Target Staff Category
              </label>
              <select
                value={targetCat}
                onChange={(e) => setTargetCat(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              >
                <option value="ALL">All Hospital Employees</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    Only {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(type === 'dropdown' || type === 'radio' || type === 'multiselect') && (
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Options (Comma-separated)
              </label>
              <input
                type="text"
                placeholder="Option 1, Option 2, Option 3"
                value={optionsStr}
                onChange={(e) => setOptionsStr(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Helper / Guidance Text
            </label>
            <input
              type="text"
              placeholder="e.g. Enter registered AP Medical Council number"
              value={helperText}
              onChange={(e) => setHelperText(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="fieldMandatory"
              checked={mandatory}
              onChange={(e) => setMandatory(e.target.checked)}
              className="rounded text-accent-ink"
            />
            <label htmlFor="fieldMandatory" className="text-xs text-ink-2 font-bold">
              Is this field mandatory during staff registration?
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <Button size="sm" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" type="submit" variant="primary" className="bg-accent hover:bg-accent">
              Add to Profile Form
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 6: DYNAMIC DASHBOARD BUILDER
========================================================================= */
function TabDashboardBuilder({ dashboardConfig, onUpdate }) {
  const [widgets, setWidgets] = useState(dashboardConfig?.widgets || []);
  const [activePreset, setActivePreset] = useState(dashboardConfig?.activePreset || 'Administrator');

  const handleToggleWidget = (id) => {
    const updated = widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    setWidgets(updated);
    onUpdate({ ...dashboardConfig, widgets: updated });
  };

  const handleMove = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= widgets.length) return;
    const clone = [...widgets];
    const [moved] = clone.splice(index, 1);
    clone.splice(targetIdx, 0, moved);
    setWidgets(clone);
    onUpdate({ ...dashboardConfig, widgets: clone });
  };

  const handleApplyPreset = (presetName) => {
    setActivePreset(presetName);
    const presetWidgetIds = dashboardConfig?.rolePresets?.[presetName] || [];
    const updated = widgets.map((w) => ({
      ...w,
      visible: presetWidgetIds.includes(w.id),
    }));
    setWidgets(updated);
    onUpdate({ ...dashboardConfig, activePreset: presetName, widgets: updated });
    toast.success(`Applied ${presetName} dashboard layout preset`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Dynamic Dashboard Layout & Widget Studio
            </h3>
            <p className="text-xs text-ink-2">
              Reorder widgets, toggle visibility, and apply role-specific dashboard views
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-ink-2">Preset:</span>
            {['Administrator', 'Doctor', 'Nurse', 'Security'].map((role) => (
              <button
                key={role}
                onClick={() => handleApplyPreset(role)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                  activePreset === role
                    ? 'bg-accent text-on-accent'
                    : 'bg-well-2 text-ink-2 hover:bg-well-2'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {widgets.map((widget, idx) => (
            <div
              key={widget.id}
              className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                widget.visible
                  ? 'border-line bg-well'
                  : 'border-dashed border-line bg-well opacity-60'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex flex-col gap-0.5">
                  <button
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="p-0.5 text-ink-3 hover:text-ink-2 disabled:opacity-20"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={idx === widgets.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="p-0.5 text-ink-3 hover:text-ink-2 disabled:opacity-20"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-ink flex items-center gap-2">
                    <span>{widget.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-well-2 text-ink-2 font-normal">
                      {widget.category}
                    </span>
                  </h4>
                  <p className="text-[11px] text-ink-2 mt-0.5">
                    {widget.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleToggleWidget(widget.id)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold ${
                    widget.visible
                      ? 'bg-ok-soft text-ok-ink'
                      : 'bg-well-2 text-ink-2'
                  }`}
                >
                  {widget.visible ? 'Visible' : 'Hidden'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 7: DYNAMIC SHIFT MASTERS
========================================================================= */
function TabShifts({ shifts = [], onUpdate }) {
  const [shiftList, setShiftList] = useState(shifts);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newShift, setNewShift] = useState({
    name: '',
    code: '',
    startTime: '08:00',
    endTime: '16:00',
    isOvernight: false,
    breakDurationMinutes: 45,
    gracePeriodMinutes: 15,
    color: '#14313A',
    description: '',
  });

  const handleToggle = (id) => {
    const updated = shiftList.map((s) => (s.id === id ? { ...s, active: !s.active } : s));
    setShiftList(updated);
    onUpdate(updated);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newShift.name) return;
    const item = {
      ...newShift,
      id: `S-${Date.now()}`,
      active: true,
      applicableCategories: ['ALL'],
    };
    const updated = [...shiftList, item];
    setShiftList(updated);
    onUpdate(updated);
    setShowAddModal(false);
    toast.success(`Shift "${newShift.name}" registered`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Shift Master & Timing Policies
            </h3>
            <p className="text-xs text-ink-2">
              Configure morning, evening, night emergency, and 12-hr ICU rotational shifts
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowAddModal(true)}
            className="bg-accent hover:bg-accent"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Shift Timing
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shiftList.map((shift) => (
            <div
              key={shift.id}
              className="p-4 rounded-2xl border border-line bg-well relative overflow-hidden"
            >
              <div
                className="absolute top-0 left-0 right-0 h-1.5"
                style={{ backgroundColor: shift.color || '#14313A' }}
              />
              <div className="flex items-start justify-between pt-1">
                <div>
                  <h4 className="text-sm font-bold text-ink flex items-center gap-2">
                    <span>{shift.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-well-2 text-ink-2">
                      {shift.code}
                    </span>
                  </h4>
                  <p className="text-xs font-semibold text-accent-ink mt-1">
                    ⏰ {shift.startTime} — {shift.endTime}{' '}
                    {shift.isOvernight && <span className="text-crit-ink font-bold">(Overnight +1 Day)</span>}
                  </p>
                </div>

                <button
                  onClick={() => handleToggle(shift.id)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    shift.active
                      ? 'bg-ok-soft text-ok-ink'
                      : 'bg-well-2 text-ink-2'
                  }`}
                >
                  {shift.active ? 'Active' : 'Off'}
                </button>
              </div>

              <p className="text-xs text-ink-2 mt-2">
                {shift.description}
              </p>

              <div className="mt-3 pt-3 border-t border-line text-[11px] text-ink-2 flex justify-between">
                <span>Break: {shift.breakDurationMinutes} mins</span>
                <span>Grace In: {shift.gracePeriodMinutes} mins</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl border border-line">
            <h3 className="text-sm font-bold text-ink mb-3">
              Add New Shift Schedule
            </h3>
            <form onSubmit={handleAdd} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Shift Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Afternoon OPD Shift"
                  value={newShift.name}
                  onChange={(e) => setNewShift({ ...newShift, name: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={newShift.startTime}
                    onChange={(e) => setNewShift({ ...newShift, startTime: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={newShift.endTime}
                    onChange={(e) => setNewShift({ ...newShift, endTime: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="shiftOvernight"
                  checked={newShift.isOvernight}
                  onChange={(e) => setNewShift({ ...newShift, isOvernight: e.target.checked })}
                  className="rounded text-accent-ink"
                />
                <label htmlFor="shiftOvernight" className="text-xs text-ink-2">
                  Crosses midnight (Next day shift)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                <Button size="sm" variant="outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" variant="primary" className="bg-accent hover:bg-accent">
                  Save Shift
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   TAB 8: ATTENDANCE & BIOMETRIC RECOGNITION POLICIES
========================================================================= */
function TabAttendancePolicy({ policy = {}, onUpdate }) {
  const [form, setForm] = useState({ ...policy });

  const handleChange = (field, val) => {
    setForm((p) => ({ ...p, [field]: val }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    onUpdate(form);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Biometric Face Attendance & Punch Rules
            </h3>
            <p className="text-xs text-ink-2">
              Configure facial recognition confidence thresholds, anti-duplicate cooldowns, and grace margins
            </p>
          </div>
          <Button type="submit" size="sm" variant="primary" className="bg-accent hover:bg-accent">
            <Save className="w-4 h-4 mr-1.5" />
            Save Attendance Rules
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Facial AI Confidence */}
          <div className="p-4 rounded-2xl bg-well border border-line space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-ink">
                Biometric Face Match Threshold
              </label>
              <span className="font-mono text-xs font-extrabold text-accent-ink">
                {form.biometricConfidenceThreshold}%
              </span>
            </div>
            <input
              type="range"
              min="70"
              max="98"
              value={form.biometricConfidenceThreshold || 85}
              onChange={(e) => handleChange('biometricConfidenceThreshold', Number(e.target.value))}
              className="w-full accent-[#14313A]"
            />
            <p className="text-[10px] text-ink-2">
              Scans with optical cosine match confidence below this number are flagged for supervisor verification.
            </p>
          </div>

          {/* Biometric Cooldown */}
          <div className="p-4 rounded-2xl bg-well border border-line space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-ink">
                Terminal Scan Cooldown (Anti-Duplicate)
              </label>
              <span className="font-mono text-xs font-extrabold text-accent-ink">
                {form.biometricCooldownSeconds}s ({Math.round(form.biometricCooldownSeconds / 60)} mins)
              </span>
            </div>
            <input
              type="range"
              min="30"
              max="600"
              step="30"
              value={form.biometricCooldownSeconds || 180}
              onChange={(e) => handleChange('biometricCooldownSeconds', Number(e.target.value))}
              className="w-full accent-[#14313A]"
            />
            <p className="text-[10px] text-ink-2">
              Prevents duplicate punches if an employee lingers near the reception kiosk camera.
            </p>
          </div>

          {/* Grace Minutes */}
          <div className="p-4 rounded-2xl bg-well border border-line space-y-2">
            <label className="text-xs font-bold text-ink block">
              In-Punch Grace Period (Minutes)
            </label>
            <input
              type="number"
              min="0"
              max="60"
              value={form.graceMinutesIn || 15}
              onChange={(e) => handleChange('graceMinutesIn', Number(e.target.value))}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
            />
            <p className="text-[10px] text-ink-2">
              Punches within this window after shift start will not trigger late marks.
            </p>
          </div>

          {/* Half Day Threshold */}
          <div className="p-4 rounded-2xl bg-well border border-line space-y-2">
            <label className="text-xs font-bold text-ink block">
              Half-Day Minimum Work Hours
            </label>
            <input
              type="number"
              step="0.5"
              min="2"
              max="6"
              value={form.halfDayThresholdHours || 4.5}
              onChange={(e) => handleChange('halfDayThresholdHours', Number(e.target.value))}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
            />
            <p className="text-[10px] text-ink-2">
              Working less than this duration counts as an absence for payroll calculations.
            </p>
          </div>
        </div>

        {/* Toggles */}
        <div className="mt-6 pt-6 border-t border-line space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.enableAudioChime}
              onChange={(e) => handleChange('enableAudioChime', e.target.checked)}
              className="rounded text-accent-ink"
            />
            <span className="text-xs text-ink">
              Play positive confirmation audio chime on successful face verification
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireSupervisorApprovalForCorrection}
              onChange={(e) => handleChange('requireSupervisorApprovalForCorrection', e.target.checked)}
              className="rounded text-accent-ink"
            />
            <span className="text-xs text-ink">
              Require Department Head (HOD) approval for any manual punch correction
            </span>
          </label>
        </div>
      </div>
    </form>
  );
}

/* =========================================================================
   TAB 9: LEAVE POLICIES
========================================================================= */
function TabLeavePolicies({ policies = [], onUpdate }) {
  const [list, setList] = useState(policies);

  const handleQuotaChange = (id, newQuota) => {
    const updated = list.map((p) =>
      p.id === id ? { ...p, annualQuota: Number(newQuota) } : p
    );
    setList(updated);
    onUpdate(updated);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="pb-4 mb-4 border-b border-line">
          <h3 className="text-base font-bold text-ink">
            Hospital Leave Quotas & Entitlements
          </h3>
          <p className="text-xs text-ink-2">
            Define yearly day allowances, carry-forward rules, and certification criteria
          </p>
        </div>

        <div className="space-y-3">
          {list.map((policy) => (
            <div
              key={policy.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border border-line bg-well gap-3"
            >
              <div>
                <h4 className="text-xs font-bold text-ink flex items-center gap-2">
                  <span>{policy.name}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-well-2 text-ink-2">
                    {policy.code}
                  </span>
                  {policy.isPaid && (
                    <span className="text-[10px] text-ok-ink bg-ok-soft px-2 py-0.5 rounded-full">
                      Paid
                    </span>
                  )}
                </h4>
                <p className="text-[11px] text-ink-2 mt-0.5">
                  {policy.description} • Requires {policy.minDaysInAdvance} days notice
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-ink-2">
                  Annual Days:
                </span>
                <input
                  type="number"
                  min="0"
                  max="365"
                  value={policy.annualQuota}
                  onChange={(e) => handleQuotaChange(policy.id, e.target.value)}
                  className="w-20 px-2.5 py-1 text-xs text-center font-bold rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 10: ROLES & RBAC PERMISSIONS MATRIX
========================================================================= */
function TabRolesPermissions({ rolesConfig = {}, onUpdate }) {
  const roles = rolesConfig.roles || [];
  const modules = rolesConfig.modules || [];
  const [selectedRole, setSelectedRole] = useState(roles[0]?.id || 'ROLE-SUPER-ADMIN');
  const [perms, setPerms] = useState(rolesConfig.permissions || {});

  const currentRolePerms = perms[selectedRole] || {};

  const handleToggleAction = (moduleId, action) => {
    // Protect Super Admin from losing rights
    if (selectedRole === 'ROLE-SUPER-ADMIN') {
      toast.error('Super Administrator permissions are immutable for system security');
      return;
    }

    const currentModuleActions = currentRolePerms[moduleId] || [];
    let updatedModuleActions;
    if (currentModuleActions.includes(action)) {
      updatedModuleActions = currentModuleActions.filter((a) => a !== action);
    } else {
      updatedModuleActions = [...currentModuleActions, action];
    }

    const updatedRolePerms = {
      ...perms,
      [selectedRole]: {
        ...currentRolePerms,
        [moduleId]: updatedModuleActions,
      },
    };

    setPerms(updatedRolePerms);
    onUpdate({ ...rolesConfig, permissions: updatedRolePerms });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="pb-4 mb-4 border-b border-line">
          <h3 className="text-base font-bold text-ink">
            Role-Based Access Control (RBAC) & Clearances
          </h3>
          <p className="text-xs text-ink-2">
            Granular View, Create, Edit, Delete, Approve and Export privileges across hospital modules
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {roles.map((role) => (
            <button
              key={role.id}
              onClick={() => setSelectedRole(role.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedRole === role.id
                  ? 'bg-accent text-on-accent shadow-xs'
                  : 'bg-well-2 text-ink-2 hover:bg-well-2'
              }`}
            >
              {role.name} (Lvl {role.clearanceLevel})
            </button>
          ))}
        </div>

        {/* Permissions Table for Selected Role */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3">Hospital Module</th>
                <th className="p-3 text-center">View</th>
                <th className="p-3 text-center">Create</th>
                <th className="p-3 text-center">Edit</th>
                <th className="p-3 text-center">Delete</th>
                <th className="p-3 text-center">Approve</th>
                <th className="p-3 text-center">Export</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {modules.map((mod) => {
                const granted = currentRolePerms[mod.id] || [];
                return (
                  <tr key={mod.id} className="hover:bg-well">
                    <td className="p-3 font-bold text-ink">
                      {mod.name}
                    </td>
                    {['view', 'create', 'edit', 'delete', 'approve', 'export'].map((act) => (
                      <td key={act} className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={granted.includes(act)}
                          onChange={() => handleToggleAction(mod.id, act)}
                          disabled={selectedRole === 'ROLE-SUPER-ADMIN'}
                          className="rounded text-accent-ink focus:ring-0 cursor-pointer disabled:opacity-60"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 11: WORKFLOW BUILDER
========================================================================= */
function TabWorkflows({ workflows = [], onUpdate }) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="pb-4 mb-4 border-b border-line">
          <h3 className="text-base font-bold text-ink">
            Hospital Approval Workflow Engine
          </h3>
          <p className="text-xs text-ink-2">
            Multi-stage approval routings for employee leaves, missed-punch disputes and credentialing
          </p>
        </div>

        <div className="space-y-5">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="p-5 rounded-2xl border border-line bg-well"
            >
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold text-ink flex items-center gap-2">
                  <span>{wf.name}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-well text-accent-ink">
                    {wf.module}
                  </span>
                </h4>
                <Badge variant="success">Active Pipeline</Badge>
              </div>

              <div className="space-y-2 mt-3">
                {(wf.stages || []).map((stage, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-surface border border-line text-xs"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent font-bold text-[10px]">
                      {stage.stageNumber}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-ink">
                        {stage.name}
                      </p>
                      <p className="text-[10px] text-ink-3">
                        Approver: <strong>{stage.approverRole}</strong> • SLA Timeout: {stage.timeoutHours || 24} hrs
                      </p>
                    </div>
                    {stage.autoEscalate && (
                      <span className="text-[10px] text-warn-ink bg-warn-soft px-2 py-0.5 rounded-full font-bold">
                        Auto-escalate
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 12: NOTIFICATION RULES
========================================================================= */
function TabNotifications({ rules = [], onUpdate }) {
  const [ruleList, setRuleList] = useState(rules);

  const handleToggle = (id) => {
    const updated = ruleList.map((r) => (r.id === id ? { ...r, active: !r.active } : r));
    setRuleList(updated);
    onUpdate(updated);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="pb-4 mb-4 border-b border-line">
          <h3 className="text-base font-bold text-ink">
            Operational Notification Rules & Alerts
          </h3>
          <p className="text-xs text-ink-2">
            Define triggers for late attendance, biometric verification failures, and critical ward staffing shortages
          </p>
        </div>

        <div className="space-y-3">
          {ruleList.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border border-line bg-well gap-3"
            >
              <div>
                <h4 className="text-xs font-bold text-ink flex items-center gap-2">
                  <span>{rule.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      rule.severity === 'critical'
                        ? 'bg-crit-soft text-crit-ink'
                        : rule.severity === 'warning'
                        ? 'bg-warn-soft text-warn-ink'
                        : 'bg-info-soft text-info-ink'
                    }`}
                  >
                    {rule.severity}
                  </span>
                </h4>
                <p className="text-[11px] text-ink-2 mt-0.5">
                  Trigger: {rule.trigger}
                </p>
                <div className="flex items-center gap-2 mt-1.5 text-[10px] text-ink-3">
                  <span>Channels:</span>
                  {Object.entries(rule.channels || {})
                    .filter(([_, v]) => v)
                    .map(([k]) => (
                      <span key={k} className="px-1.5 py-0.5 rounded bg-well-2 text-ink-2 font-semibold uppercase">
                        {k}
                      </span>
                    ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleToggle(rule.id)}
                className={`text-xs font-bold px-3 py-1 rounded-xl ${
                  rule.active
                    ? 'bg-ok-soft text-ok-ink'
                    : 'bg-well-2 text-ink-2'
                }`}
              >
                {rule.active ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 13: UI & THEME PALETTE
========================================================================= */
function TabBranding({ branding = {}, hospitalInfo = {}, onUpdate }) {
  const [theme, setTheme] = useState({ ...branding });

  const handleChange = (field, val) => {
    setTheme((p) => ({ ...p, [field]: val }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    onUpdate(theme);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              UI Appearance & Healthcare Theme Palette
            </h3>
            <p className="text-xs text-ink-2">
              Customize primary deep teal, soft accents, and system date/time formatting
            </p>
          </div>
          <Button type="submit" size="sm" variant="primary" className="bg-accent hover:bg-accent">
            <Save className="w-4 h-4 mr-1.5" />
            Apply Theme Palette
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Primary Brand Color (Deep Teal)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={theme.primaryColor || '#14313A'}
                  onChange={(e) => handleChange('primaryColor', e.target.value)}
                  className="h-10 w-16 rounded-xl border border-line cursor-pointer"
                />
                <input
                  type="text"
                  value={theme.primaryColor || '#14313A'}
                  onChange={(e) => handleChange('primaryColor', e.target.value)}
                  className="w-32 px-3 py-2 text-xs font-mono rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Soft Teal Accent Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={theme.softTeal || '#B7DAD7'}
                  onChange={(e) => handleChange('softTeal', e.target.value)}
                  className="h-10 w-16 rounded-xl border border-line cursor-pointer"
                />
                <input
                  type="text"
                  value={theme.softTeal || '#B7DAD7'}
                  onChange={(e) => handleChange('softTeal', e.target.value)}
                  className="w-32 px-3 py-2 text-xs font-mono rounded-xl border border-line dark:bg-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Date Format
              </label>
              <select
                value={theme.dateFormat || 'DD/MM/YYYY'}
                onChange={(e) => handleChange('dateFormat', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-line dark:bg-gray-900 dark:text-white"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (Indian Standard)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
              </select>
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="rounded-2xl p-5 border border-line space-y-3 bg-well">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-3">
              Live Theme Preview
            </span>
            <div
              className="p-4 rounded-xl text-white shadow-md flex items-center justify-between"
              style={{ backgroundColor: theme.primaryColor || '#14313A' }}
            >
              <div>
                <p className="text-xs font-extrabold">{hospitalInfo.name || 'Kanaka Durga Hospital'}</p>
                <p className="text-[10px] opacity-80">{hospitalInfo.unitOf}</p>
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: theme.softTeal || '#B7DAD7', color: '#14313A' }}
              >
                Accent Pill
              </span>
            </div>
            <p className="text-xs text-ink-2">
              Changes apply instantly across all navigation sidebars, action buttons and dashboard cards.
            </p>
          </div>
        </div>
      </div>
    </form>
  );
}

/* =========================================================================
   TAB 14: AUDIT TRAIL LOGS & BACKUP
========================================================================= */
function TabAuditBackup({ auditLogs = [], onClearAudit, onExport, onReset }) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-surface p-6 border border-line shadow-xs">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">
              Configuration Change Audit Trail
            </h3>
            <p className="text-xs text-ink-2">
              Complete chronological ledger of who modified what settings and when
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={onClearAudit}>
            Clear Audit Log
          </Button>
        </div>

        {auditLogs.length === 0 ? (
          <div className="text-center py-12 text-xs text-ink-3">
            No configuration audit logs recorded yet. Changes will appear here.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-2xl bg-well border border-line text-xs flex items-center justify-between"
              >
                <div>
                  <p className="font-bold text-ink">
                    {log.summary}
                  </p>
                  <p className="text-[10px] text-ink-3 mt-0.5">
                    User: <strong className="text-ink-2">{log.user}</strong> • Action: {log.action}
                  </p>
                </div>
                <span className="font-mono text-[10px] text-ink-3">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
