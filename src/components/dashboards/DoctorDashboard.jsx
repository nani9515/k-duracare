import { useState } from 'react';
import { FileText, FlaskConical, HeartPulse, Stethoscope, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LAB_SAMPLES } from '../../data/clinicalData';
import { useHospital, useMyAttendance, useWorklist } from '../../data/live';
import { isoDay } from '../../utils/time';
import { Card, Pill, Segmented, TabPanel, Tabs, toneFor } from '../ui';
import { SearchBox } from '../ui/extras';
import { NotesTab, PatientChart, PatientList, bedOf, useClinicalPatients } from '../clinical/patients';
import DashboardHero, { WorkRow } from './DashboardHero';
import { MyWork, PunchButton, heroShift } from './EmployeeSelfServiceDashboard';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('clinical');
  const [scope, setScope] = useState('assigned');
  const [open, setOpen] = useState(null);
  const [query, setQuery] = useState('');
  const mine = useMyAttendance();
  const { visits } = useHospital();
  const { patients, counts, reload, write, modal } = useClinicalPatients();
  const [samples] = useWorklist('lab', LAB_SAMPLES);

  const surname = user.name.split(' ').pop();
  const isMine = (p) => p.assignedDoctorId === user.empId || p.doctorName?.includes(surname);
  const assigned = patients.filter(isMine);
  const shown = (scope === 'all' ? patients : assigned).filter((p) => `${p.name} ${p.id} ${p.ward} ${p.diagnosis}`.toLowerCase().includes(query.toLowerCase()));
  const urgent = assigned.find((p) => toneFor(p.condition) === 'crit');
  const today = visits.filter((v) => v.visitDate === isoDay() && v.doctorName?.includes(surname));
  const waiting = today.filter((v) => v.status !== 'Completed').length;
  const lab = samples.filter((s) => s.doctor.includes(surname));
  const ready = lab.filter((s) => s.status === 'Completed');

  return (
    <div className="space-y-5">
      <DashboardHero title={user.dept} detail={`${user.title}, ${user.empId}`} shift={heroShift(mine.shift)} action={<PunchButton mine={mine} />}
        stats={[
          { label: 'Your patients', value: assigned.length, note: `of ${patients.length} in the hospital` },
          { label: 'Outpatients today', value: today.length, note: today.length ? `${waiting} still to see` : 'None booked with you yet' },
          { label: 'Critical', value: assigned.filter((p) => toneFor(p.condition) === 'crit').length, note: urgent ? bedOf(urgent) : 'Nobody right now', tone: urgent ? 'crit' : 'ok' },
          { label: 'Lab results ready', value: ready.length, note: `${lab.length - ready.length} still with the lab`, tone: ready.length ? 'info' : 'neutral' },
        ]} />

      {urgent && (
        <button type="button" onClick={() => setOpen(urgent)} className="surface surface-link flex w-full flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-left sm:px-6">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-crit-soft text-crit-ink"><HeartPulse className="h-5 w-5" aria-hidden /></span>
          <span className="min-w-0 flex-1 basis-60"><span className="block font-semibold">{urgent.name} is critical</span><span className="block text-sm text-ink-2">{urgent.diagnosis}. {bedOf(urgent)}.</span></span>
          <span className="text-sm font-semibold text-accent-ink">Open chart</span>
        </button>
      )}

      <Tabs value={tab} onChange={setTab} label="Doctor workspace" tabs={[
        { id: 'clinical', label: 'My inpatients', icon: Stethoscope, count: assigned.length },
        { id: 'clinical_notes', label: 'Visit notes and Rx', icon: FileText },
        { id: 'hr', label: 'My work details', icon: UserCheck },
      ]} />
      <TabPanel value={tab}>
        {tab === 'clinical' && (
          <div className="space-y-5">
            <Card title={scope === 'all' ? 'All patients' : 'Patients assigned to you'} description="Open a patient for history, medication and timeline." flush
              action={<div className="flex flex-wrap items-center gap-3"><Segmented label="Which patients" value={scope} onChange={setScope} options={[{ id: 'assigned', label: `Mine (${assigned.length})` }, { id: 'all', label: `Everyone (${patients.length})` }]} /><SearchBox label="Find a patient" value={query} onChange={setQuery} /></div>}>
              <PatientList patients={shown} counts={counts} onOpen={setOpen} onWrite={write} />
            </Card>
            {lab.length > 0 && (
              <Card title="Lab work you asked for" description="Results appear here as soon as the lab signs them off." icon={FlaskConical} flush>
                <ul className="divide-y divide-line">
                  {lab.map((s) => <WorkRow key={s.id} title={s.test} detail={`${s.patientName}, ${s.dept}`} meta={s.result ? `Result: ${s.result}. Signed off by ${s.doneBy}` : `${s.id}, sample ${s.sampleTime}`} trailing={<Pill dot>{s.status}</Pill>} />)}
                </ul>
              </Card>
            )}
          </div>
        )}
        {tab === 'clinical_notes' && <NotesTab patients={patients} first={assigned[0]} mode="PRESCRIPTION_DOSES" onSaved={reload} />}
        {tab === 'hr' && <MyWork mine={mine} />}
      </TabPanel>
      {open && <PatientChart patient={open} onClose={() => setOpen(null)} onSaved={reload} />}
      {modal}
    </div>
  );
}
