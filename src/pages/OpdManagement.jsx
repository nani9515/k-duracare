import React, { useState, useEffect } from 'react';
import { 
  getAllOpdVisits, 
  getAllPatients, 
  getAllBeds, 
  updateOpdConsultation, 
  convertOpdToIpdAdmission, 
  createOpdVisit 
} from '../services/billingAndClinicalService';
import InvoiceDocumentModal from '../components/billing/InvoiceDocumentModal';
import PatientClinicalReviewModal from '../components/clinical/PatientClinicalReviewModal';
import { useAuth } from '../context/AuthContext';

export default function OpdManagement() {
  const { hasPermission } = useAuth();
  const canChartClinical = hasPermission('clinical');
  const [opdVisits, setOpdVisits] = useState([]);
  const [clinicalModalPatient, setClinicalModalPatient] = useState(null);
  const [patients, setPatients] = useState([]);
  const [beds, setBeds] = useState([]);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [doctorFilter, setDoctorFilter] = useState('ALL');
  
  // Consultation Workspace State
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false);
  const [consultNotes, setConsultNotes] = useState('');
  const [provisionalDiagnosis, setProvisionalDiagnosis] = useState('');
  const [vitals, setVitals] = useState({ bp: '120/80', pulse: '76', temp: '98.4', spo2: '99', weight: '65' });
  const [prescriptions, setPrescriptions] = useState([]);
  const [newRx, setNewRx] = useState({ medicineName: '', dosage: '1 Tablet', frequency: 'TDS (3 times/day)', duration: '5 Days', instructions: 'After food' });

  // Convert to IPD state
  const [isConvertToIpdOpen, setIsConvertToIpdOpen] = useState(false);
  const [ipdConvertForm, setIpdConvertForm] = useState({
    bedId: '',
    admissionReason: 'Condition worsening, requires intensive monitoring & IV therapy',
    provisionalDiagnosis: '',
    depositAmount: 10000,
    attendingDoctor: 'Dr. K. B. Chowdary, MS, MCh',
  });

  // New Walk-in modal
  const [isNewVisitOpen, setIsNewVisitOpen] = useState(false);
  const [newVisitForm, setNewVisitForm] = useState({
    patientId: '',
    doctorName: 'Dr. K. B. Chowdary, MS, MCh',
    department: 'General Surgery & Surgical Oncology',
    consultationFee: 600,
    chiefComplaints: '',
  });

  // Document Modal preview
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [docModalData, setDocModalData] = useState({});

  const loadData = () => {
    setOpdVisits(getAllOpdVisits());
    setPatients(getAllPatients());
    setBeds(getAllBeds());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  const openConsultWorkspace = (visit) => {
    setSelectedVisit(visit);
    setConsultNotes(visit.clinicalNotes || '');
    setProvisionalDiagnosis(visit.provisionalDiagnosis || visit.chiefComplaints || '');
    setVitals(visit.vitals || { bp: '120/80', pulse: '76', temp: '98.4', spo2: '99', weight: '65' });
    setPrescriptions(visit.prescriptions || [
      { medicineName: 'Tab. Paracetamol 650mg', dosage: '1 Tab', frequency: 'SOS (When needed)', duration: '3 Days', instructions: 'Post meals' },
      { medicineName: 'Cap. Pantoprazole 40mg', dosage: '1 Cap', frequency: 'OD (Once daily)', duration: '5 Days', instructions: 'Early morning empty stomach' }
    ]);
    setIsConsultModalOpen(true);
  };

  const handleAddMedicine = () => {
    if (!newRx.medicineName.trim()) return;
    setPrescriptions([...prescriptions, { ...newRx }]);
    setNewRx({ medicineName: '', dosage: '1 Tablet', frequency: 'TDS (3 times/day)', duration: '5 Days', instructions: 'After food' });
  };

  const handleRemoveMedicine = (idx) => {
    setPrescriptions(prescriptions.filter((_, i) => i !== idx));
  };

  const handleSaveConsultation = (e) => {
    e.preventDefault();
    if (!selectedVisit) return;

    try {
      const updated = updateOpdConsultation(selectedVisit.id, {
        clinicalNotes: consultNotes,
        provisionalDiagnosis,
        vitals,
        prescriptions,
        status: 'Completed',
      });

      alert(`Consultation completed for Token #${selectedVisit.tokenNumber}!`);
      setIsConsultModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Save error: ${err.message}`);
    }
  };

  const handleOpenConvertToIpd = (visit) => {
    setSelectedVisit(visit);
    const available = beds.find(b => b.status === 'Available');
    setIpdConvertForm({
      bedId: available ? available.id : '',
      admissionReason: 'OPD evaluation revealed acute condition requiring inpatient admission',
      provisionalDiagnosis: visit.provisionalDiagnosis || visit.chiefComplaints || 'Acute Medical Observation',
      depositAmount: 10000,
      attendingDoctor: visit.doctorName || 'Dr. K. B. Chowdary, MS, MCh',
    });
    setIsConvertToIpdOpen(true);
  };

  const handleConfirmConvertToIpd = (e) => {
    e.preventDefault();
    if (!ipdConvertForm.bedId) {
      alert('Please select an available bed for the patient.');
      return;
    }

    try {
      const selectedBed = beds.find(b => b.id === ipdConvertForm.bedId);
      const admission = convertOpdToIpdAdmission(selectedVisit.id, {
        ward: selectedBed.ward,
        bedId: selectedBed.id,
        bedNumber: selectedBed.bedNumber,
        attendingDoctor: ipdConvertForm.attendingDoctor,
        provisionalDiagnosis: ipdConvertForm.provisionalDiagnosis,
        admissionReason: ipdConvertForm.admissionReason,
        admissionDeposit: parseFloat(ipdConvertForm.depositAmount) || 0,
      });

      alert(`Patient successfully converted to IPD! Assigned Bed: ${selectedBed.ward} - Bed ${selectedBed.bedNumber}. Admission No: ${admission.admissionNumber}`);
      setIsConvertToIpdOpen(false);
      setIsConsultModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Convert to IPD failed: ${err.message}`);
    }
  };

  const handlePrintOpdDoc = (visit) => {
    const patient = patients.find(p => p.id === visit.patientId) || {};
    setDocModalData({
      ...visit,
      patientSnapshot: patient,
    });
    setDocumentModalOpen(true);
  };

  const handleCreateNewWalkIn = (e) => {
    e.preventDefault();
    if (!newVisitForm.patientId) {
      alert('Please select a registered patient.');
      return;
    }

    try {
      const created = createOpdVisit({
        patientId: newVisitForm.patientId,
        doctorName: newVisitForm.doctorName,
        department: newVisitForm.department,
        consultationFee: parseFloat(newVisitForm.consultationFee) || 500,
        chiefComplaints: newVisitForm.chiefComplaints,
      });

      alert(`Walk-in OPD registered with Token #${created.tokenNumber}!`);
      setIsNewVisitOpen(false);
      loadData();
    } catch (err) {
      alert(`Walk-in registration error: ${err.message}`);
    }
  };

  const filteredVisits = opdVisits.filter(v => {
    if (doctorFilter === 'ALL') return true;
    return v.doctorName?.toLowerCase().includes(doctorFilter.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* Page Title & Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">OPD Outpatient Clinics & Consultations</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital OPD Desk: Live Queues, Doctor Consultations, E-Prescriptions & 1-Click IPD Admission
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsNewVisitOpen(true)}
            className="inline-flex items-center px-4 py-2.5 bg-accent hover:bg-accent text-on-accent font-medium text-sm rounded-xl transition-all shadow-sm shadow-teal-700/20"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Book OPD Walk-In
          </button>
        </div>
      </div>

      {/* OPD KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Today's Total OPD</p>
            <p className="text-2xl font-bold text-ink mt-1">{opdVisits.length}</p>
            <span className="text-xs text-accent-ink font-medium">Appointments & Walk-ins</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-accent-soft flex items-center justify-center text-accent-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">In Waiting / Consult</p>
            <p className="text-2xl font-bold text-warn-ink mt-1">
              {opdVisits.filter(v => v.status === 'Waiting' || v.status === 'In Consultation').length}
            </p>
            <span className="text-xs text-warn-ink font-medium">Queue Active</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-warn-soft flex items-center justify-center text-warn-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Completed Consults</p>
            <p className="text-2xl font-bold text-ok-ink mt-1">
              {opdVisits.filter(v => v.status === 'Completed').length}
            </p>
            <span className="text-xs text-ok-ink font-medium">Rx & Advice Given</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-ok-soft flex items-center justify-center text-ok-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Converted to IPD</p>
            <p className="text-2xl font-bold text-crit-ink mt-1">
              {opdVisits.filter(v => v.status === 'Admitted to IPD').length}
            </p>
            <span className="text-xs text-crit-ink font-medium">Transferred to Inpatient</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-crit-soft flex items-center justify-center text-crit-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1" />
            </svg>
          </div>
        </div>
      </div>

      {/* Filter by Doctor */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['ALL', 'Chowdary', 'Murthy', 'Lakshmi', 'Prasad'].map((doc) => (
          <button
            key={doc}
            onClick={() => setDoctorFilter(doc)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              doctorFilter === doc
                ? 'bg-accent text-on-accent'
                : 'bg-surface border border-line text-ink-2 hover:bg-well'
            }`}
          >
            {doc === 'ALL' ? 'All Doctors' : `Dr. ${doc}`}
          </button>
        ))}
      </div>

      {/* OPD Patient Queue List */}
      <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
              <tr>
                <th className="py-3.5 px-4 font-semibold text-center w-14">Token</th>
                <th className="py-3.5 px-4 font-semibold">Patient Information</th>
                <th className="py-3.5 px-4 font-semibold">Doctor & Clinic</th>
                <th className="py-3.5 px-4 font-semibold">Chief Complaints</th>
                <th className="py-3.5 px-4 font-semibold">Vitals / Fee</th>
                <th className="py-3.5 px-4 font-semibold">Queue Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredVisits.map((visit) => {
                const patient = patients.find(p => p.id === visit.patientId) || {};
                return (
                  <tr key={visit.id} className="hover:bg-well transition-colors">
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-accent-soft text-accent-ink font-bold text-xs font-mono">
                        #{visit.tokenNumber}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-accent-ink text-sm">{visit.patientName || patient.name}</div>
                      <div className="text-ink-2 text-[11px]">
                        UHID: <span className="font-mono text-accent-ink font-semibold">{visit.patientId}</span> • {patient.age}Y/{patient.gender}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-ink">{visit.doctorName}</div>
                      <div className="text-[10px] text-ink-3">{visit.department}</div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-ink-2">
                      {visit.chiefComplaints || 'General health evaluation'}
                    </td>
                    <td className="py-3.5 px-4">
                      {visit.vitals ? (
                        <div className="text-[11px] text-ink-2 font-mono">
                          BP: {visit.vitals.bp} • HR: {visit.vitals.pulse}
                        </div>
                      ) : (
                        <span className="text-[10px] text-ink-3">Vitals pending</span>
                      )}
                      <div className="font-semibold text-accent-ink font-mono text-[11px] mt-0.5">
                        ₹{(visit.consultationFee || 500).toLocaleString('en-IN')} (Paid)
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        visit.status === 'Completed'
                          ? 'bg-ok-soft text-ok-ink'
                          : visit.status === 'Admitted to IPD'
                          ? 'bg-crit-soft text-crit-ink'
                          : 'bg-warn-soft text-warn-ink'
                      }`}>
                        {visit.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {visit.status !== 'Admitted to IPD' && (
                          <button
                            onClick={() => openConsultWorkspace(visit)}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line"
                            title="Open Doctor Consultation Workspace"
                          >
                            Consult Desk
                          </button>
                        )}
                        <button
                          onClick={() => handlePrintOpdDoc(visit)}
                          className="px-2 py-1 text-xs font-medium rounded-lg bg-well-2 text-ink-2 hover:bg-well-2"
                          title="Print OPD Rx & Payment Receipt"
                        >
                          Rx / Slip
                        </button>
                        {canChartClinical && (
                          <button
                            onClick={() =>
                              setClinicalModalPatient({
                                id: visit.patientId,
                                name: visit.patientName,
                                wardBed: `OPD Token #${visit.tokenNumber} • ${visit.department || 'OPD'}`,
                                diagnosis: visit.provisionalDiagnosis || visit.chiefComplaints,
                              })
                            }
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-info-soft text-info-ink hover:bg-info-soft border border-info/35"
                            title="Upload Prescription / Dose Doc or Image & Maintain Visit Notes"
                          >
                            Rx Docs / Notes
                          </button>
                        )}
                        {visit.status !== 'Admitted to IPD' && (
                          <button
                            onClick={() => handleOpenConvertToIpd(visit)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-crit text-white hover:bg-crit shadow-sm"
                            title="1-Click Admit to Inpatient Ward"
                          >
                            Admit to IPD
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Doctor Consultation Workspace */}
      {isConsultModalOpen && selectedVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-surface rounded-2xl shadow-2xl overflow-hidden my-6 p-6 md:p-8 text-xs max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-line shrink-0">
              <div>
                <h3 className="text-base font-bold text-accent-ink">
                  Doctor Consultation Workspace: {selectedVisit.patientName} (Token #{selectedVisit.tokenNumber})
                </h3>
                <p className="text-ink-2">
                  UHID: <span className="font-mono text-accent-ink font-bold">{selectedVisit.patientId}</span> • Doctor: {selectedVisit.doctorName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {canChartClinical && (
                  <button
                    type="button"
                    onClick={() =>
                      setClinicalModalPatient({
                        id: selectedVisit.patientId,
                        name: selectedVisit.patientName,
                        wardBed: `OPD Token #${selectedVisit.tokenNumber}`,
                        diagnosis: provisionalDiagnosis || selectedVisit.chiefComplaints,
                      })
                    }
                    className="px-3 py-1.5 bg-info hover:bg-info text-white font-semibold rounded-lg text-xs"
                  >
                    Attach Rx Docs / Images & Visit Notes
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenConvertToIpd(selectedVisit)}
                  className="px-3 py-1.5 bg-crit hover:bg-crit text-white font-semibold rounded-lg text-xs"
                >
                  Direct Admit to IPD
                </button>
                <button onClick={() => setIsConsultModalOpen(false)} className="text-ink-3 hover:text-ink-2 p-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="overflow-y-auto space-y-4 py-4 pr-1">
              {/* Vitals Capture */}
              <div className="p-3 bg-well border border-line rounded-xl">
                <div className="font-bold text-ink mb-2">Patient Vitals & Clinical Metrics</div>
                <div className="grid grid-cols-5 gap-2">
                  <div>
                    <label className="block text-[10px] text-ink-2 font-medium">BP (mmHg)</label>
                    <input
                      type="text"
                      value={vitals.bp}
                      onChange={(e) => setVitals({ ...vitals, bp: e.target.value })}
                      className="w-full p-1.5 bg-surface border border-line rounded text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink-2 font-medium">Pulse (bpm)</label>
                    <input
                      type="text"
                      value={vitals.pulse}
                      onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
                      className="w-full p-1.5 bg-surface border border-line rounded text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink-2 font-medium">Temp (°F)</label>
                    <input
                      type="text"
                      value={vitals.temp}
                      onChange={(e) => setVitals({ ...vitals, temp: e.target.value })}
                      className="w-full p-1.5 bg-surface border border-line rounded text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink-2 font-medium">SpO2 (%)</label>
                    <input
                      type="text"
                      value={vitals.spo2}
                      onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })}
                      className="w-full p-1.5 bg-surface border border-line rounded text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink-2 font-medium">Weight (kg)</label>
                    <input
                      type="text"
                      value={vitals.weight}
                      onChange={(e) => setVitals({ ...vitals, weight: e.target.value })}
                      className="w-full p-1.5 bg-surface border border-line rounded text-center font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Diagnosis & Clinical Examination */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Provisional Diagnosis *</label>
                  <input
                    type="text"
                    required
                    value={provisionalDiagnosis}
                    onChange={(e) => setProvisionalDiagnosis(e.target.value)}
                    placeholder="e.g. Acute Gastroenteritis / Type 2 DM with Neuropathy"
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Chief Complaints & Exam Notes</label>
                  <input
                    type="text"
                    value={consultNotes}
                    onChange={(e) => setConsultNotes(e.target.value)}
                    placeholder="e.g. Abdominal cramping, dehydration, stable chest"
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              {/* Prescription Rx Table */}
              <div className="border border-line rounded-xl p-3 bg-surface space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">E-Prescription (Rx)</span>
                  <span className="text-[10px] text-ink-3">{prescriptions.length} items added</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-2 bg-well p-2 rounded-lg">
                  <div className="md:col-span-2">
                    <input
                      type="text"
                      placeholder="Medicine name (e.g. Tab. Augmentin 625mg)"
                      value={newRx.medicineName}
                      onChange={(e) => setNewRx({ ...newRx, medicineName: e.target.value })}
                      className="w-full p-1.5 bg-surface border rounded text-xs"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Dosage (e.g. 1 Tab)"
                      value={newRx.dosage}
                      onChange={(e) => setNewRx({ ...newRx, dosage: e.target.value })}
                      className="w-full p-1.5 bg-surface border rounded text-xs"
                    />
                  </div>
                  <div>
                    <select
                      value={newRx.frequency}
                      onChange={(e) => setNewRx({ ...newRx, frequency: e.target.value })}
                      className="w-full p-1.5 bg-surface border rounded text-xs"
                    >
                      <option value="OD (Once daily)">OD (Once daily)</option>
                      <option value="BD (Twice daily)">BD (Twice daily)</option>
                      <option value="TDS (3 times/day)">TDS (3 times/day)</option>
                      <option value="QID (4 times/day)">QID (4 times/day)</option>
                      <option value="SOS (When required)">SOS (When required)</option>
                    </select>
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      placeholder="Days"
                      value={newRx.duration}
                      onChange={(e) => setNewRx({ ...newRx, duration: e.target.value })}
                      className="w-20 p-1.5 bg-surface border rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddMedicine}
                      className="px-3 bg-accent text-on-accent rounded font-bold hover:bg-accent-soft"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Prescription List */}
                <table className="w-full text-left text-xs mt-2 border-collapse">
                  <thead className="bg-well-2 text-ink-2 text-[10px]">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">Medicine Name</th>
                      <th className="p-2">Dosage</th>
                      <th className="p-2">Frequency</th>
                      <th className="p-2">Duration</th>
                      <th className="p-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {prescriptions.map((rx, idx) => (
                      <tr key={idx}>
                        <td className="p-2 text-ink-3">{idx + 1}</td>
                        <td className="p-2 font-semibold text-ink">{rx.medicineName}</td>
                        <td className="p-2 text-ink-2">{rx.dosage}</td>
                        <td className="p-2 text-ink-2">{rx.frequency}</td>
                        <td className="p-2 text-ink-2">{rx.duration}</td>
                        <td className="p-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicine(idx)}
                            className="text-crit-ink hover:text-crit-ink text-[11px] font-bold"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-line shrink-0">
              <button
                type="button"
                onClick={() => setIsConsultModalOpen(false)}
                className="px-4 py-2 border border-line text-ink-2 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveConsultation}
                className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg shadow-sm"
              >
                Save Consultation & Mark Completed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: 1-Click Convert to IPD */}
      {isConvertToIpdOpen && selectedVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-crit-ink">Transfer from OPD to Inpatient (IPD)</h3>
                <p className="text-ink-2">Patient: <span className="font-semibold text-ink">{selectedVisit.patientName}</span></p>
              </div>
              <button onClick={() => setIsConvertToIpdOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleConfirmConvertToIpd} className="mt-4 space-y-3">
              <div className="p-3 bg-warn-soft border border-warn/35 rounded-lg text-warn-ink text-[11px]">
                <strong>Continuous Care:</strong> Patient UHID <span className="font-mono font-bold">{selectedVisit.patientId}</span> will be attached to a new Inpatient Admission record without duplicating demographics.
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Available Bed *</label>
                <select
                  required
                  value={ipdConvertForm.bedId}
                  onChange={(e) => setIpdConvertForm({ ...ipdConvertForm, bedId: e.target.value })}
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
                <label className="block font-semibold text-ink-2 mb-1">Admitting Consultant</label>
                <input
                  type="text"
                  value={ipdConvertForm.attendingDoctor}
                  onChange={(e) => setIpdConvertForm({ ...ipdConvertForm, attendingDoctor: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Admission Diagnosis & Reason</label>
                <input
                  type="text"
                  value={ipdConvertForm.provisionalDiagnosis}
                  onChange={(e) => setIpdConvertForm({ ...ipdConvertForm, provisionalDiagnosis: e.target.value })}
                  placeholder="Provisional Diagnosis"
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Initial IPD Deposit Collected (₹)</label>
                <input
                  type="number"
                  value={ipdConvertForm.depositAmount}
                  onChange={(e) => setIpdConvertForm({ ...ipdConvertForm, depositAmount: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsConvertToIpdOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-crit hover:bg-crit-soft text-white font-medium rounded-lg"
                >
                  Confirm & Transfer to IPD
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Book Walk-In OPD */}
      {isNewVisitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="text-base font-bold text-accent-ink">Book New OPD Walk-In Appointment</h3>
              <button onClick={() => setIsNewVisitOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleCreateNewWalkIn} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Registered Patient *</label>
                <select
                  required
                  value={newVisitForm.patientId}
                  onChange={(e) => setNewVisitForm({ ...newVisitForm, patientId: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id} • {p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Doctor</label>
                <select
                  value={newVisitForm.doctorName}
                  onChange={(e) => setNewVisitForm({ ...newVisitForm, doctorName: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="Dr. K. B. Chowdary, MS, MCh">Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)</option>
                  <option value="Dr. P. Lakshmi, MD, DM">Dr. P. Lakshmi, MD, DM (Cardiology)</option>
                  <option value="Dr. S. K. Murthy, MD">Dr. S. K. Murthy, MD (General Medicine)</option>
                  <option value="Dr. M. R. V. Prasad, MS">Dr. M. R. V. Prasad, MS (Orthopedics)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Chief Complaints</label>
                <input
                  type="text"
                  placeholder="e.g. Fever, body ache, cough"
                  value={newVisitForm.chiefComplaints}
                  onChange={(e) => setNewVisitForm({ ...newVisitForm, chiefComplaints: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Consultation Fee (₹)</label>
                <input
                  type="number"
                  value={newVisitForm.consultationFee}
                  onChange={(e) => setNewVisitForm({ ...newVisitForm, consultationFee: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsNewVisitOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg"
                >
                  Confirm & Issue Token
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
        documentType="OPD_RECEIPT"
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
