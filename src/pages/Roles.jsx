import { useState } from 'react';
import { Shield, Users, Check, X, Search, Sparkles, Award, UserCheck, ChevronRight } from 'lucide-react';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import { useAuth } from '../context/AuthContext';

const ROLES_DATA = [
  {
    id: 'ROLE-DOC',
    title: 'Doctors & Consultants',
    category: 'Medical',
    headcount: 24,
    onDuty: 14,
    color: '#14313A',
    badgeColor: 'soft-teal',
    salaryBand: '₹55,000 – ₹1,80,000 / mo',
    shifts: ['Morning (A)', 'Evening (B)', 'On-Call'],
    description: 'Senior Consultants, Resident Medical Officers (RMO), and Visiting Specialists.',
    permissions: {
      patientRecords: true,
      dutyRoster: false,
      leaveApprove: true,
      cctvAccess: false,
      payrollAccess: false,
      biometricBypass: true,
    },
    designations: ['Chief Medical Officer', 'Consultant Physician', 'Resident Doctor', 'Surgeon', 'Anesthetist'],
    aiRecommendation: 'Sufficient weekend coverage; recommend 1 additional on-call RMO for Friday nights.',
  },
  {
    id: 'ROLE-NURSE-SR',
    title: 'Senior Nursing Staff',
    category: 'Medical',
    headcount: 42,
    onDuty: 28,
    color: '#4E686B',
    badgeColor: 'soft-teal',
    salaryBand: '₹28,000 – ₹42,000 / mo',
    shifts: ['Morning (A)', 'Evening (B)', 'Night (C)'],
    description: 'Ward In-charges, ICU Senior Nurses, and Operation Theatre Nursing Officers.',
    permissions: {
      patientRecords: true,
      dutyRoster: true,
      leaveApprove: false,
      cctvAccess: false,
      payrollAccess: false,
      biometricBypass: false,
    },
    designations: ['Nursing Superintendent', 'ICU Charge Nurse', 'OT Scrub Nurse', 'Ward Supervisor'],
    aiRecommendation: 'Shift rotation balanced at 96% compliance with NABH nurse-to-patient guidelines.',
  },
  {
    id: 'ROLE-NURSE-JR',
    title: 'Staff Nurses & Trainees',
    category: 'Medical',
    headcount: 78,
    onDuty: 56,
    color: '#14313A',
    badgeColor: 'purple',
    salaryBand: '₹20,000 – ₹28,000 / mo',
    shifts: ['Morning (A)', 'Evening (B)', 'Night (C)'],
    description: 'Floor staff nurses handling inpatient wards, vitals recording, and IV administration.',
    permissions: {
      patientRecords: true,
      dutyRoster: false,
      leaveApprove: false,
      cctvAccess: false,
      payrollAccess: false,
      biometricBypass: false,
    },
    designations: ['General Ward Nurse', 'Pediatric Care Nurse', 'Post-Op Nurse', 'Junior Trainee'],
    aiRecommendation: 'Night shift fatigue index slightly elevated (score 4.2/10). Recommend 2 additional rotational off-days.',
  },
  {
    id: 'ROLE-TECH',
    title: 'Diagnostic & Lab Technicians',
    category: 'Medical',
    headcount: 22,
    onDuty: 16,
    color: '#10b981',
    badgeColor: 'success',
    salaryBand: '₹22,000 – ₹35,000 / mo',
    shifts: ['Morning (A)', 'Evening (B)', 'Night (On-Call)'],
    description: 'Pathology lab technicians, X-Ray/Radiology operators, and Biochemistry analysts.',
    permissions: {
      patientRecords: true,
      dutyRoster: false,
      leaveApprove: false,
      cctvAccess: false,
      payrollAccess: false,
      biometricBypass: false,
    },
    designations: ['Senior Biochemist', 'Lab Technician Grade-1', 'Radiographer', 'Phlebotomist'],
    aiRecommendation: 'Morning sample rush between 07:30–09:30 handled at 92% efficiency.',
  },
  {
    id: 'ROLE-RECEPT',
    title: 'Front Desk & Reception Staff',
    category: 'Administrative',
    headcount: 14,
    onDuty: 10,
    color: '#F59E0B',
    badgeColor: 'warning',
    salaryBand: '₹18,000 – ₹28,000 / mo',
    shifts: ['General', 'Morning (A)', 'Evening (B)'],
    description: 'Patient admissions, IPD/OPD registration, billing executives, and insurance desk officers.',
    permissions: {
      patientRecords: true,
      dutyRoster: false,
      leaveApprove: false,
      cctvAccess: false,
      payrollAccess: false,
      biometricBypass: false,
    },
    designations: ['Front Desk Executive', 'Senior Billing Officer', 'Triage Registrar', 'Insurance Desk Executive'],
    aiRecommendation: 'Peak admission window 09:00-11:00 AM well staffed with 3 active terminals.',
  },
  {
    id: 'ROLE-ADMIN',
    title: 'Hospital Administration & HR',
    category: 'Administrative',
    headcount: 8,
    onDuty: 7,
    color: '#14313A',
    badgeColor: 'soft-teal',
    salaryBand: '₹35,000 – ₹90,000 / mo',
    shifts: ['General Shift'],
    description: 'Human Resources, medical superintendents, payroll accountants, and statutory compliance officers.',
    permissions: {
      patientRecords: true,
      dutyRoster: true,
      leaveApprove: true,
      cctvAccess: true,
      payrollAccess: true,
      biometricBypass: true,
    },
    designations: ['Medical Superintendent', 'HR Manager', 'Accounts Officer', 'Compliance Executive'],
    aiRecommendation: 'Full coverage maintained. NABH audit documents verified.',
  },
  {
    id: 'ROLE-SUPPORT',
    title: 'Housekeeping & Facility Support',
    category: 'Support',
    headcount: 54,
    onDuty: 44,
    color: '#708D90',
    badgeColor: 'light',
    salaryBand: '₹12,000 – ₹18,000 / mo',
    shifts: ['Morning (A)', 'Evening (B)', 'Night (C)'],
    description: 'Sweepers, Aayahs, scavengers, waste handlers, and sterile cleaning crews.',
    permissions: {
      patientRecords: false,
      dutyRoster: false,
      leaveApprove: false,
      cctvAccess: false,
      payrollAccess: false,
      biometricBypass: false,
    },
    designations: ['Housekeeping Supervisor', 'Ward Aayah', 'Sanitation Worker', 'Laundry Worker'],
    aiRecommendation: 'OT autoclave sterilization turnover time within 18 minutes benchmark.',
  },
  {
    id: 'ROLE-SEC',
    title: 'Security & Surveillance',
    category: 'Support',
    headcount: 28,
    onDuty: 28,
    color: '#14313A',
    badgeColor: 'soft-teal',
    salaryBand: '₹14,000 – ₹22,000 / mo',
    shifts: ['Morning (A)', 'Evening (B)', 'Night (C)'],
    description: 'Perimeter guards, ICU access control sentries, and parking coordinators.',
    permissions: {
      patientRecords: false,
      dutyRoster: false,
      leaveApprove: false,
      cctvAccess: true,
      payrollAccess: false,
      biometricBypass: false,
    },
    designations: ['Security Supervisor', 'Main Gate Sentry', 'ICU Security Guard', 'Night Patrol Guard'],
    aiRecommendation: '100% attendance recorded today. Gate 1 CCTV link verified.',
  },
];

