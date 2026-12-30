// Single source of truth for role-based access.
//
// Routes, sidebar, command palette, notifications, reports, the Roles page and
// the "no access" screen all read from this file. To change who can do what,
// change ROLE_PERMISSIONS and nothing else.
//
// This controls what the interface shows. The API must enforce the same rules.
import {
  LayoutDashboard, Users, UserCheck, Clock, Calendar, Wallet, Activity, Video,
  BarChart3, FileText, Bell, ScrollText, Settings, BookOpen, ClipboardPlus, ReceiptText, SlidersHorizontal,
} from 'lucide-react';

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

// Strict Role-Based Permissions Mapping (Principle of Least Privilege)
export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: [
    'dashboard', 'workforce', 'employees', 'add_employee', 'edit_employee', 'departments', 'manage_departments', 'roles', 'manage_roles', 'attendance', 'attendance_corrections', 'shifts', 'manage_shifts', 'leave', 'leave_approvals', 'payroll', 'process_payroll', 'activity', 'monitor', 'analytics', 'reports', 'settings', 'audit', 'clinical', 'patients', 'calendar', 'attendance_team', 'resolve_alerts', 'manage_cameras', 'frs_device_attendance'
  ],
  [ROLES.MANAGEMENT]: [
    'dashboard', 'departments', 'attendance', 'shifts', 'analytics', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance', 'patients', 'settings'
  ],
  [ROLES.HR_ADMIN]: [
    'dashboard', 'workforce', 'employees', 'add_employee', 'edit_employee', 'departments', 'manage_departments', 'roles', 'manage_roles', 'attendance', 'attendance_corrections', 'shifts', 'manage_shifts', 'leave', 'leave_approvals', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance', 'face_enrollment'
  ],
  [ROLES.PAYROLL_OFFICER]: [
    'dashboard', 'payroll', 'process_payroll', 'attendance', 'leave', 'reports', 'calendar', 'attendance_team', 'frs_device_attendance'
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
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar', 'patients'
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
    'dashboard', 'monitor', 'activity', 'attendance', 'shifts', 'leave', 'reports', 'calendar', 'attendance_team', 'resolve_alerts', 'camera_management'
  ],
  [ROLES.SECURITY_GUARD]: [
    'dashboard', 'attendance', 'shifts', 'leave', 'calendar'
  ],
  [ROLES.ATTENDANCE_OFFICER]: [
    'dashboard', 'attendance', 'attendance_corrections', 'shifts', 'manage_shifts', 'leave', 'reports', 'calendar', 'attendance_team'
  ],
  [ROLES.HOD]: [
    'dashboard', 'workforce', 'employees', 'attendance', 'shifts', 'manage_shifts', 'leave', 'leave_approvals', 'analytics', 'reports', 'calendar', 'attendance_team'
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
  [ROLES.SECURITY_SUPERVISOR]: '24-camera CCTV monitoring, perimeter security alerts, guard duty allocations, and incident reports.',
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
  patients: { label: 'Assigned patients', group: 'Clinical' },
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
  attendance_corrections: { label: 'Decide corrections', group: 'Operations' },
  manage_shifts: { label: 'Manage shifts', group: 'Operations' },
  leave_approvals: { label: 'Decide leave', group: 'Operations' },
  payroll: { label: 'Payroll records', group: 'Finance' },
  process_payroll: { label: 'Process payroll', group: 'Finance' },
  monitor: { label: 'Cameras and safety events', group: 'Safety' },
  resolve_alerts: { label: 'Resolve safety events', group: 'Safety' },
  manage_cameras: { label: 'Configure cameras', group: 'Safety' },
  frs_device_attendance: { label: 'Face attendance devices', group: 'Attendance' },
  face_enrollment: { label: 'Enrol faces', group: 'Attendance' },
  camera_management: { label: 'Attendance cameras', group: 'Safety' },
  activity: { label: 'Workforce activity', group: 'Safety' },
  analytics: { label: 'Hospital analytics', group: 'Insight' },
  reports: { label: 'Reports', group: 'Insight' },
  audit: { label: 'Audit trail', group: 'System' },
  settings: { label: 'System settings', group: 'System' },
};

