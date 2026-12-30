import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Megaphone, Play, ShieldCheck, Undo2, UserPlus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { LAB_SAMPLES, OPD_QUEUE, OT_PROCEDURES, PHYSIO_SESSIONS } from '../../data/clinicalData';
import { useHospital, useMyAttendance, useWorklist } from '../../data/live';
import { createOpdVisit, registerPatient, setOpdVisitStatus } from '../../services/billingAndClinicalService';
import { isoDay } from '../../utils/time';
import { Card, DataTable, EmptyState, Field, Modal, Pill } from '../ui';
import { Pick } from '../ui/extras';
import DashboardHero, { WorkRow } from './DashboardHero';
import { PunchButton, heroShift } from './EmployeeSelfServiceDashboard';
import { cn } from '@/utils';

/** Today's shift line and check-in button, for every hero. */
export function useDuty() {
  const mine = useMyAttendance();
  return { shift: heroShift(mine.shift), punch: <PunchButton mine={mine} /> };
}

const rowOf = (q) => q.token;
const CALLED = /consult/i;

/** Today's registrations first in the order they came, after the sample morning queue. */
function useQueue() {
  const { visits } = useHospital();
  const [sample, update] = useWorklist('opd', OPD_QUEUE, rowOf);
  const real = visits.filter((v) => v.visitDate === isoDay()).sort((a, b) => a.tokenNumber - b.tokenNumber).map((v) => ({
    token: `R-${String(v.tokenNumber).padStart(2, '0')}`, visitId: v.id, patient: v.patientName, age: v.patientAge, doctor: v.doctorName, room: v.room || 'OPD', time: v.createdAt ? new Date(v.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'Today',
    fee: v.billingStatus === 'Paid' ? `Paid (₹${v.consultationFee})` : `₹${v.consultationFee || 0} due`, status: v.status === 'Consulting' ? 'In Consultation' : v.status,
  }));
  const move = (q, status) => (q.visitId ? setOpdVisitStatus(q.visitId, status === 'In Consultation' ? 'Consulting' : status) : update(q, { status }));
  return [[...sample, ...real], move];
}

export function OpdStaffDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const [queue, move] = useQueue();
  const [room, setRoom] = useState('All');
  const rooms = [['All', 'All rooms'], ...[...new Set(queue.map((q) => q.room))].map((r) => [r, r])];
  const shown = queue.filter((q) => room === 'All' || q.room === room);
  const waiting = shown.filter((q) => !CALLED.test(q.status) && q.status !== 'Completed');
  const next = waiting[0];
  const inside = queue.filter((q) => CALLED.test(q.status));
  const call = (q) => { move(q, 'In Consultation'); toast.success(`${q.token} called to ${q.room}.`); };

  return (
    <div className="space-y-5">
      <DashboardHero title="Outpatient Department" detail={`${user.title}, ground floor OPD wing`} shift={duty.shift} action={<>{duty.punch}<Link to="/opd" className="btn-ghost min-h-13 text-base">Consultations and records</Link></>}
        stats={[
          { label: 'In today’s queue', value: queue.length, unit: 'patients' },
          { label: 'In consultation', value: inside.length, note: `${new Set(inside.map((q) => q.room)).size} rooms busy`, tone: 'info' },
          { label: 'Waiting', value: queue.filter((q) => !CALLED.test(q.status) && q.status !== 'Completed').length, unit: 'people', tone: 'warn' },
          { label: 'Seen', value: queue.filter((q) => q.status === 'Completed').length, unit: 'patients', tone: 'ok' },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_1fr]">
        <section className="surface p-6 text-center">
          <h2 className="font-semibold">Next to be seen</h2>
          {next ? (
            <div key={next.token} className="animate-scale-in">
              <p className="mt-4 text-7xl font-semibold tracking-tight tabular-nums text-accent-ink">{next.token}</p>
              <p className="mt-3 text-lg font-semibold">{next.patient}</p>
              <p className="text-ink-2">{next.doctor}, {next.room}</p>
              <button type="button" onClick={() => call(next)} className="btn-primary mt-6 min-h-13 w-full text-base"><Megaphone className="h-5 w-5" aria-hidden />Call {next.token}</button>
            </div>
          ) : <p className="py-10 text-ink-2">Everyone in the queue has been called.</p>}
        </section>
        <Card title="Queue" description="New registrations at the front desk join here by themselves." flush action={<Pick label="Filter by room" value={room} onChange={setRoom} options={rooms} />}>
          <DataTable caption="Outpatient queue" rows={shown} rowKey={(q) => q.token} columns={[
            { key: 'token', label: 'Token', render: (q) => <span className="whitespace-nowrap font-semibold tabular-nums">{q.token}</span> },
            { key: 'patient', label: 'Patient', render: (q) => <><span className="block whitespace-nowrap font-semibold">{q.patient}</span><span className="text-xs text-ink-2">{q.age ? `${q.age} yrs` : 'Age not given'}</span></> },
            { key: 'doctor', label: 'Doctor', render: (q) => <><span className="block whitespace-nowrap">{q.doctor}</span><span className="text-xs text-ink-2">{q.room}</span></> },
            { key: 'time', label: 'Registered', className: 'whitespace-nowrap' }, { key: 'fee', label: 'Fee', className: 'whitespace-nowrap' },
            { key: 'status', label: 'Status', render: (q) => <Pill dot>{q.status}</Pill> },
            { key: 'action', label: <span className="sr-only">Action</span>, render: (q) => (q.status === 'Completed' ? null : CALLED.test(q.status)
              ? <button type="button" onClick={() => move(q, 'Completed')} aria-label={`${q.token} has been seen`} className="btn-ghost btn-sm"><Check className="h-4 w-4" aria-hidden />Seen</button>
              : <button type="button" onClick={() => call(q)} aria-label={`Call ${q.token}`} className="btn-secondary btn-sm">Call</button>) },
          ]} />
        </Card>
      </div>
    </div>
  );
}

const isStat = (s) => /STAT/.test(s.turnaround);

export function LabStaffDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const [samples, update] = useWorklist('lab', LAB_SAMPLES);
  const [entering, setEntering] = useState(null);
  const done = samples.filter((s) => s.status === 'Completed').length;
  const ordered = [...samples].sort((a, b) => (a.status === 'Completed') - (b.status === 'Completed') || isStat(b) - isStat(a));
  const save = (e) => {
    e.preventDefault();
    update(entering, { status: 'Completed', turnaround: 'Ready', result: new FormData(e.currentTarget).get('result').trim() });
    toast.success(`${entering.id} signed off. ${entering.doctor} can see it now.`);
    setEntering(null);
  };

  return (
    <div className="space-y-5">
      <DashboardHero title="Diagnostic Laboratory" detail={user.title} shift={duty.shift} action={duty.punch}
        stats={[
          { label: 'Samples today', value: samples.length },
          { label: 'Still to do', value: samples.length - done, tone: 'info' },
          { label: 'Urgent', value: samples.filter((s) => isStat(s) && s.status !== 'Completed').length, note: 'STAT, 30 minutes', tone: 'crit' },
          { label: 'Signed off', value: done, note: 'Sent to the doctor', tone: 'ok' },
        ]} />
      <Card title="Samples" description="Urgent samples first" flush>
        <ul className="divide-y divide-line">
          {ordered.map((s) => (
            <WorkRow key={s.id} title={s.test} detail={`${s.patientName}, ${s.dept}`} meta={s.result ? `Result: ${s.result}. Signed off by ${s.doneBy}` : `${s.id}, requested by ${s.doctor}, ${s.sampleTime}`}
              trailing={(
                <>
                  <span className="text-sm tabular-nums text-ink-2">{s.turnaround.replace(' (STAT)', '')}</span>
                  {isStat(s) && <Pill tone="crit">STAT</Pill>}<Pill dot>{s.status}</Pill>
                  {s.status !== 'Completed'
                    ? <button type="button" onClick={() => setEntering(s)} className={cn('min-w-32', isStat(s) ? 'btn-primary' : 'btn-secondary')}>Enter result</button>
                    : <span className="flex min-w-32 items-center justify-center gap-1.5 text-sm font-semibold text-ok-ink"><Check className="h-4 w-4" aria-hidden />Signed off</span>}
                </>
              )} />
          ))}
        </ul>
      </Card>
      <Modal open={Boolean(entering)} onClose={() => setEntering(null)} title={entering?.test || 'Result'} description={entering && `${entering.patientName}, for ${entering.doctor}`}
        footer={<><button type="button" className="btn-secondary" onClick={() => setEntering(null)}>Cancel</button><button type="submit" form="lab-result" className="btn-primary">Sign off</button></>}>
        <form id="lab-result" onSubmit={save}><Field label="Result" required hint="The doctor sees this as soon as you sign off."><textarea name="result" rows={3} required placeholder="For example, Hb 12.4 g/dL, WBC 7,800, ESR 14 mm/hr" className="input-field" /></Field></form>
      </Modal>
    </div>
  );
}

