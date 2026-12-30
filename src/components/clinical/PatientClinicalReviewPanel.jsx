import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import {
  FileText,
  Image as ImageIcon,
  Pill,
  Stethoscope,
  ClipboardCheck,
  Upload,
  Camera,
  Trash2,
  Download,
  Eye,
  X,
  Plus,
  HeartPulse,
  CheckCircle2,
  UserCheck,
  Paperclip,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  clinicalReviewApi,
  fileToAttachmentPayload,
  formatFileSize,
  resolveAttachmentUrl,
} from '../../services/clinicalReviewApi';

const QUICK_MED_PRESETS = [
  { medicineName: 'Inj. Ceftriaxone 1g', dose: '1 Vial IV', frequency: 'BD (10 AM / 10 PM)', duration: '5 Days', instructions: 'Slow IV over 15 mins' },
  { medicineName: 'Tab. Paracetamol 650mg', dose: '1 Tab PO', frequency: 'SOS (Temp > 100°F)', duration: '3 Days', instructions: 'After food' },
  { medicineName: 'Inj. Pantoprazole 40mg', dose: '1 Vial IV', frequency: 'OD Morning', duration: '5 Days', instructions: 'Before breakfast' },
  { medicineName: 'Neb. Duolin + Budecort', dose: '1 Respule each', frequency: 'TDS (8 AM / 2 PM / 8 PM)', duration: '3 Days', instructions: 'Monitor SpO2' },
];

