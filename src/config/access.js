// Navigation and page access. Who may do what lives in permissions.js, which the
// server uses too; this file only decides where each permission shows up.
import {
  LayoutDashboard, Users, UserCheck, Clock, Calendar, Wallet, Activity, Video,
  BarChart3, FileText, Bell, ScrollText, Settings, BookOpen, ClipboardPlus, ReceiptText, SlidersHorizontal,
} from 'lucide-react';

export * from './permissions.js';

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
          { label: 'Billing and ledgers', path: '/billing', permission: 'billing' },
          { label: 'Charge master', path: '/charge-master', permission: 'billing_setup' },
          { label: 'Bill template builder', path: '/bill-templates', permission: 'billing_setup' },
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
          { label: 'Face enrolment', path: '/attendance/face-enrollment', permission: 'face_enrollment' },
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
          { label: 'Coverage', path: '/shifts/coverage', permission: 'shifts' },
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
      { label: 'Hospital config centre', icon: SlidersHorizontal, path: '/hospital-config', permission: 'hospital_config' },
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
  ['/attendance/face-enrollment', 'face_enrollment'],
  ['/attendance/frs-device', 'frs_device_attendance'],
  ['/patients', 'patients'],
  ['/opd', 'patients'],
  ['/ipd', 'patients'],
  ['/beds', 'patients'],
  ['/discharge', 'patients'],
  ['/clinical-notes', 'clinical'],
  ['/billing', 'billing'],
  ['/charge-master', 'billing_setup'],
  ['/bill-templates', 'billing_setup'],
  ['/hospital-config', 'hospital_config'],
  ['/config', 'hospital_config'],
  ['/attendance/history', 'attendance_team'],
  ['/attendance/corrections', 'attendance_corrections'],
  ['/attendance/weekly', 'attendance_team'],
  ['/attendance/coverage', 'attendance_team'],
  ['/attendance', 'attendance_team'],
  ['/shifts/coverage', 'shifts'],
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
