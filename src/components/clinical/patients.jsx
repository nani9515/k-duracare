import { useCallback, useEffect, useState } from 'react';
import { Activity, ChevronRight, Droplets, FileText, HeartPulse, Pill as PillIcon, Stethoscope, Thermometer, Wind } from 'lucide-react';
import { clinicalReviewApi, getUnifiedClinicalPatients } from '../../services/clinicalReviewApi';
import { Avatar, Card, EmptyState, Modal, Pill, TabPanel, Tabs, toneFor } from '../ui';
import { Pick } from '../ui/extras';
import PatientClinicalReviewModal from './PatientClinicalReviewModal';
import PatientClinicalReviewPanel from './PatientClinicalReviewPanel';

const VITALS = [['bp', 'Blood pressure', Activity], ['pulse', 'Pulse', HeartPulse], ['spo2', 'SpO₂', Droplets], ['temp', 'Temperature', Thermometer], ['resp', 'Breathing', Wind]];
const person = (p) => [p.age && `${p.age} yrs`, p.gender].filter(Boolean).join(', ');
export const bedOf = (p) => p.wardBed || [p.ward, p.bed].filter(Boolean).join(', ');

/** Every patient, how many notes each has, and the note window. */
export function useClinicalPatients() {
  const [patients, setPatients] = useState(getUnifiedClinicalPatients);
  const [counts, setCounts] = useState({});
  const [review, setReview] = useState(null);
  const reload = useCallback(() => {
    setPatients(getUnifiedClinicalPatients());
    clinicalReviewApi.list().then((d) => setCounts(d?.countsByPatient || {})).catch(() => {});
  }, []);
  useEffect(() => {
    reload();
    window.addEventListener('kduracare:billing_data_updated', reload);
    return () => window.removeEventListener('kduracare:billing_data_updated', reload);
  }, [reload]);
  return {
    patients, counts, reload,
    write: (patient, mode) => setReview({ patient, mode }),
    modal: <PatientClinicalReviewModal isOpen={Boolean(review)} onClose={() => setReview(null)} patient={review?.patient} initialMode={review?.mode} onSaved={reload} />,
  };
}

