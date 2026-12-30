import { changed, onRemote } from './liveSync';
/**
 * K-DuraCare Hospital Management System
 * Dynamic Configuration Service & Architecture
 * 
 * Centralized database-driven configuration engine for Kanaka Durga Hospital
 * ("A Unit of Dr K B Chowdary Healthcare Providers").
 * 
 * Supports:
 * - Hospital Information & Branding
 * - Dynamic Department Management
 * - Dynamic Employee Categories (Doctors, Nurses, Aayah, Sweepers, Security, Lab, ICU, OPD, etc.)
 * - Dynamic Designation & Hierarchy Mapping
 * - Visual Custom Field Builder (12 Field Types)
 * - Dynamic Dashboard Builder & Role Presets
 * - Dynamic Shift Master Management
 * - Biometric & Face Recognition Policies
 * - Dynamic Leave Policies & Quotas
 * - Granular Roles & Clearance Permissions (1-5)
 * - Multi-stage Approval Workflows
 * - Notification Rules & Alert Channels
 * - UI Theme Customization
 * - Table Column & View Preferences
 * - Configuration Versioning & Auditing (Export / Import / Reset)
 */

const STORAGE_KEY = 'kduracare_hospital_config';
const AUDIT_LOG_KEY = 'kduracare_config_audit_trail';
const CONFIG_VERSION = '2.4.0';

