import React, { useState, useEffect } from 'react';
import { 
  getAllBeds, 
  setBedCleaningCompleted, 
  getAllPatients, 
  getAllIpdAdmissions, 
  admitPatientToIpd,
  transferPatientBed
} from '../services/billingAndClinicalService';

export default function BedManagement() {
  const [beds, setBeds] = useState([]);
  const [patients, setPatients] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [wardFilter, setWardFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [selectedBed, setSelectedBed] = useState(null);
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isBedDetailModalOpen, setIsBedDetailModalOpen] = useState(false);

  // Forms
  const [allocateForm, setAllocateForm] = useState({
    patientId: '',
    attendingDoctor: 'Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)',
    provisionalDiagnosis: '',
    depositAmount: 10000,
  });

  const [transferTargetBedId, setTransferTargetBedId] = useState('');

  const loadData = () => {
    setBeds(getAllBeds());
    setPatients(getAllPatients());
    setAdmissions(getAllIpdAdmissions());
  };

  useEffect(() => {
    loadData();
    window.addEventListener('kduracare:billing_data_updated', loadData);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadData);
  }, []);

  // Filtered beds
  const filteredBeds = beds.filter(bed => {
    const matchesWard = wardFilter === 'ALL' || bed.ward.toLowerCase().includes(wardFilter.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || bed.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesWard && matchesStatus;
  });

  // Bed stats
  const totalBeds = beds.length;
  const occupiedBeds = beds.filter(b => b.status === 'Occupied').length;
  const availableBeds = beds.filter(b => b.status === 'Available').length;
  const cleaningBeds = beds.filter(b => b.status === 'Cleaning').length;
  const maintenanceBeds = beds.filter(b => b.status === 'Maintenance').length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const handleMarkClean = (bedId) => {
    try {
      setBedCleaningCompleted(bedId);
      alert('Housekeeping cleaning verified! Bed is now Available for new admissions.');
      loadData();
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleAllocateSubmit = (e) => {
    e.preventDefault();
    if (!allocateForm.patientId || !selectedBed) {
      alert('Please select a patient.');
      return;
    }

    try {
      const patient = patients.find(p => p.id === allocateForm.patientId);
      admitPatientToIpd({
        patientId: allocateForm.patientId,
        ward: selectedBed.ward,
        bedId: selectedBed.id,
        bedNumber: selectedBed.bedNumber,
        attendingDoctor: allocateForm.attendingDoctor,
        provisionalDiagnosis: allocateForm.provisionalDiagnosis || 'Inpatient admission',
        admissionReason: 'Direct ward bed allocation',
        admissionDeposit: parseFloat(allocateForm.depositAmount) || 0,
        billingCategory: patient?.billingCategory || 'General / Cash',
      });

      alert(`Bed ${selectedBed.bedNumber} allocated to ${patient.name}!`);
      setIsAllocateModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Allocation failed: ${err.message}`);
    }
  };

  const handleTransferSubmit = (e) => {
    e.preventDefault();
    if (!selectedBed || !transferTargetBedId) {
      alert('Please choose destination bed.');
      return;
    }

    // Find admission for current bed
    const currentAdm = admissions.find(a => a.bedId === selectedBed.id && a.status === 'Admitted');
    if (!currentAdm) {
      alert('No active admission found on this bed.');
      return;
    }

    try {
      transferPatientBed(currentAdm.id, transferTargetBedId, 'Bed reassignment from bed manager');
      alert('Patient transferred successfully!');
      setIsTransferModalOpen(false);
      loadData();
    } catch (err) {
      alert(`Transfer failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-accent-ink tracking-tight">Dynamic Bed & Room Management</h1>
          <p className="text-sm text-ink-2">
            Kanaka Durga Hospital Real-Time Bed Matrix, Ward Occupancy, Tariffs & Housekeeping Status
          </p>
        </div>
      </div>

      {/* Bed Status Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Total Capacity</p>
          <p className="text-2xl font-bold text-ink mt-1">{totalBeds}</p>
          <span className="text-[11px] text-ink-2">Registered Beds</span>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-crit/35 bg-crit-soft shadow-sm">
          <p className="text-xs font-medium text-crit-ink uppercase tracking-wider">Occupied</p>
          <p className="text-2xl font-bold text-crit-ink mt-1">{occupiedBeds}</p>
          <span className="text-[11px] text-crit-ink font-medium">{occupancyRate}% Occupancy</span>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-ok/35 bg-ok-soft shadow-sm">
          <p className="text-xs font-medium text-ok-ink uppercase tracking-wider">Available</p>
          <p className="text-2xl font-bold text-ok-ink mt-1">{availableBeds}</p>
          <span className="text-[11px] text-ok-ink font-medium">Ready for Patient</span>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-warn/35 bg-warn-soft shadow-sm">
          <p className="text-xs font-medium text-warn-ink uppercase tracking-wider">Housekeeping</p>
          <p className="text-2xl font-bold text-warn-ink mt-1">{cleaningBeds}</p>
          <span className="text-[11px] text-warn-ink font-medium">Sanitizing / Cleaning</span>
        </div>

        <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm">
          <p className="text-xs font-medium text-ink-3 uppercase tracking-wider">Maintenance</p>
          <p className="text-2xl font-bold text-ink-2 mt-1">{maintenanceBeds}</p>
          <span className="text-[11px] text-ink-2">Out of Order</span>
        </div>
      </div>

      {/* Ward & Status Filter Tabs */}
      <div className="bg-surface p-4 rounded-2xl border border-line shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Ward Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
          {['ALL', 'ICU', 'Emergency', 'General', 'Deluxe', 'Surgical'].map((w) => (
            <button
              key={w}
              onClick={() => setWardFilter(w)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                wardFilter === w
                  ? 'bg-accent text-on-accent'
                  : 'bg-well-2 text-ink-2 hover:bg-well-2'
              }`}
            >
              {w === 'ALL' ? 'All Wards' : `${w} Ward`}
            </button>
          ))}
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
          {['ALL', 'Available', 'Occupied', 'Cleaning', 'Maintenance'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-slate-800 text-white'
                  : 'bg-well-2 text-ink-2 hover:bg-well-2'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Bed Grid Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filteredBeds.map((bed) => {
          const isOccupied = bed.status === 'Occupied';
          const isAvailable = bed.status === 'Available';
          const isCleaning = bed.status === 'Cleaning';
          const isMaintenance = bed.status === 'Maintenance';

          return (
            <div
              key={bed.id}
              className={`relative bg-white rounded-2xl border p-4 shadow-sm flex flex-col justify-between transition-all hover:shadow-md ${
                isOccupied ? 'border-crit/35 ring-1 ring-crit/35' :
                isAvailable ? 'border-ok/35 ring-1 ring-ok/35' :
                isCleaning ? 'border-warn/35 ring-1 ring-warn/35' :
                'border-line-2'
              }`}
            >
              {/* Card Header: Bed Number & Status Badge */}
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-ink-3">
                      {bed.ward}
                    </span>
                    <h3 className="text-lg font-black text-accent-ink font-mono">
                      Bed #{bed.bedNumber}
                    </h3>
                  </div>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isOccupied ? 'bg-crit-soft text-crit-ink' :
                    isAvailable ? 'bg-ok-soft text-ok-ink' :
                    isCleaning ? 'bg-warn-soft text-warn-ink' :
                    'bg-well-2 text-ink-2'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                      isOccupied ? 'bg-crit' :
                      isAvailable ? 'bg-ok' :
                      isCleaning ? 'bg-warn' : 'bg-slate-400'
                    }`}></span>
                    {bed.status}
                  </span>
                </div>

                <div className="text-[11px] text-ink-2 mt-1">
                  {bed.room} • {bed.floor} • <span className="font-medium text-ink-2">{bed.type}</span>
                </div>

                {/* Tariff */}
                <div className="mt-2 py-1 px-2 bg-well rounded-lg flex items-center justify-between text-xs font-mono">
                  <span className="text-ink-2 text-[10px]">Daily Tariff:</span>
                  <span className="font-bold text-accent-ink">₹{(bed?.dailyTariff ?? bed?.dailyCharge ?? 0).toLocaleString('en-IN')}/day</span>
                </div>

                {/* Patient Occupancy Info */}
                {isOccupied && (
                  <div className="mt-3 p-2.5 bg-crit-soft border border-crit/35 rounded-xl text-xs space-y-1">
                    <div className="font-bold text-crit-ink truncate">
                      {bed.currentPatientName || 'Patient Admitted'}
                    </div>
                    <div className="text-ink-2 text-[11px]">
                      Doctor: <span className="font-medium">{bed.attendingDoctor || 'Consultant'}</span>
                    </div>
                    <div className="text-[10px] text-ink-3">
                      Since: {bed.admissionDate ? new Date(bed.admissionDate).toLocaleDateString() : 'Active'}
                    </div>
                  </div>
                )}

                {isCleaning && (
                  <div className="mt-3 p-2.5 bg-warn-soft border border-warn/35 rounded-xl text-[11px] text-warn-ink">
                    <p className="font-semibold">Housekeeping Sanitization in progress.</p>
                    <p className="text-[10px] text-warn-ink mt-0.5">Click below once bed is cleaned and prepared.</p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-line flex items-center gap-2">
                {isAvailable && (
                  <button
                    onClick={() => {
                      setSelectedBed(bed);
                      setIsAllocateModalOpen(true);
                    }}
                    className="w-full py-1.5 px-3 bg-ok hover:bg-ok text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    Allocate Patient
                  </button>
                )}

                {isCleaning && (
                  <button
                    onClick={() => handleMarkClean(bed.id)}
                    className="w-full py-1.5 px-3 bg-warn hover:bg-warn text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    Mark Cleaning Done
                  </button>
                )}

                {isOccupied && (
                  <button
                    onClick={() => {
                      setSelectedBed(bed);
                      setIsTransferModalOpen(true);
                    }}
                    className="w-full py-1.5 px-3 bg-crit hover:bg-crit-soft text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    Transfer Patient
                  </button>
                )}

                {isMaintenance && (
                  <button
                    onClick={() => handleMarkClean(bed.id)}
                    className="w-full py-1.5 px-3 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    Restore to Service
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Allocate Patient to Bed */}
      {isAllocateModalOpen && selectedBed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Allocate Inpatient Bed</h3>
                <p className="text-ink-2">
                  Target: <span className="font-bold text-ok-ink">{selectedBed.ward} - Bed #{selectedBed.bedNumber || selectedBed.code}</span> (₹{selectedBed.dailyTariff ?? selectedBed.dailyCharge ?? 0}/day)
                </p>
              </div>
              <button onClick={() => setIsAllocateModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAllocateSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Patient *</label>
                <select
                  required
                  value={allocateForm.patientId}
                  onChange={(e) => setAllocateForm({ ...allocateForm, patientId: e.target.value })}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose Patient from Directory --</option>
                  {patients.filter(p => p.status !== 'Inpatient (Admitted)').map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id} • {p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Attending Consultant Doctor</label>
                <select
                  value={allocateForm.attendingDoctor}
                  onChange={(e) => setAllocateForm({ ...allocateForm, attendingDoctor: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                >
                  <option value="Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)">Dr. K. B. Chowdary, MS, MCh (Chief Surgeon)</option>
                  <option value="Dr. S. K. Murthy, MD (Critical Care & Pulmonology)">Dr. S. K. Murthy, MD (Critical Care & Pulmonology)</option>
                  <option value="Dr. P. Lakshmi, MD, DM (Cardiology)">Dr. P. Lakshmi, MD, DM (Cardiology)</option>
                  <option value="Dr. M. R. V. Prasad, MS (Orthopedics)">Dr. M. R. V. Prasad, MS (Orthopedics)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Provisional Diagnosis</label>
                <input
                  type="text"
                  value={allocateForm.provisionalDiagnosis}
                  onChange={(e) => setAllocateForm({ ...allocateForm, provisionalDiagnosis: e.target.value })}
                  placeholder="e.g. Acute exacerbation of COPD"
                  className="w-full p-2 bg-well border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-2 mb-1">Admission Deposit Amount (₹)</label>
                <input
                  type="number"
                  value={allocateForm.depositAmount}
                  onChange={(e) => setAllocateForm({ ...allocateForm, depositAmount: e.target.value })}
                  className="w-full p-2 bg-well border border-line rounded-lg font-mono font-bold text-accent-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsAllocateModalOpen(false)}
                  className="px-4 py-2 border border-line text-ink-2 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-ok hover:bg-ok-soft text-white font-medium rounded-lg"
                >
                  Allocate & Admit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bed Transfer */}
      {isTransferModalOpen && selectedBed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-lg bg-surface rounded-2xl shadow-2xl overflow-hidden p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Transfer Patient to New Bed</h3>
                <p className="text-ink-2">
                  Current: <span className="font-bold text-crit-ink">{selectedBed.ward} - Bed #{selectedBed.bedNumber}</span>
                </p>
              </div>
              <button onClick={() => setIsTransferModalOpen(false)} className="text-ink-3 hover:text-ink-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleTransferSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold text-ink-2 mb-1">Select Available Destination Bed *</label>
                <select
                  required
                  value={transferTargetBedId}
                  onChange={(e) => setTransferTargetBedId(e.target.value)}
                  className="w-full p-2.5 bg-well border border-line rounded-lg text-ink font-semibold"
                >
                  <option value="">-- Choose Target Bed --</option>
                  {beds.filter(b => b.status === 'Available').map(b => (
                    <option key={b.id} value={b.id}>
                      {b.ward} - Bed #{b.bedNumber || b.code} ({b.type || b.bedCategory} • ₹{b.dailyTariff ?? b.dailyCharge ?? 0}/day)
                    </option>
                  ))}
                </select>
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
                  className="px-5 py-2 bg-crit hover:bg-crit-soft text-white font-medium rounded-lg"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
