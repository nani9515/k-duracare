/**
 * Server-side authoritative employee lookup registry.
 * Loads employees from src/data/employees.js (plus auth demo aliases)
 * so backend endpoints validate employee existence and assigned shifts
 * without trusting arbitrary frontend payloads.
 */
import { employees as catalogEmployees } from '../src/data/employees.js';
import { DEMO_USERS } from '../src/data/demoUsers.js';

const DEMO_EMPLOYEE_ALIASES = [
  { id: 'KD-ADM-001', name: 'Dr K. B. Chowdary', department: 'Hospital Administration', designation: 'Medical Director & Super Admin', shift: 'General', photo: '/images/user/user-01.jpg' },
  { id: 'KD-MGT-001', name: 'Sri P. Venkateswara Rao', department: 'HR & Administration', designation: 'Managing Director & Trustee', shift: 'General', photo: '/images/user/user-02.jpg' },
  { id: 'KD-HR-001', name: 'Mrs. Sunitha Reddy', department: 'HR & Administration', designation: 'Head of Human Resources', shift: 'General', photo: '/images/user/user-03.jpg' },
  { id: 'KD-PAY-001', name: 'Mr. Rajesh Varma', department: 'HR & Administration', designation: 'Senior Payroll & Accounts Officer', shift: 'General', photo: '/images/user/user-04.jpg' },
  { id: 'KD-DOC-001', name: 'Dr. Ravi Shankar', department: 'Doctors', designation: 'Chief Cardiologist & Senior Consultant', shift: 'Morning', photo: '/images/user/user-05.jpg' },
  { id: 'KD-NUR-001', name: 'Mrs. Lakshmi Devi', department: 'Nursing', designation: 'Nursing Superintendent', shift: 'Morning', photo: '/images/user/user-06.jpg' },
  { id: 'KD-ICU-001', name: 'Kavitha Nair', department: 'ICU', designation: 'Senior ICU Staff Nurse', shift: 'Morning', photo: '/images/user/user-07.jpg' },
  { id: 'KD-HOD-001', name: 'Dr. Ramesh Babu', department: 'ICU', designation: 'HOD Critical Care Medicine', shift: 'Morning', photo: '/images/user/user-08.jpg' },
  { id: 'KD-ATT-002', name: 'Mrs. Sarala Devi', department: 'HR & Administration', designation: 'Attendance Operations Officer', shift: 'General', photo: '/images/user/user-09.jpg' },
];

const employeeMap = new Map();
// Every account that can sign in is a member of staff, so each one can check in.
const DEPARTMENTS = [...new Set(catalogEmployees.map((e) => e.department))];
const NAMED = [[/Theatre/, 'OT'], [/Outpatient/, 'OPD'], [/Intensive/, 'ICU'], [/Laundry/, 'Dhobi'], [/Front Desk/, 'Reception'], [/Sanitation|Ward Support|Waste/, 'Housekeeping']];
const departmentOf = (text = '') => DEPARTMENTS.find((d) => text.includes(d)) || NAMED.find(([words]) => words.test(text))?.[1] || text;
const accounts = DEMO_USERS.map((u) => ({ id: u.empId, name: u.name, department: departmentOf(u.dept), designation: u.title, shift: u.shift, photo: u.photo }));
for (const emp of [...accounts, ...catalogEmployees, ...DEMO_EMPLOYEE_ALIASES]) {
  if (emp?.id) {
    employeeMap.set(emp.id.toUpperCase(), {
      employee_id: emp.id,
      employee_name: emp.name,
      department: emp.department || 'Medical',
      designation: emp.designation || 'Staff',
      shift_id: emp.shift || 'Morning',
      employee_photo_url: emp.photo || '/images/user/user-01.jpg',
    });
  }
}

export function resolveAuthoritativeEmployee(employeeId, registeredProfile = null) {
  if (!employeeId) return null;
  const fromCatalog = employeeMap.get(String(employeeId).toUpperCase());
  if (fromCatalog) {
    return {
      ...fromCatalog,
      employee_photo_url: registeredProfile?.employee_photo_url || fromCatalog.employee_photo_url,
      shift_id: registeredProfile?.shift_id || fromCatalog.shift_id,
    };
  }
  if (registeredProfile) {
    return {
      employee_id: registeredProfile.employee_id,
      employee_name: registeredProfile.employee_name,
      department: registeredProfile.department,
      designation: registeredProfile.designation,
      shift_id: registeredProfile.shift_id || 'Morning',
      employee_photo_url: registeredProfile.employee_photo_url || '/images/user/user-01.jpg',
    };
  }
  return null;
}

export function getAllCatalogEmployees() {
  return Array.from(employeeMap.values());
}
