import { useState } from 'react';
import { X, Save, ShieldCheck, CheckCircle2, User, Phone, Briefcase, Calendar, FileText, Stethoscope, Sliders } from 'lucide-react';
import { departments as staticDepts, shifts as staticShifts, STAFF_CATEGORIES } from '../../data/employees';
import ProfilePhotoUpload from './ProfilePhotoUpload';
import { saveEmployee } from '../../services/employeeService';
import { useHospitalConfig } from '../../context/HospitalConfigContext';
import toast from 'react-hot-toast';

export default function AddEditEmployeeModal({
  isOpen,
  onClose,
  employeeToEdit = null,
  onSaved,
  defaultCategory = 'Doctors',
}) {
  if (!isOpen) return null;

  const { config } = useHospitalConfig();
  const isEditing = Boolean(employeeToEdit?.id);

  const availableCategories = config?.employeeCategories?.filter((c) => c.active)?.map((c) => c.name) ||
    STAFF_CATEGORIES.filter((c) => c !== 'All Categories');
  const availableDepartments = config?.departments?.filter((d) => d.status === 'Active') || staticDepts;
  const availableShifts = config?.shifts?.filter((s) => s.active) || staticShifts;

  const [form, setForm] = useState({
    id: employeeToEdit?.id || `KD-EMP-${String(Math.floor(4000 + Math.random() * 5900))}`,
    name: employeeToEdit?.name || (defaultCategory === 'Doctors' ? 'Dr. ' : ''),
    gender: employeeToEdit?.gender || 'Male',
    dateOfBirth: employeeToEdit?.dateOfBirth || '15 Aug 1988',
    about: employeeToEdit?.about || '',
    phone: employeeToEdit?.phone || '',
    email: employeeToEdit?.email || '',
    address: employeeToEdit?.address || 'Vijayawada, Andhra Pradesh',
    emergencyContact: employeeToEdit?.emergencyContact || '',
    category: employeeToEdit?.category || defaultCategory,
    department: employeeToEdit?.department || (defaultCategory === 'Doctors' ? 'Doctors' : 'Nursing'),
    designation: employeeToEdit?.designation || (defaultCategory === 'Doctors' ? 'Consultant Specialist' : 'Staff Nurse'),
    specialization: employeeToEdit?.specialization || 'Clinical Healthcare & Safety',
    qualifications: employeeToEdit?.qualifications || (defaultCategory === 'Doctors' ? 'MBBS, MD' : 'B.Sc. Nursing'),
    experience: employeeToEdit?.experience || '5 years',
    employmentType: employeeToEdit?.employmentType || 'Permanent',
    joiningDate: employeeToEdit?.joiningDate || new Date().toISOString().slice(0, 10),
    basic: employeeToEdit?.basic || 45000,
    reportingManager: employeeToEdit?.reportingManager || 'Dr. K. B. Chowdary',
    medicalLicense: employeeToEdit?.medicalLicense || '',
    roomNumber: employeeToEdit?.roomNumber || 'Room 102',
    shift: employeeToEdit?.shift || 'Morning',
    shiftTime: employeeToEdit?.shiftTime || '07:00 AM - 02:00 PM',
    workingDays: employeeToEdit?.workingDays || 'Mon, Tue, Wed, Thu, Fri, Sat',
    opdSchedule: employeeToEdit?.opdSchedule || 'Mon-Sat: 09:00 AM - 01:00 PM',
    status: employeeToEdit?.status || 'Active',
    availabilityStatus: employeeToEdit?.availabilityStatus || 'Available',
    photo: employeeToEdit?.photo || '',
    customFieldValues: employeeToEdit?.customFieldValues || {},
  });

  const [activeSection, setActiveSection] = useState('all');
  const [saving, setSaving] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCustomFieldChange = (key, value) => {
    setForm((prev) => ({
      ...prev,
      customFieldValues: {
        ...(prev.customFieldValues || {}),
        [key]: value,
      },
    }));
  };

  // Get active custom fields that apply to this employee's category
  const activeCustomFields = (config?.customFields || []).filter(
    (f) =>
      f.active &&
      (f.appliesToCategories?.includes('ALL') ||
        f.appliesToCategories?.includes(form.category))
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name || !form.phone || !form.designation) {
      toast.error('Please fill required fields (Full Name, Phone, Designation)');
      return;
    }

    // Validate mandatory custom fields
    for (const cf of activeCustomFields) {
      if (cf.mandatory && !form.customFieldValues?.[cf.key]) {
        toast.error(`Please provide required field: ${cf.label}`);
        return;
      }
    }

    setSaving(true);
    try {
      const updatedList = saveEmployee(form);
      toast.success(
        isEditing
          ? `Updated profile for ${form.name}`
          : `Enrolled ${form.name} into Kanaka Durga Hospital roster!`
      );
      if (onSaved) onSaved(form, updatedList);
      onClose();
    } catch (err) {
      toast.error('Failed to save employee profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in">
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-surface rounded-3xl border border-line shadow-2xl animate-in zoom-in-95 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Medlink Header Banner */}
        <div className="sticky top-0 z-20 flex items-center justify-between p-5 sm:p-6 bg-well border-b border-line">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-well border border-line text-accent-ink shadow-xs">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-ink">
                {isEditing ? `Edit Staff Profile · ${form.name}` : `Add New Hospital Staff / Doctor`}
              </h3>
              <p className="text-xs text-ink-2">
                Kanaka Durga Hospital • Workforce Management & Credentials
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-ink-2 hover:text-ink hover:bg-well-2 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Top Row: Photo Upload + Basic Identity Card */}
          <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 p-5 rounded-2xl bg-well border border-line">
            {/* Photo Uploader */}
            <div className="flex flex-col items-center justify-center">
              <span className="text-xs font-bold text-ink mb-2">Staff Photograph *</span>
              <ProfilePhotoUpload
                currentPhoto={form.photo}
                employeeName={form.name}
                onPhotoChange={(newPhoto) => handleChange('photo', newPhoto)}
                shape="portrait"
              />
            </div>

            {/* Core Identifiers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  placeholder="e.g. Dr. Ramesh Babu / Lakshmi Devi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Staff ID / Employee Code
                </label>
                <input
                  type="text"
                  disabled
                  value={form.id}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-well-2 font-mono text-xs font-bold text-accent-ink outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Gender
                </label>
                <div className="flex items-center gap-4 mt-2">
                  {['Male', 'Female', 'Other'].map((g) => (
                    <label key={g} className="flex items-center gap-1.5 text-xs text-ink font-semibold cursor-pointer">
                      <input
                        type="radio"
                        name="gender"
                        value={g}
                        checked={form.gender === g}
                        onChange={(e) => handleChange('gender', e.target.value)}
                        className="text-accent-ink focus:ring-accent"
                      />
                      {g}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Date of Birth
                </label>
                <input
                  type="text"
                  value={form.dateOfBirth}
                  onChange={(e) => handleChange('dateOfBirth', e.target.value)}
                  placeholder="e.g. 14 Oct 1984"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Employment Status
                </label>
                <select
                  value={form.availabilityStatus}
                  onChange={(e) => handleChange('availabilityStatus', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none"
                >
                  <option value="Available">Available (On Duty)</option>
                  <option value="On Duty">On Duty (In Wards)</option>
                  <option value="In Surgery">In Surgery / OT</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink mb-1.5">
                  Professional Bio / About
                </label>
                <textarea
                  rows={2}
                  value={form.about}
                  onChange={(e) => handleChange('about', e.target.value)}
                  placeholder="Brief clinical background, specialties, and experience summary..."
                  className="w-full px-3.5 py-2 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Contact Information */}
          <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-line">
              <Phone className="w-4 h-4 text-accent-ink" />
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
                Contact & Residential Details
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Contact Phone Number *
                </label>
                <input
                  type="text"
                  required
                  value={form.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  placeholder="+91 98480 12345"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Official Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder="name@kduracare.in"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Residential Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => handleChange('address', e.target.value)}
                  placeholder="Plot 42, Moghalrajpuram, Vijayawada"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Emergency Contact (Next of Kin)
                </label>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) => handleChange('emergencyContact', e.target.value)}
                  placeholder="+91 98480 54321 (Spouse / Guardian)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Professional & Hospital Placement */}
          <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-line">
              <Briefcase className="w-4 h-4 text-accent-ink" />
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
                Hospital Department, Category & Role
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Staff Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    handleChange('category', cat);
                    if (cat === 'Doctors') handleChange('department', 'Doctors');
                    else if (cat === 'Nurses') handleChange('department', 'Nursing');
                    else if (cat === 'Aayah' || cat === 'Scavengers & Sweepers') handleChange('department', 'Housekeeping');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none"
                >
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Assigned Department *
                </label>
                <select
                  value={form.department}
                  onChange={(e) => handleChange('department', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none"
                >
                  {availableDepartments.map((d) => (
                    <option key={d.id} value={d.name}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Designation / Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.designation}
                  onChange={(e) => handleChange('designation', e.target.value)}
                  placeholder="e.g. Senior Consultant / Staff Nurse / Aayah"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Clinical Specialization
                </label>
                <input
                  type="text"
                  value={form.specialization}
                  onChange={(e) => handleChange('specialization', e.target.value)}
                  placeholder="e.g. Cardiology, Critical Care, Sanitation"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Qualifications & Degrees
                </label>
                <input
                  type="text"
                  value={form.qualifications}
                  onChange={(e) => handleChange('qualifications', e.target.value)}
                  placeholder="e.g. MBBS, MD, DM / B.Sc Nursing"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Total Experience
                </label>
                <input
                  type="text"
                  value={form.experience}
                  onChange={(e) => handleChange('experience', e.target.value)}
                  placeholder="e.g. 12 years"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Work Type
                </label>
                <select
                  value={form.employmentType}
                  onChange={(e) => handleChange('employmentType', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none"
                >
                  <option value="Permanent">Permanent (Full Time)</option>
                  <option value="Contract">Contractual</option>
                  <option value="Probation">Probation Period</option>
                  <option value="Consultant">Visiting Consultant</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Joining Date
                </label>
                <input
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => handleChange('joiningDate', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Monthly Basic Salary (₹)
                </label>
                <input
                  type="number"
                  value={form.basic}
                  onChange={(e) => handleChange('basic', Number(e.target.value))}
                  placeholder="45000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-mono text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Medical License / Registration No.
                </label>
                <input
                  type="text"
                  value={form.medicalLicense}
                  onChange={(e) => handleChange('medicalLicense', e.target.value)}
                  placeholder="e.g. APMC/REG/2014/4891"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-mono text-accent-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Assigned Room / Station
                </label>
                <input
                  type="text"
                  value={form.roomNumber}
                  onChange={(e) => handleChange('roomNumber', e.target.value)}
                  placeholder="e.g. Room 104 / ICU Pod 2 / Main Gate"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Reporting Supervisor
                </label>
                <input
                  type="text"
                  value={form.reportingManager}
                  onChange={(e) => handleChange('reportingManager', e.target.value)}
                  placeholder="e.g. Dr. K. B. Chowdary"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Shift & Duty Schedule */}
          <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-line">
              <Calendar className="w-4 h-4 text-accent-ink" />
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
                Shift Assignment & Working Schedule
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Assigned Shift
                </label>
                <select
                  value={form.shift}
                  onChange={(e) => {
                    const sName = e.target.value;
                    const found = availableShifts.find((s) => s.name === sName);
                    handleChange('shift', sName);
                    if (found) handleChange('shiftTime', found.timeString || `${found.startTime} - ${found.endTime}`);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none"
                >
                  {availableShifts.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name} ({s.timeString || `${s.startTime} - ${s.endTime}`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  Shift Timings
                </label>
                <input
                  type="text"
                  value={form.shiftTime}
                  onChange={(e) => handleChange('shiftTime', e.target.value)}
                  placeholder="07:00 AM - 02:00 PM"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  OPD / Consultation Hours (Doctors)
                </label>
                <input
                  type="text"
                  value={form.opdSchedule}
                  onChange={(e) => handleChange('opdSchedule', e.target.value)}
                  placeholder="Mon-Sat: 10:00 AM - 01:00 PM"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Dynamic Hospital Specification Fields */}
          {activeCustomFields.length > 0 && (
            <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-line">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-accent-ink" />
                  <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
                    Hospital Custom Profile Attributes ({activeCustomFields.length})
                  </h4>
                </div>
                <span className="text-[10px] text-ink-2 font-mono">
                  Category: {form.category}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {activeCustomFields.map((field) => {
                  const currentValue =
                    form.customFieldValues?.[field.key] !== undefined
                      ? form.customFieldValues[field.key]
                      : field.defaultValue ?? '';

                  return (
                    <div
                      key={field.id}
                      className={field.type === 'textarea' ? 'sm:col-span-2' : ''}
                    >
                      <label className="block text-xs font-bold text-ink mb-1">
                        {field.label}{' '}
                        {field.mandatory && <span className="text-crit-ink">*</span>}
                      </label>

                      {/* Text / Email / Phone */}
                      {(field.type === 'text' ||
                        field.type === 'email' ||
                        field.type === 'phone') && (
                        <input
                          type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : 'text'}
                          value={currentValue}
                          onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                          placeholder={field.placeholder || `Enter ${field.label}`}
                          required={field.mandatory}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                        />
                      )}

                      {/* Number */}
                      {field.type === 'number' && (
                        <input
                          type="number"
                          value={currentValue}
                          onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                          placeholder={field.placeholder || '0'}
                          required={field.mandatory}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                        />
                      )}

                      {/* Date */}
                      {field.type === 'date' && (
                        <input
                          type="date"
                          value={currentValue}
                          onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                          required={field.mandatory}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                        />
                      )}

                      {/* Dropdown */}
                      {field.type === 'dropdown' && (
                        <select
                          value={currentValue}
                          onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                          required={field.mandatory}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-semibold text-ink focus:border-accent outline-none"
                        >
                          <option value="">{field.placeholder || 'Select...'}</option>
                          {(field.options || []).map((opt, i) => (
                            <option key={i} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}

                      {/* Radio */}
                      {field.type === 'radio' && (
                        <div className="flex flex-wrap gap-3 pt-1">
                          {(field.options || ['Yes', 'No']).map((opt, i) => (
                            <label
                              key={i}
                              className="inline-flex items-center gap-1.5 text-xs text-ink-2 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name={`custom_${field.key}`}
                                value={opt}
                                checked={currentValue === opt}
                                onChange={() => handleCustomFieldChange(field.key, opt)}
                                className="text-accent-ink"
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {/* Checkbox */}
                      {field.type === 'checkbox' && (
                        <label className="flex items-center gap-2 pt-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(currentValue)}
                            onChange={(e) => handleCustomFieldChange(field.key, e.target.checked)}
                            className="rounded text-accent-ink"
                          />
                          <span className="text-xs text-ink-2">
                            {field.helperText || `Confirm ${field.label}`}
                          </span>
                        </label>
                      )}

                      {/* Textarea */}
                      {field.type === 'textarea' && (
                        <textarea
                          rows="2"
                          value={currentValue}
                          onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                          placeholder={field.placeholder || 'Enter details...'}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                        />
                      )}

                      {/* File / Image */}
                      {(field.type === 'file' || field.type === 'image') && (
                        <input
                          type="text"
                          value={currentValue}
                          onChange={(e) => handleCustomFieldChange(field.key, e.target.value)}
                          placeholder="Document link or attachment identifier..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs text-ink focus:border-accent outline-none"
                        />
                      )}

                      {field.helperText && field.type !== 'checkbox' && (
                        <p className="text-[10px] text-ink-3 mt-1 italic">
                          ℹ️ {field.helperText}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="sticky bottom-0 z-10 flex items-center justify-between pt-4 pb-2 border-t border-line bg-surface">
            <span className="text-[11px] text-ink-2">
              * Required fields. All profile modifications sync instantly across K-DuraCare.
            </span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-2 hover:text-ink border border-line hover:bg-well transition-colors"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-accent text-on-accent text-xs font-bold shadow-sm hover:bg-accent transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4 text-accent-ink" />
                {saving ? 'Saving Profile...' : isEditing ? 'Update Employee Profile' : 'Save & Enroll Staff'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
