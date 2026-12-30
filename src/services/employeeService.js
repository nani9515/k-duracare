import { employees as initialEmployees, departments, shifts } from '../data/employees';
import { changed, onRemote } from './liveSync';

const STORAGE_KEY = 'kduracare_staff_catalog';

/**
 * Load employees from localStorage or initialize with curated staff dataset
 */
export function loadStaffCatalog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed reading staff catalog from storage:', e);
  }

  // Initialize storage
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initialEmployees));
  } catch (err) {
    console.warn('Could not cache staff catalog:', err);
  }
  return initialEmployees;
}

/**
 * Save staff catalog to localStorage and notify listeners
 */
export function saveStaffCatalog(catalog) {
  try {
    const before = loadStaffCatalog();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
    changed(STORAGE_KEY, before);
    window.dispatchEvent(new CustomEvent('kduracare:staff_updated', { detail: catalog }));
  } catch (e) {
    console.error('Error writing to staff catalog:', e);
  }
}

onRemote(STORAGE_KEY, () => window.dispatchEvent(new CustomEvent('kduracare:staff_updated', { detail: loadStaffCatalog() })));

/**
 * Get all employees
 */
export function getAllEmployees() {
  return loadStaffCatalog();
}

/**
 * Get employee by ID
 */
export function getEmployeeById(id) {
  const catalog = loadStaffCatalog();
  return catalog.find((e) => e.id === id) || initialEmployees.find((e) => e.id === id) || null;
}

/**
 * Add or update an employee
 */
export function saveEmployee(employeeData) {
  const catalog = [...loadStaffCatalog()];
  const existingIdx = catalog.findIndex((e) => e.id === employeeData.id);

  if (existingIdx >= 0) {
    // Update existing employee, preserving photo if not provided
    catalog[existingIdx] = {
      ...catalog[existingIdx],
      ...employeeData,
      photo: employeeData.photo || catalog[existingIdx].photo,
    };
  } else {
    // Add new employee
    const newEmp = {
      ...employeeData,
      id: employeeData.id || `KD-EMP-${String(Math.floor(4000 + Math.random() * 5900))}`,
      attendancePercent: employeeData.attendancePercent || 95,
      status: employeeData.status || 'Active',
      availabilityStatus: employeeData.availabilityStatus || 'Available',
      joiningDate: employeeData.joiningDate || new Date().toISOString().slice(0, 10),
      shift: employeeData.shift || 'General',
      shiftTime: employeeData.shiftTime || '09:00 AM - 05:30 PM',
      basic: employeeData.basic || 35000,
      hra: Math.round((employeeData.basic || 35000) * 0.15),
      allowance: Math.round((employeeData.basic || 35000) * 0.08),
      biometricEnrolled: true,
    };
    catalog.unshift(newEmp);
  }

  saveStaffCatalog(catalog);
  return catalog;
}

/**
 * Update an employee's profile photo
 */
export function updateEmployeePhoto(id, photoDataUrl) {
  const catalog = [...loadStaffCatalog()];
  const idx = catalog.findIndex((e) => e.id === id);
  if (idx >= 0) {
    catalog[idx].photo = photoDataUrl;
    saveStaffCatalog(catalog);
    return catalog[idx];
  }
  return null;
}

/**
 * Delete an employee
 */
export function deleteEmployee(id) {
  const catalog = loadStaffCatalog().filter((e) => e.id !== id);
  saveStaffCatalog(catalog);
  return catalog;
}

/**
 * Export staff roster as CSV
 */
export function exportStaffRosterCSV(list = null) {
  const staff = list || loadStaffCatalog();
  const headers = [
    'Staff ID',
    'Full Name',
    'Category',
    'Department',
    'Designation',
    'Specialization',
    'Qualifications',
    'Experience',
    'Room / Ward',
    'Availability Status',
    'Shift',
    'Contact Phone',
    'Official Email',
    'Joining Date',
    'Employment Type'
  ];

  const rows = staff.map((s) => [
    s.id,
    `"${s.name}"`,
    `"${s.category || ''}"`,
    `"${s.department}"`,
    `"${s.designation}"`,
    `"${s.specialization || ''}"`,
    `"${s.qualifications || ''}"`,
    `"${s.experience || ''}"`,
    `"${s.roomNumber || ''}"`,
    s.availabilityStatus || s.status,
    `"${s.shift}"`,
    s.phone,
    s.email,
    s.joiningDate,
    s.employmentType
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `KanakaDurgaHospital_StaffDirectory_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
