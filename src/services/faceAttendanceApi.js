import { DEMO_USERS } from '../data/demoUsers';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';

const API_BASE = import.meta.env.VITE_API_URL || '';
const OFFLINE_QUEUE_KEY = 'kduracare_frs_offline_queue';

function getAuthHeaders() {
  try {
    const raw = localStorage.getItem('kduracare_user');
    if (raw) {
      // Only the account id is stored, so the name and role come from the account list.
      const u = DEMO_USERS.find((a) => a.id === JSON.parse(raw).id);
      if (!u) return {};
      return {
        'X-User-Name': u.name || 'Hospital Staff',
        'X-User-Role': u.role || 'Staff Employee',
        'X-Employee-Id': u.empId || '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    const netErr = new Error('Attendance backend is unavailable. No attendance transaction was recorded.');
    netErr.isNetworkError = true;
    throw netErr;
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload.statusMessage || payload.detail || payload.message || `API Error (${res.status})`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

function getOfflineQueue() {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

function pushOfflineQueue(item) {
  try {
    const q = getOfflineQueue();
    q.push({ ...item, queuedAt: new Date().toISOString() });
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q.slice(-100)));
  } catch {
    // ignore quota issues
  }
}

export const faceAttendanceApi = {
  async health() {
    return apiRequest('/api/v1/health');
  },

  async getSettings() {
    return apiRequest('/api/v1/frs/settings');
  },

  async updateSettings(patch) {
    return apiRequest('/api/v1/frs/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async cameras() {
    return apiRequest('/api/v1/cameras');
  },

  async saveCamera(camera) {
    if (camera.camera_id || camera.id) {
      const id = camera.camera_id || camera.id;
      return apiRequest(`/api/v1/cameras/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(camera),
      });
    }
    return apiRequest('/api/v1/cameras', {
      method: 'POST',
      body: JSON.stringify(camera),
    });
  },

  async getShifts() {
    return apiRequest('/api/v1/shifts');
  },

  async saveShift(shift) {
    return apiRequest('/api/v1/shifts', {
      method: 'POST',
      body: JSON.stringify(shift),
    });
  },

  async deleteShift(shiftId) {
    return apiRequest(`/api/v1/shifts/${encodeURIComponent(shiftId)}`, { method: 'DELETE' });
  },

  async getRegistrations() {
    return apiRequest('/api/v1/frs/registrations');
  },

  async enrollEmployeeFace(payload) {
    return apiRequest('/api/v1/frs/enroll', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateRegistrationStatus(employeeId, status) {
    return apiRequest(`/api/v1/frs/registrations/${encodeURIComponent(employeeId)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  async deleteEnrollment(employeeId) {
    return apiRequest(`/api/v1/frs/registrations/${encodeURIComponent(employeeId)}`, {
      method: 'DELETE',
    });
  },

  async startSession(cameraId, cameraLabel, mode, sessionType = 'CHECK_IN') {
    return apiRequest('/api/v1/frs/sessions/start', {
      method: 'POST',
      body: JSON.stringify({ cameraId, cameraLabel, mode, sessionType }),
    });
  },

  async getActiveSession() {
    return apiRequest('/api/v1/frs/sessions/active');
  },

  async updateSession(sessionId, action) {
    if (!sessionId) return null;
    return apiRequest(`/api/v1/frs/sessions/${encodeURIComponent(sessionId)}/${action}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async getSessions() {
    return apiRequest('/api/v1/frs/sessions');
  },

  async getEmployeeAttendanceStatus(employeeId) {
    return apiRequest(`/api/v1/attendance/status/${encodeURIComponent(employeeId)}`);
  },

  async checkInEmployee(payload) {
    return apiRequest('/api/v1/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async checkOutEmployee(payload) {
    return apiRequest('/api/v1/attendance/check-out', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getEmployeeHistory(employeeId) {
    return apiRequest(`/api/v1/attendance/history/${encodeURIComponent(employeeId)}`);
  },

  async getDepartmentAttendance(department, dateStr = '') {
    const qs = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';
    return apiRequest(`/api/v1/attendance/department/${encodeURIComponent(department)}${qs}`);
  },

  async getDailySummary(dateStr = '') {
    const qs = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';
    return apiRequest(`/api/v1/attendance/summary/daily${qs}`);
  },

  async recognizeIndividual(payload) {
    return apiRequest('/api/v1/frs/recognize', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async recognizeGroup(payload) {
    return apiRequest('/api/v1/frs/recognize-group', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async manualConfirm(payload) {
    return apiRequest('/api/v1/frs/manual-confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getAttendanceRecords(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    });
    return apiRequest(`/api/v1/attendance?${params.toString()}`);
  },

  async getDashboard(dateStr = '') {
    const qs = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';
    return apiRequest(`/api/v1/frs/dashboard${qs}`);
  },

  async getCorrections(employeeId = '') {
    const qs = employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : '';
    return apiRequest(`/api/v1/attendance/corrections${qs}`);
  },

  async submitCorrection(payload) {
    return apiRequest('/api/v1/attendance/corrections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async reviewCorrection(correctionId, action, reviewNote = '') {
    return apiRequest(`/api/v1/attendance/corrections/${encodeURIComponent(correctionId)}`, {
      method: 'PUT',
      body: JSON.stringify({ action, reviewNote }),
    });
  },

  async syncLeavesAndHolidays(items) {
    return apiRequest('/api/v1/frs/leaves-holidays', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },

  async getAuditLogs() {
    return apiRequest('/api/v1/frs/audit-logs');
  },

  // External FRS Hardware Device Integration APIs (Super Admin, HR, Payroll Officer, Hospital Administrator)
  async getFrsDevicesDashboard(date = '') {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiRequest(`/api/v1/frs-devices${qs}`);
  },

  async saveFrsDevice(device) {
    const id = device.device_id;
    const isUpdate = Boolean(device._isEdit && id);
    return apiRequest(
      isUpdate ? `/api/v1/frs-devices/${encodeURIComponent(id)}` : '/api/v1/frs-devices',
      {
        method: isUpdate ? 'PUT' : 'POST',
        body: JSON.stringify(device),
      }
    );
  },

  async pushFrsDevicePunch(payload) {
    return apiRequest('/api/v1/frs-device/webhook', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async batchImportFrsDevicePunches(deviceId, records) {
    return apiRequest('/api/v1/frs-device/batch-import', {
      method: 'POST',
      body: JSON.stringify({ deviceId, records }),
    });
  },

  async setFrsOperationMode(frsOperationMode) {
    return apiRequest('/api/v1/frs/mode', {
      method: 'PUT',
      body: JSON.stringify({ frsOperationMode }),
    });
  },

  async getMobileTerminalConfig(deviceKey) {
    return apiRequest(`/api/v1/frs/mobile-terminal/config?key=${encodeURIComponent(deviceKey || '')}`, {
      headers: { 'X-Device-Key': deviceKey || '' },
    });
  },

  async enrollMobileTerminalEmployee(deviceKey, payload) {
    return apiRequest('/api/v1/frs/mobile-terminal/enroll', {
      method: 'POST',
      headers: { 'X-Device-Key': deviceKey || '' },
      body: JSON.stringify(payload),
    });
  },

  async punchMobileTerminal(deviceKey, payload) {
    return apiRequest('/api/v1/frs/mobile-terminal/punch', {
      method: 'POST',
      headers: { 'X-Device-Key': deviceKey || '' },
      body: JSON.stringify(payload),
    });
  },

  async flushOfflineQueue() {
    const q = getOfflineQueue();
    if (!q.length) return 0;
    const remaining = [];
    let flushed = 0;
    for (const item of q) {
      try {
        await apiRequest(item.endpoint, {
          method: 'POST',
          body: JSON.stringify(item.payload),
        });
        flushed += 1;
      } catch {
        remaining.push(item);
      }
    }
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    return flushed;
  },

  getOfflineQueueCount() {
    return getOfflineQueue().length;
  },
};

/**
 * Download FRS Attendance Report in real Excel (.xlsx) or PDF (.pdf)
 */
export function exportAttendanceReport({ title, records, format = 'XLSX', hospitalName = 'Kanaka Durga Hospital' }) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const rows = (records || []).map((r) => ({
    'Employee ID': r.employee_id || r.employeeId || '',
    'Employee Name': r.employee_name || r.employeeName || '',
    Department: r.department || '',
    Designation: r.designation || '',
    Date: r.attendance_date || r.date || '',
    Shift: r.shift_name || r.shift || '',
    'Check-In': r.check_in_ist_time || (r.check_in ? r.check_in.slice(11, 16) : r.checkIn || '—'),
    'Check-Out': r.check_out_ist_time || (r.check_out ? r.check_out.slice(11, 16) : r.checkOut || '—'),
    State: r.attendance_state || (r.check_out ? 'CHECKED_OUT' : r.check_in ? 'CHECKED_IN' : 'NOT_CHECKED_IN'),
    Status: r.attendance_status || r.status || '',
    'Late (min)': r.late_minutes ?? 0,
    'Overtime (min)': r.overtime_minutes ?? r.overtime ?? 0,
    'Work Duration (min)': r.work_minutes ?? 0,
    'Method / Camera': r.check_in_method ? `${r.check_in_method} (${r.camera_id || ''})` : r.verifiedSource || 'FRS',
    'Confidence %': r.confidence ?? '—',
  }));

  if (format === 'XLSX' || format === 'CSV') {
    const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Notice: 'No attendance records matched the selected filters.' }]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance Report');
    if (format === 'CSV') {
      XLSX.writeFile(workbook, `${safeName}-${dateStamp}.csv`, { bookType: 'csv' });
    } else {
      XLSX.writeFile(workbook, `${safeName}-${dateStamp}.xlsx`);
    }
    return;
  }

  // Generate formatted PDF via jsPDF
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(46, 78, 85);
  doc.rect(0, 0, 842, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(`${hospitalName} — K-DuraCare FRS`, 32, 30);
  doc.setFontSize(11);
  doc.text(`${title}  |  Generated: ${new Date().toLocaleString('en-IN')}`, 32, 50);

  let y = 92;
  const cols = [
    { label: 'Emp ID', x: 32, key: 'Employee ID', w: 72 },
    { label: 'Name', x: 108, key: 'Employee Name', w: 120 },
    { label: 'Department', x: 232, key: 'Department', w: 85 },
    { label: 'Date', x: 320, key: 'Date', w: 68 },
    { label: 'Shift', x: 392, key: 'Shift', w: 115 },
    { label: 'In', x: 512, key: 'Check-In', w: 46 },
    { label: 'Out', x: 562, key: 'Check-Out', w: 46 },
    { label: 'Status', x: 612, key: 'Status', w: 76 },
    { label: 'Late', x: 692, key: 'Late (min)', w: 38 },
    { label: 'OT', x: 734, key: 'Overtime (min)', w: 36 },
    { label: 'Match', x: 774, key: 'Confidence %', w: 44 },
  ];

  doc.setFillColor(234, 243, 242);
  doc.rect(28, y - 14, 786, 22, 'F');
  doc.setTextColor(46, 78, 85);
  doc.setFontSize(9);
  cols.forEach((c) => doc.text(c.label, c.x, y));
  y += 18;

  doc.setTextColor(33, 43, 48);
  doc.setFontSize(8.5);
  rows.slice(0, 28).forEach((row, idx) => {
    if (y > 555) {
      doc.addPage();
      y = 48;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(250, 250, 250);
      doc.rect(28, y - 11, 786, 18, 'F');
    }
    cols.forEach((c) => {
      const val = String(row[c.key] ?? '').slice(0, 20);
      doc.text(val, c.x, y);
    });
    y += 18;
  });

  if (rows.length === 0) {
    doc.text('No attendance records matched the selected criteria.', 32, y + 10);
  }

  doc.save(`${safeName}-${dateStamp}.pdf`);
}

export { API_BASE };
