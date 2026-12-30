import { createStore } from '../utils/store';

export const DOCTORS = [
  { name: 'Dr. Ravi Shankar', dept: 'Cardiology', room: 'Room 102', fee: 500 },
  { name: 'Dr. Srinivas Rao', dept: 'General Medicine', room: 'Room 104', fee: 300 },
  { name: 'Dr. Sarala Devi', dept: 'Obstetrics & Gynaecology', room: 'Room 201', fee: 400 },
  { name: 'Dr. Anand Sharma', dept: 'General Surgery', room: 'Room 103', fee: 500 },
  { name: 'Dr. Ramesh Babu', dept: 'Critical Care / ICU', room: 'ICU Block', fee: 700 },
];

const SAMPLE = [
  { uhid: 'KD-PAT-2026-1001', token: 'T-01', name: 'Rajesh Varma (sample)', gender: 'Male', age: 46, phone: '98480 00001', aadhaarLast4: '1234', bloodGroup: 'O+', address: 'Vijayawada', guardian: 'S. Varma', emergencyPhone: '98480 00002', visitType: 'IPD', doctor: 'Dr. Ravi Shankar', payment: 'Insurance', insurer: 'Sample Health Insurance', policyNo: 'SMP-0001', complaint: 'Chest pain', registeredAt: '2026-09-22 10:15' },
  { uhid: 'KD-PAT-2026-1002', token: 'T-02', name: 'K. Padmavathi (sample)', gender: 'Female', age: 32, phone: '98480 00003', aadhaarLast4: '5678', bloodGroup: 'B+', address: 'Guntur', guardian: 'K. Rao', emergencyPhone: '98480 00004', visitType: 'OPD', doctor: 'Dr. Sarala Devi', payment: 'Cash', insurer: '', policyNo: '', complaint: 'Antenatal check', registeredAt: '2026-09-22 10:40' },
];

const store = createStore('kd_patients', SAMPLE);
export const usePatients = store.use;

export const nextNumbers = (list) => {
  const last = Math.max(1000, ...list.map((p) => Number(p.uhid.split('-').pop())));
  return { uhid: `KD-PAT-2026-${last + 1}`, token: `T-${String(last - 999).padStart(2, '0')}` };
};

/**
 * Only the last four Aadhaar digits are kept. Storing the full number needs a
 * licensed Aadhaar data vault on the server, not a browser.
 */
export function registerPatient({ aadhaar, ...form }) {
  const record = {
    ...form,
    ...nextNumbers(store.get()),
    aadhaarLast4: aadhaar ? aadhaar.replace(/\D/g, '').slice(-4) : '',
    registeredAt: new Date().toLocaleString('sv-SE').slice(0, 16),
  };
  store.set((list) => [record, ...list]);
  return record;
}
