import { useState } from 'react';
import { Check, Megaphone, ShieldCheck, UserPlus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { LAB_SAMPLES, OPD_QUEUE, OT_PROCEDURES, PHYSIO_SESSIONS } from '../../data/clinicalData';
import { Avatar, Card, DataTable, Field, Modal, Pill } from '../ui';
import DashboardHero, { SHIFT, WorkRow } from './DashboardHero';
import { cn } from '@/utils';

export function OpdStaffDashboard() {
  const { user } = useAuth();
  const [queue, setQueue] = useState(OPD_QUEUE);
  const [room, setRoom] = useState('All');
  const rooms = ['All', ...new Set(OPD_QUEUE.map((q) => q.room))];
  const shown = queue.filter((q) => room === 'All' || q.room === room);
  const next = queue.find((q) => q.status !== 'In Consultation');

  const call = (entry) => {
    setQueue((prev) => prev.map((q) => (q.token === entry.token ? { ...q, status: 'In Consultation' } : q)));
    toast.success(`Token ${entry.token} called to ${entry.room}.`);
  };

  return (
    <div className="space-y-5">
      <DashboardHero title="Outpatient Department" detail={`${user?.title}, ground floor OPD wing. 3 consultants active.`} shift={SHIFT.A}
        stats={[
          { label: 'Registered today', value: 74, unit: 'patients' },
          { label: 'In consultation', value: 3, unit: 'rooms', tone: 'info' },
          { label: 'Waiting', value: 14, unit: 'people', tone: 'warn' },
          { label: 'Average wait', value: 18, unit: 'minutes' },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_1fr]">
        <section className="surface p-6 text-center lg:order-none">
          <h2 className="font-semibold">Next to be seen</h2>
          {next ? (
            <>
              <p className="mt-4 font-mono text-7xl font-semibold tracking-tight text-accent-ink">{next.token}</p>
              <p className="mt-3 text-lg font-semibold">{next.patient}</p>
              <p className="text-ink-2">{next.doctor}, {next.room}</p>
              <button type="button" onClick={() => call(next)} className="btn-primary mt-6 min-h-13 w-full text-base"><Megaphone className="h-5 w-5" aria-hidden />Call {next.token}</button>
            </>
          ) : <p className="py-10 text-ink-2">Everyone in the queue has been called.</p>}
        </section>
        <Card title="Queue" flush action={<select aria-label="Filter by room" value={room} onChange={(e) => setRoom(e.target.value)} className="input-field w-auto">{rooms.map((r) => <option key={r} value={r}>{r === 'All' ? 'All rooms' : r}</option>)}</select>}>
          <DataTable caption="Outpatient queue" rows={shown} rowKey={(q) => q.token} columns={[
            { key: 'token', label: 'Token', render: (q) => <span className="whitespace-nowrap font-mono font-semibold">{q.token}</span> },
            { key: 'patient', label: 'Patient', render: (q) => <><span className="block whitespace-nowrap font-semibold">{q.patient}</span><span className="text-xs text-ink-2">{q.age} yrs</span></> },
            { key: 'doctor', label: 'Doctor', render: (q) => <><span className="block whitespace-nowrap">{q.doctor}</span><span className="text-xs text-ink-2">{q.room}</span></> },
            { key: 'time', label: 'Registered', className: 'whitespace-nowrap' }, { key: 'fee', label: 'Fee', className: 'whitespace-nowrap' },
            { key: 'status', label: 'Status', render: (q) => <Pill dot>{q.status}</Pill> },
            { key: 'action', label: <span className="sr-only">Action</span>, render: (q) => (q.status === 'In Consultation' ? null : <button type="button" onClick={() => call(q)} aria-label={`Call ${q.token}`} className="btn-secondary btn-sm">Call</button>) },
          ]} />
        </Card>
      </div>
    </div>
  );
}

export function LabStaffDashboard() {
  const { user } = useAuth();
  const [samples, setSamples] = useState(LAB_SAMPLES);
  const complete = (id) => {
    setSamples((prev) => prev.map((s) => (s.id === id ? { ...s, status: 'Completed', turnaround: 'Ready' } : s)));
    toast.success(`Result for ${id} uploaded.`);
  };
  const ordered = [...samples].sort((a, b) => (a.status === 'Completed') - (b.status === 'Completed') || /STAT/.test(b.turnaround) - /STAT/.test(a.turnaround));

  return (
    <div className="space-y-5">
      <DashboardHero title="Diagnostic Laboratory" detail={`${user?.title}, NABL Certified. 28 tests today.`} shift={SHIFT.A}
        stats={[
          { label: 'Samples received', value: 28 },
          { label: 'In progress', value: 6, tone: 'info' },
          { label: 'STAT cardiac markers', value: 2, note: 'Critical', tone: 'crit' },
          { label: 'Verified', value: 20, note: 'Ready to send', tone: 'ok' },
        ]} />
      <Card title="Samples" description="Urgent samples first" flush>
        <ul className="divide-y divide-line">
          {ordered.map((s) => {
            const stat = /STAT/.test(s.turnaround);
            return (
              <WorkRow key={s.id} title={s.test} detail={`${s.patientName}, ${s.dept}`} meta={`${s.id}, requested by ${s.doctor}, ${s.sampleTime}`}
                trailing={(
                  <>
                    <span className="text-sm tabular-nums text-ink-2">{stat ? '30 mins' : s.turnaround}</span>
                    {stat && <Pill tone="crit">STAT</Pill>}<Pill dot>{s.status}</Pill>
                    {s.status !== 'Completed'
                      ? <button type="button" onClick={() => complete(s.id)} className={cn('min-w-32', stat ? 'btn-primary' : 'btn-secondary')}>Enter result</button>
                      : <span className="flex min-w-32 items-center justify-center gap-1.5 text-sm font-semibold text-ok-ink"><Check className="h-4 w-4" aria-hidden />Signed off</span>}
                  </>
                )} />
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

export function OtStaffDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-5">
      <DashboardHero title="Operation Theatre Complex" detail={`${user?.title}. 2 modular operating suites, 3 surgeries scheduled.`} shift={SHIFT.G}
        stats={[
          { label: 'Procedures today', value: 3, unit: 'cases' },
          { label: 'OT-1', value: 'Sterile', note: 'Post-op, ready', tone: 'ok' },
          { label: 'OT-2', value: 'In prep', note: 'Patient being prepared', tone: 'warn' },
          { label: 'Autoclave', value: '134°C', note: 'Certified', tone: 'info' },
        ]} />
      <Card title="Today’s theatre list" flush>
        <ol className="divide-y divide-line">
          {OT_PROCEDURES.map((p) => (
            <li key={p.id} className="grid gap-x-8 gap-y-3 px-5 py-6 sm:px-6 md:grid-cols-[11rem_1fr_auto]">
              <div><p className="text-xl font-semibold tabular-nums">{p.time.split(' – ')[0]}</p><p className="text-sm text-ink-2">until {p.time.split(' – ')[1]}</p><p className="mt-1 text-sm font-medium">{p.room}</p></div>
              <div><h3 className="text-lg font-semibold">{p.procedure}</h3>
                <dl className="mt-2 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">{[['Patient', p.patientName], ['Surgeon', p.surgeon], ['Anaesthesia', p.anesthesiologist], ['Team', p.team]].map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-ink-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
              </div>
              <div className="flex items-start gap-3 md:flex-col md:items-end"><Pill dot>{p.status}</Pill><span className="text-xs text-ink-2">{p.id}</span></div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

export function PhysioStaffDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-5">
      <DashboardHero title="Physiotherapy and Rehab" detail={`${user?.title}, inpatient and outpatient`} shift={SHIFT.G}
        stats={[{ label: 'Sessions today', value: 3 }, { label: 'Bedside visits', value: 1, note: 'Ward B patient', tone: 'ok' }, { label: 'Rehab clinic', value: 2, unit: 'patients', tone: 'info' }]} />
      <Card title="Sessions" flush>
        <ul className="divide-y divide-line">
          {PHYSIO_SESSIONS.map((s) => {
            const [, n, total] = s.sessionNum.match(/(\d+) of (\d+)/);
            return (
              <WorkRow key={s.id} lead={<span className="w-24 text-lg font-semibold tabular-nums">{s.time}</span>} title={`${s.patient}, ${s.age}`} detail={s.plan} meta={s.id}
                trailing={(
                  <>
                    <span className="flex items-center gap-1" role="img" aria-label={s.sessionNum}>{Array.from({ length: Number(total) }, (_, i) => <span key={i} className={cn('h-5 w-1.5 rounded-full', i < n ? 'bg-accent' : 'bg-well-2')} />)}</span>
                    <span className="w-28 text-sm text-ink-2">{s.sessionNum}</span><Pill dot>{s.status}</Pill>
                  </>
                )} />
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

const DOCTORS = [
  { doctor: 'Dr. Ravi Shankar', dept: 'Cardiology', room: 'Room 102', status: 'Available', tone: 'ok' },
  { doctor: 'Dr. Anand Sharma', dept: 'General Surgery', room: 'Room 103 / OT', status: 'In OT 1', tone: 'warn' },
  { doctor: 'Dr. Srinivas Rao', dept: 'General Medicine', room: 'Room 104', status: 'Available', tone: 'ok' },
  { doctor: 'Dr. Ramesh Babu', dept: 'Critical Care / ICU', room: 'ICU Block', status: 'In Round', tone: 'info' },
  { doctor: 'Dr. Sarala Devi', dept: 'Obstetrics & Gynae', room: 'Room 201', status: 'Available', tone: 'ok' },
  { doctor: 'Mr. Ravi Teja', dept: 'Physiotherapy', room: 'Physio Bay 1', status: 'Available', tone: 'ok' },
];

export function ReceptionDashboard() {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState(6);
  const [issued, setIssued] = useState([]);

  const register = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const code = `T-${String(token).padStart(2, '0')}`;
    setIssued((prev) => [{ code, name: data.get('name'), doctor: data.get('doctor') }, ...prev]);
    setToken((t) => t + 1);
    setOpen(false);
    toast.success(`${data.get('name')} is registered. Token ${code}.`);
  };

  return (
    <div className="space-y-5">
      <DashboardHero title="Front desk" detail="Main lobby" shift={SHIFT.G}
        action={<button type="button" onClick={() => setOpen(true)} className="btn-primary min-h-13 px-6 text-base"><UserPlus className="h-5 w-5" aria-hidden />Register a patient</button>}
        stats={[
          { label: 'Checked in today', value: 84 + issued.length },
          { label: 'Active tokens', value: 14 + issued.length, tone: 'info' },
          { label: 'Doctors on duty', value: 18, tone: 'ok' },
          { label: 'Beds free', value: 16 },
        ]} />
      {issued.length > 0 && (
        <Card title="Tokens you issued" flush><ul className="divide-y divide-line">{issued.map((t) => <WorkRow key={t.code} lead={<span className="font-mono text-2xl font-semibold text-accent-ink">{t.code}</span>} title={t.name} detail={t.doctor} trailing={<Pill tone="ok" dot>Registered</Pill>} />)}</ul></Card>
      )}
      <Card title="Doctors today" description="Who is free, and where to send people">
        <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
          {DOCTORS.map((d) => (
            <li key={d.doctor} className="flex items-center gap-4 border-t border-line py-4">
              <Avatar name={d.doctor} tone={d.tone} />
              <span className="min-w-0 flex-1"><span className="block font-semibold">{d.doctor}</span><span className="block text-sm text-ink-2">{d.dept}, {d.room}</span></span>
              <Pill tone={d.tone} dot>{d.status}</Pill>
            </li>
          ))}
        </ul>
      </Card>
      <p className="flex items-start gap-3 px-2 text-sm text-ink-2"><ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden />The front desk sees registration, appointments and rooms. Diagnoses, medication charts and staff pay stay with the teams that need them, to protect patient confidentiality and NABH compliance.</p>

      <Modal open={open} onClose={() => setOpen(false)} icon={UserPlus} title="Register a patient" description={`Token T-${String(token).padStart(2, '0')} will be issued`}
        footer={<><button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button><button type="submit" form="register" className="btn-primary">Issue token</button></>}>
        <form id="register" key={token} onSubmit={register} className="space-y-4">
          <Field label="Full name"><input name="name" required autoComplete="off" className="input-field" /></Field>
          <Field label="Phone"><input name="phone" type="tel" inputMode="tel" required autoComplete="off" pattern="[0-9+ ]{10,16}" title="A phone number with at least 10 digits" className="input-field" /></Field>
          <Field label="Doctor"><select name="doctor" className="input-field"><option>Dr. Ravi Shankar (Cardiology, Room 102)</option><option>Dr. Srinivas Rao (General Medicine, Room 104)</option><option>Dr. Sarala Devi (Gynaecology, Room 201)</option></select></Field>
        </form>
      </Modal>
    </div>
  );
}
