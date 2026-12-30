import React, { useState, useEffect } from 'react';
import { 
  getAllIpdAdmissions, 
  getAllPatients, 
  getAllBeds, 
  getChargeMaster, 
  recordBillableItem, 
  transferPatientBed, 
  recordPayment, 
  generateInvoice, 
  initiateDischarge,
  calculateAdmissionFinancials,
  admitPatientToIpd
} from '../services/billingAndClinicalService';
import InvoiceDocumentModal from '../components/billing/InvoiceDocumentModal';
import PatientClinicalReviewModal from '../components/clinical/PatientClinicalReviewModal';
import { useAuth } from '../context/AuthContext';

export default function IpdManagement() {
  const { hasPermission } = useAuth();
  const canChartClinical = hasPermission('clinical');
  const [admissions, setAdmissions] = useState([]);
  const [clinicalModalPatient, setClinicalModalPatient] = useState(null);
  const [patients, setPatients] = useState([]);
  const [beds, setBeds] = useState([]);
  const [chargeMaster, setChargeMaster] = useState([]);
  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [wardFilter, setWardFilter] = useState('ALL');

  // Modals
  const [isNewAdmitModalOpen, setIsNewAdmitModalOpen] = useState(false);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);

  // Forms
  const [newAdmitForm, setNewAdmitForm] = useState({
    patientId: '',
    bedId: '',
    attendingDoctor: 'Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)',
    provisionalDiagnosis: '',
    admissionReason: '',
    depositAmount: 10000,
  });

  const [addItemForm, setAddItemForm] = useState({
    serviceId: '',
    serviceName: '',
    category: 'Consultation & Doctor Rounds',
    unitPrice: 1000,
    quantity: 1,
    notes: 'Routine clinical evaluation',
  });

  const [transferForm, setTransferForm] = useState({
    targetBedId: '',
    reason: 'Clinical condition stabilized / Step-down care',
  });

  const [advanceForm, setAdvanceForm] = useState({
    amount: 5000,
    mode: 'UPI',
    referenceNumber: '',
    notes: 'Interim patient advance deposit',
  });

  // Document modal
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [docModalType, setDocModalType] = useState('IPD_INTERIM_BILL');
  const [docModalData, setDocModalData] = useState({});

  const loadData = () => {
    setAdmissions(getAllIpdAdmissions());
    setPatients(getAllPatients());
    setBeds(getAllBeds());
    setChargeMaster(getChargeMaster());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  const activeAdmissions = admissions.filter(a => a.status === 'Admitted');
  const filteredAdmissions = activeAdmissions.filter(a => {
    if (wardFilter === 'ALL') return true;
    return a.ward?.toLowerCase().includes(wardFilter.toLowerCase());
  });

  // Calculate length of stay helper
  const getLengthOfStay = (admissionDate) => {
    const start = new Date(admissionDate);
    const now = new Date();
    const diffHours = Math.max(1, Math.ceil((now - start) / (1000 * 60 * 60)));
    const days = Math.floor(diffHours / 24);
    const remHours = diffHours % 24;
    return days > 0 ? `${days}d ${remHours}h` : `${diffHours} hours`;
  };

  // Add Billable Item submit
  const handleAddItemSubmit = (e) => {
    e.preventDefault();
    if (!selectedAdmission) return;

    try {
      recordBillableItem({
        admissionId: selectedAdmission.id,
        patientId: selectedAdmission.patientId,
        serviceId: addItemForm.serviceId,
        serviceName: addItemForm.serviceName,
        category: addItemForm.category,
        unitPrice: parseFloat(addItemForm.unitPrice) || 0,
        quantity: parseInt(addItemForm.quantity) || 1,
        notes: addItemForm.notes,
      });

      alert(`Service '${addItemForm.serviceName}' added to patient ledger!`);
      setIsAddItemModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Error adding service: ${err.message}`);
    }
  };

  // Handle service selection change
  const handleServiceSelectChange = (serviceId) => {
    const s = chargeMaster.find(c => c.id === serviceId);
    if (s) {
      setAddItemForm({
        ...addItemForm,
        serviceId: s.id,
        serviceName: s.name,
        category: s.category,
        unitPrice: s.standardRate,
      });
    }
  };

  // Bed Transfer submit
  const handleTransferSubmit = (e) => {
    e.preventDefault();
    if (!selectedAdmission || !transferForm.targetBedId) {
      alert('Please select an available target bed.');
      return;
    }

    try {
      const res = transferPatientBed(selectedAdmission.id, transferForm.targetBedId, transferForm.reason);
      alert(`Bed transfer successful! Patient transferred to ${res.targetBed.ward} - Bed ${res.targetBed.bedNumber}.`);
      setIsTransferModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Transfer failed: ${err.message}`);
    }
  };

  // Advance Payment submit
  const handleAdvanceSubmit = (e) => {
    e.preventDefault();
    if (!selectedAdmission) return;

    try {
      const pmt = recordPayment({
        admissionId: selectedAdmission.id,
        patientId: selectedAdmission.patientId,
        amount: parseFloat(advanceForm.amount) || 0,
        mode: advanceForm.mode,
        referenceNumber: advanceForm.referenceNumber,
        notes: advanceForm.notes,
        type: 'Interim Advance Deposit',
      });

      const patient = patients.find(p => p.id === selectedAdmission.patientId) || {};
      setDocModalType('PAYMENT_RECEIPT');
      setDocModalData({
        ...pmt,
        patientSnapshot: patient,
        admissionSnapshot: selectedAdmission,
      });
      setIsAdvanceModalOpen(false);
      setDocumentModalOpen(true);
      loadData();
    } catch (err) {
      alert(`Payment error: ${err.message}`);
    }
  };

  // Generate Interim Bill
  const handleGenerateInterimBill = (admission) => {
    try {
      const invoice = generateInvoice(admission.id, 'Interim');
      setDocModalType('IPD_INTERIM_BILL');
      setDocModalData(invoice);
      setDocumentModalOpen(true);
    } catch (err) {
      alert(`Invoice error: ${err.message}`);
    }
  };

  // Initiate Discharge
  const handleInitiateDischarge = (admission) => {
    if (!window.confirm(`Initiate discharge workflow for patient ${admission.patientName || admission.patientId}? This will start departmental clearances.`)) {
      return;
    }

    try {
      initiateDischarge(admission.id);
      alert(`Discharge initiated for Admission ${admission.admissionNumber}! Directing to Discharge Desk.`);
      loadData();
    } catch (err) {
      alert(`Discharge initiation failed: ${err.message}`);
    }
  };

  // New Admission submit
  const handleNewAdmitSubmit = (e) => {
    e.preventDefault();
    if (!newAdmitForm.patientId || !newAdmitForm.bedId) {
      alert('Please select both Patient and Bed.');
      return;
    }

    try {
      const selectedBed = beds.find(b => b.id === newAdmitForm.bedId);
      const patient = patients.find(p => p.id === newAdmitForm.patientId);

      const admission = admitPatientToIpd({
        patientId: newAdmitForm.patientId,
        ward: selectedBed.ward,
        bedId: selectedBed.id,
        bedNumber: selectedBed.bedNumber,
        attendingDoctor: newAdmitForm.attendingDoctor,
        provisionalDiagnosis: newAdmitForm.provisionalDiagnosis,
        admissionReason: newAdmitForm.admissionReason,
        admissionDeposit: parseFloat(newAdmitForm.depositAmount) || 0,
        billingCategory: patient?.billingCategory || 'General / Cash',
      });

      alert(`Patient admitted! Bed ${selectedBed.bedNumber} allocated. Admission ID: ${admission.admissionNumber}`);
      setIsNewAdmitModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Admission failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">IPD Inpatient Census & Care Desk</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital Inpatient Admissions, Clinical Order Entry, Bed Transfers & Running Ledgers
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsNewAdmitModalOpen(true)}
            className="inline-flex items-center px-4 py-2.5 bg-crit hover:bg-crit-soft text-white font-medium text-sm rounded-xl transition-all shadow-sm shadow-rose-700/20"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Admit Inpatient (IPD)
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Active Inpatients</p>
            <p className="text-2xl font-bold text-crit-ink mt-1">{activeAdmissions.length}</p>
            <span className="text-xs text-ink-2 font-medium">Under Active Care</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-crit-soft flex items-center justify-center text-crit-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">ICU Admissions</p>
            <p className="text-2xl font-bold text-ink mt-1">
              {activeAdmissions.filter(a => a.ward?.includes('ICU')).length}
            </p>
            <span className="text-xs text-crit-ink font-medium">Critical Care Units</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-accent-soft flex items-center justify-center text-accent-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Available Beds</p>
            <p className="text-2xl font-bold text-ok-ink mt-1">
              {beds.filter(b => b.status === 'Available').length}
            </p>
            <span className="text-xs text-ok-ink font-medium">Ready for Allocation</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-ok-soft flex items-center justify-center text-ok-ink">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Bed Occupancy Rate</p>
            <p className="text-2xl font-bold text-accent-ink mt-1">
              {beds.length > 0 ? Math.round((beds.filter(b => b.status === 'Occupied').length / beds.length) * 100) : 0}%
            </p>
            <span className="text-xs text-accent-ink font-medium">{beds.filter(b => b.status === 'Occupied').length} / {beds.length} occupied</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-well-2 flex items-center justify-center text-ink-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Ward Filter Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['ALL', 'ICU', 'Emergency', 'General', 'Deluxe', 'Post-Op'].map((w) => (
          <button
            key={w}
            onClick={() => setWardFilter(w)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              wardFilter === w
                ? 'bg-crit-soft text-white'
                : 'bg-surface border border-line text-ink-2 hover:bg-well'
            }`}
          >
            {w === 'ALL' ? 'All Wards' : `${w} Ward`}
          </button>
        ))}
      </div>

      {/* Inpatient Census Cards / Table */}
      <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Ward & Bed</th>
                <th className="py-3.5 px-4 font-semibold">Patient Information</th>
                <th className="py-3.5 px-4 font-semibold">Attending Consultant</th>
                <th className="py-3.5 px-4 font-semibold">Diagnosis / Stay</th>
                <th className="py-3.5 px-4 font-semibold text-right">Ledger (Due / Adv)</th>
                <th className="py-3.5 px-4 font-semibold text-right">Clinical Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredAdmissions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-ink-3">
                    No active inpatients in this ward category.
                  </td>
                </tr>
              ) : (
                filteredAdmissions.map((admission) => {
                  const patient = patients.find(p => p.id === admission.patientId) || {};
                  const financials = calculateAdmissionFinancials(admission.id);

                  return (
                    <tr key={admission.id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2.5 py-1 rounded-md bg-crit-soft border border-crit/35 font-bold text-crit-ink text-xs">
                          {admission.ward}
                        </span>
                        <div className="font-mono font-black text-accent-ink text-sm mt-1">
                          Bed #{admission.bedNumber}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-accent-ink text-sm">{admission.patientName || patient.name}</div>
                        <div className="text-ink-2 text-[11px]">
                          UHID: <span className="font-mono text-accent-ink font-semibold">{admission.patientId}</span> • {patient.age}Y/{patient.gender}
                        </div>
                        <div className="text-[10px] font-mono text-ink-3">IPD No: {admission.admissionNumber}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-ink">{admission.attendingDoctor}</div>
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] bg-well-2 text-ink-2 mt-0.5">
                          {admission.billingCategory || patient.billingCategory || 'General'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-ink">{admission.provisionalDiagnosis}</div>
                        <div className="text-ink-2 text-[11px] mt-0.5">
                          Stay: <span className="font-semibold text-accent-ink">{getLengthOfStay(admission.admissionDate)}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-mono font-bold text-accent-ink text-xs">
                          Gross: ₹{(financials?.grossTotal ?? financials?.grossCharges ?? 0).toLocaleString('en-IN')}
                        </div>
                        <div className="text-ok-ink text-[11px] font-mono font-medium">
                          Adv: ₹{(financials?.totalAdvancePaid ?? financials?.totalAdvances ?? 0).toLocaleString('en-IN')}
                        </div>
                        <div className={`font-mono font-bold text-xs mt-0.5 ${(financials?.balanceDue || 0) > 0 ? 'text-crit-ink' : 'text-ok-ink'}`}>
                          Due: ₹{(financials?.balanceDue ?? 0).toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={() => {
                              setSelectedAdmission(admission);
                              setIsAddItemModalOpen(true);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line"
                            title="Add Doctor Rounds, Diagnostics, Medicines or OT Charges"
                          >
                            + Service/Med
                          </button>
                          {canChartClinical && (
                            <button
                              onClick={() =>
                                setClinicalModalPatient({
                                  id: admission.patientId,
                                  name: admission.patientName || patient.name || admission.patientId,
                                  age: patient.age,
                                  gender: patient.gender,
                                  admissionId: admission.id,
                                  wardBed: `${admission.ward} – Bed ${admission.bedNumber}`,
                                  diagnosis: admission.provisionalDiagnosis,
                                })
                              }
                              className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-info-soft text-info-ink hover:bg-info-soft border border-info/35"
                              title="Add Prescription / Dose Docs & Doctor/Nurse Visit Notes (Doc, Image & Text)"
                            >
                              Visit Notes / Rx Docs
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedAdmission(admission);
                              setIsAdvanceModalOpen(true);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-ok-soft text-ok-ink hover:bg-ok-soft border border-ok/35"
                            title="Collect Patient Advance Deposit"
                          >
                            + Advance
                          </button>
                          <button
                            onClick={() => {
                              setSelectedAdmission(admission);
                              setIsTransferModalOpen(true);
                            }}
                            className="px-2 py-1 text-xs font-medium rounded-lg bg-well-2 text-ink-2 hover:bg-well-2"
                            title="Transfer Patient to Another Bed"
                          >
                            Transfer Bed
                          </button>
                          <button
                            onClick={() => handleGenerateInterimBill(admission)}
                            className="px-2 py-1 text-xs font-medium rounded-lg bg-info-soft text-info-ink hover:bg-info-soft border border-info/35"
                            title="Preview Running Interim Bill"
                          >
                            Interim Bill
                          </button>
                          <button
                            onClick={() => handleInitiateDischarge(admission)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-warn text-white hover:bg-warn shadow-sm"
                            title="Initiate Multi-Stage Discharge Pipeline"
                          >
                            Discharge
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Service / Order to Inpatient */}
      {isAddItemModalOpen && selectedAdmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Add Clinical Order / Service to Ledger</h3>
                <p className="text-ink-2">
                  Patient: <span className="font-semibold text-accent-ink">{selectedAdmission.patientName}</span> (Bed {selectedAdmission.bedNumber})
                </p>
              </div>
              <button onClick={() => setIsAddItemModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAddItemSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select from Hospital Charge Master</label>
                <select
                  onChange={(e) => handleServiceSelectChange(e.target.value)}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="">-- Choose predefined billable service --</option>
                  {chargeMaster.filter(c => c.active).map(c => (
                    <option key={c.id} value={c.id}>
                      [{c.category}] {c.name} - ₹{c.standardRate}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Service / Item Name *</label>
                <input
                  type="text"
                  required
                  value={addItemForm.serviceName}
                  onChange={(e) => setAddItemForm({ ...addItemForm, serviceName: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Unit Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    value={addItemForm.unitPrice}
                    onChange={(e) => setAddItemForm({ ...addItemForm, unitPrice: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Quantity *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={addItemForm.quantity}
                    onChange={(e) => setAddItemForm({ ...addItemForm, quantity: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink text-center font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Clinical / Order Notes</label>
                <input
                  type="text"
                  value={addItemForm.notes}
                  onChange={(e) => setAddItemForm({ ...addItemForm, notes: e.target.value })}
                  placeholder="e.g. Administered in night shift, ordered by Dr. Chowdary"
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="flex justify-between items-center bg-accent-soft border border-line p-2.5 rounded-lg">
                <span className="font-semibold text-accent-ink">Calculated Line Total:</span>
                <span className="font-mono font-black text-sm text-accent-ink">
                  ₹{((parseFloat(addItemForm.unitPrice) || 0) * (parseInt(addItemForm.quantity) || 1)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsAddItemModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg"
                >
                  Post to Patient Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bed Transfer */}
      {isTransferModalOpen && selectedAdmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Transfer Patient to Another Bed</h3>
                <p className="text-ink-2">
                  Current: <span className="font-semibold text-crit-ink">{selectedAdmission.ward} - Bed {selectedAdmission.bedNumber}</span>
                </p>
              </div>
              <button onClick={() => setIsTransferModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleTransferSubmit} className="mt-4 space-y-3">
              <div className="p-3 bg-info-soft border border-info/35 rounded-lg text-info-ink text-[11px]">
                <strong>Automated Pro-Rated Tariff:</strong> When transferring, the old bed is released for housekeeping/cleaning, the new bed is marked Occupied, and future daily room tariffs automatically update to the new ward's rate.
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Target Bed (Available Only) *</label>
                <select
                  required
                  value={transferForm.targetBedId}
                  onChange={(e) => setTransferForm({ ...transferForm, targetBedId: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose New Destination Bed --</option>
                  {beds.filter(b => b.status === 'Available').map(b => (
                    <option key={b.id} value={b.id}>
                      {b.ward} - Bed {b.bedNumber} ({b.type} • ₹{b.dailyTariff}/day)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Clinical Reason for Transfer</label>
                <input
                  type="text"
                  value={transferForm.reason}
                  onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-info hover:bg-info-soft text-white font-medium rounded-lg"
                >
                  Execute Bed Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Collect Advance Payment */}
      {isAdvanceModalOpen && selectedAdmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Collect Patient Advance / Interim Payment</h3>
                <p className="text-ink-2">
                  Patient: <span className="font-semibold text-accent-ink">{selectedAdmission.patientName}</span> (IPD: {selectedAdmission.admissionNumber})
                </p>
              </div>
              <button onClick={() => setIsAdvanceModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAdvanceSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Payment Amount (₹) *</label>
                <input
                  type="number"
                  required
                  value={advanceForm.amount}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg font-mono font-black text-lg text-ok-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Payment Mode *</label>
                  <select
                    value={advanceForm.mode}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, mode: e.target.value })}
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                  >
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Cash">Cash</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Net Banking / RTGS">Net Banking / RTGS</option>
                    <option value="Aarogyasri Pre-Auth">Aarogyasri Pre-Auth</option>
                    <option value="Insurance TPA Guarantee">Insurance TPA Guarantee</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-ink-2 mb-1">Ref / UTR / Txn No.</label>
                  <input
                    type="text"
                    value={advanceForm.referenceNumber}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, referenceNumber: e.target.value })}
                    placeholder="e.g. UTR-9988220011"
                    className="w-full p-2 bg-well border border-line rounded-lg text-ink font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Notes / Remarks</label>
                <input
                  type="text"
                  value={advanceForm.notes}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsAdvanceModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-ok hover:bg-ok-soft text-white font-medium rounded-lg shadow-sm"
                >
                  Confirm & Issue Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Direct Inpatient Admission */}
      {isNewAdmitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="text-base font-bold text-accent-ink">Direct Inpatient (IPD) Admission</h3>
              <button onClick={() => setIsNewAdmitModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleNewAdmitSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Registered Patient *</label>
                <select
                  required
                  value={newAdmitForm.patientId}
                  onChange={(e) => setNewAdmitForm({ ...newAdmitForm, patientId: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose Patient from Master Directory --</option>
                  {patients.filter(p => p.status !== 'Inpatient (Admitted)').map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id} • {p.billingCategory})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Bed to Allocate *</label>
                <select
                  required
                  value={newAdmitForm.bedId}
                  onChange={(e) => setNewAdmitForm({ ...newAdmitForm, bedId: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose Available Bed --</option>
                  {beds.filter(b => b.status === 'Available').map(b => (
                    <option key={b.id} value={b.id}>
                      {b.ward} - Bed {b.bedNumber} ({b.type} • ₹{b.dailyTariff}/day)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Attending Consultant Doctor</label>
                <select
                  value={newAdmitForm.attendingDoctor}
                  onChange={(e) => setNewAdmitForm({ ...newAdmitForm, attendingDoctor: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)">Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)</option>
                  <option value="Dr. S. K. Murthy, MD (Critical Care & Pulmonology)">Dr. S. K. Murthy, MD (Critical Care & Pulmonology)</option>
                  <option value="Dr. P. Lakshmi, MD, DM (Cardiology)">Dr. P. Lakshmi, MD, DM (Cardiology)</option>
                  <option value="Dr. M. R. V. Prasad, MS (Orthopedics)">Dr. M. R. V. Prasad, MS (Orthopedics)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Provisional Diagnosis *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acute coronary syndrome / Appendicitis"
                  value={newAdmitForm.provisionalDiagnosis}
                  onChange={(e) => setNewAdmitForm({ ...newAdmitForm, provisionalDiagnosis: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Admission Deposit Amount (₹)</label>
                <input
                  type="number"
                  value={newAdmitForm.depositAmount}
                  onChange={(e) => setNewAdmitForm({ ...newAdmitForm, depositAmount: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsNewAdmitModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-crit hover:bg-crit-soft text-white font-medium rounded-lg"
                >
                  Confirm Admission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Modal */}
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
        initialMode="VISIT_NOTE"
      />
    </div>
  );
}
