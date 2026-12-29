import { useState } from 'react';
import { Activity, Droplets, HeartPulse, Search, Stethoscope, Thermometer, UserCheck, Wind } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { PATIENTS } from '../../data/clinicalData';
import { Avatar, Card, EmptyState, Modal, Pill, StatStrip, TabPanel, Tabs, toneFor } from '../ui';
import DashboardHero, { SHIFT } from './DashboardHero';
import { cn } from '@/utils';

const VITALS = [['bp', 'Blood pressure', Activity], ['pulse', 'Pulse', HeartPulse], ['spo2', 'SpO₂', Droplets], ['temp', 'Temperature', Thermometer], ['resp', 'Breathing', Wind]];

export function PatientChart({ patient, onClose, onNote }) {
  const [day, setDay] = useState(0);
  const [note, setNote] = useState('');
  const history = patient.dayWiseHistory || [];
  const entry = history[day];

  const sign = (e) => { e.preventDefault(); if (!note.trim()) return; onNote(note.trim()); setNote(''); };

  return (
    <Modal onClose={onClose} size="lg" title={patient.name} description={`${patient.age} years, ${patient.gender}. ${patient.ward}, ${patient.room}, ${patient.bed}. ${patient.id}`}
      footer={onNote && (
        <form onSubmit={sign} className="flex w-full flex-col gap-2 sm:flex-row">
          <input value={note} onChange={(e) => setNote(e.target.value)} aria-label="Consultant review note" placeholder="Add a review note" className="input-field flex-1" />
          <button type="submit" disabled={!note.trim()} className="btn-primary">Sign and save</button>
        </form>
      )}>
      <div className="space-y-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-72"><p className="text-xl font-semibold">{patient.diagnosis}</p><p className="mt-1 text-ink-2">{patient.treatmentPlan}</p></div>
          <Pill tone={toneFor(patient.condition)} dot className="text-sm">{patient.condition}</Pill>
        </div>
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl bg-well sm:grid-cols-5">
          {VITALS.map(([key, label, Icon]) => (
            <div key={key} className="px-4 py-3.5"><dt className="flex items-center gap-1.5 text-xs text-ink-2"><Icon className="h-3.5 w-3.5" aria-hidden />{label}</dt><dd className="mt-1 font-semibold tabular-nums">{patient.vitals[key]}</dd></div>
          ))}
        </dl>
        <div className="grid gap-7 md:grid-cols-2">
          <section><h3 className="font-semibold">Medication</h3>
            <ul className="mt-1 divide-y divide-line">{patient.medications.map((m) => <li key={m.name} className="flex items-center justify-between gap-3 py-2.5"><span><span className="block text-sm font-medium">{m.name}</span><span className="text-xs text-ink-2">{m.dose}, {m.time}</span></span><Pill>{m.status}</Pill></li>)}</ul>
          </section>
          <section><h3 className="font-semibold">Investigations</h3>
            <ul className="mt-3 flex flex-wrap gap-2">{patient.investigations.map((i) => <li key={i} className="rounded-full bg-well-2 px-3 py-1 text-sm">{i}</li>)}</ul>
            <h3 className="mt-6 font-semibold">Clinical notes</h3><p className="mt-1 text-sm text-ink-2">{patient.clinicalNotes}</p>
          </section>
        </div>
        <section>
          <h3 className="mb-3 font-semibold">Day by day</h3>
          {entry ? (
            <>
              <Tabs id="days" label="Day of stay" tabs={history.map((h, i) => ({ id: String(i), label: h.day.replace(/ \(.*/, '') }))} value={String(day)} onChange={(v) => setDay(Number(v))} />
              <TabPanel id="days" value={String(day)} className="mt-5 grid gap-7 md:grid-cols-2">
                <dl className="space-y-4 text-sm">
                  {[['Date and location', `${entry.day.match(/\((.*)\)/)?.[1]}, ${entry.location}`], ['Diagnosis', entry.diagnosis], ['Medication', entry.medication], ['Investigations', entry.investigation], ['Doctor’s notes', entry.doctorNotes]].map(([k, v]) => <div key={k}><dt className="text-ink-2">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
                </dl>
                <ol className="relative space-y-4 text-sm before:absolute before:bottom-2 before:left-[3.7rem] before:top-2 before:w-px before:bg-line-2">
                  {entry.timeline.map((t) => <li key={t.time + t.event} className="relative flex gap-6"><span className="w-11 shrink-0 text-right font-semibold tabular-nums">{t.time}</span><span className="absolute left-[3.45rem] top-1.5 h-2 w-2 rounded-full bg-accent ring-4 ring-raised" aria-hidden /><span>{t.event}</span></li>)}
                </ol>
              </TabPanel>
            </>
          ) : <p className="rounded-2xl bg-well p-4 text-sm text-ink-2">The first day’s progress note has not been written yet.</p>}
        </section>
      </div>
    </Modal>
  );
}

export function PatientList({ patients, onOpen }) {
  if (!patients.length) return <EmptyState icon={Stethoscope} title="No patients match">Patients appear here once they are assigned to you.</EmptyState>;
  return (
    <ul className="divide-y divide-line">
      {patients.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onOpen(p)} className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-well sm:px-6">
            <Avatar name={p.name} tone={toneFor(p.condition)} />
            <span className="min-w-0 flex-1 basis-52"><span className="block font-semibold">{p.name}</span><span className="block text-sm text-ink-2">{p.diagnosis}</span></span>
            <span className="w-36 text-sm"><span className="block font-medium">{p.ward}, {p.bed}</span><span className="block text-ink-2">{p.age} yrs, {p.gender}</span></span>
            <span className="hidden w-40 text-sm tabular-nums md:block"><span className="block">BP {p.vitals.bp}</span><span className="block text-ink-2">SpO₂ {p.vitals.spo2}</span></span>
            <Pill tone={toneFor(p.condition)} dot className="min-w-28 justify-center">{p.condition}</Pill>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function DoctorDashboard() {
  const { user, canAccessPatient } = useAuth();
  const [tab, setTab] = useState('clinical');
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const mine = PATIENTS.filter(canAccessPatient);
  const shown = mine.filter((p) => `${p.name} ${p.id} ${p.ward} ${p.diagnosis}`.toLowerCase().includes(query.toLowerCase()));
  const urgent = mine.find((p) => toneFor(p.condition) === 'crit');

  return (
    <div className="space-y-5">
      <DashboardHero title={user?.dept} detail={`NABH Clinical Privilege Level 3, ${user?.empId}`} shift={SHIFT.G}
        stats={[
          { label: 'Assigned inpatients', value: 18, note: 'Ward B, ICU & OPD' },
          { label: 'Today’s consultations', value: 7, note: '4 completed, 3 queued' },
          { label: 'Pending reviews', value: 4, note: 'STAT lab reports ready', tone: 'warn' },
          { label: 'On call', value: '24/7', note: 'Emergency cover, 09–05 PM shift' },
        ]} />

      {urgent && (
        <button type="button" onClick={() => setSelected(urgent)} className="surface surface-link flex w-full flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-left sm:px-6">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-crit-soft text-crit-ink"><HeartPulse className="h-5 w-5" aria-hidden /></span>
          <span className="min-w-0 flex-1 basis-60"><span className="block font-semibold">{urgent.name} is critical</span><span className="block text-sm text-ink-2">{urgent.diagnosis}. {urgent.ward}, {urgent.bed}.</span></span>
          <span className="text-sm font-semibold text-accent-ink">Open chart</span>
        </button>
      )}

      <Tabs value={tab} onChange={setTab} label="Doctor workspace" tabs={[{ id: 'clinical', label: 'My patients', icon: Stethoscope, count: mine.length }, { id: 'hr', label: 'My work details', icon: UserCheck }]} />
      <TabPanel value={tab}>
        {tab === 'clinical' ? (
          <Card title="Patients assigned to you" description="Open a patient for day-wise history, medication, investigations and timeline." flush
            action={<div className="relative w-full sm:w-60"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden /><input type="search" aria-label="Find a patient" placeholder="Find a patient" value={query} onChange={(e) => setQuery(e.target.value)} className="input-field pl-10" /></div>}>
            <PatientList patients={shown} onOpen={setSelected} />
          </Card>
        ) : (
          <StatStrip items={[
            { label: 'My attendance', value: '26 days', note: '100% biometric punch compliance', tone: 'ok' },
            { label: 'My leave balance', value: '14 days', note: 'CL 6, SL 8, conference leave 4' },
            { label: 'Monthly compensation', value: '₹2,85,000', note: 'Paid on the 1st of the month' },
          ]} />
        )}
      </TabPanel>
      {selected && <PatientChart patient={selected} onClose={() => setSelected(null)} onNote={() => toast.success(`Note signed and added to ${selected.id}.`)} />}
    </div>
  );
}
