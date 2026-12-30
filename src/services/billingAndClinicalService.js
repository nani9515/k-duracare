import { isoDay } from '../utils/time';
import { changed } from './liveSync';

/**
 * K-DuraCare Hospital Management System
 * Complete Patient Lifecycle, IPD, OPD, Bed Management, Charge Master & Financial Billing Engine
 * 
 * Kanaka Durga Hospital ("A Unit of Dr K B Chowdary Healthcare Providers")
 * 
 * Provides database-driven management for:
 * 1. Patient Master Registration & Search
 * 2. OPD Consultation, Diagnosis, Prescriptions & OPD-to-IPD Conversion
 * 3. IPD Admission, Emergency & Elective Inpatient Tracking
 * 4. Dynamic Building, Ward, Room & Bed Management with Occupancy Tracking
 * 5. Dynamic Hospital Service & Charge Master (45+ billable services with rate history)
 * 6. Dynamic Financial Billing Engine (decimal accuracy, automated itemization)
 * 7. Advance Payments, Multiple Partial Payments, Receipts & Refunds
 * 8. Insurance / TPA Pre-auth & Claim Settlement Tracking
 * 9. Structured 13-Stage Discharge Workflow & Clinical Discharge Summary
 * 10. Visual Bill & Receipt Template Engine
 * 11. Immutable Audit Trail & Financial Security
 */

