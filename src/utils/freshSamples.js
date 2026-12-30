// Sample records are dated around today and are kept in the browser until the
// server holds a real copy. Yesterday's copy, or one from an older version, is
// cleared before the app starts. Saved work is on the server and comes back
// with the first sync.
import { isoDay } from './time';

const STAMP = `3:${isoDay()}`;
const KEYS = ['patients_master', 'opd_visits', 'ipd_admissions', 'hospital_beds', 'bed_transfers', 'discharge_records', 'billable_items', 'financial_payments', 'billing_invoices', 'charge_master', 'bill_templates', 'tpa_providers', 'staff_catalog'];

try {
  if (localStorage.getItem('kd_samples') !== STAMP) {
    KEYS.forEach((k) => localStorage.removeItem(`kduracare_${k}`));
    localStorage.setItem('kd_samples', STAMP);
  }
} catch { /* private window */ }