const OT_STEPS = { Scheduled: ['In Prep', 'Start prep'], 'In Prep': ['In Progress', 'Start surgery'], 'In Progress': ['Completed', 'Finish'] };

export function OtStaffDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const [list, update] = useWorklist('ot', OT_PROCEDURES);
  const suite = (n) => {
    const now = list.find((p) => p.room.startsWith(`OT-${n}`) && /Prep|Progress/.test(p.status));
    return now ? { value: now.status === 'In Prep' ? 'In prep' : 'In use', note: now.patientName, tone: 'warn' } : { value: 'Sterile', note: 'Ready for the next case', tone: 'ok' };
  };
  return (
    <div className="space-y-5">
      <DashboardHero title="Operation Theatre Complex" detail={`${user.title}. 2 modular operating suites`} shift={duty.shift} action={duty.punch}
        stats={[
          { label: 'Procedures today', value: list.length, note: `${list.filter((p) => p.status === 'Completed').length} finished` },
          { label: 'OT-1', ...suite(1) }, { label: 'OT-2', ...suite(2) },
          { label: 'Autoclave', value: '134°C', note: 'Certified', tone: 'info' },
        ]} />
      <Card title="Today’s theatre list" flush>
        <ol className="divide-y divide-line">
          {list.map((p) => {
            const step = OT_STEPS[p.status];
            return (
              <li key={p.id} className="grid gap-x-8 gap-y-3 px-5 py-6 sm:px-6 md:grid-cols-[11rem_1fr_auto]">
                <div><p className="text-xl font-semibold tabular-nums">{p.time.split(' – ')[0]}</p><p className="text-sm text-ink-2">until {p.time.split(' – ')[1]}</p><p className="mt-1 text-sm font-medium">{p.room}</p></div>
                <div><h3 className="text-lg font-semibold">{p.procedure}</h3>
                  <dl className="mt-2 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">{[['Patient', p.patientName], ['Surgeon', p.surgeon], ['Anaesthesia', p.anesthesiologist], ['Team', p.team]].map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-ink-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
                </div>
                <div className="flex flex-wrap items-center gap-3 md:flex-col md:items-end"><Pill dot>{p.status}</Pill>{step && <button type="button" onClick={() => update(p, { status: step[0] })} className="btn-secondary btn-sm" aria-label={`${step[1]}, ${p.patientName}`}>{step[1]}</button>}<span className="text-xs text-ink-2">{p.id}</span></div>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}

export function PhysioStaffDashboard() {
  const { user } = useAuth();
  const duty = useDuty();
  const [sessions, update] = useWorklist('physio', PHYSIO_SESSIONS);
  const done = sessions.filter((s) => s.status === 'Completed').length;
  const bedside = PHYSIO_SESSIONS.filter((s) => /Inpatient/.test(s.status)).length;
  return (
    <div className="space-y-5">
      <DashboardHero title="Physiotherapy and Rehab" detail={`${user.title}, inpatient and outpatient`} shift={duty.shift} action={duty.punch}
        stats={[{ label: 'Sessions today', value: sessions.length, note: `${done} done` }, { label: 'Bedside visits', value: bedside, note: 'Ward B', tone: 'ok' }, { label: 'Rehab clinic', value: sessions.length - bedside, unit: 'patients', tone: 'info' }]} />
      <Card title="Sessions" flush>
        <ul className="divide-y divide-line">
          {sessions.map((s) => {
            const [, n, total] = s.sessionNum.match(/(\d+) of (\d+)/);
            const complete = s.status === 'Completed';
            return (
              <WorkRow key={s.id} done={complete} lead={<span className="w-24 text-lg font-semibold tabular-nums">{s.time}</span>} title={`${s.patient}, ${s.age}`} detail={s.plan} meta={s.id}
                trailing={(
                  <>
                    <span className="flex items-center gap-1" role="img" aria-label={s.sessionNum}>{Array.from({ length: Number(total) }, (_, i) => <span key={i} className={cn('h-5 w-1.5 rounded-full transition-colors', i < n - (complete ? 0 : 1) ? 'bg-accent' : i === n - 1 ? 'bg-accent/45' : 'bg-well-2')} />)}</span>
                    <span className="w-28 text-sm text-ink-2">{s.sessionNum}</span><Pill dot>{s.status}</Pill>
                    <button type="button" onClick={() => update(s, { status: complete ? PHYSIO_SESSIONS.find((x) => x.id === s.id).status : 'Completed' })} className={cn('min-w-28', complete ? 'btn-ghost' : 'btn-secondary')}>{complete ? <><Undo2 className="h-4 w-4" aria-hidden />Undo</> : <><Play className="h-4 w-4" aria-hidden />Mark done</>}</button>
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
  { doctor: 'Dr. Ravi Shankar', dept: 'Cardiology', room: 'Room 102', fee: 500 },
  { doctor: 'Dr. Anand Sharma', dept: 'General Surgery', room: 'Room 103', fee: 500 },
  { doctor: 'Dr. Srinivas Rao', dept: 'General Medicine', room: 'Room 104', fee: 400 },
  { doctor: 'Dr. Ramesh Babu', dept: 'Critical Care', room: 'ICU Block', fee: 600 },
  { doctor: 'Dr. Sarala Devi', dept: 'Obstetrics and Gynaecology', room: 'Room 201', fee: 500 },
  { doctor: 'Mr. Ravi Teja', dept: 'Physiotherapy', room: 'Physio Bay 1', fee: 350 },
];

function RegisterModal({ open, onClose }) {
  const { user } = useAuth();
  const submit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (f.phone.replace(/\D/g, '').length < 10) { toast.error('Enter a phone number with at least 10 digits.'); return; }
    const d = DOCTORS[f.doctor];
    try {
      const patient = registerPatient({ name: f.name.trim(), phone: f.phone.trim(), age: Number(f.age), gender: f.gender, city: '', address: '', email: '', bloodGroup: '', category: 'General / Cash', referralSource: 'Walk-in', emergencyContact: { name: '', relation: '', phone: '' }, insuranceInfo: { provider: 'None (Cash)', policyNumber: '', tpaName: '', sumInsured: 0, validTill: '' }, status: 'OPD Registered' }, user.name);
      const visit = createOpdVisit({ patientId: patient.id, patientName: patient.name, patientAge: patient.age, doctorName: d.doctor, department: d.dept, room: d.room, consultationType: 'New Consultation', chiefComplaints: '', vitals: { bp: '', pulse: '', temp: '', spo2: '', weight: '' }, consultationFee: d.fee }, user.name);
      toast.success(`${patient.name} registered. Token R-${String(visit.tokenNumber).padStart(2, '0')}, ${d.room}.`);
      onClose();
    } catch (err) { toast.error(err.message); }
  };
  return (
    <Modal open={open} onClose={onClose} icon={UserPlus} title="Register a patient" description="They join the doctor’s queue straight away."
      footer={<><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" form="register-patient" className="btn-primary">Issue OP token</button></>}>
      <form id="register-patient" onSubmit={submit} className="space-y-4">
        <Field label="Full name" required><input name="name" required autoComplete="off" className="input-field" /></Field>
        <Field label="Phone" required><input name="phone" type="tel" required autoComplete="off" placeholder="98765 43210" className="input-field" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Age" required><input name="age" type="number" min="0" max="120" required className="input-field" /></Field>
          <Field label="Sex"><select name="gender" className="input-field"><option>Female</option><option>Male</option><option>Other</option></select></Field>
        </div>
        <Field label="Doctor"><select name="doctor" className="input-field">{DOCTORS.map((d, i) => <option key={d.doctor} value={i}>{d.doctor}, {d.dept} (₹{d.fee})</option>)}</select></Field>
      </form>
    </Modal>
  );
}

export function ReceptionDashboard() {
  const duty = useDuty();
  const [open, setOpen] = useState(false);
  const [queue] = useQueue();
  const { free, beds, visits } = useHospital();
  const issued = useMemo(() => visits.filter((v) => v.visitDate === isoDay()), [visits]);
  const busy = (d) => queue.find((q) => CALLED.test(q.status) && q.doctor.startsWith(d.doctor));
  const waitingFor = (d) => queue.filter((q) => q.doctor.startsWith(d.doctor) && !CALLED.test(q.status) && q.status !== 'Completed').length;

  return (
    <div className="space-y-5">
      <DashboardHero title="Front desk" detail="Main lobby" shift={duty.shift}
        action={<><button type="button" onClick={() => setOpen(true)} className="btn-primary min-h-13 px-6 text-base"><UserPlus className="h-5 w-5" aria-hidden />Register a patient</button>{duty.punch}</>}
        stats={[
          { label: 'In today’s queue', value: queue.length },
          { label: 'Active tokens', value: queue.filter((q) => q.status !== 'Completed').length, tone: 'info' },
          { label: 'Doctors free', value: DOCTORS.filter((d) => !busy(d)).length, note: `of ${DOCTORS.length} consulting`, tone: 'ok' },
          { label: 'Beds free', value: free, note: `of ${beds.length}` },
        ]} />
      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Doctors and rooms" description="Updates as OPD calls patients in" flush>
          <ul className="divide-y divide-line">
            {DOCTORS.map((d) => <WorkRow key={d.doctor} title={d.doctor} detail={`${d.dept}, ${d.room}`} trailing={<><span className="text-sm tabular-nums text-ink-2">{waitingFor(d) ? `${waitingFor(d)} waiting` : 'No queue'}</span><Pill tone={busy(d) ? 'info' : 'ok'} dot>{busy(d) ? 'With a patient' : 'Available'}</Pill></>} />)}
          </ul>
        </Card>
        <Card title="Registered today" flush action={<Link to="/patients" className="btn-ghost btn-sm">All patients</Link>}>
          {issued.length ? <ul className="divide-y divide-line">{issued.slice(0, 8).map((v) => <WorkRow key={v.id} lead={<span className="text-lg font-semibold tabular-nums text-accent-ink">R-{String(v.tokenNumber).padStart(2, '0')}</span>} title={v.patientName} detail={`${v.doctorName}, ${v.room || v.department}`} trailing={<Pill dot>{v.status}</Pill>} />)}</ul>
            : <EmptyState icon={UserPlus} title="No one registered yet today">Each patient you register is listed here with their token.</EmptyState>}
        </Card>
      </div>
      <p className="flex gap-2.5 rounded-2xl bg-well px-5 py-4 text-sm text-ink-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-info-ink" aria-hidden />The front desk sees registration, appointments, rooms and bills. Diagnoses, prescriptions and clinical notes stay with the treating team.</p>
      <RegisterModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