// Default hospital configuration seeds
export const DEFAULT_HOSPITAL_CONFIG = {
  version: CONFIG_VERSION,
  lastUpdated: new Date().toISOString(),
  updatedBy: 'Dr. K. B. Chowdary (Administrator)',

  // 1. Hospital Information & Contact
  hospitalInfo: {
    name: 'Kanaka Durga Hospital',
    unitOf: 'A Unit of Dr K B Chowdary Healthcare Providers',
    tagline: 'Healthcare Management, Simplified',
    logoUrl: '/images/logo/kanakadurga-hospital.jpg',
    licenseNumber: 'AP/HOSP/VJA/2014/4892',
    accreditations: ['NABH Accredited', 'NABL Certified Diagnostic Lab', 'Dr. YSR Aarogyasri Empanelled'],
    address: {
      street: 'Beside National Highway 16, Guru Nanak Colony',
      city: 'Vijayawada',
      district: 'NTR District',
      state: 'Andhra Pradesh',
      pincode: '520008',
      country: 'India',
    },
    contact: {
      phone: '+91 866 245 9999',
      emergencyHelpline: '+91 866 245 0108 / 108',
      ambulanceHotline: '+91 866 245 0102',
      email: 'administration@kanakadurgahospital.com',
      appointmentsEmail: 'appointments@kanakadurgahospital.com',
      website: 'https://kanakadurgahospital.com',
    },
    workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    operatingHours: '24/7 Emergency & Inpatient Services; OPD: 08:00 AM - 08:00 PM',
    timezone: 'Asia/Kolkata (IST +5:30)',
    currency: '₹',
  },

  // 2. Department Management
  departments: [
    {
      id: 'DEPT-ICU',
      name: 'Intensive Care Unit (ICU)',
      code: 'ICU',
      category: 'Critical Care',
      headOfDepartment: 'Dr. Ramesh Babu',
      headEmployeeId: 'KD-DOC-1002',
      status: 'Active',
      floor: '2nd Floor, Wing B',
      bedCapacity: 24,
      activeBeds: 21,
      contactExt: '#201',
      description: '24/7 critical life support, invasive hemodynamic monitoring and specialized cardiac/neuro care.',
      camerasCount: 8,
      isEmergency: true,
      color: '#e11d48',
    },
    {
      id: 'DEPT-OPD',
      name: 'Outpatient Department (OPD)',
      code: 'OPD',
      category: 'Clinical',
      headOfDepartment: 'Dr. Srinivas Rao',
      headEmployeeId: 'KD-DOC-1004',
      status: 'Active',
      floor: 'Ground Floor, Wing A',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#105',
      description: 'Multi-specialty consultation clinics, primary care triage, and specialist diagnostic review.',
      camerasCount: 6,
      isEmergency: false,
      color: '#0284c7',
    },
    {
      id: 'DEPT-OT',
      name: 'Operation Theatre Complex (OT)',
      code: 'OT',
      category: 'Surgical',
      headOfDepartment: 'Dr. Anand Sharma',
      headEmployeeId: 'KD-DOC-1008',
      status: 'Active',
      floor: '3rd Floor, Sterile Zone',
      bedCapacity: 8,
      activeBeds: 6,
      contactExt: '#301',
      description: 'Laminar flow sterile surgical suites for general, laparoscopic, orthopedic and trauma operations.',
      camerasCount: 4,
      isEmergency: true,
      color: '#7c3aed',
    },
    {
      id: 'DEPT-NUR',
      name: 'Central Nursing Services & IPD Wards',
      code: 'NUR',
      category: 'Clinical Nursing',
      headOfDepartment: 'Mrs. Lakshmi Devi',
      headEmployeeId: 'KD-NUR-2001',
      status: 'Active',
      floor: '1st & 2nd Floors, Main Block',
      bedCapacity: 90,
      activeBeds: 76,
      contactExt: '#150',
      description: 'Inpatient round-the-clock bedside nursing care, medication administration, and patient recovery monitoring.',
      camerasCount: 12,
      isEmergency: false,
      color: '#059669',
    },
    {
      id: 'DEPT-EMG',
      name: 'Emergency & Trauma Casualty',
      code: 'EMG',
      category: 'Critical Care',
      headOfDepartment: 'Dr. Suresh Varma',
      headEmployeeId: 'KD-DOC-1011',
      status: 'Active',
      floor: 'Ground Floor, Emergency Gate',
      bedCapacity: 16,
      activeBeds: 12,
      contactExt: '#101',
      description: 'Rapid resuscitation, acute cardiac & accident trauma stabilization with dedicated red-zone bays.',
      camerasCount: 8,
      isEmergency: true,
      color: '#dc2626',
    },
    {
      id: 'DEPT-LAB',
      name: 'Laboratory & Diagnostic Pathology',
      code: 'LAB',
      category: 'Diagnostic',
      headOfDepartment: 'Mr. Venkat Kumar',
      headEmployeeId: 'KD-LAB-3001',
      status: 'Active',
      floor: 'Basement 1, Diagnostics Wing',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#112',
      description: 'Fully automated hematology, biochemistry, clinical microbiology, and rapid blood banking.',
      camerasCount: 4,
      isEmergency: false,
      color: '#0891b2',
    },
    {
      id: 'DEPT-RAD',
      name: 'Radiology & Imaging Sciences',
      code: 'RAD',
      category: 'Diagnostic',
      headOfDepartment: 'Dr. K. Swathi',
      headEmployeeId: 'KD-DOC-1015',
      status: 'Active',
      floor: 'Ground Floor, Imaging Wing',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#118',
      description: 'High-resolution Digital X-Ray, 128-slice CT scan, 4D Ultrasound, and Doppler diagnostics.',
      camerasCount: 4,
      isEmergency: false,
      color: '#4f46e5',
    },
    {
      id: 'DEPT-PHR',
      name: 'Central 24x7 Inpatient & OPD Pharmacy',
      code: 'PHR',
      category: 'Clinical Support',
      headOfDepartment: 'Mr. P. Nageswara Rao',
      headEmployeeId: 'KD-PHR-3101',
      status: 'Active',
      floor: 'Ground Floor, Main Reception Lobby',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#103',
      description: 'Fully stocked hospital dispensary, temperature-controlled drug cold-chain, and scheduled narcotics custody.',
      camerasCount: 6,
      isEmergency: true,
      color: '#16a34a',
    },
    {
      id: 'DEPT-PHY',
      name: 'Physiotherapy & Rehabilitation Center',
      code: 'PHY',
      category: 'Therapeutic',
      headOfDepartment: 'Mr. Ravi Teja',
      headEmployeeId: 'KD-PHY-3201',
      status: 'Active',
      floor: '1st Floor, Rehab Wing',
      bedCapacity: 6,
      activeBeds: 4,
      contactExt: '#142',
      description: 'Orthopedic mobility restoration, neuro-rehab, stroke recovery, and ergonomic therapy.',
      camerasCount: 2,
      isEmergency: false,
      color: '#10b981',
    },
    {
      id: 'DEPT-REC',
      name: 'Reception, Front Desk & Triage',
      code: 'REC',
      category: 'Administrative Support',
      headOfDepartment: 'Mrs. Priya Nair',
      headEmployeeId: 'KD-REC-3301',
      status: 'Active',
      floor: 'Ground Floor Entrance',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#100',
      description: 'Patient admissions, IPD registration, billing counters, and reception face-attendance terminal kiosk.',
      camerasCount: 6,
      isEmergency: false,
      color: '#d97706',
    },
    {
      id: 'DEPT-HKP',
      name: 'Housekeeping, Sanitation & Infection Control',
      code: 'HKP',
      category: 'Operations Support',
      headOfDepartment: 'Mr. Suresh Yadav',
      headEmployeeId: 'KD-HKP-3401',
      status: 'Active',
      floor: 'Basement 2, Facility Ops',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#109',
      description: 'Sterile OT/ICU disinfection, bio-medical waste segregation, ward sanitation and hygiene maintenance.',
      camerasCount: 4,
      isEmergency: false,
      color: '#9333ea',
    },
    {
      id: 'DEPT-SEC',
      name: 'Hospital Security & Vigilance Services',
      code: 'SEC',
      category: 'Operations Support',
      headOfDepartment: 'Mr. Nagaraju',
      headEmployeeId: 'KD-SEC-3501',
      status: 'Active',
      floor: 'Main Gate & Perimeter Gate 2',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#111',
      description: 'Perimeter access control, ICU security checks, biometric gate monitoring, and 24x7 CCTV command room.',
      camerasCount: 16,
      isEmergency: true,
      color: '#1e293b',
    },
    {
      id: 'DEPT-DHB',
      name: 'Dhobi, Laundry & Linen Sterilization',
      code: 'DHB',
      category: 'Operations Support',
      headOfDepartment: 'Mr. Balaiah',
      headEmployeeId: 'KD-DHB-3601',
      status: 'Active',
      floor: 'Basement 2, Laundry Bay',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#114',
      description: 'High-temperature industrial washing, autoclaving linen, scrub disinfection and bedsheet supply.',
      camerasCount: 2,
      isEmergency: false,
      color: '#64748b',
    },
    {
      id: 'DEPT-ADM',
      name: 'Hospital Administration & HR Department',
      code: 'ADM',
      category: 'Administrative',
      headOfDepartment: 'Mrs. Sunitha Reddy',
      headEmployeeId: 'KD-ADM-3701',
      status: 'Active',
      floor: '4th Floor, Executive Wing',
      bedCapacity: 0,
      activeBeds: 0,
      contactExt: '#401',
      description: 'Staff payroll, statutory compliance, accreditation audits, doctor credentialing and executive board.',
      camerasCount: 3,
      isEmergency: false,
      color: '#334155',
    },
  ],

  // 3. Employee Categories (Fully Dynamic)
  employeeCategories: [
    {
      id: 'CAT-DOC',
      name: 'Doctors',
      code: 'DOC',
      description: 'Specialist physicians, surgeons, consultants and resident doctors',
      active: true,
      color: '#2E4E55',
      badgeBg: '#EAF3F2',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: false,
      clearanceLevel: 4,
      allowedDesignations: ['Chief Medical Officer', 'Senior Consultant', 'Consultant Specialist', 'Resident Medical Officer', 'Duty Medical Officer'],
    },
    {
      id: 'CAT-NUR',
      name: 'Nurses',
      code: 'NUR',
      description: 'Registered clinical staff nurses, ward in-charges and nursing superintendents',
      active: true,
      color: '#059669',
      badgeBg: '#ECFDF5',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 3,
      allowedDesignations: ['Nursing Superintendent', 'Head Nurse (In-Charge)', 'Senior Staff Nurse', 'Registered Staff Nurse', 'ICU Staff Nurse'],
    },
    {
      id: 'CAT-HKP',
      name: 'Housekeeping',
      code: 'HKP',
      description: 'Sanitary staff, infection control technicians and floor housekeepers',
      active: true,
      color: '#7c3aed',
      badgeBg: '#F5F3FF',
      isClinical: false,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 1,
      allowedDesignations: ['Housekeeping Supervisor', 'Senior Housekeeper', 'General Cleaner', 'Bio-Waste Handler'],
    },
    {
      id: 'CAT-AYH',
      name: 'Aayah & Ward Attendants',
      code: 'AYH',
      description: 'Patient care attendants, aayahs, patient transport assistants and ward boys',
      active: true,
      color: '#db2777',
      badgeBg: '#FDF2F8',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 1,
      allowedDesignations: ['Senior Aayah In-Charge', 'Ward Aayah', 'Female Patient Attendant', 'Ward Boy', 'Stretcher Bearer'],
    },
    {
      id: 'CAT-SCV',
      name: 'Scavengers & Sweepers',
      code: 'SCV',
      description: 'Heavy sanitation, sluice room attendants, deep cleaning and waste management staff',
      active: true,
      color: '#ca8a04',
      badgeBg: '#FEFCE8',
      isClinical: false,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 1,
      allowedDesignations: ['Sanitation Lead', 'Senior Sweeper', 'Sluice Room Attendant', 'Outdoor Sanitation Worker'],
    },
    {
      id: 'CAT-SEC',
      name: 'Security Personnel',
      code: 'SEC',
      description: 'Perimeter guards, gate sentinels, CCTV operators and emergency security officers',
      active: true,
      color: '#1e293b',
      badgeBg: '#F1F5F9',
      isClinical: false,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 2,
      allowedDesignations: ['Chief Security Officer', 'Security Supervisor', 'CCTV Monitor Operator', 'Main Gate Sentinel', 'ICU Access Guard'],
    },
    {
      id: 'CAT-LAB',
      name: 'Laboratory Technicians',
      code: 'LAB',
      description: 'Diagnostic medical lab technicians, phlebotomists, and pathology assistants',
      active: true,
      color: '#0891b2',
      badgeBg: '#ECFEFF',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 3,
      allowedDesignations: ['Lab Technical Director', 'Senior Medical Lab Technician', 'Phlebotomist', 'Biochemistry Analyst'],
    },
    {
      id: 'CAT-ICU',
      name: 'ICU Specialist Staff',
      code: 'ICU',
      description: 'Critical care specialized nurses, respiratory therapists and perfusionists',
      active: true,
      color: '#e11d48',
      badgeBg: '#FFF1F2',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 3,
      allowedDesignations: ['ICU Nursing Lead', 'Critical Care Nurse', 'Ventilator Technician', 'Hemodialysis Nurse'],
    },
    {
      id: 'CAT-OPD',
      name: 'OPD Staff',
      code: 'OPD',
      description: 'Outpatient clinic coordinators, consultation assistants and patient flow managers',
      active: true,
      color: '#0284c7',
      badgeBg: '#F0F9FF',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 2,
      allowedDesignations: ['OPD Clinic Manager', 'Doctor Assistant', 'Triage Nurse', 'Patient Token Coordinator'],
    },
    {
      id: 'CAT-OT',
      name: 'Operation Theatre Staff',
      code: 'OT',
      description: 'Surgical scrub technicians, anesthesia assistants and sterile supply personnel',
      active: true,
      color: '#6d28d9',
      badgeBg: '#F5F3FF',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 3,
      allowedDesignations: ['OT Superintendent', 'Surgical Scrub Nurse', 'Anesthesia Technician', 'CSSD Lead'],
    },
    {
      id: 'CAT-DHB',
      name: 'Dhobi & Laundry Staff',
      code: 'DHB',
      description: 'Linen washers, pressers, hospital laundry machine operators and sterilization crew',
      active: true,
      color: '#475569',
      badgeBg: '#F8FAFC',
      isClinical: false,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 1,
      allowedDesignations: ['Laundry Supervisor', 'Autoclave Linen Operator', 'Hospital Washerman', 'Linen Distributor'],
    },
    {
      id: 'CAT-PHY',
      name: 'Physiotherapists',
      code: 'PHY',
      description: 'Rehabilitation therapists, musculoskeletal specialists and mobility trainers',
      active: true,
      color: '#10b981',
      badgeBg: '#ECFDF5',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: false,
      clearanceLevel: 3,
      allowedDesignations: ['Senior Physiotherapist', 'Neuro-Rehab Specialist', 'Sports Physio', 'Assistant Physiotherapist'],
    },
    {
      id: 'CAT-REC',
      name: 'Reception & Front Desk',
      code: 'REC',
      description: 'Front-desk receptionists, admission coordinators, billing executives and public relations staff',
      active: true,
      color: '#d97706',
      badgeBg: '#FFFBEB',
      isClinical: false,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 2,
      allowedDesignations: ['Front Office Manager', 'Senior Receptionist', 'Triage Billing Executive', 'Helpdesk Assistant'],
    },
    {
      id: 'CAT-PHR',
      name: 'Pharmacy Staff',
      code: 'PHR',
      description: 'Registered pharmacists, dispensary assistants and inventory stockists',
      active: true,
      color: '#16a34a',
      badgeBg: '#F0FDF4',
      isClinical: true,
      defaultShift: 'Morning',
      uniformRequired: true,
      clearanceLevel: 3,
      allowedDesignations: ['Chief Pharmacist', 'Clinical Pharmacist', 'Dispensary Assistant', 'Storekeeper (Drugs)'],
    },
    {
      id: 'CAT-ADM',
      name: 'Administrative & Accounts',
      code: 'ADM',
      description: 'Hospital administrators, HR officers, finance executives and IT/Biomedical engineers',
      active: true,
      color: '#334155',
      badgeBg: '#F1F5F9',
      isClinical: false,
      defaultShift: 'General',
      uniformRequired: false,
      clearanceLevel: 4,
      allowedDesignations: ['Hospital Administrator', 'HR Manager', 'Accounts Officer', 'Biomedical / IT Engineer'],
    },
  ],

  // 4. Designations & Salary Bands
  designations: [
    { id: 'DES-01', title: 'Chief Medical Officer', categoryCode: 'DOC', department: 'Doctors', level: 'Lead', baseSalaryMin: 150000, baseSalaryMax: 250000, active: true },
    { id: 'DES-02', title: 'Senior Consultant', categoryCode: 'DOC', department: 'Doctors', level: 'Senior', baseSalaryMin: 120000, baseSalaryMax: 180000, active: true },
    { id: 'DES-03', title: 'Consultant Specialist', categoryCode: 'DOC', department: 'Doctors', level: 'Specialist', baseSalaryMin: 90000, baseSalaryMax: 140000, active: true },
    { id: 'DES-04', title: 'Resident Medical Officer (RMO)', categoryCode: 'DOC', department: 'ICU', level: 'Junior', baseSalaryMin: 50000, baseSalaryMax: 75000, active: true },
    { id: 'DES-05', title: 'Nursing Superintendent', categoryCode: 'NUR', department: 'Nursing', level: 'Lead', baseSalaryMin: 55000, baseSalaryMax: 85000, active: true },
    { id: 'DES-06', title: 'Head Nurse (In-Charge)', categoryCode: 'NUR', department: 'Nursing', level: 'Senior', baseSalaryMin: 38000, baseSalaryMax: 52000, active: true },
    { id: 'DES-07', title: 'Registered Staff Nurse', categoryCode: 'NUR', department: 'Nursing', level: 'Mid', baseSalaryMin: 24000, baseSalaryMax: 36000, active: true },
    { id: 'DES-08', title: 'Senior Aayah In-Charge', categoryCode: 'AYH', department: 'Nursing', level: 'Senior', baseSalaryMin: 18000, baseSalaryMax: 24000, active: true },
    { id: 'DES-09', title: 'Ward Aayah', categoryCode: 'AYH', department: 'Nursing', level: 'Junior', baseSalaryMin: 14000, baseSalaryMax: 18000, active: true },
    { id: 'DES-10', title: 'Housekeeping Supervisor', categoryCode: 'HKP', department: 'Housekeeping', level: 'Senior', baseSalaryMin: 22000, baseSalaryMax: 30000, active: true },
    { id: 'DES-11', title: 'Senior Housekeeper', categoryCode: 'HKP', department: 'Housekeeping', level: 'Mid', baseSalaryMin: 15000, baseSalaryMax: 19000, active: true },
    { id: 'DES-12', title: 'Chief Security Officer', categoryCode: 'SEC', department: 'Security', level: 'Lead', baseSalaryMin: 35000, baseSalaryMax: 48000, active: true },
    { id: 'DES-13', title: 'Main Gate Sentinel', categoryCode: 'SEC', department: 'Security', level: 'Junior', baseSalaryMin: 16000, baseSalaryMax: 21000, active: true },
    { id: 'DES-14', title: 'Lab Technical Director', categoryCode: 'LAB', department: 'Laboratory', level: 'Lead', baseSalaryMin: 60000, baseSalaryMax: 90000, active: true },
    { id: 'DES-15', title: 'Senior Medical Lab Technician', categoryCode: 'LAB', department: 'Laboratory', level: 'Mid', baseSalaryMin: 28000, baseSalaryMax: 42000, active: true },
    { id: 'DES-16', title: 'Senior Physiotherapist', categoryCode: 'PHY', department: 'Physiotherapy', level: 'Senior', baseSalaryMin: 45000, baseSalaryMax: 65000, active: true },
    { id: 'DES-17', title: 'Front Office Manager', categoryCode: 'REC', department: 'Reception', level: 'Senior', baseSalaryMin: 32000, baseSalaryMax: 45000, active: true },
    { id: 'DES-18', title: 'Senior Receptionist', categoryCode: 'REC', department: 'Reception', level: 'Mid', baseSalaryMin: 20000, baseSalaryMax: 28000, active: true },
    { id: 'DES-19', title: 'Laundry Supervisor', categoryCode: 'DHB', department: 'Dhobi', level: 'Senior', baseSalaryMin: 20000, baseSalaryMax: 26000, active: true },
    { id: 'DES-20', title: 'Hospital Washerman', categoryCode: 'DHB', department: 'Dhobi', level: 'Junior', baseSalaryMin: 14000, baseSalaryMax: 17000, active: true },
  ],

  // 5. Visual Custom Field Builder (12 Field Types Supported)
  customFields: [
    {
      id: 'CF-01',
      key: 'medicalRegistrationNumber',
      label: 'State Medical Council Reg. No.',
      type: 'text',
      appliesToCategories: ['Doctors'],
      mandatory: true,
      placeholder: 'e.g. APMC/2012/98432',
      defaultValue: '',
      helperText: 'Required for medical prescriptions and medico-legal records.',
      active: true,
      order: 1,
    },
    {
      id: 'CF-02',
      key: 'specialtyBoardCertification',
      label: 'Specialty Board Certification',
      type: 'dropdown',
      appliesToCategories: ['Doctors'],
      mandatory: false,
      options: ['NBE (National Board)', 'MCI/NMC Gold Certified', 'Fellowship of Royal College', 'State Medical Council Recognized'],
      placeholder: 'Select certification',
      defaultValue: 'State Medical Council Recognized',
      helperText: 'Professional accreditation board.',
      active: true,
      order: 2,
    },
    {
      id: 'CF-03',
      key: 'nursingCouncilNumber',
      label: 'Nursing Council Registration No.',
      type: 'text',
      appliesToCategories: ['Nurses', 'ICU Specialist Staff', 'Operation Theatre Staff'],
      mandatory: true,
      placeholder: 'e.g. APNMC/2018/43110',
      defaultValue: '',
      helperText: 'Mandatory clinical nursing practice license number.',
      active: true,
      order: 3,
    },
    {
      id: 'CF-04',
      key: 'blsAclsExpiry',
      label: 'BLS / ACLS Certification Expiry Date',
      type: 'date',
      appliesToCategories: ['Doctors', 'Nurses', 'ICU Specialist Staff', 'Operation Theatre Staff'],
      mandatory: true,
      placeholder: 'Select expiry date',
      defaultValue: '2027-12-31',
      helperText: 'Basic Life Support & Advanced Cardiac Life Support validation.',
      active: true,
      order: 4,
    },
    {
      id: 'CF-05',
      key: 'securityBadgeNumber',
      label: 'Security Gun / Baton Badge ID',
      type: 'text',
      appliesToCategories: ['Security Personnel'],
      mandatory: false,
      placeholder: 'e.g. SEC-BDG-88',
      defaultValue: '',
      helperText: 'Assigned perimeter guard security badge identifier.',
      active: true,
      order: 5,
    },
    {
      id: 'CF-06',
      key: 'bloodGroup',
      label: 'Emergency Blood Group',
      type: 'dropdown',
      appliesToCategories: ['ALL'],
      mandatory: true,
      options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'],
      placeholder: 'Select blood group',
      defaultValue: 'B+',
      helperText: 'Crucial for immediate emergency staff transfusion safety.',
      active: true,
      order: 6,
    },
    {
      id: 'CF-07',
      key: 'govIdType',
      label: 'Primary Government Identity Card',
      type: 'dropdown',
      appliesToCategories: ['ALL'],
      mandatory: true,
      options: ['Aadhaar Card (UIDAI)', 'PAN Card', 'Voter Identity Card', 'Passport'],
      placeholder: 'Choose ID type',
      defaultValue: 'Aadhaar Card (UIDAI)',
      helperText: 'Verified KYC document.',
      active: true,
      order: 7,
    },
    {
      id: 'CF-08',
      key: 'govIdNumber',
      label: 'Government ID Document Number',
      type: 'text',
      appliesToCategories: ['ALL'],
      mandatory: true,
      placeholder: 'e.g. XXXX-XXXX-XXXX',
      defaultValue: '',
      helperText: 'Hospital payroll and statutory background verification.',
      active: true,
      order: 8,
    },
    {
      id: 'CF-09',
      key: 'uniformSize',
      label: 'Hospital Scrub / Uniform Size',
      type: 'radio',
      appliesToCategories: ['ALL'],
      mandatory: false,
      options: ['S', 'M', 'L', 'XL', 'XXL'],
      defaultValue: 'M',
      helperText: 'Used by laundry & storekeeper for tailoring.',
      active: true,
      order: 9,
    },
    {
      id: 'CF-10',
      key: 'hepatitisBVaccineStatus',
      label: 'Hepatitis B Vaccination & Titre Status',
      type: 'dropdown',
      appliesToCategories: ['ALL'],
      mandatory: true,
      options: ['Fully Vaccinated (3 Doses + Booster)', 'Vaccinated (Primary 3 Doses)', 'In-Progress (1-2 Doses)', 'Pending / Scheduled', 'Exempt'],
      defaultValue: 'Fully Vaccinated (3 Doses + Booster)',
      helperText: 'NABH hospital infection control requirement.',
      active: true,
      order: 10,
    },
    {
      id: 'CF-11',
      key: 'biometricDeviceConsent',
      label: 'Biometric Face Recognition Consent Signed',
      type: 'checkbox',
      appliesToCategories: ['ALL'],
      mandatory: true,
      defaultValue: true,
      helperText: 'Employee consent for optical AI face attendance verification.',
      active: true,
      order: 11,
    },
    {
      id: 'CF-12',
      key: 'clinicalSpecialInterests',
      label: 'Special Clinical Interests / Skills',
      type: 'textarea',
      appliesToCategories: ['Doctors', 'Nurses', 'Physiotherapists'],
      mandatory: false,
      placeholder: 'e.g. Invasive arterial line cannulation, diabetic foot wound care, pediatric ultrasound...',
      defaultValue: '',
      helperText: 'Displayed in specialist hospital roster directory.',
      active: true,
      order: 12,
    },
  ],

  // 6. Dynamic Dashboard Builder
  dashboardConfig: {
    activePreset: 'Administrator',
    rolePresets: {
      Administrator: ['kpi_stats', 'face_terminal_preview', 'staff_on_duty', 'opd_queue', 'department_occupancy', 'recent_face_scans', 'ai_copilot_assistant'],
      Doctor: ['kpi_stats', 'opd_queue', 'staff_on_duty', 'ai_copilot_assistant'],
      Nurse: ['kpi_stats', 'staff_on_duty', 'department_occupancy'],
      HR: ['kpi_stats', 'staff_on_duty', 'recent_face_scans', 'ai_copilot_assistant'],
      Security: ['face_terminal_preview', 'recent_face_scans', 'staff_on_duty'],
    },
    widgets: [
      {
        id: 'kpi_stats',
        title: 'Executive Hospital Health KPIs',
        category: 'KPIs',
        description: 'Real-time counters for active staff on duty, doctors present, nurses, support staff, and face match rate.',
        visible: true,
        order: 1,
        colSpan: 'full',
        minClearance: 1,
      },
      {
        id: 'face_terminal_preview',
        title: 'Reception Optical Kiosk Live Stream',
        category: 'Terminals',
        description: 'Real-time camera feed and optical bounding box detection from KIOSK-REC-01.',
        visible: true,
        order: 2,
        colSpan: 'half',
        minClearance: 2,
      },
      {
        id: 'recent_face_scans',
        title: 'Live Biometric Face Punch Muster',
        category: 'Terminals',
        description: 'Instant ticker of employee facial recognitions with confidence score and match timestamps.',
        visible: true,
        order: 3,
        colSpan: 'half',
        minClearance: 1,
      },
      {
        id: 'staff_on_duty',
        title: 'Active Clinical Staff & Doctors on Duty',
        category: 'Staffing',
        description: 'Interactive roster grid displaying specialists, duty nurses, room numbers and availability badges.',
        visible: true,
        order: 4,
        colSpan: 'full',
        minClearance: 1,
      },
      {
        id: 'opd_queue',
        title: 'OPD Consultation Prescription Queue',
        category: 'Clinical',
        description: 'Live patient consultation triage and doctor assignment statuses.',
        visible: true,
        order: 5,
        colSpan: 'half',
        minClearance: 2,
      },
      {
        id: 'department_occupancy',
        title: 'Hospital Department Bed & Staff Breakdown',
        category: 'Clinical',
        description: 'Bar charts comparing staff strength and active inpatient bed occupancies across wards.',
        visible: true,
        order: 6,
        colSpan: 'half',
        minClearance: 3,
      },
      {
        id: 'ai_copilot_assistant',
        title: 'DuraCare AI Staffing & Roster Copilot',
        category: 'AI & Analytics',
        description: 'Natural language staffing optimization assistant, anomaly warnings and shift recommendations.',
        visible: true,
        order: 7,
        colSpan: 'full',
        minClearance: 2,
      },
    ],
  },

  // 7. Dynamic Shift Master Management
  shifts: [
    {
      id: 'S-MORN',
      name: 'Morning Shift',
      code: 'Shift A',
      startTime: '06:00',
      endTime: '14:00',
      isOvernight: false,
      breakDurationMinutes: 45,
      gracePeriodMinutes: 15,
      color: '#f59e0b',
      applicableCategories: ['ALL'],
      active: true,
      description: 'Primary day clinical round and patient handover shift.',
    },
    {
      id: 'S-EVE',
      name: 'Evening Shift',
      code: 'Shift B',
      startTime: '14:00',
      endTime: '22:00',
      isOvernight: false,
      breakDurationMinutes: 45,
      gracePeriodMinutes: 15,
      color: '#4E686B',
      applicableCategories: ['ALL'],
      active: true,
      description: 'Afternoon consultations, OT recovery and visiting hours supervision.',
    },
    {
      id: 'S-NIGHT',
      name: 'Night Emergency Shift',
      code: 'Shift C',
      startTime: '22:00',
      endTime: '06:00',
      isOvernight: true,
      breakDurationMinutes: 60,
      gracePeriodMinutes: 20,
      color: '#2E4E55',
      applicableCategories: ['ALL'],
      active: true,
      description: 'Overnight critical care, emergency admissions and security watch.',
    },
    {
      id: 'S-GEN',
      name: 'General Administrative Shift',
      code: 'General',
      startTime: '09:00',
      endTime: '18:00',
      isOvernight: false,
      breakDurationMinutes: 60,
      gracePeriodMinutes: 15,
      color: '#10b981',
      applicableCategories: ['Administrative & Accounts', 'Reception & Front Desk', 'Pharmacy Staff'],
      active: true,
      description: 'Standard office hours for administration, billing, OPD pharmacy and records.',
    },
    {
      id: 'S-ICU-12H',
      name: 'ICU Critical Care 12-Hour Rota',
      code: 'ICU-12',
      startTime: '08:00',
      endTime: '20:00',
      isOvernight: false,
      breakDurationMinutes: 90,
      gracePeriodMinutes: 10,
      color: '#e11d48',
      applicableCategories: ['ICU Specialist Staff', 'Doctors'],
      active: true,
      description: 'Intensive 12-hour continuous patient hemodynamics shift with rotational rests.',
    },
  ],

  // 8. Dynamic Attendance & Face Recognition Policies
  attendancePolicy: {
    graceMinutesIn: 15,
    graceMinutesOut: 15,
    halfDayThresholdHours: 4.5,
    fullDayThresholdHours: 8.0,
    overtimeMinimumMinutes: 60,
    biometricConfidenceThreshold: 85, // Minimum face verification confidence %
    biometricCooldownSeconds: 180, // Cooldown before same user can punch again
    duplicateScanPrevention: true,
    enableAudioChime: true,
    allowManualCorrection: true,
    requireSupervisorApprovalForCorrection: true,
    geofenceRadiusMeters: 150,
    autoClockOutUnclosedShifts: true,
    autoClockOutHoursAfterShift: 4,
  },

  // 9. Dynamic Leave Policies & Quotas
  leavePolicies: [
    {
      id: 'LV-CL',
      code: 'CL',
      name: 'Casual Leave',
      annualQuota: 12,
      isPaid: true,
      carryForwardMax: 0,
      requiresDoctorCertificate: false,
      minDaysInAdvance: 1,
      approverRole: 'HOD / Supervisor',
      active: true,
      description: 'Short unplanned personal or family urgent leave.',
    },
    {
      id: 'LV-SL',
      code: 'SL',
      name: 'Sick / Medical Leave',
      annualQuota: 12,
      isPaid: true,
      carryForwardMax: 6,
      requiresDoctorCertificate: true,
      minDaysInAdvance: 0,
      approverRole: 'HOD / Supervisor',
      active: true,
      description: 'Illness recovery with medical fitness certificate submission.',
    },
    {
      id: 'LV-EL',
      code: 'EL',
      name: 'Earned / Privilege Leave',
      annualQuota: 15,
      isPaid: true,
      carryForwardMax: 30,
      requiresDoctorCertificate: false,
      minDaysInAdvance: 7,
      approverRole: 'HR & Administration',
      active: true,
      description: 'Planned vacation and annual rest leave.',
    },
    {
      id: 'LV-ML',
      code: 'ML',
      name: 'Maternity Leave',
      annualQuota: 180,
      isPaid: true,
      carryForwardMax: 0,
      requiresDoctorCertificate: true,
      minDaysInAdvance: 30,
      approverRole: 'HR & Administration',
      active: true,
      description: 'Statutory paid maternity leave for female employees.',
    },
    {
      id: 'LV-PL',
      code: 'PL',
      name: 'Paternity Leave',
      annualQuota: 7,
      isPaid: true,
      carryForwardMax: 0,
      requiresDoctorCertificate: false,
      minDaysInAdvance: 14,
      approverRole: 'HOD / Supervisor',
      active: true,
      description: 'Support leave for new fathers upon childbirth.',
    },
    {
      id: 'LV-CO',
      code: 'CO',
      name: 'Compensatory Off (Comp-Off)',
      annualQuota: 0,
      isPaid: true,
      carryForwardMax: 4,
      requiresDoctorCertificate: false,
      minDaysInAdvance: 2,
      approverRole: 'HOD / Supervisor',
      active: true,
      description: 'Credit earned for working on public holidays or critical emergency calls.',
    },
    {
      id: 'LV-EML',
      code: 'EML',
      name: 'Emergency Medical Quarantine',
      annualQuota: 10,
      isPaid: true,
      carryForwardMax: 0,
      requiresDoctorCertificate: true,
      minDaysInAdvance: 0,
      approverRole: 'Medical Director',
      active: true,
      description: 'Infection quarantine isolation leave for hospital staff.',
    },
  ],

  // 10. Dynamic Roles & Clearance Permissions
  rolesPermissions: {
    roles: [
      {
        id: 'ROLE-SUPER-ADMIN',
        name: 'Super Administrator',
        code: 'SUPER_ADMIN',
        clearanceLevel: 5,
        isSuperAdmin: true,
        color: '#2E4E55',
        description: 'Complete unrestricted control over hospital configuration, clinical rosters, finances, and system settings.',
        userCount: 2,
      },
      {
        id: 'ROLE-MED-DIR',
        name: 'Medical Director / CMO',
        code: 'MED_DIR',
        clearanceLevel: 4,
        isSuperAdmin: false,
        color: '#059669',
        description: 'Chief medical officer with clinical governance, doctor credentialing, and OT/ICU approvals.',
        userCount: 3,
      },
      {
        id: 'ROLE-HOD',
        name: 'Department Head (HOD)',
        code: 'HOD',
        clearanceLevel: 4,
        isSuperAdmin: false,
        color: '#0284c7',
        description: 'Directs departmental rosters, staff leaves, equipment utilization, and duty schedules.',
        userCount: 14,
      },
      {
        id: 'ROLE-DOCTOR',
        name: 'Consultant / Duty Doctor',
        code: 'DOCTOR',
        clearanceLevel: 3,
        isSuperAdmin: false,
        color: '#4E686B',
        description: 'Access to outpatient queues, inpatient EMR records, OT schedules, and self-service roster.',
        userCount: 45,
      },
      {
        id: 'ROLE-NURSE-SUP',
        name: 'Nursing Superintendent / In-Charge',
        code: 'NURSE_SUP',
        clearanceLevel: 3,
        isSuperAdmin: false,
        color: '#10b981',
        description: 'Central ward nursing management, shift allocations, bed occupancy, and sterile equipment.',
        userCount: 12,
      },
      {
        id: 'ROLE-STAFF-NURSE',
        name: 'Staff Nurse',
        code: 'STAFF_NURSE',
        clearanceLevel: 2,
        isSuperAdmin: false,
        color: '#0891b2',
        description: 'Inpatient vitals, medication charting, patient handover notes, and attendance kiosk check-in.',
        userCount: 68,
      },
      {
        id: 'ROLE-HR-PAYROLL',
        name: 'HR & Payroll Manager',
        code: 'HR_MGR',
        clearanceLevel: 4,
        isSuperAdmin: false,
        color: '#7c3aed',
        description: 'Employee enrollment, statutory PF/ESI, biometric muster reconciliation, and payroll release.',
        userCount: 4,
      },
      {
        id: 'ROLE-RECEPTION',
        name: 'Reception & Triage Desk',
        code: 'RECEPTION',
        clearanceLevel: 2,
        isSuperAdmin: false,
        color: '#d97706',
        description: 'Patient admissions, outpatient billing, appointment booking, and reception face-terminal supervision.',
        userCount: 8,
      },
      {
        id: 'ROLE-SECURITY',
        name: 'Security & Surveillance Officer',
        code: 'SECURITY',
        clearanceLevel: 2,
        isSuperAdmin: false,
        color: '#1e293b',
        description: 'Perimeter vigilance, CCTV monitoring, biometric camera telemetry, and visitor access control.',
        userCount: 16,
      },
      {
        id: 'ROLE-EMPLOYEE',
        name: 'General Hospital Employee',
        code: 'EMPLOYEE',
        clearanceLevel: 1,
        isSuperAdmin: false,
        color: '#64748b',
        description: 'Self-service portal: view personal roster, check-in punch history, apply for leave, and view payslip.',
        userCount: 140,
      },
    ],
    modules: [
      { id: 'workforce', name: 'Staff & Doctor Directory' },
      { id: 'departments', name: 'Department Management' },
      { id: 'roles', name: 'Roles & Clearances' },
      { id: 'attendance', name: 'Attendance & Face Terminals' },
      { id: 'shifts', name: 'Shift Roster & Master' },
      { id: 'leave', name: 'Leave & Quotas' },
      { id: 'payroll', name: 'Payroll & Compensation' },
      { id: 'activity', name: 'Worker Activity AI' },
      { id: 'monitor', name: 'CCTV & Camera Telemetry' },
      { id: 'analytics', name: 'Hospital Analytics' },
      { id: 'reports', name: 'Compliance Reports' },
      { id: 'settings', name: 'Hospital Configuration' },
      { id: 'audit', name: 'Audit Trail Logs' },
    ],
    // Permissions map: roleId -> { [moduleId]: ['view', 'create', 'edit', 'delete', 'approve', 'export'] }
    permissions: {
      'ROLE-SUPER-ADMIN': {
        workforce: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        departments: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        roles: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        attendance: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        shifts: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        leave: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        payroll: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        activity: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        monitor: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        analytics: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        reports: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        settings: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
        audit: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
      },
      'ROLE-MED-DIR': {
        workforce: ['view', 'create', 'edit', 'approve', 'export'],
        departments: ['view', 'create', 'edit', 'export'],
        roles: ['view', 'export'],
        attendance: ['view', 'approve', 'export'],
        shifts: ['view', 'create', 'edit', 'approve', 'export'],
        leave: ['view', 'approve', 'export'],
        payroll: ['view', 'export'],
        activity: ['view', 'export'],
        monitor: ['view', 'export'],
        analytics: ['view', 'export'],
        reports: ['view', 'export'],
        settings: ['view'],
        audit: ['view'],
      },
      'ROLE-HOD': {
        workforce: ['view', 'edit', 'export'],
        departments: ['view'],
        roles: ['view'],
        attendance: ['view', 'edit', 'approve', 'export'],
        shifts: ['view', 'create', 'edit', 'approve'],
        leave: ['view', 'approve'],
        payroll: ['view'],
        activity: ['view'],
        monitor: ['view'],
        analytics: ['view'],
        reports: ['view', 'export'],
        settings: ['view'],
        audit: ['view'],
      },
      'ROLE-DOCTOR': {
        workforce: ['view'],
        departments: ['view'],
        attendance: ['view'],
        shifts: ['view'],
        leave: ['view', 'create'],
        payroll: ['view'],
        analytics: ['view'],
        reports: ['view'],
      },
      'ROLE-NURSE-SUP': {
        workforce: ['view', 'edit'],
        departments: ['view'],
        attendance: ['view', 'edit', 'approve'],
        shifts: ['view', 'create', 'edit', 'approve'],
        leave: ['view', 'approve'],
        activity: ['view'],
        monitor: ['view'],
      },
      'ROLE-STAFF-NURSE': {
        workforce: ['view'],
        departments: ['view'],
        attendance: ['view'],
        shifts: ['view'],
        leave: ['view', 'create'],
        payroll: ['view'],
      },
      'ROLE-HR-PAYROLL': {
        workforce: ['view', 'create', 'edit', 'export'],
        departments: ['view'],
        roles: ['view'],
        attendance: ['view', 'edit', 'approve', 'export'],
        shifts: ['view', 'export'],
        leave: ['view', 'approve', 'export'],
        payroll: ['view', 'create', 'edit', 'approve', 'export'],
        reports: ['view', 'export'],
        audit: ['view'],
      },
      'ROLE-RECEPTION': {
        workforce: ['view'],
        attendance: ['view', 'create'],
        shifts: ['view'],
      },
      'ROLE-SECURITY': {
        attendance: ['view'],
        monitor: ['view', 'create', 'edit'],
        activity: ['view'],
      },
      'ROLE-EMPLOYEE': {
        workforce: ['view'],
        attendance: ['view'],
        shifts: ['view'],
        leave: ['view', 'create'],
        payroll: ['view'],
      },
    },
  },

  // 11. Multi-stage Approval Workflows
  workflows: [
    {
      id: 'WF-LEAVE',
      name: 'Hospital Leave Approval Workflow',
      module: 'leave',
      active: true,
      description: 'Two-stage approval process for employee leave requests.',
      stages: [
        { stageNumber: 1, name: 'Department Head / In-Charge Endorsement', approverRole: 'HOD', timeoutHours: 24, autoEscalate: true },
        { stageNumber: 2, name: 'HR & Administrative Final Sanction', approverRole: 'HR_MGR', timeoutHours: 48, autoEscalate: false },
      ],
    },
    {
      id: 'WF-CORRECTION',
      name: 'Attendance Missed-Punch Correction Workflow',
      module: 'attendance',
      active: true,
      description: 'Validates manual attendance punches and biometric terminal disputes.',
      stages: [
        { stageNumber: 1, name: 'Duty Supervisor / Sister In-Charge Verification', approverRole: 'HOD', timeoutHours: 12, autoEscalate: true },
        { stageNumber: 2, name: 'HR Biometric Muster Validation', approverRole: 'HR_MGR', timeoutHours: 24, autoEscalate: false },
      ],
    },
    {
      id: 'WF-ONBOARD',
      name: 'New Healthcare Staff Credentialing & Onboarding',
      module: 'workforce',
      active: true,
      description: 'Ensures state medical/nursing license validation and face registration.',
      stages: [
        { stageNumber: 1, name: 'HR Background & KYC Verification', approverRole: 'HR_MGR', timeoutHours: 48, autoEscalate: false },
        { stageNumber: 2, name: 'Medical Director Clinical Credentialing', approverRole: 'MED_DIR', timeoutHours: 72, autoEscalate: false },
      ],
    },
  ],

  // 12. Dynamic Notification Rules & Channels
  notificationRules: [
    {
      id: 'NR-01',
      name: 'Shift Late Arrival Alert',
      trigger: 'Employee punch > 15 minutes past shift start',
      channels: { inApp: true, desktop: true, sms: false, email: false },
      recipientRoles: ['HOD', 'HR_MGR'],
      active: true,
      severity: 'warning',
    },
    {
      id: 'NR-02',
      name: 'Unrecognized Face / Match Failure at Kiosk',
      trigger: 'Optical match confidence < 85% after 3 consecutive attempts',
      channels: { inApp: true, desktop: true, sms: true, email: false },
      recipientRoles: ['SECURITY', 'SUPER_ADMIN'],
      active: true,
      severity: 'critical',
    },
    {
      id: 'NR-03',
      name: 'Emergency Ward Staffing Deficit',
      trigger: 'ICU or Emergency on-duty coverage falls below 80%',
      channels: { inApp: true, desktop: true, sms: true, email: true },
      recipientRoles: ['MED_DIR', 'HOD', 'NURSE_SUP'],
      active: true,
      severity: 'critical',
    },
    {
      id: 'NR-04',
      name: 'Camera Video Feed Offline',
      trigger: 'Camera ping telemetry lost for > 60 seconds',
      channels: { inApp: true, desktop: true, sms: false, email: false },
      recipientRoles: ['SECURITY', 'SUPER_ADMIN'],
      active: true,
      severity: 'error',
    },
    {
      id: 'NR-05',
      name: 'Leave Request Sanction Update',
      trigger: 'Employee leave status changes to Approved / Rejected',
      channels: { inApp: true, desktop: false, sms: true, email: true },
      recipientRoles: ['EMPLOYEE'],
      active: true,
      severity: 'info',
    },
  ],

  // 13. UI & Branding Settings
  brandingTheme: {
    primaryColor: '#14313A', // Deep Clinical Slate Teal
    softTeal: '#F5FAFA', // Secondary Soft Teal Background
    secondaryTeal: '#1F2D3D', // Heading Slate
    accentColor: '#14313A', // Action Primary
    neutralDark: '#101828', // Primary Text
    mutedGrey: '#2A2A33', // Supporting Text
    cardBackground: '#FFFFFF',
    canvasBackground: '#F7F9FB',
    warmBackground: '#FFFBF5',
    fontFamily: 'Roboto, Open Sans, sans-serif',
    borderRadius: 'rounded-xl',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '12-hour (hh:mm A)',
  },

  // 14. Dynamic Table Configurations (Column Visibility & Defaults)
  tableConfigs: {
    employees: {
      pageSize: 12,
      defaultSort: { key: 'name', direction: 'asc' },
      visibleColumns: [
        { key: 'photo', label: 'Photo', visible: true, mandatory: true },
        { key: 'name', label: 'Name & Code', visible: true, mandatory: true },
        { key: 'designation', label: 'Designation', visible: true, mandatory: true },
        { key: 'department', label: 'Department', visible: true, mandatory: true },
        { key: 'category', label: 'Category', visible: true, mandatory: false },
        { key: 'shift', label: 'Assigned Shift', visible: true, mandatory: false },
        { key: 'availabilityStatus', label: 'Status', visible: true, mandatory: true },
        { key: 'phone', label: 'Phone Contact', visible: true, mandatory: false },
        { key: 'experience', label: 'Experience', visible: true, mandatory: false },
        { key: 'actions', label: 'Actions', visible: true, mandatory: true },
      ],
    },
    attendance: {
      pageSize: 20,
      defaultSort: { key: 'punchTime', direction: 'desc' },
      visibleColumns: [
        { key: 'empId', label: 'Staff ID', visible: true, mandatory: true },
        { key: 'name', label: 'Staff Name', visible: true, mandatory: true },
        { key: 'department', label: 'Department', visible: true, mandatory: true },
        { key: 'inTime', label: 'In Time', visible: true, mandatory: true },
        { key: 'outTime', label: 'Out Time', visible: true, mandatory: true },
        { key: 'confidence', label: 'Face Match %', visible: true, mandatory: false },
        { key: 'terminal', label: 'Terminal', visible: true, mandatory: false },
        { key: 'status', label: 'Punch Status', visible: true, mandatory: true },
      ],
    },
  },
};