export default function PatientClinicalReviewPanel({
  patient,
  initialMode = 'PRESCRIPTION_DOSES',
  compact = false,
  onSaved,
}) {
  const { user } = useAuth();
  const [entryType, setEntryType] = useState(initialMode); // 'PRESCRIPTION_DOSES' | 'VISIT_NOTE'
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [filterType, setFilterType] = useState('ALL');
  const [filterRole, setFilterRole] = useState('ALL');

  // Form fields
  const [title, setTitle] = useState('');
  const [notesText, setNotesText] = useState('');
  const [wardBed, setWardBed] = useState('');
  const [forPatientReview, setForPatientReview] = useState(true);
  const [includeVitals, setIncludeVitals] = useState(false);
  const [vitals, setVitals] = useState({ bp: '120/80', pulse: '78', spo2: '98%', temp: '98.6°F' });
  const [medications, setMedications] = useState([]);
  const [draftMed, setDraftMed] = useState({
    medicineName: '',
    dose: '',
    frequency: 'BD (Twice Daily)',
    duration: '5 Days',
    instructions: '',
  });
  const [queuedAttachments, setQueuedAttachments] = useState([]);

  // Preview Lightbox for images & docs
  const [previewAttachment, setPreviewAttachment] = useState(null);

  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const patientId = patient?.id || '';
  const patientName = patient?.name || 'Patient';

  useEffect(() => {
    setWardBed(patient?.wardBed || [patient?.ward, patient?.bed].filter(Boolean).join(' – ') || '');
    if (patient?.vitals) {
      setVitals({
        bp: patient.vitals.bp || '120/80',
        pulse: patient.vitals.pulse || '78',
        spo2: patient.vitals.spo2 || '98%',
        temp: patient.vitals.temp || '98.6°F',
      });
    }
  }, [patient]);

  useEffect(() => {
    setEntryType(initialMode);
  }, [initialMode]);

  const loadReviews = async () => {
    if (!patientId) return;
    setLoading(true);
    try {
      const data = await clinicalReviewApi.list({ patientId });
      setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
    } catch (err) {
      toast.error(err.message || 'Unable to load patient clinical records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [patientId]);

  const handleFilesSelected = async (fileList, expectedKind) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    try {
      const payloads = await Promise.all(files.map((f) => fileToAttachmentPayload(f)));
      setQueuedAttachments((prev) => [
        ...prev,
        ...payloads.map((p) => ({
          ...p,
          fileKind: expectedKind === 'IMAGE' || p.mimeType.startsWith('image/') ? 'IMAGE' : 'DOCUMENT',
          tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        })),
      ]);
      toast.success(`Attached ${payloads.length} ${expectedKind === 'IMAGE' ? 'image(s)' : 'document(s)'}`);
    } catch (err) {
      toast.error(err.message || 'Failed to read selected file');
    }
  };

  const removeQueuedAttachment = (tempId) => {
    setQueuedAttachments((prev) => prev.filter((a) => a.tempId !== tempId));
  };

  const handleAddMedicationRow = () => {
    if (!draftMed.medicineName.trim()) {
      toast.error('Enter medicine name before adding');
      return;
    }
    setMedications((prev) => [
      ...prev,
      {
        medicineName: draftMed.medicineName.trim(),
        dose: draftMed.dose.trim() || '1 Dose',
        frequency: draftMed.frequency.trim() || 'OD',
        duration: draftMed.duration.trim() || 'Ongoing',
        instructions: draftMed.instructions.trim() || 'As directed',
      },
    ]);
    setDraftMed({
      medicineName: '',
      dose: '',
      frequency: 'BD (Twice Daily)',
      duration: '5 Days',
      instructions: '',
    });
  };

  const handleRemoveMedication = (idx) => {
    setMedications((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patientId) return;

    const cleanNotes = notesText.trim();
    const hasDoses = medications.length > 0;
    const hasFiles = queuedAttachments.length > 0;

    if (!cleanNotes && !hasDoses && !hasFiles) {
      toast.error('Please enter visit/prescription text, add medical doses, or attach a document/image.');
      return;
    }

    setSubmitting(true);
    try {
      const autoTitle =
        title.trim() ||
        (entryType === 'PRESCRIPTION_DOSES'
          ? `Prescription & Medical Doses (${user?.role || 'Clinician'})`
          : `${user?.role || 'Clinician'} Bedside Visit Note`);

      const res = await clinicalReviewApi.create({
        patientId,
        patientName,
        admissionId: patient?.admissionId || null,
        entryType,
        title: autoTitle,
        wardBed: wardBed.trim(),
        vitals: includeVitals ? vitals : null,
        medications,
        notesText: cleanNotes,
        forPatientReview,
        attachments: queuedAttachments.map((a) => ({
          fileName: a.fileName,
          mimeType: a.mimeType,
          fileSize: a.fileSize,
          dataUrl: a.dataUrl,
        })),
      });

      toast.success(
        entryType === 'PRESCRIPTION_DOSES'
          ? 'Prescription & medical doses saved for patient review.'
          : 'Patient visit note & attachments saved.'
      );
      setTitle('');
      setNotesText('');
      setMedications([]);
      setQueuedAttachments([]);
      setIncludeVitals(false);
      await loadReviews();
      if (onSaved) onSaved(res.review);
    } catch (err) {
      toast.error(err.message || 'Failed to save clinical record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Delete this clinical note / prescription entry and its attachments?')) return;
    try {
      await clinicalReviewApi.remove(reviewId);
      toast.success('Entry removed.');
      await loadReviews();
    } catch (err) {
      toast.error(err.message || 'Unable to delete entry');
    }
  };

  const filteredReviews = reviews.filter((rev) => {
    if (filterType !== 'ALL' && rev.entryType !== filterType) return false;
    if (filterRole === 'DOCTOR' && !String(rev.authorRole || '').toLowerCase().includes('doctor')) return false;
    if (filterRole === 'NURSE' && !String(rev.authorRole || '').toLowerCase().includes('nurse') && !String(rev.authorRole || '').toLowerCase().includes('icu')) return false;
    return true;
  });

  const formatIstTime = (iso) => {
    try {
      return new Date(iso).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className={`space-y-5 ${compact ? 'text-xs' : 'text-sm'}`}>
      {/* Composer Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-line bg-well p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <h4 className="text-sm font-bold text-accent-ink flex items-center gap-2">
              {entryType === 'PRESCRIPTION_DOSES' ? (
                <Pill className="w-4 h-4 text-accent-ink" />
              ) : (
                <ClipboardCheck className="w-4 h-4 text-accent-ink" />
              )}
              {entryType === 'PRESCRIPTION_DOSES'
                ? 'Add Prescription / Medical Doses (For Patient Review)'
                : 'Maintain Doctor / Nurse Visit Note (Doc, Image & Text)'}
            </h4>
            <p className="text-xs text-ink-2 mt-0.5">
              Signed by <span className="font-semibold text-accent-ink">{user?.name || 'Clinician'}</span> ({user?.role || 'Staff'}) • Saved to patient clinical chart
            </p>
          </div>

          {/* Entry Mode Switcher */}
          <div className="inline-flex rounded-lg bg-surface p-1 border border-line shrink-0">
            <button
              type="button"
              onClick={() => setEntryType('PRESCRIPTION_DOSES')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                entryType === 'PRESCRIPTION_DOSES'
                  ? 'bg-accent text-[#FFFFFF] shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <Pill className="w-3.5 h-3.5" /> Prescription & Doses
            </button>
            <button
              type="button"
              onClick={() => setEntryType('VISIT_NOTE')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
                entryType === 'VISIT_NOTE'
                  ? 'bg-accent text-[#FFFFFF] shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" /> Visit Note (Doc/Img/Text)
            </button>
          </div>
        </div>

        {/* Title & Ward/Location Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-accent-ink mb-1">
              {entryType === 'PRESCRIPTION_DOSES' ? 'Prescription / Regimen Title' : 'Visit Note Subject / Round Type'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                entryType === 'PRESCRIPTION_DOSES'
                  ? 'e.g. Evening Antibiotic Regimen & Dose Chart'
                  : 'e.g. Afternoon Bedside Visit & Dressing Review'
              }
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink-2 focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-accent-ink mb-1">
              Ward / Bed / Unit
            </label>
            <input
              type="text"
              value={wardBed}
              onChange={(e) => setWardBed(e.target.value)}
              placeholder="e.g. Ward B – Bed 04"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink-2 focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {/* Optional Vitals Capture Toggle */}
        <div className="rounded-xl border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-semibold text-accent-ink cursor-pointer">
              <input
                type="checkbox"
                checked={includeVitals}
                onChange={(e) => setIncludeVitals(e.target.checked)}
                className="rounded border-line-2 text-accent-ink focus:ring-accent"
              />
              <HeartPulse className="w-3.5 h-3.5 text-crit-ink" />
              Record Bedside Vitals with this {entryType === 'PRESCRIPTION_DOSES' ? 'Prescription' : 'Visit'}
            </label>
            {includeVitals && (
              <span className="text-[10px] text-accent-ink">Captured at {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </div>
          {includeVitals && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5">
              {['bp', 'pulse', 'spo2', 'temp'].map((k) => (
                <div key={k}>
                  <label className="block text-[10px] uppercase font-bold text-accent-ink mb-0.5">
                    {k === 'bp' ? 'BP (mmHg)' : k === 'pulse' ? 'Pulse (bpm)' : k === 'spo2' ? 'SpO2' : 'Temp'}
                  </label>
                  <input
                    type="text"
                    value={vitals[k]}
                    onChange={(e) => setVitals((prev) => ({ ...prev, [k]: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-well px-2.5 py-1.5 text-xs font-semibold text-ink-2"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Structured Medical Doses Builder (Always shown in PRESCRIPTION_DOSES, optional quick add in VISIT_NOTE) */}
        <div className="rounded-xl border border-line bg-surface p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink-2 flex items-center gap-1.5">
              <Pill className="w-3.5 h-3.5 text-accent-ink" />
              {entryType === 'PRESCRIPTION_DOSES'
                ? 'Medical Doses & Prescription Schedule'
                : 'Medical Doses Checked / Administered During Visit (Optional)'}
            </span>
            <div className="flex flex-wrap gap-1">
              {QUICK_MED_PRESETS.map((preset) => (
                <button
                  key={preset.medicineName}
                  type="button"
                  onClick={() => setMedications((prev) => [...prev, preset])}
                  className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-well hover:bg-accent-soft text-accent-ink border border-line"
                >
                  + {preset.medicineName}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Medicine / IV Fluid Name"
              value={draftMed.medicineName}
              onChange={(e) => setDraftMed((p) => ({ ...p, medicineName: e.target.value }))}
              className="sm:col-span-4 rounded-lg border border-line bg-well px-2.5 py-1.5 text-xs text-ink-2"
            />
            <input
              type="text"
              placeholder="Dose (e.g. 500mg / 1 Vial)"
              value={draftMed.dose}
              onChange={(e) => setDraftMed((p) => ({ ...p, dose: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-line bg-well px-2.5 py-1.5 text-xs text-ink-2"
            />
            <input
              type="text"
              placeholder="Freq / Time (e.g. BD 10AM)"
              value={draftMed.frequency}
              onChange={(e) => setDraftMed((p) => ({ ...p, frequency: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-line bg-well px-2.5 py-1.5 text-xs text-ink-2"
            />
            <input
              type="text"
              placeholder="Instructions (IV / Post-meal)"
              value={draftMed.instructions}
              onChange={(e) => setDraftMed((p) => ({ ...p, instructions: e.target.value }))}
              className="sm:col-span-3 rounded-lg border border-line bg-well px-2.5 py-1.5 text-xs text-ink-2"
            />
            <button
              type="button"
              onClick={handleAddMedicationRow}
              className="sm:col-span-1 rounded-lg bg-accent hover:bg-accent text-on-accent font-bold px-2.5 py-1.5 text-xs flex items-center justify-center"
              title="Add Dose"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {medications.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {medications.map((m, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-well px-2.5 py-1.5 text-xs border border-line"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink-2">{m.medicineName}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#B7DAD7]/40 text-accent-ink font-semibold text-[10px]">
                      {m.dose}
                    </span>
                    <span className="text-accent-ink">{m.frequency}</span>
                    {m.instructions && (
                      <span className="text-[11px] text-accent-ink italic">({m.instructions})</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMedication(idx)}
                    className="text-crit-ink hover:text-crit-ink p-0.5"
                    title="Remove dose"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Text Notes */}
        <div>
          <label className="block text-[11px] font-semibold text-accent-ink mb-1">
            {entryType === 'PRESCRIPTION_DOSES'
              ? 'Prescription & Patient Review Instructions (Text)'
              : 'Patient Visit Observation & Care Notes (Text)'}
          </label>
          <textarea
            rows={3}
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder={
              entryType === 'PRESCRIPTION_DOSES'
                ? 'Write dosing review notes, drug allergy precautions, or instructions for patient review...'
                : 'Record bedside visit findings, patient response, symptoms, wound/IV site status, or care handover notes...'
            }
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink-2 focus:border-accent focus:outline-none"
          />
        </div>

        {/* Document & Image Upload Controls */}
        <div className="rounded-xl border border-dashed border-accent bg-surface p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-ink-2 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-accent-ink" />
                Attach Prescription / Medical Dose / Visit Files (Doc & Image)
              </p>
              <p className="text-[10px] text-accent-ink">
                Supports PDF, Word (.doc/.docx), Excel/CSV, TXT documents & JPG/PNG/WEBP images (up to 15 MB each)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={docInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.txt,.rtf,.csv,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files, 'DOCUMENT');
                  e.target.value = '';
                }}
              />
              <input
                ref={imageInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files, 'IMAGE');
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files, 'IMAGE');
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-accent bg-well hover:bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-ink"
              >
                <FileText className="w-3.5 h-3.5" /> Add Document (PDF/Doc)
              </button>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-info/35 bg-info-soft hover:bg-info-soft px-3 py-1.5 text-xs font-semibold text-info-ink"
              >
                <ImageIcon className="w-3.5 h-3.5" /> Add Image
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-warn/35 bg-warn-soft hover:bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn-ink"
              >
                <Camera className="w-3.5 h-3.5" /> Capture Photo
              </button>
            </div>
          </div>

          {queuedAttachments.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {queuedAttachments.map((att) => (
                <div
                  key={att.tempId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-well p-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {att.fileKind === 'IMAGE' ? (
                      <img
                        src={att.dataUrl}
                        alt={att.fileName}
                        className="h-10 w-10 rounded-lg object-cover border border-line shrink-0"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-accent text-accent-ink flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink-2 truncate">{att.fileName}</p>
                      <p className="text-[10px] text-accent-ink">
                        {att.fileKind} • {formatFileSize(att.fileSize)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQueuedAttachment(att.tempId)}
                    className="p-1 rounded-lg text-crit-ink hover:bg-crit-soft"
                    title="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-accent-ink cursor-pointer">
            <input
              type="checkbox"
              checked={forPatientReview}
              onChange={(e) => setForPatientReview(e.target.checked)}
              className="rounded border-line-2 text-accent-ink focus:ring-accent"
            />
            <CheckCircle2 className="w-3.5 h-3.5 text-ok-ink" />
            Include in Patient Review & Treatment Chart
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent hover:bg-accent disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-xs transition-all"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {submitting
              ? 'Saving to Patient Chart...'
              : entryType === 'PRESCRIPTION_DOSES'
              ? 'Save Prescription & Doses'
              : 'Save Visit Note & Files'}
          </button>
        </div>
      </form>

      {/* Clinical Timeline / History */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-accent-ink">
            Patient Review Timeline, Prescriptions & Visit Notes ({filteredReviews.length})
          </h4>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: 'All Entries' },
              { id: 'PRESCRIPTION_DOSES', label: 'Prescriptions & Doses' },
              { id: 'VISIT_NOTE', label: 'Visit Notes' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  filterType === f.id
                    ? 'bg-accent text-[#FFFFFF] border-accent'
                    : 'bg-surface text-ink-2 border-line hover:bg-well'
                }`}
              >
                {f.label}
              </button>
            ))}
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-accent-ink"
            >
              <option value="ALL">All Clinicians</option>
              <option value="DOCTOR">Doctors Only</option>
              <option value="NURSE">Nurses / ICU Only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-line bg-surface p-6 text-center text-xs text-accent-ink">
            Loading clinical visit notes & prescriptions...
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-6 text-center text-xs text-accent-ink">
            No prescriptions, doses, or visit notes match this filter yet. Use the form above to add a document, image, or text note.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReviews.map((rev) => {
              const isRx = rev.entryType === 'PRESCRIPTION_DOSES';
              const isDocRole = String(rev.authorRole || '').toLowerCase().includes('doctor');
              const images = (rev.attachments || []).filter((a) => a.fileKind === 'IMAGE');
              const docs = (rev.attachments || []).filter((a) => a.fileKind !== 'IMAGE');

              return (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(33,43,48,0.03)] space-y-3"
                >
                  {/* Entry Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-2.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isRx
                              ? 'bg-ok-soft text-ok-ink border border-ok/35'
                              : 'bg-info-soft text-info-ink border border-info/35'
                          }`}
                        >
                          {isRx ? <Pill className="w-3 h-3" /> : <ClipboardCheck className="w-3 h-3" />}
                          {isRx ? 'Prescription & Doses' : 'Patient Visit Note'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDocRole
                              ? 'bg-accent text-accent-ink'
                              : 'bg-warn-soft text-warn-ink'
                          }`}
                        >
                          <UserCheck className="w-3 h-3" /> {rev.authorName} ({rev.authorRole})
                        </span>
                        {rev.forPatientReview && (
                          <span className="rounded-full bg-[#B7DAD7]/35 px-2 py-0.5 text-[10px] font-semibold text-accent-ink">
                            Patient Review Active
                          </span>
                        )}
                      </div>
                      <h5 className="text-sm font-bold text-ink-2">{rev.title}</h5>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-accent-ink">
                      <div className="text-right">
                        <div className="font-mono">{formatIstTime(rev.createdAt)}</div>
                        {rev.wardBed && <div className="text-[10px] font-semibold text-accent-ink">{rev.wardBed}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        className="p-1.5 rounded-lg text-ink-3 hover:text-crit-ink hover:bg-crit-soft"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Vitals */}
                  {rev.vitals && (
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {rev.vitals.bp && <span className="px-2 py-0.5 rounded-lg bg-well font-semibold">BP: {rev.vitals.bp}</span>}
                      {rev.vitals.pulse && <span className="px-2 py-0.5 rounded-lg bg-well font-semibold">Pulse: {rev.vitals.pulse}</span>}
                      {rev.vitals.spo2 && <span className="px-2 py-0.5 rounded-lg bg-ok-soft text-ok-ink font-semibold">SpO2: {rev.vitals.spo2}</span>}
                      {rev.vitals.temp && <span className="px-2 py-0.5 rounded-lg bg-well font-semibold">Temp: {rev.vitals.temp}</span>}
                    </div>
                  )}

                  {/* Medical Doses List */}
                  {rev.medications && rev.medications.length > 0 && (
                    <div className="rounded-xl border border-line bg-well p-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-accent-ink mb-1.5">
                        Prescribed / Administered Medical Doses
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="text-[10px] text-accent-ink border-b border-line">
                              <th className="pb-1 pr-2">Medicine</th>
                              <th className="pb-1 pr-2">Dose</th>
                              <th className="pb-1 pr-2">Frequency / Timing</th>
                              <th className="pb-1">Instructions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {rev.medications.map((m, i) => (
                              <tr key={i}>
                                <td className="py-1 pr-2 font-semibold text-ink-2">{m.medicineName}</td>
                                <td className="py-1 pr-2 font-mono text-accent-ink">{m.dose}</td>
                                <td className="py-1 pr-2 text-accent-ink">{m.frequency}</td>
                                <td className="py-1 text-accent-ink">{m.instructions || m.duration || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Visit / Review Notes Text */}
                  {rev.notesText && (
                    <div className="rounded-xl bg-well border border-line p-3 text-xs text-ink-2 whitespace-pre-wrap leading-relaxed">
                      {rev.notesText}
                    </div>
                  )}

                  {/* Image Attachments */}
                  {images.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-accent-ink">
                        Attached Images ({images.length})
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {images.map((img) => {
                          const srcUrl = resolveAttachmentUrl(img.contentUrl);
                          return (
                            <div
                              key={img.id}
                              className="group relative rounded-xl border border-line overflow-hidden bg-well w-36"
                            >
                              <button
                                type="button"
                                onClick={() => setPreviewAttachment(img)}
                                className="block w-full text-left"
                              >
                                <img
                                  src={srcUrl}
                                  alt={img.fileName}
                                  className="h-24 w-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <div className="p-1.5 text-[10px] font-medium text-ink-2 truncate">
                                  {img.fileName}
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Document Attachments */}
                  {docs.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-accent-ink">
                        Attached Documents ({docs.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {docs.map((doc) => {
                          const contentUrl = resolveAttachmentUrl(doc.contentUrl);
                          const downloadUrl = resolveAttachmentUrl(doc.downloadUrl);
                          return (
                            <div
                              key={doc.id}
                              className="flex items-center gap-2.5 rounded-xl border border-line bg-well px-3 py-2 text-xs"
                            >
                              <FileText className="w-4 h-4 text-accent-ink shrink-0" />
                              <div className="min-w-0 max-w-[180px]">
                                <p className="font-semibold text-ink-2 truncate">{doc.fileName}</p>
                                <p className="text-[10px] text-accent-ink">{formatFileSize(doc.fileSize)}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setPreviewAttachment(doc)}
                                className="p-1 rounded-lg bg-surface border border-line text-accent-ink hover:bg-accent-soft"
                                title="Preview Document"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={downloadUrl}
                                download={doc.fileName}
                                className="p-1 rounded-lg bg-surface border border-line text-info-ink hover:bg-info-soft"
                                title="Download Document"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Attachment Preview Lightbox Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-4xl rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
              <div className="min-w-0">
                <h5 className="text-sm font-bold text-ink-2 truncate">{previewAttachment.fileName}</h5>
                <p className="text-[11px] text-accent-ink">
                  {previewAttachment.mimeType} • {formatFileSize(previewAttachment.fileSize)} • Uploaded by {previewAttachment.uploadedBy}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={resolveAttachmentUrl(previewAttachment.downloadUrl)}
                  download={previewAttachment.fileName}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-on-accent hover:bg-accent"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="p-1.5 rounded-lg text-ink-2 hover:bg-well-2"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-well p-4 flex items-center justify-center min-h-[380px]">
              {previewAttachment.fileKind === 'IMAGE' ? (
                <img
                  src={resolveAttachmentUrl(previewAttachment.contentUrl)}
                  alt={previewAttachment.fileName}
                  className="max-h-[72vh] max-w-full rounded-xl shadow-md object-contain"
                />
              ) : previewAttachment.mimeType === 'application/pdf' || previewAttachment.mimeType?.startsWith('text/') ? (
                <iframe
                  src={resolveAttachmentUrl(previewAttachment.contentUrl)}
                  title={previewAttachment.fileName}
                  className="w-full h-[70vh] rounded-xl bg-surface border border-line"
                />
              ) : (
                <div className="text-center space-y-3 p-8">
                  <FileText className="w-12 h-12 mx-auto text-accent-ink" />
                  <p className="text-sm font-semibold text-ink-2">
                    Document ready: {previewAttachment.fileName}
                  </p>
                  <p className="text-xs text-accent-ink">
                    Browser inline preview is limited for this document format. Download or open it in a new tab.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <a
                      href={resolveAttachmentUrl(previewAttachment.contentUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-accent-ink"
                    >
                      Open in New Tab
                    </a>
                    <a
                      href={resolveAttachmentUrl(previewAttachment.downloadUrl)}
                      download={previewAttachment.fileName}
                      className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent"
                    >
                      Download File
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
