import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Stethoscope, UserCheck, FileText,
  ChevronRight, X, Heart, Pill, ClipboardList
} from 'lucide-react';
import { getUnifiedClinicalPatients, clinicalReviewApi } from '../../services/clinicalReviewApi';
import PatientClinicalReviewPanel from '../clinical/PatientClinicalReviewPanel';
import PatientClinicalReviewModal from '../clinical/PatientClinicalReviewModal';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [reviewModalPatient, setReviewModalPatient] = useState(null);
  const [reviewModalMode, setReviewModalMode] = useState('PRESCRIPTION_DOSES');
  const [activeTab, setActiveTab] = useState('clinical'); // 'clinical' | 'clinical_notes' | 'hr_attendance'
  const [patientScope, setPatientScope] = useState('assigned'); // 'assigned' | 'all'
  const [allPatients, setAllPatients] = useState([]);
  const [countsByPatient, setCountsByPatient] = useState({});
  const [chartSelectedId, setChartSelectedId] = useState('');

  const loadClinicalOverview = async () => {
    const unified = getUnifiedClinicalPatients();
    setAllPatients(unified);
    if (unified.length > 0 && !chartSelectedId) {
      setChartSelectedId(unified[0].id);
    }
    try {
      const data = await clinicalReviewApi.list();
      setCountsByPatient(data?.countsByPatient || {});
    } catch {
      // handled in detail panel
    }
  };

  useEffect(() => {
    loadClinicalOverview();
    window.addEventListener('kduracare:billing_data_updated', loadClinicalOverview);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadClinicalOverview);
  }, []);

  // Doctor sees assigned patients or toggles to all hospital patients
  const assignedPatients = allPatients.filter((p) =>
    p.assignedDoctorId === user?.empId ||
    p.doctorName?.includes(user?.name?.split(' ').pop() || 'Ravi Shankar') ||
    p.doctorName?.includes('Ravi Shankar') ||
    user?.role === 'Super Administrator'
  );
  const visiblePatients = patientScope === 'all' ? allPatients : (assignedPatients.length > 0 ? assignedPatients : allPatients);
  const inlinePatient = allPatients.find((p) => p.id === chartSelectedId) || visiblePatients[0] || null;

  return (
    <div className="space-y-6">
      {/* Doctor Header Banner */}
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-ok-ink bg-ok-soft border border-ok/35 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5" /> Clinical Physician Portal
              </span>
              <span className="text-xs font-mono text-ink-3">{user?.empId || 'KD-DOC-001'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {user?.name || 'Dr. Ravi Shankar'}
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Department: <span className="text-ok-ink font-semibold">{user?.dept || 'Cardiology & Critical Care'}</span>
              <span className="mx-2 text-ink-2">•</span>
              <span className="text-ink-3">NABH Clinical Privilege Level 3</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('clinical')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'clinical' 
                  ? 'bg-ok text-ink shadow-lg shadow-emerald-500/20' 
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
              }`}
            >
              My Inpatients ({assignedPatients.length})
            </button>
            <button
              onClick={() => setActiveTab('clinical_notes')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'clinical_notes'
                  ? 'bg-ok text-ink shadow-lg shadow-emerald-500/20'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Visit Notes & Rx Docs
            </button>
            <button
              onClick={() => setActiveTab('hr_attendance')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab.startsWith('hr') 
                  ? 'bg-info text-ink shadow-lg shadow-sky-500/20' 
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
              }`}
            >
              Doctor's Workforce & HR
            </button>
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Assigned Inpatients</p>
            <p className="text-2xl font-bold text-ok-ink mt-0.5">18</p>
            <p className="text-[11px] text-ink-3 mt-0.5">Ward B, ICU & OPD</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Today's Consultations</p>
            <p className="text-2xl font-bold text-info-ink mt-0.5">7</p>
            <p className="text-[11px] text-ok-ink mt-0.5">4 Completed, 3 Queued</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Pending Reviews</p>
            <p className="text-2xl font-bold text-warn-ink mt-0.5">4</p>
            <p className="text-[11px] text-warn-ink mt-0.5">STAT Lab reports ready</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Physician Shift</p>
            <p className="text-2xl font-bold text-plum-ink mt-0.5">09–05 PM</p>
            <p className="text-[11px] text-ink-3 mt-0.5">Emergency On-Call: 24/7</p>
          </div>
        </div>
      </div>

      {/* Main Tab View: Clinical Inpatients */}
      {activeTab === 'clinical' && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Heart className="w-5 h-5 text-crit-ink" />
                Authorized Patients — {user?.name || 'Dr. Ravi Shankar'}
              </h2>
              <p className="text-xs text-ink-3">
                Add Prescription / Medical Dose Docs & Images for patient review, or maintain Doctor Visit Notes (Doc, Image & Text)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-white/5 p-0.5 border border-white/10 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPatientScope('assigned')}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${patientScope === 'assigned' ? 'bg-ok text-ink' : 'text-slate-300'}`}
                >
                  My Patients ({assignedPatients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPatientScope('all')}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${patientScope === 'all' ? 'bg-ok text-ink' : 'text-slate-300'}`}
                >
                  All Hospital ({allPatients.length})
                </button>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-ok-soft text-ok-ink border border-ok/35">
                🔒 Physician Clearance Active
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-slate-300 font-semibold border-b border-white/10">
                <tr>
                  <th className="p-3">Patient ID</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Age / Sex</th>
                  <th className="p-3">Ward / Bed</th>
                  <th className="p-3">Primary Diagnosis</th>
                  <th className="p-3">Condition</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-300">
                {visiblePatients.map(pt => {
                  const stats = countsByPatient[pt.id];
                  return (
                  <tr key={pt.id} className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-mono font-bold text-info-ink">{pt.id}</td>
                    <td className="p-3 font-semibold text-white">
                      {pt.name}
                      {stats && stats.total > 0 && (
                        <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-ok-soft text-ok-ink text-[10px] font-mono">
                          {stats.total} Notes/Rx
                        </span>
                      )}
                    </td>
                    <td className="p-3">{pt.age || '—'} yrs / {pt.gender || '—'}</td>
                    <td className="p-3 font-mono text-slate-200">{pt.wardBed || `${pt.ward} – ${pt.bed}`}</td>
                    <td className="p-3 max-w-[220px] truncate text-slate-300">{pt.diagnosis}</td>
                    <td className="p-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        pt.condition === 'Critical' ? 'bg-crit-soft text-crit-ink border-crit/35 animate-pulse' :
                        pt.condition === 'Observation' ? 'bg-warn-soft text-warn-ink border-warn/35' :
                        'bg-ok-soft text-ok-ink border-ok/35'
                      }`}>
                        {pt.condition}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => {
                            setReviewModalMode('PRESCRIPTION_DOSES');
                            setReviewModalPatient(pt);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent text-on-accent text-xs font-semibold transition-all flex items-center gap-1"
                        >
                          <Pill className="w-3.5 h-3.5" /> Rx & Doses
                        </button>
                        <button
                          onClick={() => {
                            setReviewModalMode('VISIT_NOTE');
                            setReviewModalPatient(pt);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-well hover:bg-well text-accent-ink border border-line text-xs font-semibold transition-all flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" /> Visit Note
                        </button>
                        <button
                          onClick={() => setSelectedPatient(pt)}
                          className="px-2.5 py-1.5 rounded-lg bg-surface hover:bg-well text-ink border border-line text-xs font-semibold transition-all flex items-center gap-1"
                        >
                          Chart <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Inline Patient Visit Notes & Rx Documents */}
      {activeTab === 'clinical_notes' && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-ok-ink" />
                Patient Visit Notes, Prescriptions & Dose Documents
              </h2>
              <p className="text-xs text-ink-3">
                Select a patient to upload prescription/dose docs or images for review, or record visit notes in Doc, Image & Text.
              </p>
            </div>
            <select
              value={inlinePatient?.id || ''}
              onChange={(e) => setChartSelectedId(e.target.value)}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink-2"
            >
              {allPatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.name} ({p.wardBed || p.ward})
                </option>
              ))}
            </select>
          </div>
          {inlinePatient && (
            <PatientClinicalReviewPanel
              patient={inlinePatient}
              initialMode="PRESCRIPTION_DOSES"
              onSaved={loadClinicalOverview}
            />
          )}
        </div>
      )}

      {/* Doctor's Own Workforce / HR Tab */}
      {activeTab === 'hr_attendance' && (
        <div className="glass-card p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-info-ink" />
              Doctor's Personal Workforce & Self-Service
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-ink-3">My Attendance</p>
              <p className="text-xl font-bold text-white mt-1">26 Days Present</p>
              <p className="text-xs text-ok-ink mt-1">100% Biometric Punch Compliance</p>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-ink-3">My Leave Balance</p>
              <p className="text-xl font-bold text-white mt-1">14 Days Available</p>
              <p className="text-xs text-ink-3 mt-1">CL: 6 | SL: 8 | Conference Leave: 4</p>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-ink-3">Monthly Compensation</p>
              <p className="text-xl font-bold text-ok-ink mt-1">₹2,85,000</p>
              <p className="text-xs text-ink-3 mt-1">Disbursed on 1st of month</p>
            </div>
          </div>
        </div>
      )}

      {/* Day-Wise Patient Details Modal */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-card max-w-4xl w-full p-6 space-y-6 border border-white/20 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-info-ink bg-info-soft px-2 py-0.5 rounded">
                    {selectedPatient.id}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    selectedPatient.condition === 'Critical' ? 'bg-crit-soft text-crit-ink' : 'bg-ok-soft text-ok-ink'
                  }`}>
                    {selectedPatient.condition}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-white mt-1">{selectedPatient.name}</h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedPatient.age || '—'} yrs, {selectedPatient.gender || 'Patient'} • {selectedPatient.wardBed || `${selectedPatient.ward} (${selectedPatient.room} – ${selectedPatient.bed})`}
                </p>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="p-1 rounded-lg text-ink-3 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Current Vitals Bar */}
            {selectedPatient.vitals && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 rounded-xl bg-white/5 border border-white/5 text-xs text-slate-300">
                <div><span className="text-ink-3">BP:</span> <span className="font-bold text-white">{selectedPatient.vitals.bp}</span></div>
                <div><span className="text-ink-3">Pulse:</span> <span className="font-bold text-white">{selectedPatient.vitals.pulse}</span></div>
                <div><span className="text-ink-3">SpO2:</span> <span className="font-bold text-ok-ink">{selectedPatient.vitals.spo2}</span></div>
                <div><span className="text-ink-3">Temp:</span> <span className="font-bold text-white">{selectedPatient.vitals.temp}</span></div>
                <div><span className="text-ink-3">Resp:</span> <span className="font-bold text-white">{selectedPatient.vitals.resp}</span></div>
              </div>
            )}

            {/* Day-Wise Clinical Progress Accordion/Tabs */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-ok-ink" />
                Day-Wise Clinical Evolution
              </h3>

              {selectedPatient.dayWiseHistory && selectedPatient.dayWiseHistory.length > 0 ? (
                <div className="space-y-4">
                  {selectedPatient.dayWiseHistory.map((dayItem, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <span className="text-sm font-bold text-info-ink">{dayItem.day}</span>
                        <span className="text-xs text-ink-3 font-mono">{dayItem.location}</span>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-ink-3 font-semibold">Diagnosis:</p>
                          <p className="text-slate-200 mt-0.5">{dayItem.diagnosis}</p>
                        </div>
                        <div>
                          <p className="text-ink-3 font-semibold">Medication Regimen:</p>
                          <p className="text-ok-ink mt-0.5">{dayItem.medication}</p>
                        </div>
                      </div>

                      <div className="text-xs">
                        <p className="text-ink-3 font-semibold">Investigations Ordered:</p>
                        <p className="text-plum-ink mt-0.5">{dayItem.investigation}</p>
                      </div>

                      <div className="p-2.5 rounded-lg bg-black/20 text-xs text-slate-300 border border-white/5">
                        <p className="text-ink-3 font-semibold text-[11px]">Doctor Notes:</p>
                        <p className="mt-0.5 italic">{dayItem.doctorNotes}</p>
                      </div>

                      {/* Clinical Timeline */}
                      {dayItem.timeline && dayItem.timeline.length > 0 && (
                        <div className="pt-2">
                          <p className="text-[11px] font-semibold text-ink-3 uppercase tracking-wider mb-2">Hourly Timeline</p>
                          <div className="space-y-1.5 pl-2 border-l border-ok/35">
                            {dayItem.timeline.map((tl, i) => (
                              <div key={i} className="flex items-start gap-2 text-xs">
                                <span className="font-mono text-ok-ink text-[11px] shrink-0">{tl.time}</span>
                                <span className="text-slate-300">{tl.event}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-white/5 text-xs text-ink-3">
                  Initial consultation chart active. First day progress note being compiled.
                </div>
              )}
            </div>

            {/* Persistent Clinical Review, Prescriptions & Visit Notes (Doc / Image / Text) */}
            <div className="pt-3 border-t border-white/10">
              <PatientClinicalReviewPanel
                patient={selectedPatient}
                initialMode="VISIT_NOTE"
                compact
                onSaved={loadClinicalOverview}
              />
            </div>
          </div>
        </div>
      )}

      {/* Quick Patient Review / Visit Note / Rx Docs Modal */}
      <PatientClinicalReviewModal
        isOpen={Boolean(reviewModalPatient)}
        onClose={() => setReviewModalPatient(null)}
        patient={reviewModalPatient}
        initialMode={reviewModalMode}
        onSaved={loadClinicalOverview}
      />
    </div>
  );
}
