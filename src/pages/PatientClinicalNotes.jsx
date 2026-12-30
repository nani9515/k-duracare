import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Pill,
  Stethoscope,
  FileText,
  Users,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  clinicalReviewApi,
  getUnifiedClinicalPatients,
} from '../services/clinicalReviewApi';
import PatientClinicalReviewPanel from '../components/clinical/PatientClinicalReviewPanel';

export default function PatientClinicalNotes() {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('ALL');
  const [countsByPatient, setCountsByPatient] = useState({});
  const [initialMode, setInitialMode] = useState('PRESCRIPTION_DOSES');

  const refreshCounts = async () => {
    try {
      const data = await clinicalReviewApi.list();
      setCountsByPatient(data?.countsByPatient || {});
    } catch {
      // handled on child panel
    }
  };

  useEffect(() => {
    const unified = getUnifiedClinicalPatients();
    setPatients(unified);
    if (unified.length > 0 && !selectedId) {
      setSelectedId(unified[0].id);
    }
    refreshCounts();
    const onBillingUpdated = () => {
      setPatients(getUnifiedClinicalPatients());
    };
    window.addEventListener('kduracare:billing_data_updated', onBillingUpdated);
    return () => window.removeEventListener('kduracare:billing_data_updated', onBillingUpdated);
  }, []);

  const filteredPatients = useMemo(() => {
    return patients.filter((p) => {
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.name?.toLowerCase().includes(q) ||
        p.id?.toLowerCase().includes(q) ||
        p.diagnosis?.toLowerCase().includes(q) ||
        p.wardBed?.toLowerCase().includes(q);
      const matchesWard =
        wardFilter === 'ALL' ||
        (wardFilter === 'ICU' && String(p.ward || '').toUpperCase().includes('ICU')) ||
        (wardFilter === 'WARD' && String(p.ward || '').toLowerCase().includes('ward')) ||
        (wardFilter === 'OPD' && String(p.ward || '').toUpperCase().includes('OPD'));
      return matchesQuery && matchesWard;
    });
  }, [patients, search, wardFilter]);

  const selectedPatient = patients.find((p) => p.id === selectedId) || filteredPatients[0] || null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-well border border-line px-2.5 py-0.5 text-[11px] font-bold text-accent-ink">
              <Stethoscope className="w-3.5 h-3.5" /> Doctor & Nurse Clinical Charting
            </div>
            <h1 className="text-[22px] sm:text-[26px] font-bold text-accent-ink mt-1.5">
              Patient Visit Notes, Prescriptions & Dose Documents
            </h1>
            <p className="text-sm text-ink-2 mt-1">
              Upload prescription or medical dose documents and images for patient review, and maintain Doctor / Nurse visit notes using Documents, Images, and Text.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInitialMode('PRESCRIPTION_DOSES')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                initialMode === 'PRESCRIPTION_DOSES'
                  ? 'bg-accent text-[#FFFFFF] shadow-xs'
                  : 'bg-well border border-line text-accent-ink hover:bg-well'
              }`}
            >
              <Pill className="w-3.5 h-3.5" /> Add Prescription / Doses
            </button>
            <button
              type="button"
              onClick={() => setInitialMode('VISIT_NOTE')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                initialMode === 'VISIT_NOTE'
                  ? 'bg-accent text-[#FFFFFF] shadow-xs'
                  : 'bg-well border border-line text-accent-ink hover:bg-well'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Add Visit Note (Doc/Img/Text)
            </button>
          </div>
        </div>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Patient List */}
        <div className="lg:col-span-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_3px_rgba(33,43,48,0.04)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink-2 flex items-center gap-2">
              <Users className="w-4 h-4 text-accent-ink" />
              Patients ({filteredPatients.length})
            </h2>
            <span className="text-[11px] font-medium text-accent-ink">{user?.role}</span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-accent-ink absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, UHID, ward, diagnosis..."
              className="w-full rounded-xl border border-line bg-well pl-8 pr-3 py-2 text-xs text-ink-2 focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'ICU', label: 'ICU' },
              { id: 'WARD', label: 'Wards' },
              { id: 'OPD', label: 'OPD' },
            ].map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWardFilter(w.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                  wardFilter === w.id
                    ? 'bg-accent text-on-accent border-accent'
                    : 'bg-surface text-accent-ink border-line'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[62vh] overflow-y-auto pr-1">
            {filteredPatients.map((p) => {
              const active = selectedPatient?.id === p.id;
              const stats = countsByPatient[p.id];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full text-left rounded-xl border p-3 transition-all ${
                    active
                      ? 'border-accent bg-well'
                      : 'border-line bg-surface hover:bg-well'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-accent-ink">{p.id}</span>
                        <span className="text-[10px] text-accent-ink truncate">{p.wardBed}</span>
                      </div>
                      <p className="text-xs font-bold text-ink-2 mt-0.5 truncate">{p.name}</p>
                      <p className="text-[11px] text-accent-ink truncate">{p.diagnosis || p.condition}</p>
                    </div>
                    {stats && stats.total > 0 && (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#B7DAD7]/45 px-2 py-0.5 text-[10px] font-bold text-accent-ink dark:bg-[#2E4E55]">
                        <FileText className="w-2.5 h-2.5" /> {stats.total}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Clinical Review Panel */}
        <div className="lg:col-span-8 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_3px_rgba(33,43,48,0.04)]">
          {selectedPatient ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-accent-ink bg-well px-2 py-0.5 rounded">
                      {selectedPatient.id}
                    </span>
                    <span className="text-xs font-semibold text-accent-ink">
                      {selectedPatient.wardBed}
                    </span>
                  </div>
                  <h2 className="text-lg font-extrabold text-ink-2 mt-1">
                    {selectedPatient.name}
                    <span className="text-xs font-normal text-accent-ink ml-2">
                      ({selectedPatient.age} yrs • {selectedPatient.gender})
                    </span>
                  </h2>
                  <p className="text-xs text-accent-ink">
                    Attending: <span className="font-semibold text-accent-ink">{selectedPatient.doctorName || 'Hospital Consultant'}</span>
                    {selectedPatient.diagnosis ? ` • ${selectedPatient.diagnosis}` : ''}
                  </p>
                </div>
              </div>

              <PatientClinicalReviewPanel
                patient={selectedPatient}
                initialMode={initialMode}
                onSaved={refreshCounts}
              />
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-accent-ink">
              Select a patient from the directory to view or add Prescriptions, Medical Doses, and Visit Notes.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
