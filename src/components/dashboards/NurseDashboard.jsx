import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { NURSING_TASKS } from '../../data/clinicalData';
import {
  Heart, Pill, Check, FileText
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getUnifiedClinicalPatients, clinicalReviewApi } from '../../services/clinicalReviewApi';
import PatientClinicalReviewPanel from '../clinical/PatientClinicalReviewPanel';
import PatientClinicalReviewModal from '../clinical/PatientClinicalReviewModal';

export default function NurseDashboard({ isIcu = false }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(NURSING_TASKS);
  const [activeTab, setActiveTab] = useState('tasks'); // 'tasks' | 'patients' | 'clinical_notes' | 'hr'
  const [allPatients, setAllPatients] = useState([]);
  const [countsByPatient, setCountsByPatient] = useState({});
  const [selectedChartPatientId, setSelectedChartPatientId] = useState('');
  const [reviewModalPatient, setReviewModalPatient] = useState(null);
  const [reviewModalMode, setReviewModalMode] = useState('VISIT_NOTE');

  const loadPatientsAndCounts = async () => {
    const unified = getUnifiedClinicalPatients();
    setAllPatients(unified);
    if (unified.length > 0 && !selectedChartPatientId) {
      setSelectedChartPatientId(unified[0].id);
    }
    try {
      const data = await clinicalReviewApi.list();
      setCountsByPatient(data?.countsByPatient || {});
    } catch {
      // handled on child panel
    }
  };

  useEffect(() => {
    loadPatientsAndCounts();
    window.addEventListener('kduracare:billing_data_updated', loadPatientsAndCounts);
    return () => window.removeEventListener('kduracare:billing_data_updated', loadPatientsAndCounts);
  }, []);

  // Nurse sees unit/ward patients plus active IPD admissions
  const wardPatients = allPatients.filter((p) => {
    const w = String(p.ward || '').toLowerCase();
    if (isIcu) return w.includes('icu');
    return w.includes('ward') || w.includes('icu') || w.includes('deluxe') || w.includes('emergency') || w.includes('post-op');
  });
  const displayWardPatients = wardPatients.length > 0 ? wardPatients : allPatients;
  const inlinePatient = allPatients.find((p) => p.id === selectedChartPatientId) || displayWardPatients[0] || null;

  const toggleTaskStatus = (taskId) => {
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const nextStatus = t.status === 'Completed' ? 'Pending' : 'Completed';
        toast.success(`Task ${t.id} marked as ${nextStatus}!`);
        return { ...t, status: nextStatus };
      }
      return t;
    }));
  };

  const completedCount = tasks.filter(t => t.status === 'Completed').length;
  const pendingCount = tasks.length - completedCount;

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-warn-ink bg-warn-soft border border-warn/35 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" /> {isIcu ? 'ICU Clinical Care Unit' : 'Nursing Operations & Inpatient Care'}
              </span>
              <span className="text-xs font-mono text-ink-3">{user?.empId || 'KD-NUR-001'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {user?.name || 'Mrs. Lakshmi Devi'}
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Assigned Unit: <span className="text-warn-ink font-semibold">{isIcu ? 'Intensive Care Unit (ICU)' : 'Ward B & Step-down Telemetry'}</span>
              <span className="mx-2 text-ink-2">•</span>
              <span className="text-ink-3">Shift A (07:00 AM – 02:00 PM)</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('tasks')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'tasks' ? 'bg-warn text-ink' : 'bg-white/5 text-slate-300'
              }`}
            >
              Today's Care Tasks
            </button>
            <button
              onClick={() => setActiveTab('patients')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'patients' ? 'bg-warn text-ink' : 'bg-white/5 text-slate-300'
              }`}
            >
              Assigned Patients ({displayWardPatients.length})
            </button>
            <button
              onClick={() => setActiveTab('clinical_notes')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'clinical_notes' ? 'bg-warn text-ink' : 'bg-white/5 text-slate-300'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Visit Notes & Rx Docs
            </button>
            <button
              onClick={() => setActiveTab('hr')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'hr' ? 'bg-info text-ink' : 'bg-white/5 text-slate-300'
              }`}
            >
              Nurse Self-Service
            </button>
          </div>
        </div>

        {/* 4 Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Assigned Inpatients</p>
            <p className="text-2xl font-bold text-warn-ink mt-0.5">{displayWardPatients.length}</p>
            <p className="text-[11px] text-ink-3 mt-0.5">{isIcu ? 'Critical Care Beds' : 'Ward B Beds'}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Medication Doses</p>
            <p className="text-2xl font-bold text-ok-ink mt-0.5">8</p>
            <p className="text-[11px] text-ink-3 mt-0.5">Scheduled on Shift A</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Vitals Checks Due</p>
            <p className="text-2xl font-bold text-info-ink mt-0.5">4</p>
            <p className="text-[11px] text-info-ink mt-0.5">q4h telemetry logs</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3.5 border border-white/5">
            <p className="text-xs text-ink-3">Pending Tasks</p>
            <p className="text-2xl font-bold text-crit-ink mt-0.5">{pendingCount}</p>
            <p className="text-[11px] text-crit-ink mt-0.5">Action required</p>
          </div>
        </div>
      </div>

      {/* Tab: Tasks */}
      {activeTab === 'tasks' && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Pill className="w-5 h-5 text-warn-ink" />
              Medication & Nursing Care Tasks
            </h2>
            <span className="text-xs text-ink-3">
              {completedCount} Completed / {tasks.length} Total
            </span>
          </div>

          <div className="space-y-3">
            {tasks.map(task => {
              const isDone = task.status === 'Completed';
              return (
                <div
                  key={task.id}
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                    isDone ? 'bg-ok-soft border-ok/35 opacity-80' : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-warn-ink">{task.id}</span>
                      <span className="text-xs font-semibold text-slate-300">{task.bed}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-300">{task.type}</span>
                    </div>
                    <p className={`text-sm font-semibold ${isDone ? 'line-through text-ink-3' : 'text-white'}`}>
                      {task.task}
                    </p>
                    <p className="text-xs text-ink-3">Due at {task.due} • Nurse: {task.nurse}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        const targetPt = allPatients.find((p) => p.id === task.patientId) || {
                          id: task.patientId,
                          name: task.bed,
                          wardBed: task.bed,
                        };
                        setReviewModalMode('VISIT_NOTE');
                        setReviewModalPatient(targetPt);
                      }}
                      className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-well hover:bg-well text-accent-ink border border-line transition-all"
                    >
                      <FileText className="w-3.5 h-3.5" /> Visit Note / Rx Doc
                    </button>
                    <button
                      onClick={() => toggleTaskStatus(task.id)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        isDone
                          ? 'bg-ok-soft text-ok-ink border border-ok/35'
                          : 'bg-accent hover:bg-accent text-on-accent'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      {isDone ? 'Completed' : 'Mark Administered'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Patients in Ward */}
      {activeTab === 'patients' && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">Inpatients in {isIcu ? 'ICU Unit' : 'Ward B & Active IPD'}</h2>
              <p className="text-xs text-ink-3">
                Add Prescription / Medical Dose docs or images for patient review, or maintain Nurse bedside visit notes (Doc, Image & Text).
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-slate-300 font-semibold border-b border-white/10">
                <tr>
                  <th className="p-3">Ward / Bed</th>
                  <th className="p-3">Patient</th>
                  <th className="p-3">Diagnosis</th>
                  <th className="p-3">Attending Doctor</th>
                  <th className="p-3">Next Med Due</th>
                  <th className="p-3">Vitals</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Notes & Rx Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-300">
                {displayWardPatients.map(pt => {
                  const stats = countsByPatient[pt.id];
                  return (
                  <tr key={pt.id} className="hover:bg-white/5">
                    <td className="p-3 font-mono font-bold text-warn-ink">{pt.wardBed || pt.bed}</td>
                    <td className="p-3 font-semibold text-white">
                      {pt.name} ({pt.age || '—'}/{pt.gender || '—'})
                      {stats && stats.total > 0 && (
                        <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-ok-soft text-ok-ink text-[10px] font-mono">
                          {stats.total} Logs
                        </span>
                      )}
                    </td>
                    <td className="p-3 max-w-[200px] truncate">{pt.diagnosis}</td>
                    <td className="p-3 text-info-ink">{pt.doctorName}</td>
                    <td className="p-3 font-mono text-ok-ink">{pt.medications?.[0]?.time || 'Scheduled'}</td>
                    <td className="p-3 font-mono text-slate-200">
                      {pt.vitals ? `SpO2: ${pt.vitals.spo2} | BP: ${pt.vitals.bp}` : 'Record in Visit Note'}
                    </td>
                    <td className="p-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        pt.condition === 'Critical' ? 'bg-crit-soft text-crit-ink border-crit/35 animate-pulse' : 'bg-ok-soft text-ok-ink border-ok/35'
                      }`}>
                        {pt.condition}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewModalMode('PRESCRIPTION_DOSES');
                            setReviewModalPatient(pt);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent text-on-accent text-xs font-semibold flex items-center gap-1"
                        >
                          <Pill className="w-3.5 h-3.5" /> Rx / Doses
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewModalMode('VISIT_NOTE');
                            setReviewModalPatient(pt);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-well hover:bg-well text-accent-ink border border-line text-xs font-semibold flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" /> Visit Note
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
                <FileText className="w-5 h-5 text-warn-ink" />
                Nurse Visit Notes, Prescriptions & Dose Documents
              </h2>
              <p className="text-xs text-ink-3">
                Upload prescription or medical dose documents and images for patient review, and maintain nursing visit notes using Documents, Images, and Text.
              </p>
            </div>
            <select
              value={inlinePatient?.id || ''}
              onChange={(e) => setSelectedChartPatientId(e.target.value)}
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
              initialMode="VISIT_NOTE"
              onSaved={loadPatientsAndCounts}
            />
          )}
        </div>
      )}

      {/* Tab: Nurse HR */}
      {activeTab === 'hr' && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Nurse Personal Self-Service</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-ink-3">Attendance This Month</p>
              <p className="text-xl font-bold text-white mt-1">24 Days Worked</p>
              <p className="text-xs text-ok-ink mt-1">Punch In: 06:54 AM</p>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-ink-3">Leave Balance</p>
              <p className="text-xl font-bold text-white mt-1">9 Days Available</p>
              <p className="text-xs text-ink-3 mt-1">CL: 4 | SL: 5</p>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
              <p className="text-xs text-ink-3">Next Shift</p>
              <p className="text-xl font-bold text-warn-ink mt-1">Tomorrow 07:00 AM</p>
              <p className="text-xs text-ink-3 mt-1">Shift A (Morning)</p>
            </div>
          </div>
        </div>
      )}

      {/* Patient Review / Visit Note / Rx Docs Modal */}
      <PatientClinicalReviewModal
        isOpen={Boolean(reviewModalPatient)}
        onClose={() => setReviewModalPatient(null)}
        patient={reviewModalPatient}
        initialMode={reviewModalMode}
        onSaved={loadPatientsAndCounts}
      />
    </div>
  );
}