export function PatientChart({ patient, onClose, onSaved }) {
  const [day, setDay] = useState(0);
  const history = patient.dayWiseHistory || [];
  const entry = history[day];
  return (
    <Modal onClose={onClose} size="lg" title={patient.name} description={[person(patient), bedOf(patient), patient.id].filter(Boolean).join('. ')}>
      <div className="space-y-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-72"><p className="text-xl font-semibold">{patient.diagnosis}</p><p className="mt-1 text-ink-2">Under {patient.doctorName}</p></div>
          <Pill tone={toneFor(patient.condition)} dot className="text-sm">{patient.condition}</Pill>
        </div>
        {patient.vitals && (
          <dl className="grid grid-cols-2 overflow-hidden rounded-2xl bg-well sm:grid-cols-5">
            {VITALS.map(([key, label, Icon]) => (
              <div key={key} className="px-4 py-3.5"><dt className="flex items-center gap-1.5 text-xs text-ink-2"><Icon className="h-3.5 w-3.5" aria-hidden />{label}</dt><dd className="mt-1 font-semibold tabular-nums">{patient.vitals[key]}</dd></div>
            ))}
          </dl>
        )}
        {patient.medications?.length > 0 && (
          <section><h3 className="font-semibold">Medication</h3>
            <ul className="mt-1 grid gap-x-8 md:grid-cols-2">{patient.medications.map((m) => <li key={m.name} className="flex items-center justify-between gap-3 border-b border-line py-2.5"><span><span className="block text-sm font-medium">{m.name}</span><span className="text-xs text-ink-2">{m.dose}, {m.time}</span></span><Pill>{m.status}</Pill></li>)}</ul>
          </section>
        )}
        <section>
          <h3 className="mb-3 font-semibold">Day by day</h3>
          {entry ? (
            <>
              <Tabs id="days" label="Day of stay" tabs={history.map((h, i) => ({ id: String(i), label: h.day.replace(/ \(.*/, '') }))} value={String(day)} onChange={(v) => setDay(Number(v))} />
              <TabPanel id="days" value={String(day)} className="mt-5 grid gap-7 md:grid-cols-2">
                <dl className="space-y-4 text-sm">
                  {[['Date and location', [entry.day.match(/\((.*)\)/)?.[1], entry.location].filter(Boolean).join(', ')], ['Diagnosis', entry.diagnosis], ['Medication', entry.medication], ['Investigations', entry.investigation], ['Doctor’s notes', entry.doctorNotes]].map(([k, v]) => <div key={k}><dt className="text-ink-2">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
                </dl>
                <ol className="relative space-y-4 text-sm before:absolute before:bottom-2 before:left-[3.7rem] before:top-2 before:w-px before:bg-line-2">
                  {(entry.timeline || []).map((t) => <li key={t.time + t.event} className="relative flex gap-6"><span className="w-11 shrink-0 text-right font-semibold tabular-nums">{t.time}</span><span className="absolute left-[3.45rem] top-1.5 h-2 w-2 rounded-full bg-accent ring-4 ring-raised" aria-hidden /><span>{t.event}</span></li>)}
                </ol>
              </TabPanel>
            </>
          ) : <p className="rounded-2xl bg-well p-4 text-sm text-ink-2">The first day’s progress note has not been written yet.</p>}
        </section>
        <section className="border-t border-line pt-5"><PatientClinicalReviewPanel patient={patient} initialMode="VISIT_NOTE" compact onSaved={onSaved} /></section>
      </div>
    </Modal>
  );
}

export function PatientList({ patients, counts, onOpen, onWrite }) {
  if (!patients.length) return <EmptyState icon={Stethoscope} title="No patients match">Patients appear here once they are assigned.</EmptyState>;
  return (
    <ul className="divide-y divide-line">
      {patients.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-well sm:px-6">
          <button type="button" onClick={() => onOpen(p)} aria-label={`Open ${p.name}’s chart`} className="group flex min-w-0 flex-1 basis-96 flex-wrap items-center gap-x-5 gap-y-2 text-left">
            <Avatar name={p.name} tone={toneFor(p.condition)} />
            <span className="min-w-0 flex-1 basis-48">
              <span className="flex items-center gap-1 font-semibold">{p.name}<ChevronRight className="h-4 w-4 text-ink-3 transition-transform group-hover:translate-x-1" aria-hidden /></span>
              <span className="block text-sm text-ink-2">{p.diagnosis}</span>
              <span className="block text-xs text-ink-2">{[p.id, person(p), p.doctorName].filter(Boolean).join(', ')}</span>
            </span>
            <span className="w-40 text-sm"><span className="block font-medium">{bedOf(p)}</span><span className="block tabular-nums text-ink-2">{p.vitals ? `SpO₂ ${p.vitals.spo2}, BP ${p.vitals.bp}` : 'No vitals yet'}</span>{p.medications?.[0] && <span className="block text-xs text-ink-2">Next dose {p.medications.find((m) => m.status !== 'Completed')?.time || 'done today'}</span>}</span>
          </button>
          <Pill tone={toneFor(p.condition)} dot>{p.condition}</Pill>
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onWrite(p, 'PRESCRIPTION_DOSES')} className="btn-secondary btn-sm"><PillIcon className="h-4 w-4" aria-hidden />Rx and doses</button>
            <button type="button" onClick={() => onWrite(p, 'VISIT_NOTE')} className="btn-secondary btn-sm"><FileText className="h-4 w-4" aria-hidden />Visit note{counts[p.id]?.total > 0 && <span className="rounded-full bg-ok-soft px-1.5 text-xs text-ok-ink">{counts[p.id].total}<span className="sr-only"> saved</span></span>}</button>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function NotesTab({ patients, first, mode, onSaved }) {
  const [id, setId] = useState(first?.id || '');
  const patient = patients.find((p) => p.id === id) || patients[0];
  return (
    <Card title="Visit notes, prescriptions and dose documents" description="Add text, photos or documents. They are saved to the patient’s record."
      action={<Pick label="Patient" value={patient?.id || ''} onChange={setId} options={patients.map((p) => [p.id, `${p.name}, ${bedOf(p)}`])} className="max-w-full" />}>
      {patient && <PatientClinicalReviewPanel key={patient.id} patient={patient} initialMode={mode} onSaved={onSaved} />}
    </Card>
  );
}
