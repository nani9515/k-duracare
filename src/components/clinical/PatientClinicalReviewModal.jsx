import { X, Stethoscope } from 'lucide-react';
import PatientClinicalReviewPanel from './PatientClinicalReviewPanel';

export default function PatientClinicalReviewModal({
  isOpen,
  onClose,
  patient,
  initialMode = 'PRESCRIPTION_DOSES',
  onSaved,
}) {
  if (!isOpen || !patient) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-xl border border-line bg-surface shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line bg-well px-5 py-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-line px-2.5 py-0.5 text-[11px] font-bold text-accent-ink">
                <Stethoscope className="w-3 h-3" /> Patient Clinical Review & Visit Notes
              </span>
              <span className="font-mono text-xs font-bold text-accent-ink">
                {patient.id}
              </span>
              {patient.wardBed && (
                <span className="rounded-md bg-surface border border-line px-2 py-0.5 text-[11px] font-semibold text-ink-2">
                  {patient.wardBed}
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold text-accent-ink mt-1">
              {patient.name}
              {patient.age ? (
                <span className="text-xs font-normal text-accent-ink ml-2">
                  ({patient.age} yrs • {patient.gender || 'Patient'})
                </span>
              ) : null}
            </h3>
            {patient.diagnosis && (
              <p className="text-xs text-accent-ink mt-0.5">
                Diagnosis / Summary: <span className="font-medium text-ink-2">{patient.diagnosis}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-ink-3 hover:text-ink-2 hover:bg-well-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5">
          <PatientClinicalReviewPanel
            patient={patient}
            initialMode={initialMode}
            compact
            onSaved={onSaved}
          />
        </div>
      </div>
    </div>
  );
}