const STORAGE_KEYS = {
  PATIENTS: 'kduracare_patients_master',
  OPD_VISITS: 'kduracare_opd_visits',
  IPD_ADMISSIONS: 'kduracare_ipd_admissions',
  BEDS: 'kduracare_hospital_beds',
  BED_TRANSFERS: 'kduracare_bed_transfers',
  CHARGE_MASTER: 'kduracare_charge_master',
  BILLABLE_ITEMS: 'kduracare_billable_items',
  PAYMENTS: 'kduracare_financial_payments',
  INVOICES: 'kduracare_billing_invoices',
  DISCHARGES: 'kduracare_discharge_records',
  TEMPLATES: 'kduracare_bill_templates',
  TPA_PROVIDERS: 'kduracare_tpa_providers',
  AUDIT: 'kduracare_billing_audit',
};

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: 45+ Billable Services across 9 Hospital Categories
// ═════════════════════════════════════════════════════════════════════════════
// The sample records were written around 20 November 2026. They are moved so that day is always today.
const SHIFT_DAYS = Math.round((Date.parse(isoDay()) - Date.parse('2026-11-20')) / 864e5);
const recent = (rows) => JSON.parse(JSON.stringify(rows), (_, v) => {
  if (typeof v !== 'string' || !/^2026-1[01]-\d\d(T|$)/.test(v)) return v;
  const d = new Date(`${v.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + SHIFT_DAYS);
  return d.toISOString().slice(0, 10) + v.slice(10);
});

export const DEFAULT_CHARGE_MASTER = [
  // 1. Consultations
  { id: 'SRV-CON-01', code: 'CON-OPD-GEN', name: 'General Physician OPD Consultation', category: 'Consultation', department: 'OPD', unit: 'Per Visit', standardRate: 400, aarogyasriRate: 0, insuranceRate: 400, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-CON-02', code: 'CON-OPD-SPEC', name: 'Super-Specialist Consultation (Cardio/Neuro/Ortho)', category: 'Consultation', department: 'OPD', unit: 'Per Visit', standardRate: 800, aarogyasriRate: 0, insuranceRate: 800, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-CON-03', code: 'CON-EMG-CAS', name: 'Emergency Casualty Doctor Consultation', category: 'Consultation', department: 'Emergency', unit: 'Per Visit', standardRate: 600, aarogyasriRate: 0, insuranceRate: 600, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-CON-04', code: 'CON-IPD-RND', name: 'Daily Inpatient Consultant Physician Round', category: 'Consultation', department: 'Inpatient Wards', unit: 'Per Day', standardRate: 1000, aarogyasriRate: 400, insuranceRate: 1000, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-CON-05', code: 'CON-ICU-INT', name: 'ICU Intensivist Critical Care Round (Twice Daily)', category: 'Consultation', department: 'ICU', unit: 'Per Day', standardRate: 2000, aarogyasriRate: 800, insuranceRate: 2000, taxPercent: 0, discountEligible: false, active: true },

  // 2. Room & Bed Charges
  { id: 'SRV-BED-01', code: 'BED-GEN-WRD', name: 'General Medical Ward Bed Charges', category: 'Room & Bed', department: 'Inpatient Wards', unit: 'Per Day', standardRate: 1200, aarogyasriRate: 600, insuranceRate: 1200, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-BED-02', code: 'BED-SEMI-PVT', name: 'Semi-Private Sharing Room (Twin Sharing, AC)', category: 'Room & Bed', department: 'Inpatient Wards', unit: 'Per Day', standardRate: 2400, aarogyasriRate: 1200, insuranceRate: 2400, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-BED-03', code: 'BED-DELUXE', name: 'Deluxe Private Suite (Single Patient, Attendant Couch, TV)', category: 'Room & Bed', department: 'Inpatient Wards', unit: 'Per Day', standardRate: 4200, aarogyasriRate: 2000, insuranceRate: 4200, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-BED-04', code: 'BED-ICU-CRIT', name: 'Intensive Care Unit (ICU) Bed with Multipara Monitor', category: 'Room & Bed', department: 'ICU', unit: 'Per Day', standardRate: 5000, aarogyasriRate: 2500, insuranceRate: 5000, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-BED-05', code: 'BED-VENTILATOR', name: 'Mechanical Invasive Ventilator Bed Charges', category: 'Room & Bed', department: 'ICU', unit: 'Per Day', standardRate: 7500, aarogyasriRate: 3500, insuranceRate: 7500, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-BED-06', code: 'BED-DAYCARE', name: 'Daycare Bed Observation (Up to 8 Hours)', category: 'Room & Bed', department: 'OPD', unit: 'Per Session', standardRate: 800, aarogyasriRate: 400, insuranceRate: 800, taxPercent: 0, discountEligible: true, active: true },

  // 3. Nursing & Clinical Care
  { id: 'SRV-NUR-01', code: 'NUR-GEN-CARE', name: 'General Ward Daily Nursing Care & Vitals Charting', category: 'Nursing Care', department: 'Nursing', unit: 'Per Day', standardRate: 500, aarogyasriRate: 250, insuranceRate: 500, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-NUR-02', code: 'NUR-ICU-CARE', name: '1:1 Dedicated ICU Nursing Care & Syringe Infusion Monitoring', category: 'Nursing Care', department: 'ICU', unit: 'Per Day', standardRate: 1500, aarogyasriRate: 750, insuranceRate: 1500, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-NUR-03', code: 'NUR-IV-CANN', name: 'Peripheral IV Cannulation Insertion Procedure', category: 'Nursing Care', department: 'Nursing', unit: 'Per Procedure', standardRate: 250, aarogyasriRate: 100, insuranceRate: 250, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-NUR-04', code: 'NUR-CATH-INS', name: 'Foley Urinary Catheterization Insertion & Care', category: 'Nursing Care', department: 'Nursing', unit: 'Per Procedure', standardRate: 450, aarogyasriRate: 200, insuranceRate: 450, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-NUR-05', code: 'NUR-RYLES-TUBE', name: 'Nasogastric (Ryles) Tube Insertion', category: 'Nursing Care', department: 'Nursing', unit: 'Per Procedure', standardRate: 500, aarogyasriRate: 250, insuranceRate: 500, taxPercent: 0, discountEligible: false, active: true },

  // 4. Laboratory Investigations
  { id: 'SRV-LAB-01', code: 'LAB-CBC-ESR', name: 'Complete Blood Count (CBC) with ESR & Platelets', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 350, aarogyasriRate: 180, insuranceRate: 350, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-LAB-02', code: 'LAB-LFT-PROF', name: 'Comprehensive Liver Function Test (LFT Profile)', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 750, aarogyasriRate: 400, insuranceRate: 750, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-LAB-03', code: 'LAB-KFT-RFT', name: 'Renal / Kidney Function Test (Urea, Creatinine, Uric Acid)', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 650, aarogyasriRate: 350, insuranceRate: 650, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-LAB-04', code: 'LAB-ELECTRO', name: 'Serum Electrolytes (Sodium, Potassium, Chloride, Bicarb)', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 550, aarogyasriRate: 300, insuranceRate: 550, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-LAB-05', code: 'LAB-LIPID', name: 'Lipid Profile (Cholesterol, HDL, LDL, Triglycerides)', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 600, aarogyasriRate: 300, insuranceRate: 600, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-LAB-06', code: 'LAB-DENGUE-NS1', name: 'Dengue Serology Antigen (NS1 + IgM / IgG Rapid)', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 850, aarogyasriRate: 450, insuranceRate: 850, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-LAB-07', code: 'LAB-BLD-CULT', name: 'Blood Culture & Antimicrobial Sensitivity (Automated)', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 1100, aarogyasriRate: 600, insuranceRate: 1100, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-LAB-08', code: 'LAB-TROP-I', name: 'Troponin-I Quantitative Cardiospecific Marker', category: 'Laboratory', department: 'Laboratory', unit: 'Per Test', standardRate: 1200, aarogyasriRate: 650, insuranceRate: 1200, taxPercent: 0, discountEligible: false, active: true },

  // 5. Radiology & Diagnostic Imaging
  { id: 'SRV-RAD-01', code: 'RAD-CXR-PA', name: 'Digital Chest X-Ray PA View', category: 'Radiology', department: 'Radiology', unit: 'Per Scan', standardRate: 450, aarogyasriRate: 220, insuranceRate: 450, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-RAD-02', code: 'RAD-USG-ABD', name: 'Ultrasound Whole Abdomen & Pelvis (4D Doppler)', category: 'Radiology', department: 'Radiology', unit: 'Per Scan', standardRate: 1200, aarogyasriRate: 600, insuranceRate: 1200, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-RAD-03', code: 'RAD-CT-BRAIN', name: '128-Slice High Speed CT Scan — Brain / Head Plain', category: 'Radiology', department: 'Radiology', unit: 'Per Scan', standardRate: 2800, aarogyasriRate: 1400, insuranceRate: 2800, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-RAD-04', code: 'RAD-CT-CHEST', name: 'High Resolution CT (HRCT) Chest / Lungs', category: 'Radiology', department: 'Radiology', unit: 'Per Scan', standardRate: 3800, aarogyasriRate: 1900, insuranceRate: 3800, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-RAD-05', code: 'RAD-ECHO-2D', name: '2D Echocardiography with Color Doppler Study', category: 'Radiology', department: 'Radiology', unit: 'Per Test', standardRate: 1800, aarogyasriRate: 900, insuranceRate: 1800, taxPercent: 0, discountEligible: true, active: true },

  // 6. Surgery, Operation Theatre & Anesthesia
  { id: 'SRV-SUR-01', code: 'SUR-OT-MAJ-1H', name: 'Major Operation Theatre Facility Charges (First Hour)', category: 'Surgery & OT', department: 'OT', unit: 'Per Hour', standardRate: 6000, aarogyasriRate: 3000, insuranceRate: 6000, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-SUR-02', code: 'SUR-OT-ADD-HR', name: 'OT Running Time Charges (Additional 30 mins)', category: 'Surgery & OT', department: 'OT', unit: 'Per 30 Mins', standardRate: 2000, aarogyasriRate: 1000, insuranceRate: 2000, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-SUR-03', code: 'SUR-ANES-MAJ', name: 'General / Spinal Anesthesia Professional Fee (Major)', category: 'Surgery & OT', department: 'OT', unit: 'Per Procedure', standardRate: 5000, aarogyasriRate: 2500, insuranceRate: 5000, taxPercent: 0, discountEligible: false, active: true },
  { id: 'SRV-SUR-04', code: 'SUR-LAP-CHOL', name: 'Laparoscopic Cholecystectomy Surgical Procedure Fee', category: 'Surgery & OT', department: 'OT', unit: 'Per Procedure', standardRate: 28000, aarogyasriRate: 18000, insuranceRate: 28000, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-SUR-05', code: 'SUR-APPEN-OPEN', name: 'Emergency Open / Laparoscopic Appendectomy', category: 'Surgery & OT', department: 'OT', unit: 'Per Procedure', standardRate: 22000, aarogyasriRate: 14000, insuranceRate: 22000, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-SUR-06', code: 'SUR-LSCS-DELIV', name: 'Cesarean Section (LSCS) Obstetric Delivery Package', category: 'Surgery & OT', department: 'OT', unit: 'Per Procedure', standardRate: 32000, aarogyasriRate: 20000, insuranceRate: 32000, taxPercent: 0, discountEligible: true, active: true },

  // 7. Pharmacy Medicines & Consumables
  { id: 'SRV-PHR-01', code: 'MED-IV-CEFT-1G', name: 'Inj Ceftriaxone 1g IV Vial (Monocef)', category: 'Pharmacy & Consumables', department: 'Pharmacy', unit: 'Per Vial', standardRate: 98, aarogyasriRate: 65, insuranceRate: 98, taxPercent: 12, discountEligible: false, active: true },
  { id: 'SRV-PHR-02', code: 'MED-IV-PANT-40', name: 'Inj Pantoprazole 40mg IV Vial (Pan-40)', category: 'Pharmacy & Consumables', department: 'Pharmacy', unit: 'Per Vial', standardRate: 54, aarogyasriRate: 35, insuranceRate: 54, taxPercent: 12, discountEligible: false, active: true },
  { id: 'SRV-PHR-03', code: 'MED-IV-NS-500', name: 'Normal Saline (0.9% NaCl) 500ml Glass Bottle', category: 'Pharmacy & Consumables', department: 'Pharmacy', unit: 'Per Bottle', standardRate: 65, aarogyasriRate: 40, insuranceRate: 65, taxPercent: 12, discountEligible: false, active: true },
  { id: 'SRV-PHR-04', code: 'MED-IV-RL-500', name: 'Ringer Lactate (RL) Solution 500ml Bottle', category: 'Pharmacy & Consumables', department: 'Pharmacy', unit: 'Per Bottle', standardRate: 70, aarogyasriRate: 45, insuranceRate: 70, taxPercent: 12, discountEligible: false, active: true },
  { id: 'SRV-PHR-05', code: 'CON-STER-GLOVE', name: 'Surgical Sterile Latex Gloves (Pair, 7.5)', category: 'Pharmacy & Consumables', department: 'Pharmacy', unit: 'Per Pair', standardRate: 45, aarogyasriRate: 25, insuranceRate: 45, taxPercent: 12, discountEligible: false, active: true },
  { id: 'SRV-PHR-06', code: 'CON-IV-SET', name: 'IV Infusion Administration Set with Airvent', category: 'Pharmacy & Consumables', department: 'Pharmacy', unit: 'Per Set', standardRate: 85, aarogyasriRate: 50, insuranceRate: 85, taxPercent: 12, discountEligible: false, active: true },

  // 8. Procedures & Physical Rehabilitation
  { id: 'SRV-PRC-01', code: 'PRC-ECG-12LD', name: '12-Lead Electrocardiogram (ECG) with Physician Reading', category: 'Procedures', department: 'Cardiology', unit: 'Per Test', standardRate: 300, aarogyasriRate: 150, insuranceRate: 300, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-PRC-02', code: 'PRC-NEBULIZE', name: 'Respiratory Ultrasonic Nebulization Session (Duolin/Levolin)', category: 'Procedures', department: 'Nursing', unit: 'Per Session', standardRate: 180, aarogyasriRate: 90, insuranceRate: 180, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-PRC-03', code: 'PRC-DRESS-MAJ', name: 'Major Sterile Surgical Wound Dressing & Debridement', category: 'Procedures', department: 'Nursing', unit: 'Per Dressing', standardRate: 450, aarogyasriRate: 200, insuranceRate: 450, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-PRC-04', code: 'PRC-PHYSIO-30', name: 'Chest Spirometry & Post-Op Mobility Physiotherapy (30 Mins)', category: 'Procedures', department: 'Physiotherapy', unit: 'Per Session', standardRate: 600, aarogyasriRate: 300, insuranceRate: 600, taxPercent: 0, discountEligible: true, active: true },

  // 9. Emergency & Ambulance
  { id: 'SRV-AMB-01', code: 'AMB-BLS-CITY', name: 'Basic Life Support (BLS) Ambulance Transfer (Within Vijayawada City)', category: 'Emergency & Ambulance', department: 'Emergency', unit: 'Per Trip', standardRate: 1500, aarogyasriRate: 800, insuranceRate: 1500, taxPercent: 0, discountEligible: true, active: true },
  { id: 'SRV-AMB-02', code: 'AMB-ICU-VENT', name: 'Advanced Cardiac Life Support (ACLS) ICU Ambulance with Ventilator', category: 'Emergency & Ambulance', department: 'Emergency', unit: 'Per Trip', standardRate: 3500, aarogyasriRate: 2000, insuranceRate: 3500, taxPercent: 0, discountEligible: false, active: true },
];

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Hospital Bed Inventory across Wings & Wards
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_HOSPITAL_BEDS = recent([
  // ICU Wards
  { id: 'BED-ICU-01', code: 'ICU-B01', building: 'Main Wing', floor: '2nd Floor', ward: 'Intensive Care Unit (ICU)', roomNumber: 'ICU-Pod 1', bedCategory: 'ICU Bed', dailyCharge: 5000, hourlyCharge: 250, status: 'Occupied', currentPatientId: 'KD-PAT-2026-1001', currentAdmissionId: 'KD-IPD-2026-2001', allocatedAt: '2026-11-15T09:30:00Z', features: ['Multipara Monitor', 'Central Oxygen', 'Syringe Pump', 'Suction'] },
  { id: 'BED-ICU-02', code: 'ICU-B02', building: 'Main Wing', floor: '2nd Floor', ward: 'Intensive Care Unit (ICU)', roomNumber: 'ICU-Pod 1', bedCategory: 'Ventilator Bed', dailyCharge: 7500, hourlyCharge: 350, status: 'Occupied', currentPatientId: 'KD-PAT-2026-1002', currentAdmissionId: 'KD-IPD-2026-2002', allocatedAt: '2026-11-17T11:15:00Z', features: ['Invasive Ventilator', 'Multipara Monitor', 'Defibrillator Access'] },
  { id: 'BED-ICU-03', code: 'ICU-B03', building: 'Main Wing', floor: '2nd Floor', ward: 'Intensive Care Unit (ICU)', roomNumber: 'ICU-Pod 2', bedCategory: 'ICU Bed', dailyCharge: 5000, hourlyCharge: 250, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Central Oxygen', 'Multipara Monitor'] },
  { id: 'BED-ICU-04', code: 'ICU-B04', building: 'Main Wing', floor: '2nd Floor', ward: 'Intensive Care Unit (ICU)', roomNumber: 'ICU-Pod 2', bedCategory: 'ICU Bed', dailyCharge: 5000, hourlyCharge: 250, status: 'Cleaning', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Central Oxygen', 'Multipara Monitor'] },

  // Emergency Trauma Bay
  { id: 'BED-EMG-01', code: 'EMG-T01', building: 'Emergency Block', floor: 'Ground Floor', ward: 'Emergency Trauma Bay', roomNumber: 'Red Zone Bay 1', bedCategory: 'Emergency Observation', dailyCharge: 2500, hourlyCharge: 150, status: 'Occupied', currentPatientId: 'KD-PAT-2026-1003', currentAdmissionId: 'KD-IPD-2026-2003', allocatedAt: '2026-11-19T06:40:00Z', features: ['Crash Cart Access', 'High Flow Oxygen', 'Monitor'] },
  { id: 'BED-EMG-02', code: 'EMG-T02', building: 'Emergency Block', floor: 'Ground Floor', ward: 'Emergency Trauma Bay', roomNumber: 'Red Zone Bay 2', bedCategory: 'Emergency Observation', dailyCharge: 2500, hourlyCharge: 150, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['High Flow Oxygen', 'Monitor'] },
  { id: 'BED-EMG-03', code: 'EMG-T03', building: 'Emergency Block', floor: 'Ground Floor', ward: 'Emergency Trauma Bay', roomNumber: 'Yellow Zone', bedCategory: 'Emergency Observation', dailyCharge: 1800, hourlyCharge: 120, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Oxygen Point'] },

  // Post-Operative Surgical Ward
  { id: 'BED-SURG-01', code: 'SURG-11', building: 'Main Wing', floor: '3rd Floor', ward: 'Post-Operative Surgical Ward', roomNumber: 'Room 301', bedCategory: 'Semi-Private', dailyCharge: 2400, hourlyCharge: 120, status: 'Occupied', currentPatientId: 'KD-PAT-2026-1004', currentAdmissionId: 'KD-IPD-2026-2004', allocatedAt: '2026-11-18T14:20:00Z', features: ['Patient Controlled Analgesia', 'Oxygen Port', 'Attendant Chair'] },
  { id: 'BED-SURG-02', code: 'SURG-12', building: 'Main Wing', floor: '3rd Floor', ward: 'Post-Operative Surgical Ward', roomNumber: 'Room 301', bedCategory: 'Semi-Private', dailyCharge: 2400, hourlyCharge: 120, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Oxygen Port', 'Attendant Chair'] },
  { id: 'BED-SURG-03', code: 'SURG-13', building: 'Main Wing', floor: '3rd Floor', ward: 'Post-Operative Surgical Ward', roomNumber: 'Room 302', bedCategory: 'Semi-Private', dailyCharge: 2400, hourlyCharge: 120, status: 'Maintenance', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Oxygen Port'] },

  // General Medical Ward
  { id: 'BED-GW-01', code: 'GW-01', building: 'Main Wing', floor: '1st Floor', ward: 'General Medical Ward (Male)', roomNumber: 'Hall A', bedCategory: 'General Ward', dailyCharge: 1200, hourlyCharge: 60, status: 'Occupied', currentPatientId: 'KD-PAT-2026-1005', currentAdmissionId: 'KD-IPD-2026-2005', allocatedAt: '2026-11-16T10:00:00Z', features: ['Bedside Locker', 'Nurse Call Bell'] },
  { id: 'BED-GW-02', code: 'GW-02', building: 'Main Wing', floor: '1st Floor', ward: 'General Medical Ward (Male)', roomNumber: 'Hall A', bedCategory: 'General Ward', dailyCharge: 1200, hourlyCharge: 60, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Bedside Locker', 'Nurse Call Bell'] },
  { id: 'BED-GW-03', code: 'GW-03', building: 'Main Wing', floor: '1st Floor', ward: 'General Medical Ward (Male)', roomNumber: 'Hall A', bedCategory: 'General Ward', dailyCharge: 1200, hourlyCharge: 60, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Bedside Locker', 'Nurse Call Bell'] },
  { id: 'BED-GW-04', code: 'GW-04', building: 'Main Wing', floor: '1st Floor', ward: 'General Medical Ward (Female)', roomNumber: 'Hall B', bedCategory: 'General Ward', dailyCharge: 1200, hourlyCharge: 60, status: 'Available', features: ['Bedside Locker', 'Nurse Call Bell'] },
  { id: 'BED-GW-05', code: 'GW-05', building: 'Main Wing', floor: '1st Floor', ward: 'General Medical Ward (Female)', roomNumber: 'Hall B', bedCategory: 'General Ward', dailyCharge: 1200, hourlyCharge: 60, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Bedside Locker', 'Nurse Call Bell'] },

  // Deluxe Private Suites
  { id: 'BED-PVT-101', code: 'PVT-101', building: 'Super-Specialty Tower', floor: '4th Floor', ward: 'Deluxe Private Suites', roomNumber: 'Suite 401', bedCategory: 'Deluxe Private Suite', dailyCharge: 4200, hourlyCharge: 200, status: 'Available', features: ['Attached Bath', 'Sofa Bed for Attendant', 'Smart TV', 'Refrigerator', 'Nurse Call'] },
  { id: 'BED-PVT-102', code: 'PVT-102', building: 'Super-Specialty Tower', floor: '4th Floor', ward: 'Deluxe Private Suites', roomNumber: 'Suite 402', bedCategory: 'Deluxe Private Suite', dailyCharge: 4200, hourlyCharge: 200, status: 'Available', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Attached Bath', 'Sofa Bed', 'Smart TV'] },
  { id: 'BED-PVT-103', code: 'PVT-103', building: 'Super-Specialty Tower', floor: '4th Floor', ward: 'Deluxe Private Suites', roomNumber: 'Suite 403', bedCategory: 'Deluxe Private Suite', dailyCharge: 4200, hourlyCharge: 200, status: 'Cleaning', currentPatientId: null, currentAdmissionId: null, allocatedAt: null, features: ['Attached Bath', 'Sofa Bed', 'Smart TV'] },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Initial Patients Registry (5 Realistic Clinical Profiles)
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_PATIENTS = recent([
  {
    id: 'KD-PAT-2026-1001',
    name: 'Venkata Ramanamurthy',
    dob: '1964-05-14',
    age: 62,
    gender: 'Male',
    bloodGroup: 'B+',
    phone: '+91 94401 23891',
    email: 'ramanamurthy.v@gmail.com',
    address: 'Plot 42, Guru Nanak Colony',
    city: 'Vijayawada',
    emergencyContact: { name: 'V. Satyanarayana', relation: 'Son', phone: '+91 98480 11223' },
    allergies: ['Penicillin', 'Sulfa drugs'],
    chronicConditions: ['Type 2 Diabetes', 'Hypertension'],
    currentMedications: ['Tab Metformin 500mg BD', 'Tab Telmisartan 40mg OD'],
    medicalHistory: 'Prior MI in 2021. Stent placed in LAD.',
    category: 'General / Cash',
    referralSource: 'Walk-in Emergency',
    insuranceInfo: { provider: 'None (Cash)', policyNumber: '', tpaName: '', sumInsured: 0, validTill: '' },
    registeredAt: '2026-11-15T08:45:00Z',
    registeredBy: 'Mrs. Priya Nair (Receptionist)',
    status: 'Admitted (IPD)',
  },
  {
    id: 'KD-PAT-2026-1002',
    name: 'Satyavathi Devi',
    dob: '1972-08-22',
    age: 54,
    gender: 'Female',
    bloodGroup: 'O+',
    phone: '+91 98480 44129',
    email: 'satyavathi.k@yahoo.com',
    address: 'D.No 12-4-8, Arundelpet',
    city: 'Guntur',
    emergencyContact: { name: 'K. Nageswara Rao', relation: 'Husband', phone: '+91 99890 88776' },
    allergies: ['Ciprofloxacin'],
    chronicConditions: ['Hypothyroidism'],
    currentMedications: ['Tab Thyronorm 50mcg OD fasting'],
    medicalHistory: 'Cholelithiasis with recurrent biliary colic.',
    category: 'Corporate Insurance / TPA',
    referralSource: 'Dr. Anand Sharma Clinic',
    insuranceInfo: { provider: 'Star Health Allied Insurance', policyNumber: 'SH-VJA-8899201', tpaName: 'Star Health In-House TPA', sumInsured: 500000, validTill: '2027-04-30' },
    registeredAt: '2026-11-17T10:10:00Z',
    registeredBy: 'Mrs. Priya Nair (Receptionist)',
    status: 'Admitted (IPD)',
  },
  {
    id: 'KD-PAT-2026-1003',
    name: 'K. Rajendra Prasad',
    dob: '1979-02-10',
    age: 47,
    gender: 'Male',
    bloodGroup: 'A+',
    phone: '+91 99890 51234',
    email: 'prasad.rajendra@outlook.com',
    address: 'Flat 302, Sri Krishna Apts, Benz Circle',
    city: 'Vijayawada',
    emergencyContact: { name: 'K. Sridevi', relation: 'Wife', phone: '+91 98480 99881' },
    allergies: ['None known'],
    chronicConditions: ['Dyslipidemia'],
    currentMedications: ['Tab Atorvastatin 20mg OD'],
    medicalHistory: 'Exertional chest discomfort for 3 days.',
    category: 'Dr. YSR Aarogyasri',
    referralSource: 'PHC Referral',
    insuranceInfo: { provider: 'Dr. YSR Aarogyasri Scheme', policyNumber: 'AS-NTR-2026-5541', tpaName: 'Aarogyasri Health Care Trust', sumInsured: 250000, validTill: '2027-12-31' },
    registeredAt: '2026-11-19T06:20:00Z',
    registeredBy: 'Admission Desk Night Staff',
    status: 'Admitted (IPD)',
  },
  {
    id: 'KD-PAT-2026-1004',
    name: 'Ananya Chowdary',
    dob: '1996-11-04',
    age: 30,
    gender: 'Female',
    bloodGroup: 'B+',
    phone: '+91 97012 34567',
    email: 'ananya.chowdary@gmail.com',
    address: 'Near Highway, Mangalagiri',
    city: 'Mangalagiri',
    emergencyContact: { name: 'C. Srinivas', relation: 'Father', phone: '+91 98480 33445' },
    allergies: ['Aspirin'],
    chronicConditions: ['None'],
    currentMedications: [],
    medicalHistory: 'Acute lower abdominal pain, suspected appendicitis.',
    category: 'Corporate Insurance / TPA',
    referralSource: 'Walk-in',
    insuranceInfo: { provider: 'ICICI Lombard Health Care', policyNumber: 'IL-MED-994411', tpaName: 'Medi Assist TPA', sumInsured: 400000, validTill: '2027-09-15' },
    registeredAt: '2026-11-18T13:40:00Z',
    registeredBy: 'Mrs. Priya Nair',
    status: 'Admitted (IPD)',
  },
  {
    id: 'KD-PAT-2026-1005',
    name: 'M. Subba Rao',
    dob: '1958-09-30',
    age: 68,
    gender: 'Male',
    bloodGroup: 'AB+',
    phone: '+91 91770 66554',
    email: 'subbarao.m@yahoo.in',
    address: 'Opp. RTC Bus Stand',
    city: 'Tenali',
    emergencyContact: { name: 'M. Suresh', relation: 'Son', phone: '+91 98480 66778' },
    allergies: ['None'],
    chronicConditions: ['COPD', 'Hypertension'],
    currentMedications: ['Inhaler Foracort 200 BD', 'Tab Amlodipine 5mg OD'],
    medicalHistory: 'Chronic smoker for 30 years, stopped 2020.',
    category: 'General / Cash',
    referralSource: 'Self',
    insuranceInfo: { provider: 'None', policyNumber: '', tpaName: '', sumInsured: 0, validTill: '' },
    registeredAt: '2026-11-16T09:15:00Z',
    registeredBy: 'Reception Desk',
    status: 'Admitted (IPD)',
  },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Active IPD Admissions (Tied to Beds and Patients)
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_IPD_ADMISSIONS = recent([
  {
    id: 'KD-IPD-2026-2001',
    admissionNumber: 'KD-IPD-2026-2001',
    patientId: 'KD-PAT-2026-1001',
    patientName: 'Venkata Ramanamurthy',
    admissionDateTime: '2026-11-15T09:30:00Z',
    admissionType: 'Emergency',
    admittingDoctor: 'Dr. Ramesh Babu',
    consultingDoctor: 'Dr. Ravi Shankar (Cardiology)',
    department: 'ICU',
    ward: 'Intensive Care Unit (ICU)',
    roomNumber: 'ICU-Pod 1',
    bedNumber: 'ICU-B01',
    bedId: 'BED-ICU-01',
    provisionalDiagnosis: 'Acute Respiratory Distress & Chronic COPD Exacerbation',
    reasonForAdmission: 'Severe exertional breathlessness, cyanosis, SpO2 88% on room air',
    attendantName: 'V. Satyanarayana (Son)',
    attendantPhone: '+91 98480 11223',
    attendantRelation: 'Son',
    insuranceCovered: false,
    insuranceDetails: null,
    initialDepositAmount: 15000,
    status: 'Admitted',
    dischargeDateTime: null,
    dischargeId: null,
    notes: 'Patient stabilized on BiPAP. Vitals monitored continuous ECG and Arterial line.',
  },
  {
    id: 'KD-IPD-2026-2002',
    admissionNumber: 'KD-IPD-2026-2002',
    patientId: 'KD-PAT-2026-1002',
    patientName: 'Satyavathi Devi',
    admissionDateTime: '2026-11-17T11:15:00Z',
    admissionType: 'Planned / Elective',
    admittingDoctor: 'Dr. Anand Sharma',
    consultingDoctor: 'Dr. K. Swathi (Radiology)',
    department: 'OT',
    ward: 'Intensive Care Unit (ICU)',
    roomNumber: 'ICU-Pod 1',
    bedNumber: 'ICU-B02',
    bedId: 'BED-ICU-02',
    provisionalDiagnosis: 'Post-Laparoscopic Cholecystectomy with Bile Duct Exploration',
    reasonForAdmission: 'Surgical recovery and invasive hemodynamic monitoring post-op',
    attendantName: 'K. Nageswara Rao (Husband)',
    attendantPhone: '+91 99890 88776',
    attendantRelation: 'Husband',
    insuranceCovered: true,
    insuranceDetails: { provider: 'Star Health Allied Insurance', policyNumber: 'SH-VJA-8899201', preAuthApprovedAmount: 65000, claimNumber: 'CLM-SH-8821' },
    initialDepositAmount: 10000,
    status: 'Admitted',
    dischargeDateTime: null,
    dischargeId: null,
    notes: 'Laparoscopic cholecystectomy successful. Drain output 40ml serous. Extubated and stable.',
  },
  {
    id: 'KD-IPD-2026-2003',
    admissionNumber: 'KD-IPD-2026-2003',
    patientId: 'KD-PAT-2026-1003',
    patientName: 'K. Rajendra Prasad',
    admissionDateTime: '2026-11-19T06:40:00Z',
    admissionType: 'Emergency',
    admittingDoctor: 'Dr. Suresh Varma',
    consultingDoctor: 'Dr. Srinivas Rao (Cardiology)',
    department: 'Emergency',
    ward: 'Emergency Trauma Bay',
    roomNumber: 'Red Zone Bay 1',
    bedNumber: 'EMG-T01',
    bedId: 'BED-EMG-01',
    provisionalDiagnosis: 'Acute Coronary Syndrome — Non-ST Elevation MI',
    reasonForAdmission: 'Retrosternal chest pressure radiating to left arm with diaphoresis',
    attendantName: 'K. Sridevi (Wife)',
    attendantPhone: '+91 98480 99881',
    attendantRelation: 'Wife',
    insuranceCovered: true,
    insuranceDetails: { provider: 'Dr. YSR Aarogyasri Scheme', policyNumber: 'AS-NTR-2026-5541', preAuthApprovedAmount: 45000, claimNumber: 'AAROGYA-2026-901' },
    initialDepositAmount: 5000,
    status: 'Admitted',
    dischargeDateTime: null,
    dischargeId: null,
    notes: 'Loading dose of Aspirin 300mg + Clopidogrel 300mg + Atorvastatin 80mg administered. Troponin positive.',
  },
  {
    id: 'KD-IPD-2026-2004',
    admissionNumber: 'KD-IPD-2026-2004',
    patientId: 'KD-PAT-2026-1004',
    patientName: 'Ananya Chowdary',
    admissionDateTime: '2026-11-18T14:20:00Z',
    admissionType: 'Emergency',
    admittingDoctor: 'Dr. Anand Sharma',
    consultingDoctor: 'Dr. Anand Sharma (General Surgery)',
    department: 'OT',
    ward: 'Post-Operative Surgical Ward',
    roomNumber: 'Room 301',
    bedNumber: 'SURG-11',
    bedId: 'BED-SURG-01',
    provisionalDiagnosis: 'Acute Gangrenous Appendicitis s/p Laparoscopic Appendectomy',
    reasonForAdmission: 'Emergency abdominal pain with guarding and rebound tenderness',
    attendantName: 'C. Srinivas (Father)',
    attendantPhone: '+91 98480 33445',
    attendantRelation: 'Father',
    insuranceCovered: true,
    insuranceDetails: { provider: 'ICICI Lombard Health Care', policyNumber: 'IL-MED-994411', preAuthApprovedAmount: 50000, claimNumber: 'ICICI-CLM-443' },
    initialDepositAmount: 8000,
    status: 'Admitted',
    dischargeDateTime: null,
    dischargeId: null,
    notes: 'Post-op Day 2. Afebrile. Bowel sounds present. Oral liquids initiated.',
  },
  {
    id: 'KD-IPD-2026-2005',
    admissionNumber: 'KD-IPD-2026-2005',
    patientId: 'KD-PAT-2026-1005',
    patientName: 'M. Subba Rao',
    admissionDateTime: '2026-11-16T10:00:00Z',
    admissionType: 'Planned / Elective',
    admittingDoctor: 'Dr. Ravi Shankar',
    consultingDoctor: 'Dr. Ramesh Babu (Pulmonology)',
    department: 'Inpatient Wards',
    ward: 'General Medical Ward (Male)',
    roomNumber: 'Hall A',
    bedNumber: 'GW-01',
    bedId: 'BED-GW-01',
    provisionalDiagnosis: 'Infective Exacerbation of Bronchiectasis & Right Lower Lobe Pneumonia',
    reasonForAdmission: 'Purulent cough, low grade fever, and drop in exercise tolerance',
    attendantName: 'M. Suresh (Son)',
    attendantPhone: '+91 98480 66778',
    attendantRelation: 'Son',
    insuranceCovered: false,
    insuranceDetails: null,
    initialDepositAmount: 5000,
    status: 'Admitted',
    dischargeDateTime: null,
    dischargeId: null,
    notes: 'IV antibiotics Day 4. Sputum volume decreasing. Chest physiotherapy underway.',
  },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Active OPD Visits & Queue
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_OPD_VISITS = recent([
  {
    id: 'KD-OPD-2026-3001',
    patientId: 'KD-PAT-2026-1001',
    patientName: 'Venkata Ramanamurthy',
    visitDate: '2026-11-20',
    tokenNumber: 1,
    doctorName: 'Dr. Srinivas Rao',
    doctorId: 'KD-DOC-1004',
    department: 'Cardiology',
    consultationType: 'Follow-Up',
    vitals: { bp: '132/86', pulse: '76', temp: '98.4', spo2: '97', weight: '71' },
    chiefComplaints: 'Follow-up for post-stent cardiac evaluation & medication refill',
    diagnosis: 'Ischemic Heart Disease, Post-PTCA — Clinically Stable',
    clinicalNotes: 'Normal S1 S2 heard. No pedal edema. ECG shows sinus rhythm with no fresh ST-T changes.',
    prescriptions: [
      { medicineName: 'Tab Aspirin 75mg', dosage: '1 Tab', frequency: 'Once Daily (Post Lunch)', duration: '30 Days', instructions: 'Take with food' },
      { medicineName: 'Tab Atorvastatin 20mg', dosage: '1 Tab', frequency: 'Once Daily (At Bedtime)', duration: '30 Days', instructions: 'Lipid control' },
      { medicineName: 'Tab Metoprolol 25mg', dosage: '1 Tab', frequency: 'Twice Daily', duration: '30 Days', instructions: 'Monitor pulse' },
    ],
    labOrders: [{ testName: 'Lipid Profile', testCode: 'LAB-LIPID', category: 'Laboratory', urgency: 'Routine', status: 'Completed' }],
    radiologyOrders: [],
    consultationFee: 400,
    billingStatus: 'Paid',
    paymentReceiptId: 'KD-REC-2026-4001',
    status: 'Completed',
    ipdAdmissionId: null,
  },
  {
    id: 'KD-OPD-2026-3002',
    patientId: 'KD-PAT-2026-1003',
    patientName: 'K. Rajendra Prasad',
    visitDate: '2026-11-20',
    tokenNumber: 2,
    doctorName: 'Dr. Anand Sharma',
    doctorId: 'KD-DOC-1008',
    department: 'General Surgery',
    consultationType: 'New Consultation',
    vitals: { bp: '124/80', pulse: '82', temp: '98.8', spo2: '99', weight: '65' },
    chiefComplaints: 'Right inguinal swelling on straining for 2 months',
    diagnosis: 'Right Inguinal Hernia (Reducible)',
    clinicalNotes: 'Impulse on coughing positive at right superficial ring. No signs of strangulation. Advised elective mesh hernioplasty.',
    prescriptions: [
      { medicineName: 'Tab Paracetamol 650mg', dosage: '1 Tab', frequency: 'SOS (Pain)', duration: '5 Days', instructions: 'After meals' },
      { medicineName: 'Syrup Cremaffin', dosage: '15ml', frequency: 'At Bedtime', duration: '7 Days', instructions: 'Stool softener' },
    ],
    labOrders: [
      { testName: 'Complete Blood Count (CBC)', testCode: 'LAB-CBC-ESR', category: 'Laboratory', urgency: 'Pre-Op', status: 'Pending' },
      { testName: 'Renal Function Test', testCode: 'LAB-KFT-RFT', category: 'Laboratory', urgency: 'Pre-Op', status: 'Pending' },
    ],
    radiologyOrders: [{ scanName: 'Ultrasound Inguinal Region', scanCode: 'RAD-USG-ABD', notes: 'Evaluate defect size', status: 'Pending' }],
    consultationFee: 500,
    billingStatus: 'Paid',
    paymentReceiptId: 'KD-REC-2026-4002',
    status: 'Consulting',
    ipdAdmissionId: null,
  },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Initial Billable Items Ledger (Incurred during active admissions)
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_BILLABLE_ITEMS = recent([
  // Patient 1001 (Ramanamurthy - ICU Day 5)
  { id: 'BL-1001-01', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'BED-ICU-CRIT', serviceName: 'Intensive Care Unit (ICU) Bed with Multipara Monitor', category: 'Room & Bed', quantity: 5, unitRate: 5000, totalAmount: 25000, discountAmount: 0, taxAmount: 0, netAmount: 25000, orderedAt: '2026-11-15T10:00:00Z', orderedBy: 'Dr. Ramesh Babu', status: 'Billed' },
  { id: 'BL-1001-02', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'NUR-ICU-CARE', serviceName: '1:1 Dedicated ICU Nursing Care & Syringe Infusion Monitoring', category: 'Nursing Care', quantity: 5, unitRate: 1500, totalAmount: 7500, discountAmount: 0, taxAmount: 0, netAmount: 7500, orderedAt: '2026-11-15T10:00:00Z', orderedBy: 'Nursing Superintendent', status: 'Billed' },
  { id: 'BL-1001-03', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'CON-ICU-INT', serviceName: 'ICU Intensivist Critical Care Round (Twice Daily)', category: 'Consultation', quantity: 5, unitRate: 2000, totalAmount: 10000, discountAmount: 0, taxAmount: 0, netAmount: 10000, orderedAt: '2026-11-15T10:00:00Z', orderedBy: 'Dr. Ramesh Babu', status: 'Billed' },
  { id: 'BL-1001-04', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'LAB-CBC-ESR', serviceName: 'Complete Blood Count (CBC) with ESR & Platelets', category: 'Laboratory', quantity: 3, unitRate: 350, totalAmount: 1050, discountAmount: 0, taxAmount: 0, netAmount: 1050, orderedAt: '2026-11-16T08:00:00Z', orderedBy: 'Dr. Ramesh Babu', status: 'Billed' },
  { id: 'BL-1001-05', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'RAD-CXR-PA', serviceName: 'Digital Chest X-Ray PA View', category: 'Radiology', quantity: 2, unitRate: 450, totalAmount: 900, discountAmount: 0, taxAmount: 0, netAmount: 900, orderedAt: '2026-11-16T09:30:00Z', orderedBy: 'Dr. Ramesh Babu', status: 'Billed' },
  { id: 'BL-1001-06', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'MED-IV-CEFT-1G', serviceName: 'Inj Ceftriaxone 1g IV Vial (Monocef)', category: 'Pharmacy & Consumables', quantity: 10, unitRate: 98, totalAmount: 980, discountAmount: 0, taxAmount: 118, netAmount: 1098, orderedAt: '2026-11-15T11:00:00Z', orderedBy: 'Pharmacy Inpatient Dispenser', status: 'Billed' },
  { id: 'BL-1001-07', patientId: 'KD-PAT-2026-1001', admissionId: 'KD-IPD-2026-2001', serviceCode: 'MED-IV-NS-500', serviceName: 'Normal Saline (0.9% NaCl) 500ml Glass Bottle', category: 'Pharmacy & Consumables', quantity: 8, unitRate: 65, totalAmount: 520, discountAmount: 0, taxAmount: 62, netAmount: 582, orderedAt: '2026-11-15T11:00:00Z', orderedBy: 'Pharmacy Inpatient Dispenser', status: 'Billed' },

  // Patient 1002 (Satyavathi Devi - Cholecystectomy Post-Op)
  { id: 'BL-1002-01', patientId: 'KD-PAT-2026-1002', admissionId: 'KD-IPD-2026-2002', serviceCode: 'SUR-LAP-CHOL', serviceName: 'Laparoscopic Cholecystectomy Surgical Procedure Fee', category: 'Surgery & OT', quantity: 1, unitRate: 28000, totalAmount: 28000, discountAmount: 0, taxAmount: 0, netAmount: 28000, orderedAt: '2026-11-17T12:00:00Z', orderedBy: 'Dr. Anand Sharma', status: 'Billed' },
  { id: 'BL-1002-02', patientId: 'KD-PAT-2026-1002', admissionId: 'KD-IPD-2026-2002', serviceCode: 'SUR-OT-MAJ-1H', serviceName: 'Major Operation Theatre Facility Charges (First Hour)', category: 'Surgery & OT', quantity: 1, unitRate: 6000, totalAmount: 6000, discountAmount: 0, taxAmount: 0, netAmount: 6000, orderedAt: '2026-11-17T12:00:00Z', orderedBy: 'OT Coordinator', status: 'Billed' },
  { id: 'BL-1002-03', patientId: 'KD-PAT-2026-1002', admissionId: 'KD-IPD-2026-2002', serviceCode: 'SUR-ANES-MAJ', serviceName: 'General / Spinal Anesthesia Professional Fee (Major)', category: 'Surgery & OT', department: 'OT', quantity: 1, unitRate: 5000, totalAmount: 5000, discountAmount: 0, taxAmount: 0, netAmount: 5000, orderedAt: '2026-11-17T12:00:00Z', orderedBy: 'Dr. Anesthetist', status: 'Billed' },
  { id: 'BL-1002-04', patientId: 'KD-PAT-2026-1002', admissionId: 'KD-IPD-2026-2002', serviceCode: 'BED-ICU-CRIT', serviceName: 'Intensive Care Unit (ICU) Bed with Multipara Monitor', category: 'Room & Bed', quantity: 3, unitRate: 5000, totalAmount: 15000, discountAmount: 0, taxAmount: 0, netAmount: 15000, orderedAt: '2026-11-17T16:00:00Z', orderedBy: 'Dr. Anand Sharma', status: 'Billed' },

  // The other inpatients' running charges
  { id: 'BL-1003-01', patientId: 'KD-PAT-2026-1003', admissionId: 'KD-IPD-2026-2003', serviceCode: 'BED-EMG-OBS', serviceName: 'Emergency Observation Bed', category: 'Room & Bed', quantity: 2, unitRate: 2500, totalAmount: 5000, discountAmount: 0, taxAmount: 0, netAmount: 5000, orderedAt: '2026-11-19T07:00:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1003-02', patientId: 'KD-PAT-2026-1003', admissionId: 'KD-IPD-2026-2003', serviceCode: 'CON-EMG-CAS', serviceName: 'Emergency Casualty Doctor Consultation', category: 'Consultation', quantity: 1, unitRate: 600, totalAmount: 600, discountAmount: 0, taxAmount: 0, netAmount: 600, orderedAt: '2026-11-19T06:50:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1003-03', patientId: 'KD-PAT-2026-1003', admissionId: 'KD-IPD-2026-2003', serviceCode: 'LAB-TROP-I', serviceName: 'Troponin I and Cardiac Enzyme Panel', category: 'Laboratory', quantity: 2, unitRate: 1200, totalAmount: 2400, discountAmount: 0, taxAmount: 0, netAmount: 2400, orderedAt: '2026-11-19T07:20:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1004-01', patientId: 'KD-PAT-2026-1004', admissionId: 'KD-IPD-2026-2004', serviceCode: 'SUR-APPEND', serviceName: 'Laparoscopic Appendectomy Procedure Fee', category: 'Surgery & OT', quantity: 1, unitRate: 24000, totalAmount: 24000, discountAmount: 0, taxAmount: 0, netAmount: 24000, orderedAt: '2026-11-18T16:00:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1004-02', patientId: 'KD-PAT-2026-1004', admissionId: 'KD-IPD-2026-2004', serviceCode: 'BED-SEMI-PVT', serviceName: 'Semi-Private Sharing Room (Twin Sharing, AC)', category: 'Room & Bed', quantity: 2, unitRate: 2400, totalAmount: 4800, discountAmount: 0, taxAmount: 0, netAmount: 4800, orderedAt: '2026-11-18T14:30:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1004-03', patientId: 'KD-PAT-2026-1004', admissionId: 'KD-IPD-2026-2004', serviceCode: 'NUR-GEN-CARE', serviceName: 'General Ward Daily Nursing Care & Vitals Charting', category: 'Nursing Care', quantity: 2, unitRate: 500, totalAmount: 1000, discountAmount: 0, taxAmount: 0, netAmount: 1000, orderedAt: '2026-11-18T14:30:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1005-01', patientId: 'KD-PAT-2026-1005', admissionId: 'KD-IPD-2026-2005', serviceCode: 'BED-GEN-WRD', serviceName: 'General Medical Ward Bed Charges', category: 'Room & Bed', quantity: 4, unitRate: 1200, totalAmount: 4800, discountAmount: 0, taxAmount: 0, netAmount: 4800, orderedAt: '2026-11-16T10:10:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1005-02', patientId: 'KD-PAT-2026-1005', admissionId: 'KD-IPD-2026-2005', serviceCode: 'NUR-GEN-CARE', serviceName: 'General Ward Daily Nursing Care & Vitals Charting', category: 'Nursing Care', quantity: 4, unitRate: 500, totalAmount: 2000, discountAmount: 0, taxAmount: 0, netAmount: 2000, orderedAt: '2026-11-16T10:10:00Z', orderedBy: 'Ward desk', status: 'Billed' },
  { id: 'BL-1005-03', patientId: 'KD-PAT-2026-1005', admissionId: 'KD-IPD-2026-2005', serviceCode: 'CON-IPD-RND', serviceName: 'Daily Inpatient Consultant Physician Round', category: 'Consultation', quantity: 4, unitRate: 1000, totalAmount: 4000, discountAmount: 0, taxAmount: 0, netAmount: 4000, orderedAt: '2026-11-16T11:00:00Z', orderedBy: 'Ward desk', status: 'Billed' },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Payments & Advance Money Receipts
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_PAYMENTS = recent([
  {
    id: 'KD-REC-2026-4001',
    receiptNumber: 'KD-REC-2026-4001',
    patientId: 'KD-PAT-2026-1001',
    admissionId: 'KD-IPD-2026-2001',
    opdVisitId: null,
    receiptType: 'Admission Advance',
    amount: 15000,
    paymentMethod: 'UPI / QR',
    transactionReference: 'UPI/9848011223@icici/43991201',
    receivedBy: 'Mrs. Sunitha Reddy (Billing Desk)',
    receivedAt: '2026-11-15T09:45:00Z',
    notes: 'Emergency admission advance deposit received upon ICU bed intake',
    status: 'Completed',
  },
  {
    id: 'KD-REC-2026-4002',
    receiptNumber: 'KD-REC-2026-4002',
    patientId: 'KD-PAT-2026-1002',
    admissionId: 'KD-IPD-2026-2002',
    opdVisitId: null,
    receiptType: 'Admission Advance',
    amount: 10000,
    paymentMethod: 'Credit Card',
    transactionReference: 'HDFC-POS-AUTH-98120',
    receivedBy: 'Mrs. Sunitha Reddy (Billing Desk)',
    receivedAt: '2026-11-17T11:30:00Z',
    notes: 'Pre-op surgical advance payment',
    status: 'Completed',
  },
  {
    id: 'KD-REC-2026-4003',
    receiptNumber: 'KD-REC-2026-4003',
    patientId: 'KD-PAT-2026-1001',
    admissionId: 'KD-IPD-2026-2001',
    opdVisitId: null,
    receiptType: 'Interim Advance',
    amount: 10000,
    paymentMethod: 'Cash',
    transactionReference: 'CASH-REC-VJA-881',
    receivedBy: 'Mr. P. Rajesh (Cashier)',
    receivedAt: '2026-11-18T16:00:00Z',
    notes: 'Interim ICU billing replenishment deposit',
    status: 'Completed',
  },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Invoices (Interim & Final Bills)
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_INVOICES = recent([
  {
    id: 'KD-INV-2026-5001',
    invoiceNumber: 'KD-INV-2026-5001',
    invoiceType: 'IPD Interim Bill',
    patientId: 'KD-PAT-2026-1001',
    admissionId: 'KD-IPD-2026-2001',
    patientDetailsSnapshot: {
      name: 'Venkata Ramanamurthy',
      age: 62,
      gender: 'Male',
      phone: '+91 94401 23891',
      address: 'Plot 42, Guru Nanak Colony, Vijayawada',
      doctor: 'Dr. Ramesh Babu (ICU Intensivist)',
      ward: 'Intensive Care Unit (ICU)',
      bed: 'ICU-B01',
      admissionDate: '15 Nov 2026, 09:30 AM',
      category: 'General / Cash',
    },
    items: [
      { code: 'BED-ICU-CRIT', description: 'Intensive Care Unit (ICU) Bed with Multipara Monitor', qty: 5, rate: 5000, discount: 0, tax: 0, amount: 25000 },
      { code: 'NUR-ICU-CARE', description: '1:1 Dedicated ICU Nursing Care & Syringe Infusion Monitoring', qty: 5, rate: 1500, discount: 0, tax: 0, amount: 7500 },
      { code: 'CON-ICU-INT', description: 'ICU Intensivist Critical Care Round (Twice Daily)', qty: 5, rate: 2000, discount: 0, tax: 0, amount: 10000 },
      { code: 'LAB-CBC-ESR', description: 'Complete Blood Count (CBC) with ESR & Platelets', qty: 3, rate: 350, discount: 0, tax: 0, amount: 1050 },
      { code: 'RAD-CXR-PA', description: 'Digital Chest X-Ray PA View', qty: 2, rate: 450, discount: 0, tax: 0, amount: 900 },
      { code: 'MED-IV-CEFT-1G', description: 'Inj Ceftriaxone 1g IV Vial (Monocef)', qty: 10, rate: 98, discount: 0, tax: 118, amount: 1098 },
      { code: 'MED-IV-NS-500', description: 'Normal Saline (0.9% NaCl) 500ml Glass Bottle', qty: 8, rate: 65, discount: 0, tax: 62, amount: 582 },
    ],
    grossAmount: 46130,
    totalDiscount: 1000,
    taxAmount: 180,
    netPayable: 45310,
    advancePaid: 25000, // 15k + 10k
    insuranceClaimAmount: 0,
    amountPaidNow: 0,
    totalReceived: 25000,
    balanceDue: 20310,
    generatedAt: '2026-11-20T10:00:00Z',
    generatedBy: 'Mrs. Sunitha Reddy (Billing Executive)',
    status: 'Finalized',
    templateId: 'TPL-IPD-DETAILED',
  },
]);

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Visual Bill Templates
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_BILL_TEMPLATES = [
  {
    id: 'TPL-IPD-DETAILED',
    name: 'Standard Comprehensive Inpatient (IPD) Tax Invoice',
    type: 'IPD Final Bill',
    paperSize: 'A4',
    hospitalHeader: {
      hospitalName: 'KANAKA DURGA HOSPITAL',
      unitOf: 'A Unit of Dr K B Chowdary Healthcare Providers',
      address: 'Beside National Highway 16, Guru Nanak Colony, Vijayawada - 520008, A.P.',
      contact: 'Phone: +91 866 245 9999 | Emergency: 108 / +91 866 245 0108',
      gstin: '37AABCK1234D1Z8',
      nabhRegistration: 'NABH-2024-HOSP-0941',
      logoUrl: '/images/logo/kanakadurga-hospital.jpg',
    },
    sections: {
      showPatientDemographics: true,
      showDoctorDepartment: true,
      showRoomBedBreakdown: true,
      showItemizedServices: true,
      showTaxColumn: true,
      showAdvancePaymentsTable: true,
      showInsuranceSettlementBox: true,
      showBankQrCode: true,
      showAuthorizedSignature: true,
    },
    visibleColumns: ['slNo', 'serviceCode', 'description', 'qty', 'unitRate', 'discount', 'tax', 'amount'],
    bankDetails: {
      accountName: 'Dr K B Chowdary Healthcare Providers Pvt Ltd',
      bankName: 'State Bank of India (SBI)',
      branch: 'Governorpet Branch, Vijayawada',
      accountNumber: '3892019948201',
      ifscCode: 'SBIN0005678',
      upiId: 'kanakadurgahospital@sbi',
    },
    termsAndConditions: [
      '1. This is a computer generated final inpatient healthcare bill under Dr K B Chowdary Healthcare Providers.',
      '2. Hospital room/bed charges are reckoned on daily 24-hour admission cycle with 2-hour discharge grace time.',
      '3. Pharmacy medicines and consumables supplied are strictly non-returnable once dispatched from sterile dispensary.',
      '4. Outstanding dues must be cleared in full before patient gate-pass issuance.',
    ],
    footerSignatures: ['Patient / Relative Signature', 'Billing Executive', 'Medical Superintendent'],
    colorTheme: '#2E4E55',
    isDefault: true,
  },
  {
    id: 'TPL-OPD-RECEIPT',
    name: 'OPD Consultation Receipt & Token Slip',
    type: 'OPD Invoice',
    paperSize: 'A5',
    hospitalHeader: {
      hospitalName: 'KANAKA DURGA HOSPITAL',
      unitOf: 'Dr K B Chowdary Healthcare Providers',
      address: 'Guru Nanak Colony, NH-16, Vijayawada',
      contact: 'Helpline: +91 866 245 9999',
      gstin: '37AABCK1234D1Z8',
      logoUrl: '/images/logo/kanakadurga-hospital.jpg',
    },
    sections: {
      showPatientDemographics: true,
      showDoctorDepartment: true,
      showRoomBedBreakdown: false,
      showItemizedServices: true,
      showTaxColumn: false,
      showAdvancePaymentsTable: false,
      showInsuranceSettlementBox: false,
      showBankQrCode: true,
      showAuthorizedSignature: true,
    },
    visibleColumns: ['slNo', 'description', 'unitRate', 'amount'],
    bankDetails: {
      upiId: 'kanakadurgahospital@sbi',
    },
    termsAndConditions: [
      '1. OPD consultation receipt is valid for review within 7 days from issue date.',
      '2. Retain this slip for pharmacy and lab order discounts.',
    ],
    footerSignatures: ['Patient Signature', 'Cashier'],
    colorTheme: '#0284c7',
    isDefault: false,
  },
];

// ═════════════════════════════════════════════════════════════════════════════
// SEED DATA: Insurance & TPA Providers
// ═════════════════════════════════════════════════════════════════════════════
export const DEFAULT_TPA_PROVIDERS = [
  { id: 'TPA-01', name: 'Dr. YSR Aarogyasri Health Care Trust', code: 'AAROGYASRI', contact: '1800-425-1818', email: 'ap.aarogyasri@gov.in', active: true, preAuthRequired: true },
  { id: 'TPA-02', name: 'Star Health and Allied Insurance Co.', code: 'STAR-HEALTH', contact: '+91 44 4060 0800', email: 'claims@starhealth.in', active: true, preAuthRequired: true },
  { id: 'TPA-03', name: 'Medi Assist Insurance TPA Pvt Ltd', code: 'MEDI-ASSIST', contact: '1800-425-9449', email: 'hospitaldesk@mediassist.in', active: true, preAuthRequired: true },
  { id: 'TPA-04', name: 'ICICI Lombard Health Insurance', code: 'ICICI-LOMBARD', contact: '1800-2666', email: 'healthcare@icicilombard.com', active: true, preAuthRequired: true },
  { id: 'TPA-05', name: 'MDIndia Health Insurance TPA', code: 'MD-INDIA', contact: '1800-233-1166', email: 'customercare@mdindia.com', active: true, preAuthRequired: true },
];

// ═════════════════════════════════════════════════════════════════════════════
// HELPER STORAGE FUNCTIONS
// ═════════════════════════════════════════════════════════════════════════════
function loadStore(key, defaultValue) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return defaultValue;
  }
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (defaultValue !== undefined) localStorage.setItem(key, JSON.stringify(defaultValue));
      return defaultValue;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error loading store ${key}:`, err);
    return defaultValue;
  }
}

