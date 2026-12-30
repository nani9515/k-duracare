// The one permission table, used by both sides.
//
// The screens read it through access.js and the server imports it directly, so
// a button, a page and the endpoint behind it can never disagree. To change who
// can do what, change ROLE_PERMISSIONS and nothing else.

export const ROLES = {
  SUPER_ADMIN: 'Super Administrator',
  MANAGEMENT: 'Hospital Administrator / Management',
  HR_ADMIN: 'HR Administrator',
  PAYROLL_OFFICER: 'Payroll Officer',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  ICU_STAFF: 'ICU Staff',
  OPD_STAFF: 'OPD Staff',
  LAB_STAFF: 'Laboratory Staff',
  OT_STAFF: 'OT Staff',
  PHYSIO_STAFF: 'Physiotherapy Staff',
  RECEPTIONIST: 'Receptionist',
  HOUSEKEEPING_SUPERVISOR: 'Housekeeping Supervisor',
  AAYAH: 'Aayah',
  SWEEPER: 'Sweeper',
  SCAVENGER: 'Scavenger',
  DHOBI: 'Dhobi',
  SECURITY_SUPERVISOR: 'Security Supervisor',
  SECURITY_GUARD: 'Security Guard',
  ATTENDANCE_OFFICER: 'Attendance / HR Operations Officer',
  HOD: 'Department Head / HOD',
  EMPLOYEE: 'Staff Employee',
};

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: [
    'dashboard', 'workforce', 'employees', 'add_employee', 'edit_employee', 'departments', 'manage_departments', 'roles', 'manage_roles', 'attendance', 'attendance_corrections', 'shifts', 'manage_shifts', 'leave', 'leave_approvals', 'payroll', 'process_payroll', 'activity', 'monitor', 'analytics', 'reports', 'settings', 'audit', 'clinical', 'patients', 'calendar', 'attendance_team', 'resolve_alerts', 'manage_cameras', 'frs_device_attendance', 'billing', 'billing_setup', 'hospital_config', 'face_enrollment', 'attendance_operate'
  ],
  [ROLES.MANAGEMENT]: [
    'dashboard', 'departments', 'attendance', 'shifts', 'analytics', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance', 'patients', 'settings', 'leave', 'billing_setup', 'hospital_config', 'face_enrollment', 'attendance_operate'
  ],
  [ROLES.HR_ADMIN]: [
    'dashboard', 'workforce', 'employees', 'add_employee', 'edit_employee', 'departments', 'manage_departments', 'roles', 'manage_roles', 'attendance', 'attendance_corrections', 'shifts', 'manage_shifts', 'leave', 'leave_approvals', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance', 'face_enrollment', 'attendance_operate'
  ],
  [ROLES.PAYROLL_OFFICER]: [
    'dashboard', 'payroll', 'process_payroll', 'attendance', 'leave', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance', 'billing', 'shifts', 'face_enrollment'
  ],
  [ROLES.DOCTOR]: [
    'dashboard', 'clinical', 'patients', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.NURSE]: [
    'dashboard', 'clinical', 'patients', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.ICU_STAFF]: [
    'dashboard', 'clinical', 'patients', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.OPD_STAFF]: [
    'dashboard', 'patients', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.LAB_STAFF]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.OT_STAFF]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.PHYSIO_STAFF]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.RECEPTIONIST]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar', 'patients', 'billing', 'attendance_operate'
  ],
  [ROLES.HOUSEKEEPING_SUPERVISOR]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'reports', 'calendar', 'attendance_team'
  ],
  [ROLES.AAYAH]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.SWEEPER]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.SCAVENGER]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.DHOBI]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.SECURITY_SUPERVISOR]: [
    'dashboard', 'monitor', 'activity', 'attendance', 'shifts', 'leave', 'reports', 'calendar', 'attendance_team', 'resolve_alerts', 'manage_cameras', 'attendance_operate'
  ],
  [ROLES.SECURITY_GUARD]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar', 'attendance_operate'
  ],
  [ROLES.ATTENDANCE_OFFICER]: [
    'dashboard', 'attendance', 'attendance_corrections', 'shifts', 'manage_shifts', 'leave', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance', 'face_enrollment', 'attendance_operate'
  ],
  [ROLES.HOD]: [
    'dashboard', 'workforce', 'employees', 'attendance', 'shifts', 'manage_shifts', 'leave', 'leave_approvals', 'analytics', 'reports', 'calendar', 'attendance_team', 'attendance_corrections', 'attendance_operate'
  ],
  [ROLES.EMPLOYEE]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
};

