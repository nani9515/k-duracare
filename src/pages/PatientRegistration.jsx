import React, { useState, useEffect } from 'react';
import { 
  getAllPatients, 
  registerPatient, 
  updatePatient, 
  getAllBeds, 
  admitPatientToIpd, 
  createOpdVisit 
} from '../services/billingAndClinicalService';
import InvoiceDocumentModal from '../components/billing/InvoiceDocumentModal';
import PatientClinicalReviewModal from '../components/clinical/PatientClinicalReviewModal';
import { useAuth } from '../context/AuthContext';

export default function PatientRegistration() {
  const { hasPermission } = useAuth();
  const canChartClinical = hasPermission('clinical');
  const [patients, setPatients] = useState([]);
  const [clinicalModalPatient, setClinicalModalPatient] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isAdmitModalOpen, setIsAdmitModalOpen] = useState(false);
  const [isOpdModalOpen, setIsOpdModalOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [beds, setBeds] = useState([]);

  // Document modal preview
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [docModalType, setDocModalType] = useState('OPD_RECEIPT');
  const [docModalData, setDocModalData] = useState({});

  // Form states
  const [newPatient, setNewPatient] = useState({
    name: '',
    age: '',
    gender: 'Male',
    bloodGroup: 'O+',
    phone: '',
    email: '',
    address: '',
    city: 'Guntur',
    aadhaar: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: 'Spouse',
    allergies: '',
    chronicConditions: '',
    billingCategory: 'General / Cash',
    insuranceProvider: '',
    policyNumber: '',
  });

  const [admissionForm, setAdmissionForm] = useState({
    ward: 'ICU & Critical Care',
    bedId: '',
    attendingDoctor: 'Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)',
    provisionalDiagnosis: '',
    admissionReason: 'Severe illness requiring continuous monitoring',
    depositAmount: 10000,
  });

  const [opdForm, setOpdForm] = useState({
    doctorName: 'Dr. K. B. Chowdary, MS, MCh',
    department: 'General Surgery & Surgical Oncology',
    consultationFee: 600,
    bp: '120/80',
    pulse: '76',
    temp: '98.4',
    spo2: '99',
    weight: '68',
    chiefComplaints: '',
  });

  const loadData = () => {
    setPatients(getAllPatients());
    setBeds(getAllBeds());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  // Filter patients
  const filteredPatients = patients.filter(p => {
    const matchesSearch = 
      (p.name && p.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.id && p.id.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.phone && p.phone.includes(searchTerm)) ||
      (p.aadhaar && p.aadhaar.includes(searchTerm));
    
    const matchesCategory = 
      categoryFilter === 'ALL' || 
      (p.billingCategory && p.billingCategory.toLowerCase().includes(categoryFilter.toLowerCase()));

    return matchesSearch && matchesCategory;
  });

  // Calculate quick summary metrics
  const totalCount = patients.length;
  const ipdAdmittedCount = patients.filter(p => p.status === 'Inpatient (Admitted)').length;
  const opdTodayCount = patients.filter(p => p.status === 'OPD Active').length;
  const insuredCount = patients.filter(p => p.billingCategory && p.billingCategory !== 'General / Cash').length;

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    if (!newPatient.name || !newPatient.phone || !newPatient.age) {
      alert('Please fill out Name, Age, and Phone Number.');
      return;
    }

    const created = registerPatient(newPatient);
    alert(`Patient successfully registered! Generated UHID: ${created.id}`);
    setIsRegisterModalOpen(false);
    setNewPatient({
      name: '',
      age: '',
      gender: 'Male',
      bloodGroup: 'O+',
      phone: '',
      email: '',
      address: '',
      city: 'Guntur',
      aadhaar: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      emergencyContactRelation: 'Spouse',
      allergies: '',
      chronicConditions: '',
      billingCategory: 'General / Cash',
      insuranceProvider: '',
      policyNumber: '',
    });
    loadData();
  };

  const handleOpenAdmit = (patient) => {
    setSelectedPatient(patient);
    // Find first available bed
    const available = beds.find(b => b.status === 'Available');
    setAdmissionForm(prev => ({
      ...prev,
      bedId: available ? available.id : '',
      provisionalDiagnosis: patient.chronicConditions || 'Acute medical observation required',
    }));
    setIsAdmitModalOpen(true);
  };

  const handleConfirmAdmission = (e) => {
    e.preventDefault();
    if (!admissionForm.bedId) {
      alert('Please select an available bed for admission.');
      return;
    }

    try {
      const selectedBed = beds.find(b => b.id === admissionForm.bedId);
      const admission = admitPatientToIpd({
        patientId: selectedPatient.id,
        ward: selectedBed.ward,
        bedId: selectedBed.id,
        bedNumber: selectedBed.bedNumber,
        attendingDoctor: admissionForm.attendingDoctor,
        provisionalDiagnosis: admissionForm.provisionalDiagnosis,
        admissionReason: admissionForm.admissionReason,
        admissionDeposit: parseFloat(admissionForm.depositAmount) || 0,
        billingCategory: selectedPatient.billingCategory,
      });

      alert(`Patient ${selectedPatient.name} successfully admitted to ${selectedBed.ward} (Bed ${selectedBed.bedNumber}). Admission ID: ${admission.admissionNumber}`);
      setIsAdmitModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Admission Failed: ${err.message}`);
    }
  };

  const handleOpenOpd = (patient) => {
    setSelectedPatient(patient);
    setIsOpdModalOpen(true);
  };

  const handleConfirmOpd = (e) => {
    e.preventDefault();
    try {
      const opd = createOpdVisit({
        patientId: selectedPatient.id,
        doctorName: opdForm.doctorName,
        department: opdForm.department,
        consultationFee: parseFloat(opdForm.consultationFee) || 500,
        chiefComplaints: opdForm.chiefComplaints,
        vitals: {
          bp: opdForm.bp,
          pulse: opdForm.pulse,
          temp: opdForm.temp,
          spo2: opdForm.spo2,
          weight: opdForm.weight,
        },
      });

      // Show receipt
      setDocModalType('OPD_RECEIPT');
      setDocModalData({
        ...opd,
        patientSnapshot: selectedPatient,
      });
      setIsOpdModalOpen(false);
      setDocumentModalOpen(true);
      loadData();
    } catch (err) {
      alert(`OPD Booking Failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">Patient Registration & Directory</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital Centralized Electronic Patient Master (UHID) & Lifecycle Desk
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsRegisterModalOpen(true)}
            className="inline-flex items-center px-4 py-2.5 bg-accent hover:bg-accent text-on-accent font-medium text-sm rounded-xl transition-all shadow-sm shadow-teal-700/20"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Register New Patient
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Total Patients</p>
            <p className="text-2xl font-bold text-ink mt-1">{totalCount}</p>
            <span className="text-xs text-accent-ink font-medium">Permanent Master Directory</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-accent-soft flex items-center justify-center text-accent-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">IPD Inpatients</p>
            <p className="text-2xl font-bold text-crit-ink mt-1">{ipdAdmittedCount}</p>
            <span className="text-xs text-ink-2 font-medium">Occupying Beds</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-crit-soft flex items-center justify-center text-crit-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">OPD Today</p>
            <p className="text-2xl font-bold text-warn-ink mt-1">{opdTodayCount}</p>
            <span className="text-xs text-warn-ink font-medium">Consultations Active</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-warn-soft flex items-center justify-center text-warn-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Aarogyasri / Insured</p>
            <p className="text-2xl font-bold text-ok-ink mt-1">{insuredCount}</p>
            <span className="text-xs text-ok-ink font-medium">Govt / TPA Scheme</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-ok-soft flex items-center justify-center text-ok-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="Search by UHID, Patient Name, Phone, Aadhaar..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-xs bg-well border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/35 focus:border-accent/35 text-ink"
          />
          <svg className="w-4 h-4 text-ink-3 absolute left-3.5 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto">
          {['ALL', 'General / Cash', 'Aarogyasri', 'Insurance'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-accent text-on-accent'
                  : 'bg-well-2 text-ink-2 hover:bg-well-2'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Directory Table */}
      <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
              <tr>
                <th className="py-3.5 px-4 font-semibold">UHID / Patient</th>
                <th className="py-3.5 px-4 font-semibold">Demographics</th>
                <th className="py-3.5 px-4 font-semibold">Contact & City</th>
                <th className="py-3.5 px-4 font-semibold">Billing Category</th>
                <th className="py-3.5 px-4 font-semibold">Current Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Quick Clinical Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-ink-3">
                    No matching patients found. Click "Register New Patient" to add one.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => (
                  <tr key={patient.id} className="hover:bg-well transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-accent-ink text-sm">{patient.name}</div>
                      <div className="font-mono text-accent-ink text-[11px] font-semibold">{patient.id}</div>
                      {patient.aadhaar && (
                        <div className="text-[10px] text-ink-3 font-mono">UID: {patient.aadhaar}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-ink-2">
                      <div>{patient.age} Yrs • {patient.gender}</div>
                      <span className="inline-block px-1.5 py-0.5 rounded bg-crit-soft text-crit-ink font-bold text-[10px] border border-crit/35 mt-0.5">
                        {patient.bloodGroup}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-2">
                      <div className="font-medium text-ink">{patient.phone}</div>
                      <div className="text-ink-3 text-[11px]">{patient.city || 'Guntur'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                        patient.billingCategory?.includes('Aarogyasri')
                          ? 'bg-ok-soft text-ok-ink border border-ok/35'
                          : patient.billingCategory?.includes('Insurance')
                          ? 'bg-info-soft text-info-ink border border-info/35'
                          : 'bg-well-2 text-ink-2'
                      }`}>
                        {patient.billingCategory}
                      </span>
                      {patient.policyNumber && (
                        <div className="text-[10px] text-ink-3 font-mono mt-0.5">
                          Pol: {patient.policyNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        patient.status === 'Inpatient (Admitted)'
                          ? 'bg-crit-soft text-crit-ink'
                          : patient.status === 'OPD Active'
                          ? 'bg-warn-soft text-warn-ink'
                          : 'bg-well-2 text-ink-2'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                          patient.status === 'Inpatient (Admitted)' ? 'bg-crit' :
                          patient.status === 'OPD Active' ? 'bg-warn' : 'bg-slate-400'
                        }`}></span>
                        {patient.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {canChartClinical && (
                          <button
                            onClick={() =>
                              setClinicalModalPatient({
                                id: patient.id,
                                name: patient.name,
                                age: patient.age,
                                gender: patient.gender,
                                wardBed: patient.status,
                                diagnosis: patient.chronicConditions,
                              })
                            }
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-info-soft text-info-ink hover:bg-info-soft border border-info/35 transition-colors"
                            title="Add Prescription / Dose Docs or Images & Doctor/Nurse Visit Notes"
                          >
                            Visit Notes / Rx Docs
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenOpd(patient)}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line transition-colors"
                          title="Schedule OPD Consultation"
                        >
                          Book OPD
                        </button>
                        <button
                          onClick={() => handleOpenAdmit(patient)}
                          disabled={patient.status === 'Inpatient (Admitted)'}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                            patient.status === 'Inpatient (Admitted)'
                              ? 'bg-well-2 text-ink-3 cursor-not-allowed'
                              : 'bg-crit text-white hover:bg-crit shadow-sm'
                          }`}
                          title="Direct Admission to Inpatient Bed"
                        >
                          {patient.status === 'Inpatient (Admitted)' ? 'Admitted' : 'Admit to IPD'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Register Patient */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-surface rounded-2xl shadow-2xl overflow-hidden my-8 p-6 md:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <div>
                <h3 className="text-lg font-bold text-accent-ink">Patient Registration Form</h3>
                <p className="text-xs text-ink-2">Kanaka Durga Hospital Master Demographics & Clinical KYC</p>
              </div>
              <button
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-ink-3 hover:text-ink-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-semibold text-ink-2 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rama Rao Goud"
                    value={newPatient.name}
                    onChange={(e) => setNewPatient({ ...newPatient, name: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink focus:outline-none focus:border-accent/35"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 52"
                    value={newPatient.age}
                    onChange={(e) => setNewPatient({ ...newPatient, age: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink focus:outline-none focus:border-accent/35"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Gender *</label>
                  <select
                    value={newPatient.gender}
                    onChange={(e) => setNewPatient({ ...newPatient, gender: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Blood Group</label>
                  <select
                    value={newPatient.bloodGroup}
                    onChange={(e) => setNewPatient({ ...newPatient, bloodGroup: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98480..."
                    value={newPatient.phone}
                    onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Aadhaar Card No.</label>
                  <input
                    type="text"
                    placeholder="12-digit UID"
                    value={newPatient.aadhaar}
                    onChange={(e) => setNewPatient({ ...newPatient, aadhaar: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">City / Town</label>
                  <input
                    type="text"
                    placeholder="e.g. Guntur"
                    value={newPatient.city}
                    onChange={(e) => setNewPatient({ ...newPatient, city: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Billing Category *</label>
                  <select
                    value={newPatient.billingCategory}
                    onChange={(e) => setNewPatient({ ...newPatient, billingCategory: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-medium"
                  >
                    <option value="General / Cash">General / Cash</option>
                    <option value="Aarogyasri (AP Govt Scheme)">Dr. YSR Aarogyasri Trust</option>
                    <option value="Corporate / Star Health">Star Health Insurance</option>
                    <option value="TPA / Medi Assist">Medi Assist TPA</option>
                    <option value="Hospital Staff Concession">Hospital Staff Concession</option>
                  </select>
                </div>
              </div>

              {/* Insurance fields if not Cash */}
              {newPatient.billingCategory !== 'General / Cash' && (
                <div className="p-3 bg-accent-soft border border-line rounded-lg grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-accent-ink mb-1">Insurance / TPA Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Star Health / Aarogyasri"
                      value={newPatient.insuranceProvider}
                      onChange={(e) => setNewPatient({ ...newPatient, insuranceProvider: e.target.value })}
                      className="w-full p-2 bg-surface border border-line rounded text-ink"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-accent-ink mb-1">Card / Policy / Beneficiary ID</label>
                    <input
                      type="text"
                      placeholder="e.g. POL-998822"
                      value={newPatient.policyNumber}
                      onChange={(e) => setNewPatient({ ...newPatient, policyNumber: e.target.value })}
                      className="w-full p-2 bg-surface border border-line rounded text-ink"
                    />
                  </div>
                </div>
              )}

              {/* Medical History */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Known Drug Allergies</label>
                  <input
                    type="text"
                    placeholder="e.g. Penicillin, Sulfa drugs (or Nil)"
                    value={newPatient.allergies}
                    onChange={(e) => setNewPatient({ ...newPatient, allergies: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Chronic Medical Conditions</label>
                  <input
                    type="text"
                    placeholder="e.g. Hypertension, Type 2 DM"
                    value={newPatient.chronicConditions}
                    onChange={(e) => setNewPatient({ ...newPatient, chronicConditions: e.target.value })}
                    className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-xl hover:bg-well"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-xl shadow-sm"
                >
                  Save & Register Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Admit to IPD */}
      {isAdmitModalOpen && selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Direct Inpatient (IPD) Admission</h3>
                <p className="text-ink-2">Admitting Patient: <span className="font-semibold text-accent-ink">{selectedPatient.name}</span> ({selectedPatient.id})</p>
              </div>
              <button onClick={() => setIsAdmitModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleConfirmAdmission} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Available Bed *</label>
                <select
                  required
                  value={admissionForm.bedId}
                  onChange={(e) => setAdmissionForm({ ...admissionForm, bedId: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose Bed --</option>
                  {beds.filter(b => b.status === 'Available').map(b => (
                    <option key={b.id} value={b.id}>
                      {b.ward} - Bed {b.bedNumber} ({b.type} • ₹{b.dailyTariff}/day)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Attending Consultant Doctor *</label>
                <select
                  value={admissionForm.attendingDoctor}
                  onChange={(e) => setAdmissionForm({ ...admissionForm, attendingDoctor: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)">Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)</option>
                  <option value="Dr. S. K. Murthy, MD (Critical Care & Pulmonology)">Dr. S. K. Murthy, MD (Critical Care & Pulmonology)</option>
                  <option value="Dr. P. Lakshmi, MD, DM (Cardiology)">Dr. P. Lakshmi, MD, DM (Cardiology)</option>
                  <option value="Dr. M. R. V. Prasad, MS (Orthopedics)">Dr. M. R. V. Prasad, MS (Orthopedics)</option>
                  <option value="Dr. T. Geetha, MD (Obstetrics & Gynaecology)">Dr. T. Geetha, MD (Obstetrics & Gynaecology)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Provisional Clinical Diagnosis *</label>
                <input
                  type="text"
                  required
                  value={admissionForm.provisionalDiagnosis}
                  onChange={(e) => setAdmissionForm({ ...admissionForm, provisionalDiagnosis: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  placeholder="e.g. Acute Appendicitis / Severe Chest Pain"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Admission Deposit Collected (₹)</label>
                <input
                  type="number"
                  value={admissionForm.depositAmount}
                  onChange={(e) => setAdmissionForm({ ...admissionForm, depositAmount: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsAdmitModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-crit hover:bg-crit-soft text-white font-medium rounded-lg"
                >
                  Confirm IPD Admission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Book OPD Consultation */}
      {isOpdModalOpen && selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">OPD Consultation Booking</h3>
                <p className="text-ink-2">Patient: <span className="font-semibold text-accent-ink">{selectedPatient.name}</span> ({selectedPatient.id})</p>
              </div>
              <button onClick={() => setIsOpdModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleConfirmOpd} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Consulting Doctor</label>
                <select
                  value={opdForm.doctorName}
                  onChange={(e) => setOpdForm({ ...opdForm, doctorName: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="Dr. K. B. Chowdary, MS, MCh">Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)</option>
                  <option value="Dr. P. Lakshmi, MD, DM">Dr. P. Lakshmi, MD, DM (Cardiology)</option>
                  <option value="Dr. S. K. Murthy, MD">Dr. S. K. Murthy, MD (General Medicine & Pulmonology)</option>
                  <option value="Dr. M. R. V. Prasad, MS">Dr. M. R. V. Prasad, MS (Orthopedics)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Chief Complaints</label>
                <input
                  type="text"
                  placeholder="e.g. Mild fever, persistent dry cough for 3 days"
                  value={opdForm.chiefComplaints}
                  onChange={(e) => setOpdForm({ ...opdForm, chiefComplaints: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-ink-2">BP (mmHg)</label>
                  <input
                    type="text"
                    value={opdForm.bp}
                    onChange={(e) => setOpdForm({ ...opdForm, bp: e.target.value })}
                    className="w-full p-1.5 bg-well border rounded text-center"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-ink-2">Pulse (bpm)</label>
                  <input
                    type="text"
                    value={opdForm.pulse}
                    onChange={(e) => setOpdForm({ ...opdForm, pulse: e.target.value })}
                    className="w-full p-1.5 bg-well border rounded text-center"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-ink-2">SpO2 (%)</label>
                  <input
                    type="text"
                    value={opdForm.spo2}
                    onChange={(e) => setOpdForm({ ...opdForm, spo2: e.target.value })}
                    className="w-full p-1.5 bg-well border rounded text-center"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Consultation Fee (₹)</label>
                <input
                  type="number"
                  value={opdForm.consultationFee}
                  onChange={(e) => setOpdForm({ ...opdForm, consultationFee: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg font-mono font-bold text-accent-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsOpdModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg"
                >
                  Confirm & Print Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      <InvoiceDocumentModal
        isOpen={documentModalOpen}
        onClose={() => setDocumentModalOpen(false)}
        documentType={docModalType}
        data={docModalData}
      />

      {/* Doctor / Nurse Visit Notes & Prescription Docs Modal */}
      <PatientClinicalReviewModal
        isOpen={Boolean(clinicalModalPatient)}
        onClose={() => setClinicalModalPatient(null)}
        patient={clinicalModalPatient}
        initialMode="PRESCRIPTION_DOSES"
      />
    </div>
  );
}