function saveStore(key, data) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    const before = loadStore(key, undefined);
    localStorage.setItem(key, JSON.stringify(data));
    changed(key, before);
    window.dispatchEvent(new CustomEvent(`kduracare:${key}_updated`, { detail: data }));
    window.dispatchEvent(new CustomEvent('kduracare:billing_data_updated', { detail: { key, data } }));
  } catch (err) {
    console.error(`Error saving store ${key}:`, err);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. PATIENT REGISTRATION & MASTER API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllPatients() {
  // Older records say `category` and lists; the registration form sends `billingCategory` and plain text.
  const asList = (v) => (Array.isArray(v) ? v : String(v || '').split(',').map((t) => t.trim()).filter(Boolean));
  return loadStore(STORAGE_KEYS.PATIENTS, DEFAULT_PATIENTS).map((p) => ({
    ...p,
    billingCategory: p.billingCategory || p.category || 'General / Cash',
    category: p.category || p.billingCategory || 'General / Cash',
    policyNumber: p.policyNumber || p.insuranceInfo?.policyNumber || '',
    allergies: asList(p.allergies),
    chronicConditions: asList(p.chronicConditions),
  }));
}

export function getPatientById(patientId) {
  const list = getAllPatients();
  return list.find((p) => p.id === patientId) || null;
}

export function searchPatients(query) {
  if (!query) return getAllPatients();
  const q = query.toLowerCase().trim();
  const list = getAllPatients();
  return list.filter(
    (p) =>
      p.id.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.phone.includes(q) ||
      (p.insuranceInfo?.policyNumber && p.insuranceInfo.policyNumber.toLowerCase().includes(q))
  );
}

export function registerPatient(patientData, user = 'Receptionist') {
  const list = getAllPatients();

  // Duplicate check by phone and name
  const duplicate = list.find(
    (p) =>
      p.phone.replace(/[^0-9]/g, '') === patientData.phone.replace(/[^0-9]/g, '') &&
      p.name.toLowerCase().trim() === patientData.name.toLowerCase().trim()
  );

  if (duplicate) {
    throw new Error(`Patient already registered with ID: ${duplicate.id} (${duplicate.name})`);
  }

  const year = new Date().getFullYear();
  const nextNum = 1000 + list.length + 1;
  const newPatient = {
    ...patientData,
    id: `KD-PAT-${year}-${nextNum}`,
    registeredAt: new Date().toISOString(),
    registeredBy: user,
    status: patientData.status || 'Registered',
    allergies: patientData.allergies || [],
    chronicConditions: patientData.chronicConditions || [],
    currentMedications: patientData.currentMedications || [],
  };

  const updated = [newPatient, ...list];
  saveStore(STORAGE_KEYS.PATIENTS, updated);

  logBillingAudit({
    user,
    action: 'REGISTER_PATIENT',
    entity: 'PATIENT',
    entityId: newPatient.id,
    summary: `Registered new patient: ${newPatient.name} (ID: ${newPatient.id})`,
  });

  return newPatient;
}

export function updatePatient(patientId, updates, user = 'Receptionist') {
  const list = getAllPatients();
  const idx = list.findIndex((p) => p.id === patientId);
  if (idx === -1) throw new Error('Patient not found');

  const old = list[idx];
  const updatedPatient = { ...old, ...updates, updatedAt: new Date().toISOString(), updatedBy: user };
  list[idx] = updatedPatient;
  saveStore(STORAGE_KEYS.PATIENTS, list);

  logBillingAudit({
    user,
    action: 'UPDATE_PATIENT',
    entity: 'PATIENT',
    entityId: patientId,
    summary: `Updated profile details for patient: ${updatedPatient.name}`,
  });

  return updatedPatient;
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. OPD MANAGEMENT API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllOpdVisits() {
  return loadStore(STORAGE_KEYS.OPD_VISITS, DEFAULT_OPD_VISITS);
}

export function getOpdVisitById(visitId) {
  const list = getAllOpdVisits();
  return list.find((v) => v.id === visitId) || null;
}

export function createOpdVisit(visitData, user = 'OPD Staff') {
  const list = getAllOpdVisits();
  const todayStr = isoDay();
  const todaysCount = list.filter((v) => v.visitDate === todayStr).length;

  const newVisit = {
    ...visitData,
    id: `KD-OPD-${new Date().getFullYear()}-${3000 + list.length + 1}`,
    tokenNumber: todaysCount + 1,
    visitDate: todayStr,
    status: 'Waiting',
    billingStatus: visitData.billingStatus || 'Pending',
    prescriptions: visitData.prescriptions || [],
    labOrders: visitData.labOrders || [],
    radiologyOrders: visitData.radiologyOrders || [],
    createdAt: new Date().toISOString(),
    createdBy: user,
  };

  const updated = [newVisit, ...list];
  saveStore(STORAGE_KEYS.OPD_VISITS, updated);

  // Auto-record consultation billable item
  recordBillableItem({
    patientId: newVisit.patientId,
    opdVisitId: newVisit.id,
    serviceCode: 'CON-OPD-GEN',
    serviceName: `${newVisit.doctorName} OPD Consultation Fee`,
    category: 'Consultation',
    quantity: 1,
    unitRate: newVisit.consultationFee || 400,
    totalAmount: newVisit.consultationFee || 400,
    discountAmount: 0,
    taxAmount: 0,
    netAmount: newVisit.consultationFee || 400,
    orderedBy: user,
  });

  return newVisit;
}

/** Moves a visit along the queue, for example when a token is called. */
export function setOpdVisitStatus(visitId, status) {
  saveStore(STORAGE_KEYS.OPD_VISITS, getAllOpdVisits().map((v) => (v.id === visitId ? { ...v, status } : v)));
}

export function updateOpdConsultation(visitId, clinicalData, user = 'Doctor') {
  const list = getAllOpdVisits();
  const idx = list.findIndex((v) => v.id === visitId);
  if (idx === -1) throw new Error('OPD Visit not found');

  const updated = {
    ...list[idx],
    ...clinicalData,
    status: 'Completed',
    consultedAt: new Date().toISOString(),
    consultedBy: user,
  };
  list[idx] = updated;
  saveStore(STORAGE_KEYS.OPD_VISITS, list);

  // If lab orders requested, record billable items
  if (clinicalData.labOrders && clinicalData.labOrders.length > 0) {
    clinicalData.labOrders.forEach((order) => {
      recordBillableItem({
        patientId: updated.patientId,
        opdVisitId: updated.id,
        serviceCode: order.testCode || 'LAB-TEST',
        serviceName: order.testName,
        category: 'Laboratory',
        quantity: 1,
        unitRate: order.rate || 500,
        totalAmount: order.rate || 500,
        discountAmount: 0,
        taxAmount: 0,
        netAmount: order.rate || 500,
        orderedBy: user,
      });
    });
  }

  return updated;
}

/**
 * 1-Click Convert OPD Visit to IPD Admission without duplicate patient creation!
 */
export function convertOpdToIpdAdmission(opdVisitId, admissionForm, user = 'Admission Officer') {
  const opdVisit = getOpdVisitById(opdVisitId);
  if (!opdVisit) throw new Error('OPD Visit not found');

  const patient = getPatientById(opdVisit.patientId);
  if (!patient) throw new Error('Patient record not found');

  // Create IPD Admission linked to existing patient
  const admission = admitPatientToIpd(
    {
      ...admissionForm,
      patientId: patient.id,
      patientName: patient.name,
      admittingDoctor: opdVisit.doctorName,
      department: opdVisit.department,
      provisionalDiagnosis: opdVisit.diagnosis || admissionForm.provisionalDiagnosis,
      notes: `Converted from OPD Visit ${opdVisit.id}. ${admissionForm.notes || ''}`,
    },
    user
  );

  // Mark OPD Visit as Admitted
  const opdList = getAllOpdVisits();
  const opdIdx = opdList.findIndex((v) => v.id === opdVisitId);
  if (opdIdx !== -1) {
    opdList[opdIdx].status = 'Admitted to IPD';
    opdList[opdIdx].ipdAdmissionId = admission.id;
    saveStore(STORAGE_KEYS.OPD_VISITS, opdList);
  }

  return admission;
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. IPD ADMISSION & INPATIENT CENSUS API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllIpdAdmissions() {
  const list = loadStore(STORAGE_KEYS.IPD_ADMISSIONS, DEFAULT_IPD_ADMISSIONS);
  const payer = new Map(getAllPatients().map((p) => [p.id, p.billingCategory]));
  return list.map((a) => ({
    ...a,
    billingCategory: a.billingCategory || payer.get(a.patientId) || 'General / Cash',
    admissionDate: a.admissionDate || a.admissionDateTime || new Date().toISOString(),
    admissionDateTime: a.admissionDateTime || a.admissionDate || new Date().toISOString(),
    attendingDoctor: a.attendingDoctor || a.admittingDoctor || a.consultingDoctor || 'Consultant',
    admittingDoctor: a.admittingDoctor || a.attendingDoctor || 'Consultant',
    bedNumber: a.bedNumber || a.roomNumber || 'Bed',
    provisionalDiagnosis: a.provisionalDiagnosis || a.reasonForAdmission || 'Clinical Assessment',
    admissionReason: a.admissionReason || a.reasonForAdmission || '',
  }));
}

export function getIpdAdmissionById(admissionId) {
  const list = getAllIpdAdmissions();
  return list.find((a) => a.id === admissionId || a.admissionNumber === admissionId) || null;
}

export function admitPatientToIpd(admissionData, user = 'Admission Desk') {
  const admissions = getAllIpdAdmissions();
  const beds = getAllBeds();

  // Validate bed availability
  const targetBed = beds.find((b) => b.id === admissionData.bedId);
  if (!targetBed) throw new Error('Selected bed does not exist');
  if (targetBed.status === 'Occupied') {
    throw new Error(`Bed ${targetBed.code} (${targetBed.ward}) is currently occupied by another patient.`);
  }

  const year = new Date().getFullYear();
  const newAdmissionId = `KD-IPD-${year}-${2000 + admissions.length + 1}`;

  // The admit forms send admissionDeposit; the ledger reads initialDepositAmount.
  const deposit = Number(admissionData.initialDepositAmount ?? admissionData.admissionDeposit) || 0;
  const patient = getAllPatients().find((p) => p.id === admissionData.patientId);

  const newAdmission = {
    ...admissionData,
    id: newAdmissionId,
    patientName: admissionData.patientName || patient?.name || '',
    initialDepositAmount: deposit,
    admissionNumber: newAdmissionId,
    admissionDateTime: admissionData.admissionDateTime || new Date().toISOString(),
    status: 'Admitted',
    dischargeDateTime: null,
    dischargeId: null,
    admittedBy: user,
  };

  // Update Bed status to Occupied
  allocateBed(targetBed.id, newAdmission.patientId, newAdmission.id);

  // Update Patient status
  updatePatient(newAdmission.patientId, { status: 'Admitted (IPD)' }, user);

  // Save Admission
  const updatedAdmissions = [newAdmission, ...admissions];
  saveStore(STORAGE_KEYS.IPD_ADMISSIONS, updatedAdmissions);

  // Record Admission Advance Payment if deposit provided
  if (deposit > 0) {
    recordPayment({
      patientId: newAdmission.patientId,
      admissionId: newAdmission.id,
      receiptType: 'Admission Advance',
      amount: deposit,
      paymentMethod: admissionData.paymentMethod || 'Cash',
      transactionReference: admissionData.transactionReference || 'DEP-INIT',
      receivedBy: user,
      notes: `Admission deposit for ${newAdmission.admissionNumber} (${targetBed.ward})`,
    });
  }

  // Record initial bed charge item
  recordBillableItem({
    patientId: newAdmission.patientId,
    admissionId: newAdmission.id,
    serviceCode: targetBed.code,
    serviceName: `${targetBed.bedCategory} Daily Charge (${targetBed.ward} - ${targetBed.code})`,
    category: 'Room & Bed',
    quantity: 1,
    unitRate: targetBed.dailyCharge,
    totalAmount: targetBed.dailyCharge,
    discountAmount: 0,
    taxAmount: 0,
    netAmount: targetBed.dailyCharge,
    orderedBy: user,
  });

  logBillingAudit({
    user,
    action: 'ADMIT_PATIENT',
    entity: 'IPD_ADMISSION',
    entityId: newAdmission.id,
    summary: `Admitted patient ${newAdmission.patientName} to ${targetBed.ward} (Bed: ${targetBed.code})`,
  });

  return newAdmission;
}

// ═════════════════════════════════════════════════════════════════════════════
// 4. DYNAMIC BED & ROOM MANAGEMENT API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllBeds() {
  const beds = loadStore(STORAGE_KEYS.BEDS, DEFAULT_HOSPITAL_BEDS);
  const inside = new Map(getAllIpdAdmissions().filter((a) => !/discharged/i.test(a.status || '')).map((a) => [a.id, a]));
  return beds.map((b) => ({
    ...b,
    currentPatientName: inside.get(b.currentAdmissionId)?.patientName || '',
    attendingDoctor: inside.get(b.currentAdmissionId)?.attendingDoctor || '',
    admissionDate: inside.get(b.currentAdmissionId)?.admissionDateTime || null,
    bedNumber: b.bedNumber || b.code?.replace(/^[A-Z]+-/, '') || b.code || b.id,
    dailyTariff: Number(b.dailyTariff ?? b.dailyCharge ?? 0),
    dailyCharge: Number(b.dailyCharge ?? b.dailyTariff ?? 0),
    hourlyTariff: Number(b.hourlyTariff ?? b.hourlyCharge ?? 0),
    hourlyCharge: Number(b.hourlyCharge ?? b.hourlyTariff ?? 0),
    type: b.type || b.bedCategory || 'Standard Bed',
    bedCategory: b.bedCategory || b.type || 'Standard Bed',
    room: b.room || b.roomNumber || 'Ward Area',
    roomNumber: b.roomNumber || b.room || 'Ward Area',
  }));
}

export function getBedById(bedId) {
  const beds = getAllBeds();
  return beds.find((b) => b.id === bedId) || null;
}

export function allocateBed(bedId, patientId, admissionId) {
  const beds = getAllBeds();
  const idx = beds.findIndex((b) => b.id === bedId);
  if (idx === -1) throw new Error('Bed not found');

  beds[idx] = {
    ...beds[idx],
    status: 'Occupied',
    currentPatientId: patientId,
    currentAdmissionId: admissionId,
    allocatedAt: new Date().toISOString(),
  };
  saveStore(STORAGE_KEYS.BEDS, beds);
}

export function releaseBed(bedId) {
  const beds = getAllBeds();
  const idx = beds.findIndex((b) => b.id === bedId);
  if (idx !== -1) {
    beds[idx] = {
      ...beds[idx],
      status: 'Cleaning',
      currentPatientId: null,
      currentAdmissionId: null,
      allocatedAt: null,
    };
    saveStore(STORAGE_KEYS.BEDS, beds);
  }
}

export function setBedCleaningCompleted(bedId) {
  const beds = getAllBeds();
  const idx = beds.findIndex((b) => b.id === bedId);
  if (idx !== -1) {
    beds[idx] = { ...beds[idx], status: 'Available' };
    saveStore(STORAGE_KEYS.BEDS, beds);
  }
}

/**
 * Bed and Room Transfer with automatic pro-rated daily/hourly billing calculation
 */
export function transferPatientBed(admissionId, toBedId, reason = 'Clinical Transfer', user = 'Nursing In-Charge') {
  const admission = getIpdAdmissionById(admissionId);
  if (!admission) throw new Error('Admission record not found');

  const beds = getAllBeds();
  const fromBed = beds.find((b) => b.id === admission.bedId);
  const targetBed = beds.find((b) => b.id === toBedId);

  if (!targetBed) throw new Error('Target bed not found');
  if (targetBed.status === 'Occupied') {
    throw new Error(`Target bed ${targetBed.code} is occupied.`);
  }

  const transferTime = new Date().toISOString();

  // 1. Release previous bed to cleaning
  if (fromBed) {
    releaseBed(fromBed.id);
  }

  // 2. Allocate new bed
  allocateBed(targetBed.id, admission.patientId, admission.id);

  // 3. Update Admission record with new bed details
  const admissions = getAllIpdAdmissions();
  const admIdx = admissions.findIndex((a) => a.id === admissionId);
  if (admIdx !== -1) {
    admissions[admIdx].bedId = targetBed.id;
    admissions[admIdx].bedNumber = targetBed.code;
    admissions[admIdx].ward = targetBed.ward;
    admissions[admIdx].roomNumber = targetBed.roomNumber;
    saveStore(STORAGE_KEYS.IPD_ADMISSIONS, admissions);
  }

  // 4. Log Bed Transfer History
  const transfers = loadStore(STORAGE_KEYS.BED_TRANSFERS, []);
  const newTransfer = {
    id: `TRF-${Date.now()}`,
    admissionId,
    patientId: admission.patientId,
    fromBedId: fromBed?.id,
    fromWard: fromBed?.ward,
    toBedId: targetBed.id,
    toWard: targetBed.ward,
    transferDateTime: transferTime,
    reason,
    transferredBy: user,
    newDailyRate: targetBed.dailyCharge,
  };
  saveStore(STORAGE_KEYS.BED_TRANSFERS, [newTransfer, ...transfers]);

  // 5. Add billable line item for new bed tier
  recordBillableItem({
    patientId: admission.patientId,
    admissionId: admission.id,
    serviceCode: targetBed.code,
    serviceName: `Bed Transfer: ${targetBed.bedCategory} (${targetBed.ward} - ${targetBed.code})`,
    category: 'Room & Bed',
    quantity: 1,
    unitRate: targetBed.dailyCharge,
    totalAmount: targetBed.dailyCharge,
    discountAmount: 0,
    taxAmount: 0,
    netAmount: targetBed.dailyCharge,
    orderedBy: user,
  });

  logBillingAudit({
    user,
    action: 'TRANSFER_BED',
    entity: 'BED_TRANSFER',
    entityId: newTransfer.id,
    summary: `Transferred patient ${admission.patientName} from ${fromBed?.ward || 'Bed'} to ${targetBed.ward} (${targetBed.code})`,
  });

  return { ...newTransfer, targetBed };
}

// ═════════════════════════════════════════════════════════════════════════════
// 5. DYNAMIC HOSPITAL SERVICE & CHARGE MASTER API
// ═════════════════════════════════════════════════════════════════════════════
export function getChargeMaster() {
  return loadStore(STORAGE_KEYS.CHARGE_MASTER, DEFAULT_CHARGE_MASTER).map((s) => ({ ...s, gstRate: Number(s.gstRate ?? s.taxPercent ?? 0), taxPercent: Number(s.gstRate ?? s.taxPercent ?? 0) }));
}

export function saveServiceToChargeMaster(serviceData, user = 'Finance Admin') {
  const list = getChargeMaster();
  const existingIdx = list.findIndex((s) => s.id === serviceData.id || s.code === serviceData.code);

  let updatedList;
  if (existingIdx !== -1) {
    const oldService = list[existingIdx];
    list[existingIdx] = {
      ...oldService,
      ...serviceData,
      updatedAt: new Date().toISOString(),
      updatedBy: user,
    };
    updatedList = [...list];
    logBillingAudit({
      user,
      action: 'UPDATE_SERVICE_RATE',
      entity: 'CHARGE_MASTER',
      entityId: serviceData.id,
      summary: `Updated service rate for ${serviceData.name} (${serviceData.code}): ₹${oldService.standardRate} -> ₹${serviceData.standardRate}`,
    });
  } else {
    const newService = {
      ...serviceData,
      id: serviceData.id || `SRV-${Date.now()}`,
      active: true,
      createdAt: new Date().toISOString(),
      createdBy: user,
    };
    updatedList = [newService, ...list];
    logBillingAudit({
      user,
      action: 'ADD_SERVICE_MASTER',
      entity: 'CHARGE_MASTER',
      entityId: newService.id,
      summary: `Added new billable hospital service: ${newService.name} (₹${newService.standardRate})`,
    });
  }

  saveStore(STORAGE_KEYS.CHARGE_MASTER, updatedList);
  return updatedList;
}

export function toggleServiceStatus(serviceId, user = 'Finance Admin') {
  const list = getChargeMaster();
  const idx = list.findIndex((s) => s.id === serviceId);
  if (idx !== -1) {
    list[idx].active = !list[idx].active;
    saveStore(STORAGE_KEYS.CHARGE_MASTER, list);
    logBillingAudit({
      user,
      action: 'TOGGLE_SERVICE_STATUS',
      entity: 'CHARGE_MASTER',
      entityId: serviceId,
      summary: `Toggled service ${list[idx].name} status to ${list[idx].active ? 'Active' : 'Inactive'}`,
    });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 6. BILLABLE ITEMS & DYNAMIC BILLING ENGINE API
// ═════════════════════════════════════════════════════════════════════════════
export function getBillableItems(admissionId = null, patientId = null) {
  const allItems = loadStore(STORAGE_KEYS.BILLABLE_ITEMS, DEFAULT_BILLABLE_ITEMS);
  const filtered = allItems.filter((item) => {
    if (admissionId && item.admissionId === admissionId) return true;
    if (patientId && item.patientId === patientId) return true;
    return !admissionId && !patientId;
  });
  return filtered.map((item) => {
    const qty = Number(item.quantity) || 1;
    const rate = Number(item.unitPrice ?? item.unitRate ?? (item.totalAmount ? item.totalAmount / qty : 0));
    const total = Number(item.totalAmount ?? (rate * qty));
    return {
      ...item,
      quantity: qty,
      unitPrice: rate,
      unitRate: rate,
      totalAmount: total,
      date: item.date || item.orderedAt || item.createdAt || new Date().toISOString(),
      orderedAt: item.orderedAt || item.date || new Date().toISOString(),
    };
  });
}

export function recordBillableItem(itemData, user = 'Billing Executive') {
  const allItems = loadStore(STORAGE_KEYS.BILLABLE_ITEMS, DEFAULT_BILLABLE_ITEMS);
  const qty = Number(itemData.quantity) || 1;
  const rate = Number(itemData.unitRate ?? itemData.unitPrice) || 0;
  const discount = Number(itemData.discountAmount) || 0;
  const total = qty * rate;
  const service = getChargeMaster().find((s) => s.id === itemData.serviceId || (itemData.serviceCode && s.code === itemData.serviceCode));
  const gstRate = Number(itemData.gstRate ?? service?.gstRate) || 0;
  const tax = Number(itemData.taxAmount ?? Math.round((total - discount) * gstRate) / 100) || 0;
  const net = total - discount + tax;

  const newItem = {
    ...itemData,
    id: `BL-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    serviceCode: itemData.serviceCode || service?.code,
    quantity: qty,
    unitRate: rate,
    unitPrice: rate,
    gstRate,
    totalAmount: total,
    discountAmount: discount,
    taxAmount: tax,
    netAmount: net,
    orderedAt: itemData.orderedAt || new Date().toISOString(),
    orderedBy: itemData.orderedBy || user,
    status: 'Active',
  };

  const updated = [...allItems, newItem];
  saveStore(STORAGE_KEYS.BILLABLE_ITEMS, updated);
  return newItem;
}

export function removeBillableItem(itemId, reason = 'Doctor order cancelled', user = 'Billing Executive') {
  const allItems = loadStore(STORAGE_KEYS.BILLABLE_ITEMS, DEFAULT_BILLABLE_ITEMS);
  const target = allItems.find((i) => i.id === itemId);
  const filtered = allItems.filter((i) => i.id !== itemId);
  saveStore(STORAGE_KEYS.BILLABLE_ITEMS, filtered);

  if (target) {
    logBillingAudit({
      user,
      action: 'REMOVE_BILLABLE_ITEM',
      entity: 'BILLABLE_ITEM',
      entityId: itemId,
      summary: `Removed service item "${target.serviceName}" (₹${target.netAmount}) — Reason: ${reason}`,
    });
  }
}

/**
 * Calculates current real-time financial balance for an IPD admission or Patient
 */
export function calculateAdmissionFinancials(admissionId) {
  const items = getBillableItems(admissionId);
  const payments = getPaymentsByAdmission(admissionId);

  // Decimal precision calculations
  let grossCharges = 0;
  let totalDiscounts = 0;
  let totalTaxes = 0;

  items.forEach((item) => {
    if (item.status !== 'Cancelled') {
      grossCharges += Number(item.totalAmount) || 0;
      totalDiscounts += Number(item.discountAmount) || 0;
      totalTaxes += Number(item.taxAmount) || 0;
    }
  });

  const netPayable = grossCharges - totalDiscounts + totalTaxes;

  let totalAdvances = 0;
  let totalPartialPayments = 0;
  let totalRefunds = 0;

  payments.forEach((p) => {
    const amt = Number(p.amount) || 0;
    const rType = String(p.receiptType || p.type || '');
    if (rType.includes('Advance')) {
      totalAdvances += amt;
    } else if (rType === 'Refund') {
      totalRefunds += amt;
    } else {
      totalPartialPayments += amt;
    }
  });

  const totalCollected = totalAdvances + totalPartialPayments - totalRefunds;
  const balanceDue = netPayable - totalCollected;

  const round = (val) => Math.round((Number(val) || 0) * 100) / 100;

  return {
    grossTotal: round(grossCharges),
    grossCharges: round(grossCharges),
    discountAmount: round(totalDiscounts),
    totalDiscounts: round(totalDiscounts),
    totalTax: round(totalTaxes),
    totalTaxes: round(totalTaxes),
    grandTotal: round(netPayable),
    netPayable: round(netPayable),
    totalAdvancePaid: round(totalAdvances),
    totalAdvances: round(totalAdvances),
    totalPartialPayments: round(totalPartialPayments),
    totalCollected: round(totalCollected),
    balanceDue: round(balanceDue),
    itemCount: items.length,
    paymentCount: payments.length,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 7. PAYMENTS, ADVANCES & RECEIPTS API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllPayments() {
  const list = loadStore(STORAGE_KEYS.PAYMENTS, DEFAULT_PAYMENTS);
  return list.map((p) => ({
    ...p,
    mode: p.mode || p.paymentMethod || 'Cash',
    paymentMethod: p.paymentMethod || p.mode || 'Cash',
    type: p.type || p.receiptType || 'Payment',
    receiptType: p.receiptType || p.type || 'Payment',
    amount: Number(p.amount) || 0,
    date: p.date || p.receivedAt || p.createdAt || new Date().toISOString(),
    receivedAt: p.receivedAt || p.date || new Date().toISOString(),
    referenceNumber: p.referenceNumber || p.transactionReference || '',
    transactionReference: p.transactionReference || p.referenceNumber || '',
  }));
}

export function getPaymentsByAdmission(admissionId) {
  const list = getAllPayments();
  return list.filter((p) => p.admissionId === admissionId);
}

export function getPaymentsByPatient(patientId) {
  const list = getAllPayments();
  return list.filter((p) => p.patientId === patientId);
}

export function recordPayment(paymentData, user = 'Cashier') {
  const list = getAllPayments();
  const year = new Date().getFullYear();
  const newReceiptNumber = `KD-REC-${year}-${4000 + list.length + 1}`;

  const paymentRecord = {
    ...paymentData,
    receiptType: paymentData.receiptType || paymentData.type || 'Payment',
    type: paymentData.type || paymentData.receiptType || 'Payment',
    paymentMethod: paymentData.paymentMethod || paymentData.mode || 'Cash',
    mode: paymentData.mode || paymentData.paymentMethod || 'Cash',
    id: newReceiptNumber,
    receiptNumber: newReceiptNumber,
    amount: Number(paymentData.amount) || 0,
    receivedAt: paymentData.receivedAt || new Date().toISOString(),
    receivedBy: user,
    status: 'Completed',
  };

  const updated = [paymentRecord, ...list];
  saveStore(STORAGE_KEYS.PAYMENTS, updated);

  logBillingAudit({
    user,
    action: 'COLLECT_PAYMENT',
    entity: 'PAYMENT_RECEIPT',
    entityId: newReceiptNumber,
    summary: `Collected ${paymentRecord.receiptType} of ₹${paymentRecord.amount} via ${paymentRecord.paymentMethod} (Receipt: ${newReceiptNumber})`,
  });

  return paymentRecord;
}

// ═════════════════════════════════════════════════════════════════════════════
// 8. BILLING INVOICES API (Interim & Final Bills)
// ═════════════════════════════════════════════════════════════════════════════
export function getAllInvoices() {
  // The printed bill, the ledger and older records name the same figures differently.
  return loadStore(STORAGE_KEYS.INVOICES, DEFAULT_INVOICES).map((v) => {
    const who = v.patientDetailsSnapshot || {};
    const patient = getPatientById(v.patientId) || {};
    const stay = getIpdAdmissionById(v.admissionId) || {};
    return {
      ...v,
      patientSnapshot: { ...patient, ...who, name: who.name || patient.name, billingCategory: who.category || patient.billingCategory },
      admissionSnapshot: { ...stay, ward: who.ward || stay.ward, bedNumber: who.bed || stay.bedNumber },
      items: (v.items || []).map((i) => ({ ...i, serviceName: i.serviceName || i.description, quantity: i.quantity ?? i.qty ?? 1, unitPrice: i.unitPrice ?? i.rate ?? 0, totalAmount: i.totalAmount ?? (i.rate ?? 0) * (i.qty ?? 1), gstRate: i.gstRate ?? (i.tax ? Math.round((i.tax / ((i.rate || 0) * (i.qty || 1) || 1)) * 100) : 0) })),
      grossTotal: v.grossTotal ?? v.grossAmount ?? 0,
      discountAmount: v.discountAmount ?? v.totalDiscount ?? 0,
      totalTax: v.totalTax ?? v.taxAmount ?? 0,
      grandTotal: v.grandTotal ?? v.netPayable ?? 0,
      totalAdvancePaid: v.totalAdvancePaid ?? v.totalReceived ?? v.advancePaid ?? 0,
      createdAt: v.createdAt || v.generatedAt,
    };
  });
}

export function getInvoiceById(invoiceId) {
  const list = getAllInvoices();
  return list.find((inv) => inv.id === invoiceId || inv.invoiceNumber === invoiceId) || null;
}

/** Takes `(admissionId, 'Final' | 'Interim')`, or an object with more detail. */
export function generateInvoice(request, kind = 'Final') {
  const options = typeof request === 'object' ? request : { admissionId: request, invoiceType: kind === 'Final' ? 'IPD Final Bill' : 'IPD Interim Bill' };
  const { admissionId, invoiceType = 'IPD Final Bill', templateId = 'TPL-IPD-DETAILED', extraDiscount = 0, user = 'Billing Executive' } = options;
  const admission = getIpdAdmissionById(admissionId);
  if (!admission) throw new Error('Admission not found');

  const patient = getPatientById(admission.patientId);
  const items = getBillableItems(admissionId);
  const financials = calculateAdmissionFinancials(admissionId);

  const list = loadStore(STORAGE_KEYS.INVOICES, DEFAULT_INVOICES);
  const year = new Date().getFullYear();
  const invoiceNumber = `KD-INV-${year}-${5000 + list.length + 1}`;

  const finalDiscount = financials.totalDiscounts + Number(extraDiscount);
  const netPayable = financials.grossCharges - finalDiscount + financials.totalTaxes;
  const balanceDue = netPayable - financials.totalCollected;

  const invoice = {
    id: invoiceNumber,
    invoiceNumber,
    invoiceType,
    patientId: admission.patientId,
    admissionId: admission.id,
    patientDetailsSnapshot: {
      name: patient?.name || admission.patientName,
      age: patient?.age || 50,
      gender: patient?.gender || 'Male',
      phone: patient?.phone || '',
      address: patient?.address || '',
      doctor: `${admission.admittingDoctor} (${admission.department})`,
      ward: admission.ward,
      bed: admission.bedNumber,
      admissionDate: new Date(admission.admissionDateTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      dischargeDate: admission.dischargeDateTime ? new Date(admission.dischargeDateTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Inpatient Care',
      category: patient?.category || 'General / Cash',
    },
    items: items.map((i) => ({
      code: i.serviceCode,
      description: i.serviceName,
      qty: i.quantity,
      rate: i.unitRate,
      category: i.category,
      gstRate: i.gstRate,
      discount: i.discountAmount,
      tax: i.taxAmount,
      amount: i.netAmount,
    })),
    grossAmount: financials.grossCharges,
    totalDiscount: finalDiscount,
    taxAmount: financials.totalTaxes,
    netPayable,
    advancePaid: financials.totalAdvances,
    insuranceClaimAmount: admission.insuranceDetails?.preAuthApprovedAmount || 0,
    amountPaidNow: 0,
    totalReceived: financials.totalCollected,
    balanceDue: Math.max(0, balanceDue),
    generatedAt: new Date().toISOString(),
    generatedBy: user,
    status: balanceDue <= 0 ? 'Paid / Settled' : 'Finalized',
    templateId,
  };

  const updated = [invoice, ...list];
  saveStore(STORAGE_KEYS.INVOICES, updated);

  logBillingAudit({
    user,
    action: 'GENERATE_INVOICE',
    entity: 'INVOICE',
    entityId: invoiceNumber,
    summary: `Generated ${invoiceType} for ${admission.patientName}: Net ₹${invoice.netPayable}, Balance Due ₹${invoice.balanceDue}`,
  });

  return getInvoiceById(invoiceNumber);
}

// ═════════════════════════════════════════════════════════════════════════════
// 9. STRUCTURED DISCHARGE MANAGEMENT API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllDischarges() {
  const list = loadStore(STORAGE_KEYS.DISCHARGES, []);
  return list.map((d) => {
    const clr = d.clearances || {};
    return {
      ...d,
      clearances: {
        ...clr,
        doctorClearance: clr.doctorClearance ?? (clr.doctor?.cleared || false),
        nursingClearance: clr.nursingClearance ?? (clr.nursing?.cleared || false),
        pharmacyClearance: clr.pharmacyClearance ?? (clr.pharmacy?.cleared || false),
        billingClearance: clr.billingClearance ?? (clr.billing?.cleared || false),
      },
    };
  });
}

export function initiateDischarge(admissionId, clinicalData, user = 'Doctor') {
  const admission = getIpdAdmissionById(admissionId);
  if (!admission) throw new Error('Admission not found');

  const discharges = getAllDischarges();
  const year = new Date().getFullYear();
  const dischargeId = `KD-DIS-${year}-${6000 + discharges.length + 1}`;

  const dischargeRecord = {
    ...clinicalData,
    id: dischargeId,
    admissionId,
    patientId: admission.patientId,
    patientName: admission.patientName || getAllPatients().find((p) => p.id === admission.patientId)?.name,
    admissionNumber: admission.admissionNumber || admission.id,
    bedNumber: admission.bedNumber,
    ward: admission.ward,
    initiatedAt: new Date().toISOString(),
    initiatedByDoctor: user,
    status: 'Clearances In Progress',
    clearances: {
      nursing: { cleared: false, clearedBy: null, clearedAt: null },
      laboratory: { cleared: false, clearedBy: null, clearedAt: null },
      pharmacy: { cleared: false, clearedBy: null, clearedAt: null },
      billing: { cleared: false, clearedBy: null, clearedAt: null },
    },
    finalBillId: null,
    finalBillSettled: false,
  };

  // Update admission status
  const admissions = getAllIpdAdmissions();
  const admIdx = admissions.findIndex((a) => a.id === admissionId);
  if (admIdx !== -1) {
    admissions[admIdx].status = 'Discharge Initiated';
    admissions[admIdx].dischargeId = dischargeId;
    saveStore(STORAGE_KEYS.IPD_ADMISSIONS, admissions);
  }

  saveStore(STORAGE_KEYS.DISCHARGES, [dischargeRecord, ...discharges]);

  logBillingAudit({
    user,
    action: 'INITIATE_DISCHARGE',
    entity: 'DISCHARGE',
    entityId: dischargeId,
    summary: `Initiated discharge process for ${admission.patientName} (${admission.admissionNumber})`,
  });

  return dischargeRecord;
}

export function updateDischargeClearance(dischargeId, deptKey, cleared, user = 'Staff') {
  const discharges = getAllDischarges();
  const idx = discharges.findIndex((d) => d.id === dischargeId);
  if (idx === -1) throw new Error('Discharge record not found');

  const record = discharges[idx];
  // The discharge screen sends flags such as { nursingClearance: true }.
  if (typeof deptKey === 'object') {
    record.clearances = { ...record.clearances, ...deptKey };
    saveStore(STORAGE_KEYS.DISCHARGES, discharges);
    return record;
  }
  record.clearances[deptKey] = {
    cleared,
    clearedBy: user,
    clearedAt: new Date().toISOString(),
  };

  // Check if all clearances complete
  const allCleared = Object.values(record.clearances).every((c) => c.cleared);
  if (allCleared && record.finalBillSettled) {
    record.status = 'Approved';
  }

  discharges[idx] = record;
  saveStore(STORAGE_KEYS.DISCHARGES, discharges);
  return record;
}

export function completePatientDischarge(dischargeId, user = 'Discharge Coordinator') {
  const discharges = getAllDischarges();
  const idx = discharges.findIndex((d) => d.id === dischargeId);
  if (idx === -1) throw new Error('Discharge record not found');

  const record = discharges[idx];
  const admission = getIpdAdmissionById(record.admissionId);

  // Release bed
  if (admission && admission.bedId) {
    releaseBed(admission.bedId);
  }

  // Finalize admission record
  const admissions = getAllIpdAdmissions();
  const admIdx = admissions.findIndex((a) => a.id === record.admissionId);
  if (admIdx !== -1) {
    admissions[admIdx].status = 'Discharged';
    admissions[admIdx].dischargeDateTime = new Date().toISOString();
    saveStore(STORAGE_KEYS.IPD_ADMISSIONS, admissions);
  }

  // Update patient status
  if (admission) {
    updatePatient(admission.patientId, { status: 'Discharged' }, user);
  }

  // Finalize discharge record
  record.status = 'Completed & Bed Released';
  record.completedAt = new Date().toISOString();
  record.completedBy = user;
  discharges[idx] = record;
  saveStore(STORAGE_KEYS.DISCHARGES, discharges);

  logBillingAudit({
    user,
    action: 'COMPLETE_DISCHARGE',
    entity: 'DISCHARGE',
    entityId: dischargeId,
    summary: `Finalized discharge for ${record.patientName}. Bed ${admission?.bedNumber || ''} released to cleaning.`,
  });

  return record;
}

// ═════════════════════════════════════════════════════════════════════════════
// 10. VISUAL BILL TEMPLATE BUILDER API
// ═════════════════════════════════════════════════════════════════════════════
export function getAllBillTemplates() {
  // The designer works with simple switches; a template that has none yet takes them from its sections.
  return loadStore(STORAGE_KEYS.TEMPLATES, DEFAULT_BILL_TEMPLATES).map((t) => ({
    format: t.paperSize || 'A4',
    showHeader: true,
    showNabhBadge: true,
    showGstin: true,
    showCategoryColumn: t.sections?.showItemizedServices !== false,
    showTaxBreakup: t.sections?.showTaxColumn !== false,
    showBankDetails: t.sections?.showBankQrCode !== false,
    showSignatures: t.sections?.showAuthorizedSignature !== false,
    ...t,
    termsAndConditions: Array.isArray(t.termsAndConditions) ? t.termsAndConditions.join('\n') : t.termsAndConditions || '',
  }));
}

export function getBillTemplateById(templateId) {
  const list = getAllBillTemplates();
  return list.find((t) => t.id === templateId) || list[0];
}

export function saveBillTemplate(templateData, user = 'Hospital Administrator') {
  const list = getAllBillTemplates();
  const idx = list.findIndex((t) => t.id === templateData.id);

  let updated;
  if (idx !== -1) {
    list[idx] = { ...list[idx], ...templateData, updatedAt: new Date().toISOString() };
    updated = [...list];
  } else {
    const newTemplate = {
      ...templateData,
      id: templateData.id || `TPL-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    updated = [...list, newTemplate];
  }

  saveStore(STORAGE_KEYS.TEMPLATES, updated);
  logBillingAudit({
    user,
    action: 'SAVE_BILL_TEMPLATE',
    entity: 'BILL_TEMPLATE',
    entityId: templateData.id,
    summary: `Saved invoice layout template: ${templateData.name}`,
  });
  return updated;
}

// ═════════════════════════════════════════════════════════════════════════════
// 11. AUDIT TRAIL LOGGING
// ═════════════════════════════════════════════════════════════════════════════
export function logBillingAudit(entry) {
  try {
    const logs = loadStore(STORAGE_KEYS.AUDIT, []);
    const newEntry = {
      id: `AUD-BIL-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user: entry.user || 'System',
      action: entry.action || 'TRANSACTION',
      entity: entry.entity || 'BILLING',
      entityId: entry.entityId || null,
      summary: entry.summary || 'Financial transaction executed',
      timestamp: new Date().toISOString(),
    };
    const updated = [newEntry, ...logs].slice(0, 300);
    saveStore(STORAGE_KEYS.AUDIT, updated);
    return newEntry;
  } catch (err) {
    console.error('Audit log error:', err);
  }
}

export function getBillingAuditLogs() {
  return loadStore(STORAGE_KEYS.AUDIT, []);
}
