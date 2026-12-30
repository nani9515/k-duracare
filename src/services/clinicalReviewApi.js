import { DEMO_USERS } from '../data/demoUsers';
import { PATIENTS as WARD_CLINICAL_PATIENTS } from '../data/clinicalData';
import { getAllPatients, getAllIpdAdmissions } from './billingAndClinicalService';

const API_BASE = import.meta.env.VITE_API_URL || '';

export const MAX_CLINICAL_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per file

function getAuthHeaders() {
  try {
    const raw = localStorage.getItem('kduracare_user');
    if (raw) {
      // Only the account id is stored, so the name and role come from the account list.
      const u = DEMO_USERS.find((a) => a.id === JSON.parse(raw).id);
      if (!u) return {};
      return {
        'X-User-Name': u.name || 'Clinical Staff',
        'X-User-Role': u.role || 'Staff Employee',
        'X-Employee-Id': u.empId || '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

async function clinicalRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('K-DuraCare backend server is unreachable. Please ensure the server is running.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.message || `Clinical API error (${res.status})`);
  }
  return data;
}

export const clinicalReviewApi = {
  async list({ patientId, entryType, authorRole } = {}) {
    const params = new URLSearchParams();
    if (patientId) params.set('patientId', patientId);
    if (entryType && entryType !== 'ALL') params.set('entryType', entryType);
    if (authorRole && authorRole !== 'ALL') params.set('authorRole', authorRole);
    const qs = params.toString();
    return clinicalRequest(`/api/v1/clinical/reviews${qs ? `?${qs}` : ''}`);
  },

  async create(payload) {
    return clinicalRequest('/api/v1/clinical/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async remove(reviewId) {
    return clinicalRequest(`/api/v1/clinical/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
    });
  },

  async removeAttachment(attachmentId) {
    return clinicalRequest(`/api/v1/clinical/attachments/${encodeURIComponent(attachmentId)}`, {
      method: 'DELETE',
    });
  },
};

export function fileToAttachmentPayload(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }
    if (file.size > MAX_CLINICAL_FILE_BYTES) {
      reject(new Error(`"${file.name}" is too large (${formatFileSize(file.size)}). Max allowed is 15 MB per file.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const mimeType = file.type || inferMimeFromName(file.name);
      resolve({
        fileName: file.name,
        mimeType,
        fileSize: file.size,
        fileKind: mimeType.startsWith('image/') ? 'IMAGE' : 'DOCUMENT',
        dataUrl,
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function inferMimeFromName(fileName = '') {
  const ext = String(fileName).split('.').pop()?.toLowerCase() || '';
  const map = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    bmp: 'image/bmp',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt: 'text/plain',
    csv: 'text/csv',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
  return map[ext] || 'application/octet-stream';
}

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolveAttachmentUrl(url = '') {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${API_BASE}${url}`;
}

/**
 * Unifies clinical ward patients and Patient Master + IPD Admissions
 * so Doctors & Nurses see every hospital patient without duplicates.
 */
export function getUnifiedClinicalPatients() {
  const byId = new Map();

  for (const p of WARD_CLINICAL_PATIENTS) {
    byId.set(p.id, {
      id: p.id,
      name: p.name,
      age: p.age,
      gender: p.gender,
      ward: p.ward || 'Ward',
      room: p.room || '',
      bed: p.bed || '',
      wardBed: [p.ward, p.bed || p.room].filter(Boolean).join(' – '),
      diagnosis: p.diagnosis || '',
      condition: p.condition || 'Observation',
      doctorName: p.doctorName || '',
      assignedDoctorId: p.assignedDoctorId || '',
      vitals: p.vitals || null,
      medications: p.medications || [],
      dayWiseHistory: p.dayWiseHistory || [],
      source: 'clinical_ward',
    });
  }

  try {
    const admissions = getAllIpdAdmissions();
    const activeAdmByPatient = new Map();
    for (const adm of admissions) {
      if (!activeAdmByPatient.has(adm.patientId) || adm.status === 'Admitted') {
        activeAdmByPatient.set(adm.patientId, adm);
      }
    }

    const masterPatients = getAllPatients();
    for (const mp of masterPatients) {
      if (byId.has(mp.id)) continue;
      const adm = activeAdmByPatient.get(mp.id);
      byId.set(mp.id, {
        id: mp.id,
        name: mp.name,
        age: mp.age,
        gender: mp.gender,
        admissionId: adm?.id || null,
        ward: adm?.ward || (mp.status?.includes('OPD') ? 'OPD' : 'Registered'),
        room: adm?.roomNumber || '',
        bed: adm?.bedNumber || '',
        wardBed: adm ? `${adm.ward} – ${adm.bedNumber}` : mp.status || 'Outpatient / Registered',
        diagnosis: adm?.provisionalDiagnosis || mp.chronicConditions || 'Under Clinical Review',
        condition: adm?.status === 'Admitted' ? 'Admitted (IPD)' : mp.status || 'Active',
        doctorName: adm?.attendingDoctor || 'Attending Physician',
        assignedDoctorId: '',
        vitals: null,
        medications: [],
        dayWiseHistory: [],
        phone: mp.phone,
        bloodGroup: mp.bloodGroup,
        allergies: mp.allergies,
        source: 'patient_master',
      });
    }
  } catch {
    // ignore storage read issues
  }

  return Array.from(byId.values());
}