export const ROLE_DESCRIPTIONS = {
  [ROLES.SUPER_ADMIN]: 'Full administrative command across hospital clinical, financial, CCTV, and system configuration modules.',
  [ROLES.MANAGEMENT]: 'Executive hospital overview of department coverage, bed occupancy, doctor availability, and compliance metrics.',
  [ROLES.HR_ADMIN]: 'Manages staff directory, rosters, attendance, leave approvals, and employee documents. Clinical records restricted.',
  [ROLES.PAYROLL_OFFICER]: 'Authorizes salary structures, payroll processing batches, overtime calculations, deductions, and payslips.',
  [ROLES.DOCTOR]: 'Clinical workspace for physician duty schedules, day-wise patient clinical history, medication, investigations, and self-service HR.',
  [ROLES.NURSE]: 'Ward nursing operations, scheduled medication administration, vital checks, shift handover, and nurse self-service.',
  [ROLES.ICU_STAFF]: 'Continuous telemetry monitor, critical ventilator stats, bedside medication infusions, and acute care tasks.',
  [ROLES.OPD_STAFF]: 'Outpatient token queue, consultation room coordination, doctor availability board, and appointment triage.',
  [ROLES.LAB_STAFF]: 'Sample accessioning, biochemical & hematology test queues, STAT alert entry, and report dispatch.',
  [ROLES.OT_STAFF]: 'Operating theatre schedule, surgical suite prep, sterile equipment readiness, and surgeon team logs.',
  [ROLES.PHYSIO_STAFF]: 'Inpatient and outpatient physical rehabilitation, mobility sessions, spirometry, and treatment logs.',
  [ROLES.RECEPTIONIST]: 'Patient registration, OP token generation, doctor scheduling, and billing desk check-in without clinical access.',
  [ROLES.HOUSEKEEPING_SUPERVISOR]: 'Ward sanitation oversight, Aayah/Sweeper assignments, terminal cleaning audits, and bio-hygiene logs.',
  [ROLES.AAYAH]: 'Bedside patient assistance, bed-making, linen support, personal attendance punches, and leave tracker.',
  [ROLES.SWEEPER]: 'Zone floor scrubbing, corridor disinfection checklists, personal punch records, and shift roster.',
  [ROLES.SCAVENGER]: 'Color-coded biomedical waste collection, needle sharps bin clearing, spill kit readiness, and duty punches.',
  [ROLES.DHOBI]: 'Hospital linen inventory, OT green drapes sterilization cycles, sheet processing counts, and shift logs.',
  [ROLES.SECURITY_SUPERVISOR]: 'CCTV monitoring, perimeter security alerts, guard duty allocations, and incident reports.',
  [ROLES.SECURITY_GUARD]: 'Main gate visitor logging, vehicle barrier control, night patrol checkpoints, and personal duty hours.',
  [ROLES.ATTENDANCE_OFFICER]: 'Biometric muster verification, missing punch regularization review, shift rotation, and OT hours sign-off.',
  [ROLES.HOD]: 'Departmental workforce analytics, shift vacancy alerts, leave authorizations, and operational clinical quality.',
  [ROLES.EMPLOYEE]: 'Self-service portal for viewing duty rosters, personal punch records, applying for leave, and checking leave balances.'
};