export default function Roles() {
  const [roles] = useState(ROLES_DATA);
  const [selectedRole, setSelectedRole] = useState(ROLES_DATA[0]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const categories = ['All', 'Medical', 'Administrative', 'Support'];

  const filteredRoles = roles.filter(role => {
    const matchCategory = selectedCategory === 'All' || role.category === selectedCategory;
    const matchSearch = role.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      role.designations.some(d => d.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchCategory && matchSearch;
  });

  const totalHeadcount = roles.reduce((sum, r) => sum + r.headcount, 0);
  const totalOnDuty = roles.reduce((sum, r) => sum + r.onDuty, 0);

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="Role-Based Access Control (RBAC) & Designations"
        items={[
          { label: 'Workforce', path: '/employees' },
          { label: 'Roles & Hierarchy' }
        ]}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
          <p className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider mb-1">
            Total Staff Positions
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-accent-ink">
            {totalHeadcount}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
          <p className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider mb-1">
            Active On Duty
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-ok-ink">
            {totalOnDuty}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
          <p className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider mb-1">
            Configured Role Tiers
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-accent-ink">
            {roles.length}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-theme-xs">
          <p className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider mb-1">
            Active Duty Ratio
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-accent-ink">
            {Math.round((totalOnDuty / totalHeadcount) * 100)}%
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
                selectedCategory === cat
                  ? 'bg-accent text-on-accent shadow-theme-xs'
                  : 'text-ink-2 hover:text-ink hover:bg-well'
              }`}
            >
              {cat} Tier
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
          <input
            type="text"
            placeholder="Search role or designation..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="tail-input pl-9 text-xs border-line"
          />
        </div>
      </div>

      {/* Grid: Role Cards List + Selected Role Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Role Cards List */}
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRoles.map(role => {
            const isSelected = selectedRole?.id === role.id;
            return (
              <div
                key={role.id}
                onClick={() => setSelectedRole(role)}
                className={`group relative cursor-pointer rounded-2xl border p-5 shadow-theme-xs transition-all hover:shadow-theme-md ${
                  isSelected
                    ? 'border-accent bg-well ring-1 ring-accent'
                    : 'border-line bg-surface hover:border-accent'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <Badge color={role.badgeColor} size="sm">
                      {role.category}
                    </Badge>
                    <h3 className="text-base font-bold text-ink mt-1 group-hover:text-accent-ink transition-colors">
                      {role.title}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-lg font-bold text-ink">
                      {role.onDuty}<span className="text-xs text-ink-2 font-normal">/{role.headcount}</span>
                    </p>
                    <p className="text-[10px] text-ok-ink font-semibold">On Duty</p>
                  </div>
                </div>

                <p className="text-xs text-ink-2 line-clamp-2 mb-3 leading-relaxed">
                  {role.description}
                </p>

                {/* Designation tags */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {role.designations.slice(0, 3).map((d, i) => (
                    <span key={i} className="rounded-md border border-line bg-well px-2 py-0.5 text-[10px] font-medium text-accent-ink">
                      {d}
                    </span>
                  ))}
                  {role.designations.length > 3 && (
                    <span className="rounded-md border border-line bg-well px-1.5 py-0.5 text-[10px] font-medium text-ink-2">
                      +{role.designations.length - 3}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="font-mono text-ink-2 text-[11px]">
                    {role.salaryBand.split('/')[0]}
                  </span>
                  <div className="flex items-center gap-1 font-semibold text-accent-ink group-hover:translate-x-1 transition-transform">
                    <span>Inspect Permissions</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Role Inspector Panel */}
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs space-y-5 h-fit xl:sticky xl:top-20">
          {selectedRole ? (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Badge color={selectedRole.badgeColor} size="sm">
                    {selectedRole.category} Tier
                  </Badge>
                  <span className="font-mono text-xs text-ink-2">{selectedRole.id}</span>
                </div>
                <h2 className="text-lg font-bold text-ink">{selectedRole.title}</h2>
                <p className="text-xs text-ink-2 mt-1 leading-relaxed">
                  {selectedRole.description}
                </p>
              </div>

              {/* Headcount progress */}
              <div className="rounded-xl border border-line bg-well p-3.5">
                <div className="flex justify-between items-center text-xs mb-2">
                  <span className="font-medium text-accent-ink">Deployment Status</span>
                  <span className="font-mono font-bold text-ok-ink">
                    {selectedRole.onDuty} Active / {selectedRole.headcount} Enrolled
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-well-2 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${(selectedRole.onDuty / selectedRole.headcount) * 100}%` }}
                  />
                </div>
              </div>

              {/* Permissions Matrix */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-2 mb-2">
                  RBAC Security Permissions
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(selectedRole.permissions).map(([perm, allowed]) => (
                    <div
                      key={perm}
                      className={`flex items-center gap-2 rounded-lg border p-2 ${
                        allowed
                          ? 'border-ok/35 bg-ok-soft text-ok-ink'
                          : 'border-line bg-well text-ink-2'
                      }`}
                    >
                      {allowed ? (
                        <Check className="w-3.5 h-3.5 text-ok-ink flex-shrink-0" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-ink-3 flex-shrink-0" />
                      )}
                      <span className="capitalize truncate text-[11px] font-medium">
                        {perm.replace(/([A-Z])/g, ' $1')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Recommendation */}
              <div className="rounded-xl border border-line bg-well p-3.5">
                <div className="flex items-center gap-1.5 mb-1.5 text-accent-ink text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-accent-ink" />
                  <span>AI Staffing Recommendation</span>
                </div>
                <p className="text-xs text-accent-ink leading-relaxed">
                  {selectedRole.aiRecommendation}
                </p>
              </div>

              <div className="border-t border-line pt-3 flex items-center justify-between text-xs">
                <span className="text-ink-2">Assigned Shift Codes:</span>
                <span className="font-semibold text-accent-ink">{selectedRole.shifts.join(', ')}</span>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-ink-2">
              <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-xs">Select any role card to view granular privileges</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