/**
 * Retrieve the current hospital configuration from localStorage, or initialize with defaults.
 */
export function getHospitalConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_HOSPITAL_CONFIG));
      return DEFAULT_HOSPITAL_CONFIG;
    }
    const parsed = JSON.parse(raw);
    // Ensure all critical sections exist (backward compatibility / migrations)
    return {
      ...DEFAULT_HOSPITAL_CONFIG,
      ...parsed,
      hospitalInfo: { ...DEFAULT_HOSPITAL_CONFIG.hospitalInfo, ...(parsed.hospitalInfo || {}) },
      departments: parsed.departments || DEFAULT_HOSPITAL_CONFIG.departments,
      employeeCategories: parsed.employeeCategories || DEFAULT_HOSPITAL_CONFIG.employeeCategories,
      designations: parsed.designations || DEFAULT_HOSPITAL_CONFIG.designations,
      customFields: parsed.customFields || DEFAULT_HOSPITAL_CONFIG.customFields,
      dashboardConfig: { ...DEFAULT_HOSPITAL_CONFIG.dashboardConfig, ...(parsed.dashboardConfig || {}) },
      shifts: parsed.shifts || DEFAULT_HOSPITAL_CONFIG.shifts,
      attendancePolicy: { ...DEFAULT_HOSPITAL_CONFIG.attendancePolicy, ...(parsed.attendancePolicy || {}) },
      leavePolicies: parsed.leavePolicies || DEFAULT_HOSPITAL_CONFIG.leavePolicies,
      rolesPermissions: { ...DEFAULT_HOSPITAL_CONFIG.rolesPermissions, ...(parsed.rolesPermissions || {}) },
      workflows: parsed.workflows || DEFAULT_HOSPITAL_CONFIG.workflows,
      notificationRules: parsed.notificationRules || DEFAULT_HOSPITAL_CONFIG.notificationRules,
      brandingTheme: { ...DEFAULT_HOSPITAL_CONFIG.brandingTheme, ...(parsed.brandingTheme || {}) },
      tableConfigs: { ...DEFAULT_HOSPITAL_CONFIG.tableConfigs, ...(parsed.tableConfigs || {}) },
    };
  } catch (err) {
    console.error('Error reading hospital config from localStorage:', err);
    return DEFAULT_HOSPITAL_CONFIG;
  }
}