export const permissionsFor = (role) => ROLE_PERMISSIONS[role] || [];

export const roleCan = (role, permission) =>
  role === ROLES.SUPER_ADMIN || permissionsFor(role).includes(permission);

export const rolesWith = (permission) =>
  Object.values(ROLES).filter((role) => roleCan(role, permission));

/** Navigation. `also` lists extra paths that belong to the same entry. */
export const NAV = [
  {
    title: null,
    items: [{ label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard', permission: 'dashboard' }],
  },
  {
    title: 'Patient care and billing',
    items: [
      {
        label: 'Patients', icon: ClipboardPlus, key: 'patients',
        children: [
          { label: 'Patient master (UHID)', path: '/patients', permission: 'patients' },
          { label: 'Visit notes and Rx', path: '/clinical-notes', permission: 'clinical' },
          { label: 'OPD clinics and queue', path: '/opd', permission: 'patients' },
          { label: 'IPD inpatient census', path: '/ipd', permission: 'patients' },
          { label: 'Bed matrix', path: '/beds', permission: 'patients' },
          { label: 'Discharge and clearances', path: '/discharge', permission: 'patients' },
        ],
      },
      {
        label: 'Billing', icon: ReceiptText, key: 'billing',
        children: [
          { label: 'Billing and ledgers', path: '/billing', permission: 'payroll' },
          { label: 'Charge master', path: '/charge-master', permission: 'settings' },
          { label: 'Bill template builder', path: '/bill-templates', permission: 'settings' },
        ],
      },
    ],
  },
  {
    title: 'People',
    items: [
      {
        label: 'Workforce', icon: Users, key: 'workforce',
        children: [
          { label: 'All employees', path: '/employees', permission: 'workforce' },
          { label: 'Departments', path: '/departments', permission: 'departments' },
          { label: 'Roles and access', path: '/roles', permission: 'roles' },
        ],
      },
      {
        label: 'Attendance', icon: UserCheck, key: 'attendance',
        children: [
          { label: "Today's muster", path: '/attendance', permission: 'attendance_team' },
          { label: 'My attendance', path: '/attendance/me', permission: 'attendance' },
          { label: 'FRS device hub', path: '/attendance/frs-device', permission: 'frs_device_attendance' },
          { label: 'Face check-in', path: '/attendance/face', permission: 'frs_device_attendance' },
          { label: 'Face enrolment', path: '/attendance/face-enrollment', permission: 'frs_device_attendance' },
          { label: 'Team history', path: '/attendance/history', permission: 'attendance_team' },
          { label: 'Corrections', path: '/attendance/corrections', permission: 'attendance_corrections' },
        ],
      },
    ],
  },
  {
    title: 'Planning',
    items: [
      {
        label: 'Shifts', icon: Clock, key: 'shifts',
        children: [
          { label: 'Shift patterns', path: '/shifts', permission: 'shifts' },
          { label: 'Weekly roster', path: '/shifts/roster', permission: 'shifts' },
          { label: 'Coverage', path: '/shifts/coverage', permission: 'attendance_team' },
        ],
      },
      {
        label: 'Leave', icon: Calendar, key: 'leave',
        children: [
          { label: 'Apply for leave', path: '/leave/apply', permission: 'leave' },
          { label: 'Leave requests', path: '/leave/requests', permission: 'leave' },
          { label: 'My leave balance', path: '/leave/balance', permission: 'leave' },
          { label: 'Hospital calendar', path: '/leave/calendar', permission: 'leave' },
        ],
      },
      {
        label: 'Payroll', icon: Wallet, key: 'payroll',
        children: [
          { label: 'Salary structure', path: '/payroll/structure', permission: 'payroll' },
          { label: 'Process payroll', path: '/payroll/process', permission: 'process_payroll' },
          { label: 'Staff payslips', path: '/payroll/payslips', permission: 'payroll' },
          { label: 'Payroll trends', path: '/payroll/reports', permission: 'payroll' },
        ],
      },
    ],
  },
  {
    title: 'Safety',
    items: [
      {
        label: 'Workforce activity', icon: Activity, key: 'activity',
        children: [
          { label: 'Overview', path: '/activity', permission: 'activity' },
          { label: 'Work zones', path: '/activity/heatmap', permission: 'activity' },
          { label: 'Shift comparison', path: '/activity/shifts', permission: 'activity' },
        ],
      },
      {
        label: 'Facility monitoring', icon: Video, key: 'monitor',
        children: [
          { label: 'Cameras', path: '/monitor/cameras', permission: 'monitor', also: ['/monitor'] },
          { label: 'Safety events', path: '/monitor/alerts', permission: 'monitor' },
          { label: 'Zones', path: '/monitor/zones', permission: 'monitor' },
          { label: 'Attendance cameras', path: '/monitor/attendance-cameras', permission: 'monitor' },
        ],
      },
    ],
  },
  {
    title: 'Insight and system',
    items: [
      { label: 'Analytics', icon: BarChart3, path: '/analytics/hospital', permission: 'analytics' },
      { label: 'Reports', icon: FileText, path: '/reports', permission: 'reports' },
      { label: 'Notifications', icon: Bell, path: '/notifications', permission: 'dashboard' },
      { label: 'Audit trail', icon: ScrollText, path: '/audit', permission: 'audit' },
      { label: 'Guide', icon: BookOpen, path: '/docs', permission: 'dashboard' },
      { label: 'Hospital config centre', icon: SlidersHorizontal, path: '/hospital-config', permission: 'settings' },
      { label: 'Settings', icon: Settings, path: '/settings', permission: 'settings' },
    ],
  },
];

/** Every guarded path and the permission it needs. Most specific match wins. */
export const ROUTE_ACCESS = [
  ['/employees', 'workforce'],
  ['/departments', 'departments'],
  ['/roles', 'roles'],
  ['/attendance/me', 'attendance'],
  ['/attendance/face', 'frs_device_attendance'],
  ['/attendance/face-enrollment', 'frs_device_attendance'],
  ['/attendance/frs-device', 'frs_device_attendance'],
  ['/patients', 'patients'],
  ['/opd', 'patients'],
  ['/ipd', 'patients'],
  ['/beds', 'patients'],
  ['/discharge', 'patients'],
  ['/clinical-notes', 'clinical'],
  ['/billing', 'payroll'],
  ['/charge-master', 'settings'],
  ['/bill-templates', 'settings'],
  ['/hospital-config', 'settings'],
  ['/config', 'settings'],
  ['/attendance/history', 'attendance_team'],
  ['/attendance/corrections', 'attendance_corrections'],
  ['/attendance/weekly', 'attendance_team'],
  ['/attendance/coverage', 'attendance_team'],
  ['/attendance', 'attendance'],
  ['/shifts/coverage', 'attendance_team'],
  ['/shifts', 'shifts'],
  ['/leave', 'leave'],
  ['/payroll/process', 'process_payroll'],
  ['/payroll', 'payroll'],
  ['/activity', 'activity'],
  ['/monitor/activity', 'activity'],
  ['/monitor', 'monitor'],
  ['/analytics/payroll', 'payroll'],
  ['/analytics', 'analytics'],
  ['/reports', 'reports'],
  ['/audit', 'audit'],
  ['/settings', 'settings'],
  ['/notifications', 'dashboard'],
  ['/docs', 'dashboard'],
  ['/dashboard', 'dashboard'],
];

export function permissionForPath(pathname) {
  const hit = ROUTE_ACCESS
    .filter(([path]) => pathname === path || pathname.startsWith(`${path}/`))
    .sort((a, b) => b[0].length - a[0].length)[0];
  return hit ? hit[1] : 'dashboard';
}

/** Navigation filtered to what a role may open. */
export function navFor(can) {
  return NAV
    .map((section) => ({
      ...section,
      items: section.items
        .map((item) => (item.children ? { ...item, children: item.children.filter((c) => can(c.permission)) } : item))
        .filter((item) => (item.children ? item.children.length > 0 : can(item.permission))),
    }))
    .filter((section) => section.items.length > 0);
}