/** Plain-language names, used wherever a permission is shown to a person. */
export const PERMISSION_INFO = {
  dashboard: { label: 'Own dashboard', group: 'Everyday' },
  calendar: { label: 'Hospital calendar', group: 'Everyday' },
  attendance: { label: 'Own attendance', group: 'Everyday' },
  shifts: { label: 'Shifts and rosters', group: 'Everyday' },
  leave: { label: 'Own leave', group: 'Everyday' },
  patients: { label: 'Patients, beds and discharge', group: 'Clinical' },
  clinical: { label: 'Clinical records', group: 'Clinical' },
  workforce: { label: 'Staff directory', group: 'People' },
  employees: { label: 'Staff profiles', group: 'People' },
  add_employee: { label: 'Add staff', group: 'People' },
  edit_employee: { label: 'Edit staff', group: 'People' },
  departments: { label: 'Departments', group: 'People' },
  manage_departments: { label: 'Manage departments', group: 'People' },
  roles: { label: 'Roles and access', group: 'People' },
  manage_roles: { label: 'Manage roles', group: 'People' },
  attendance_team: { label: 'Team attendance', group: 'Operations' },
  attendance_operate: { label: 'Punch in for others', group: 'Attendance' },
  attendance_corrections: { label: 'Decide corrections', group: 'Operations' },
  manage_shifts: { label: 'Manage shifts', group: 'Operations' },
  leave_approvals: { label: 'Decide leave', group: 'Operations' },
  billing: { label: 'Billing and ledgers', group: 'Finance' },
  billing_setup: { label: 'Charges and bill templates', group: 'Finance' },
  payroll: { label: 'Payroll records', group: 'Finance' },
  process_payroll: { label: 'Process payroll', group: 'Finance' },
  monitor: { label: 'Cameras and safety events', group: 'Safety' },
  resolve_alerts: { label: 'Resolve safety events', group: 'Safety' },
  manage_cameras: { label: 'Configure cameras', group: 'Safety' },
  frs_device_attendance: { label: 'Face attendance devices', group: 'Attendance' },
  face_enrollment: { label: 'Enrol faces', group: 'Attendance' },
  activity: { label: 'Workforce activity', group: 'Safety' },
  analytics: { label: 'Hospital analytics', group: 'Insight' },
  reports: { label: 'Reports', group: 'Insight' },
  audit: { label: 'Audit trail', group: 'System' },
  hospital_config: { label: 'Hospital configuration', group: 'System' },
  settings: { label: 'System settings', group: 'System' },
};

// Changes an administrator made under Roles and access: { role: [permissions] }.
// Both sides call setRoleChanges, so the screen and the server still agree.
let changes = {};
export const setRoleChanges = (next) => { changes = next || {}; };

export const permissionsFor = (role) => changes[role] || ROLE_PERMISSIONS[role] || [];

/** Why `actor` may not save `next` as the permissions of `role`, or null when they may. */
export function roleChangeProblem(actor, role, next) {
  if (!Object.values(ROLES).includes(role)) return 'There is no such role.';
  if (role === ROLES.SUPER_ADMIN) return 'The Super Administrator always has full access.';
  if (role === actor) return 'Someone else has to change your own role.';
  if (!roleCan(actor, 'manage_roles')) return 'Your account cannot change roles.';
  if (!Array.isArray(next) || next.some((p) => !PERMISSION_INFO[p])) return 'That is not a known permission.';
  if (!next.includes('dashboard')) return 'Every role keeps its own dashboard.';
  const now = permissionsFor(role);
  const touched = [...now.filter((p) => !next.includes(p)), ...next.filter((p) => !now.includes(p))];
  if (touched.some((p) => !roleCan(actor, p))) return 'You can only give or take away access that you have yourself.';
  return null;
}

export const roleCan = (role, permission) =>
  role === ROLES.SUPER_ADMIN || permissionsFor(role).includes(permission);

export const rolesWith = (permission) =>
  Object.values(ROLES).filter((role) => roleCan(role, permission));