onRemote(STORAGE_KEY, () => window.dispatchEvent(new CustomEvent('kduracare:config_updated', { detail: getHospitalConfig() })));

/**
 * Persist the entire hospital configuration and log audit event.
 */
export function saveHospitalConfig(newConfig, user = 'Administrator', summary = 'Updated hospital configuration') {
  try {
    const oldConfig = getHospitalConfig();
    const configToSave = {
      ...newConfig,
      lastUpdated: new Date().toISOString(),
      updatedBy: user,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(configToSave));
    changed(STORAGE_KEY, oldConfig);

    // Dispatch global custom event for live subscriber components
    window.dispatchEvent(new CustomEvent('kduracare:config_updated', { detail: configToSave }));

    // Record audit trail entry
    logConfigAudit({
      user,
      action: 'UPDATE_CONFIG',
      summary,
      timestamp: new Date().toISOString(),
    });

    return configToSave;
  } catch (err) {
    console.error('Error saving hospital config:', err);
    throw err;
  }
}

/**
 * Update a specific top-level section of the configuration.
 */
export function updateConfigSection(sectionKey, sectionData, user = 'Administrator', summary = '') {
  const current = getHospitalConfig();
  const oldValue = current[sectionKey];
  const updated = {
    ...current,
    [sectionKey]: sectionData,
  };
  saveHospitalConfig(
    updated,
    user,
    summary || `Updated section: ${sectionKey}`
  );
  logConfigAudit({
    user,
    section: sectionKey,
    action: 'UPDATE_SECTION',
    oldValue: typeof oldValue === 'object' ? `${Object.keys(oldValue || {}).length} items/keys` : String(oldValue),
    newValue: typeof sectionData === 'object' ? `${Object.keys(sectionData || {}).length} items/keys` : String(sectionData),
    summary: summary || `Updated ${sectionKey} configurations`,
    timestamp: new Date().toISOString(),
  });
  return updated;
}

