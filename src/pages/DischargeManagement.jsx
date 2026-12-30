import React, { useState, useEffect } from 'react';
import { 
  getAllDischarges, 
  getAllIpdAdmissions, 
  getAllPatients, 
  updateDischargeClearance, 
  completePatientDischarge, 
  calculateAdmissionFinancials,
  generateInvoice
} from '../services/billingAndClinicalService';
import InvoiceDocumentModal from '../components/billing/InvoiceDocumentModal';

export default function DischargeManagement() {
  const [discharges, setDischarges] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDischarge, setSelectedDischarge] = useState(null);

  // Modals
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [summaryForm, setSummaryForm] = useState({
    finalDiagnosis: '',
    conditionOnDischarge: 'Hemodynamically stable, afebrile, vitals normal.',
    hospitalCourse: '',
    dischargeAdvice: '',
    followUpDate: 'After 7 days at OPD Room 4',
  });

  // Document Modal Preview
  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [docModalType, setDocModalType] = useState('DISCHARGE_SUMMARY');
  const [docModalData, setDocModalData] = useState({});

  const loadData = () => {
    setDischarges(getAllDischarges());
    setAdmissions(getAllIpdAdmissions());
    setPatients(getAllPatients());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  const handleToggleClearance = (dischargeId, clearanceKey, currentValue) => {
    try {
      updateDischargeClearance(dischargeId, { [clearanceKey]: !currentValue });
      loadData();
    } catch (err) {
      alert(`Error updating clearance: ${err.message}`);
    }
  };

  const handleOpenEditSummary = (disch) => {
    setSelectedDischarge(disch);
    setSummaryForm({
      finalDiagnosis: disch.clinicalSummary?.finalDiagnosis || disch.provisionalDiagnosis || '',
      conditionOnDischarge: disch.clinicalSummary?.conditionOnDischarge || 'Hemodynamically stable, afebrile, vitals normal.',
      hospitalCourse: disch.clinicalSummary?.hospitalCourse || 'Patient was admitted with acute complaints. Received conservative management and IV medications. Recovered well.',
      dischargeAdvice: disch.clinicalSummary?.dischargeAdvice || '1. Continue oral medication as prescribed for 5 days.\n2. Adequate hydration and light diet.\n3. Avoid strenuous physical activity.',
      followUpDate: disch.clinicalSummary?.followUpDate || 'After 7 days at 10:00 AM',
    });
    setIsSummaryModalOpen(true);
  };

  const handleSaveSummary = (e) => {
    e.preventDefault();
    if (!selectedDischarge) return;

    try {
      updateDischargeClearance(selectedDischarge.id, {
        clinicalSummary: summaryForm,
        doctorClearance: true,
      });

      alert('Clinical Discharge Summary updated & Consultant sign-off recorded!');
      setIsSummaryModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Save error: ${err.message}`);
    }
  };

  const handlePreviewSummary = (disch) => {
    const adm = admissions.find(a => a.id === disch.admissionId) || {};
    const patient = patients.find(p => p.id === disch.patientId) || {};
    setDocModalType('DISCHARGE_SUMMARY');
    setDocModalData({
      ...disch,
      patientSnapshot: patient,
      admissionSnapshot: adm,
    });
    setDocumentModalOpen(true);
  };

  const handlePreviewGatePass = (disch) => {
    const adm = admissions.find(a => a.id === disch.admissionId) || {};
    const patient = patients.find(p => p.id === disch.patientId) || {};
    setDocModalType('GATE_PASS');
    setDocModalData({
      ...disch,
      patientSnapshot: patient,
      admissionSnapshot: adm,
    });
    setDocumentModalOpen(true);
  };

  const handleFinalizeDischarge = (disch) => {
    const clearances = disch.clearances || {};
    const allClear = 
      clearances.doctorClearance && 
      clearances.nursingClearance && 
      clearances.pharmacyClearance && 
      clearances.billingClearance;

    if (!allClear) {
      if (!window.confirm('Some departmental clearances are still pending. Do you want to force discharge and release the bed?')) {
        return;
      }
    }

    try {
      completePatientDischarge(disch.id);
      alert(`Discharge finalized! Patient status marked Discharged. Bed ${disch.bedNumber} has been released to Housekeeping (Cleaning).`);
      loadData();
    } catch (err) {
      alert(`Finalize error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">Patient Discharge & Clearance Management</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital Multi-Stage Discharge Pipeline: Clinical Sign-off, Department Clearances, Bill Settlement & Exit Gate Pass
          </p>
        </div>
      </div>

      {/* Discharge Pipeline Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">In Discharge Pipeline</p>
          <p className="text-2xl font-bold text-warn-ink mt-1">
            {discharges.filter(d => d.status === 'Initiated' || d.status === 'In Progress').length}
          </p>
          <span className="text-xs text-warn-ink font-medium">Undergoing Clearances</span>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Doctor Clinical Sign-off</p>
          <p className="text-2xl font-bold text-accent-ink mt-1">
            {discharges.filter(d => d.clearances?.doctorClearance).length}
          </p>
          <span className="text-xs text-ink-2 font-medium">Medical Summaries Signed</span>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Billing Clearance</p>
          <p className="text-2xl font-bold text-ok-ink mt-1">
            {discharges.filter(d => d.clearances?.billingClearance).length}
          </p>
          <span className="text-xs text-ok-ink font-medium">Accounts Paid in Full</span>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Completed & Exited</p>
          <p className="text-2xl font-bold text-accent-ink mt-1">
            {discharges.filter(d => d.status === 'Completed').length}
          </p>
          <span className="text-xs text-ink-2 font-medium">Gate Pass Issued</span>
        </div>
      </div>

      {/* Discharge Requests Table */}
      <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
            Active Discharge Clearance Tracker
          </h2>
          <span className="text-xs text-ink-2 font-medium">
            {discharges.length} total discharge records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-well text-ink-2 uppercase tracking-wider text-[11px] border-b border-line">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Patient & Admission</th>
                <th className="py-3.5 px-4 font-semibold">Ward & Bed</th>
                <th className="py-3.5 px-4 font-semibold text-center">Clinical (Doctor)</th>
                <th className="py-3.5 px-4 font-semibold text-center">Nursing Station</th>
                <th className="py-3.5 px-4 font-semibold text-center">Pharmacy Dept</th>
                <th className="py-3.5 px-4 font-semibold text-center">Billing Accounts</th>
                <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {discharges.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-ink-3">
                    No patients currently in the discharge pipeline. Initiate discharge from the IPD Inpatients page.
                  </td>
                </tr>
              ) : (
                discharges.map((disch) => {
                  const patient = patients.find(p => p.id === disch.patientId) || {};
                  const clr = disch.clearances || {};
                  const isCompleted = disch.status === 'Completed';

                  return (
                    <tr key={disch.id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-accent-ink text-sm">{patient.name || disch.patientId}</div>
                        <div className="text-ink-2 text-[11px]">
                          UHID: <span className="font-mono text-accent-ink font-semibold">{disch.patientId}</span>
                        </div>
                        <div className="text-[10px] text-ink-3 font-mono">Admission: {disch.admissionNumber}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-ink">{disch.ward}</div>
                        <div className="text-ink-2 text-[11px]">Bed #{disch.bedNumber}</div>
                      </td>

                      {/* Doctor Clearance */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          disabled={isCompleted}
                          onClick={() => handleToggleClearance(disch.id, 'doctorClearance', clr.doctorClearance)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                            clr.doctorClearance
                              ? 'bg-ok-soft text-ok-ink'
                              : 'bg-crit-soft text-crit-ink border border-crit/35'
                          }`}
                        >
                          {clr.doctorClearance ? '✓ Approved' : 'Pending'}
                        </button>
                      </td>

                      {/* Nursing Clearance */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          disabled={isCompleted}
                          onClick={() => handleToggleClearance(disch.id, 'nursingClearance', clr.nursingClearance)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                            clr.nursingClearance
                              ? 'bg-ok-soft text-ok-ink'
                              : 'bg-crit-soft text-crit-ink border border-crit/35'
                          }`}
                        >
                          {clr.nursingClearance ? '✓ Cleared' : 'Pending'}
                        </button>
                      </td>

                      {/* Pharmacy Clearance */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          disabled={isCompleted}
                          onClick={() => handleToggleClearance(disch.id, 'pharmacyClearance', clr.pharmacyClearance)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                            clr.pharmacyClearance
                              ? 'bg-ok-soft text-ok-ink'
                              : 'bg-crit-soft text-crit-ink border border-crit/35'
                          }`}
                        >
                          {clr.pharmacyClearance ? '✓ Cleared' : 'Pending'}
                        </button>
                      </td>

                      {/* Billing Clearance */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          disabled={isCompleted}
                          onClick={() => handleToggleClearance(disch.id, 'billingClearance', clr.billingClearance)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                            clr.billingClearance
                              ? 'bg-ok-soft text-ok-ink'
                              : 'bg-crit-soft text-crit-ink border border-crit/35'
                          }`}
                        >
                          {clr.billingClearance ? '✓ Settled' : 'Pending'}
                        </button>
                      </td>

                      {/* Overall Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          isCompleted
                            ? 'bg-slate-900 text-white'
                            : 'bg-warn-soft text-warn-ink'
                        }`}>
                          {disch.status}
                        </span>
                      </td>

                      {/* Action buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={() => handleOpenEditSummary(disch)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-well text-accent-ink hover:bg-accent-soft border border-line"
                            title="Edit Clinical Discharge Summary"
                          >
                            Edit Summary
                          </button>
                          <button
                            onClick={() => handlePreviewSummary(disch)}
                            className="px-2 py-1 text-xs font-medium rounded-lg bg-well-2 text-ink-2 hover:bg-well-2"
                            title="Print Clinical Discharge Summary Document"
                          >
                            Summary PDF
                          </button>
                          <button
                            onClick={() => handlePreviewGatePass(disch)}
                            className="px-2 py-1 text-xs font-medium rounded-lg bg-ok-soft text-ok-ink hover:bg-ok-soft border border-ok/35"
                            title="View Security Exit Gate Pass"
                          >
                            Gate Pass
                          </button>
                          {!isCompleted && (
                            <button
                              onClick={() => handleFinalizeDischarge(disch)}
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-crit hover:bg-crit text-white shadow-sm"
                              title="Finalize Discharge & Release Bed to Housekeeping"
                            >
                              Finalize & Release Bed
                            </button>
                          )}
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

      {/* Modal: Edit Clinical Discharge Summary */}
      {isSummaryModalOpen && selectedDischarge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-surface rounded-2xl shadow-2xl overflow-hidden my-6 p-6 md:p-8 text-xs max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-line shrink-0">
              <div>
                <h3 className="text-base font-bold text-accent-ink">
                  Clinical Discharge Summary Form: {selectedDischarge.patientName}
                </h3>
                <p className="text-ink-2">
                  UHID: <span className="font-mono text-accent-ink font-bold">{selectedDischarge.patientId}</span> • Admission: {selectedDischarge.admissionNumber}
                </p>
              </div>
              <button onClick={() => setIsSummaryModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveSummary} className="overflow-y-auto py-4 space-y-4 pr-1">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Final Confirmed Diagnosis *</label>
                <input
                  type="text"
                  required
                  value={summaryForm.finalDiagnosis}
                  onChange={(e) => setSummaryForm({ ...summaryForm, finalDiagnosis: e.target.value })}
                  placeholder="e.g. Acute Calculus Cholecystitis - Laparoscopic Cholecystectomy done"
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Condition on Discharge *</label>
                <input
                  type="text"
                  required
                  value={summaryForm.conditionOnDischarge}
                  onChange={(e) => setSummaryForm({ ...summaryForm, conditionOnDischarge: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Hospital Course & Clinical Summary *</label>
                <textarea
                  rows="3"
                  required
                  value={summaryForm.hospitalCourse}
                  onChange={(e) => setSummaryForm({ ...summaryForm, hospitalCourse: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                ></textarea>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Post-Discharge Medications & Dietary Advice *</label>
                <textarea
                  rows="4"
                  required
                  value={summaryForm.dischargeAdvice}
                  onChange={(e) => setSummaryForm({ ...summaryForm, dischargeAdvice: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                ></textarea>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Follow-Up Review Schedule *</label>
                <input
                  type="text"
                  required
                  value={summaryForm.followUpDate}
                  onChange={(e) => setSummaryForm({ ...summaryForm, followUpDate: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsSummaryModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-accent hover:bg-accent text-on-accent font-medium rounded-lg shadow-sm"
                >
                  Save & Sign-Off Summary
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
    </div>
  );
}
