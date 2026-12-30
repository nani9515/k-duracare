import { ROLES } from '@/config/access';

// Groups of jobs, for headcount and planning. What each account can open comes from config/access.js.
export const JOB_FAMILIES = [
  {
    id: 'ROLE-DOC',
    accessRoles: [ROLES.DOCTOR, ROLES.HOD],
    title: 'Doctors & Consultants',
    category: 'Medical',
    description: 'Senior Consultants, Resident Medical Officers (RMO), and Visiting Specialists.',
  },
  {
    id: 'ROLE-NURSE-SR',
    accessRoles: [ROLES.NURSE, ROLES.ICU_STAFF, ROLES.OT_STAFF],
    title: 'Senior Nursing Staff',
    category: 'Medical',
    description: 'Ward In-charges, ICU Senior Nurses, and Operation Theatre Nursing Officers.',
  },
  {
    id: 'ROLE-NURSE-JR',
    accessRoles: [ROLES.NURSE],
    title: 'Staff Nurses & Trainees',
    category: 'Medical',
    description: 'Floor staff nurses handling inpatient wards, vitals recording, and IV administration.',
  },
  {
    id: 'ROLE-TECH',
    accessRoles: [ROLES.LAB_STAFF, ROLES.OT_STAFF, ROLES.PHYSIO_STAFF],
    title: 'Technicians & Therapists',
    category: 'Medical',
    description: 'Laboratory, theatre and ICU technicians, and physiotherapy staff.',
  },
  {
    id: 'ROLE-RECEPT',
    accessRoles: [ROLES.RECEPTIONIST, ROLES.OPD_STAFF],
    title: 'Front Desk & OPD Staff',
    category: 'Administrative',
    description: 'Patient admissions, OPD registration, insurance claims desk, and billing counters.',
  },
  {
    id: 'ROLE-SEC',
    accessRoles: [ROLES.SECURITY_SUPERVISOR, ROLES.SECURITY_GUARD],
    title: 'Security & Access Control',
    category: 'Support',
    description: 'Campus perimeter, emergency ramp, pharmacy stock gate, and maternity ward security.',
  },
  {
    id: 'ROLE-HOUSE',
    accessRoles: [ROLES.HOUSEKEEPING_SUPERVISOR, ROLES.AAYAH, ROLES.SWEEPER, ROLES.SCAVENGER, ROLES.DHOBI],
    title: 'Housekeeping & Sanitation',
    category: 'Support',
    description: 'Floor sweepers, bio-medical waste handlers, ward sanitizers, and laundry personnel.',
  },
  {
    id: 'ROLE-ADMIN',
    accessRoles: [ROLES.HR_ADMIN, ROLES.MANAGEMENT, ROLES.ATTENDANCE_OFFICER],
    title: 'Hospital Operations & Admin',
    category: 'Administrative',
    description: 'HR manager, biomedical engineer, pharmacy inventory officer, and facility coordinator.',
  },
];

/** The group a staff member belongs to, from their department and job title. */
export function familyOf(e) {
  const job = `${e.designation} ${e.category}`;
  if (e.department === 'Doctors') return 'ROLE-DOC';
  if (/Security/.test(e.department)) return 'ROLE-SEC';
  if (/Housekeeping|Dhobi/.test(e.department)) return 'ROLE-HOUSE';
  if (/Administration/.test(e.department)) return 'ROLE-ADMIN';
  if (/nurs|in-charge/i.test(job)) return /senior|superv|in-charge|superintendent|lead/i.test(e.designation) ? 'ROLE-NURSE-SR' : 'ROLE-NURSE-JR';
  if (/Reception|OPD/.test(e.department)) return 'ROLE-RECEPT';
  return 'ROLE-TECH';
}