/**
 * Reset hospital configuration to defaults.
 */
export function resetHospitalConfigToDefaults(user = 'Administrator') {
  const before = getHospitalConfig();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_HOSPITAL_CONFIG));
  changed(STORAGE_KEY, before);
  window.dispatchEvent(new CustomEvent('kduracare:config_updated', { detail: DEFAULT_HOSPITAL_CONFIG }));
  logConfigAudit({
    user,
    action: 'FACTORY_RESET',
    summary: 'Restored hospital configuration to factory defaults',
    timestamp: new Date().toISOString(),
  });
  return DEFAULT_HOSPITAL_CONFIG;
}

/**
 * Export full configuration as JSON file download.
 */
export function exportConfigJSON() {
  const config = getHospitalConfig();
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(config, null, 2));
  const downloadAnchor = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `kduracare-hospital-config-${dateStr}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

/**
 * Import and validate JSON configuration with safety checks.
 */
export function importConfigJSON(jsonString, user = 'Administrator') {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed.hospitalInfo || !parsed.hospitalInfo.name) {
      throw new Error('Invalid configuration format: Missing hospitalInfo.name');
    }
    const merged = {
      ...DEFAULT_HOSPITAL_CONFIG,
      ...parsed,
      version: parsed.version || CONFIG_VERSION,
      lastUpdated: new Date().toISOString(),
      updatedBy: `${user} (Imported)`,
    };
    saveHospitalConfig(merged, user, 'Imported external configuration JSON');
    return { success: true, config: merged };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Audit Trail Logging
 */
export function logConfigAudit(entry) {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_KEY);
    const logs = raw ? JSON.parse(raw) : [];
    const newEntry = {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user: entry.user || 'Administrator',
      section: entry.section || 'SYSTEM',
      action: entry.action || 'UPDATE',
      oldValue: entry.oldValue || null,
      newValue: entry.newValue || null,
      summary: entry.summary || 'Hospital settings modified',
      timestamp: entry.timestamp || new Date().toISOString(),
    };
    // Keep last 200 logs
    const updatedLogs = [newEntry, ...logs].slice(0, 200);
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(updatedLogs));
    return newEntry;
  } catch (err) {
    console.error('Error logging config audit:', err);
  }
}

export function getConfigAuditLogs() {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    return [];
  }
}

export function clearConfigAuditLogs() {
  localStorage.removeItem(AUDIT_LOG_KEY);
}
