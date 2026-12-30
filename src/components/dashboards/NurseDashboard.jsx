import { useMemo, useState } from 'react';
import { BedDouble, Check, FileText, HeartPulse, Pill as PillIcon, Undo2, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NURSING_TASKS } from '../../data/clinicalData';
import { useMyAttendance, useWorklist } from '../../data/live';
import { Card, EmptyState, Pill, Ring, TabPanel, Tabs, toneFor } from '../ui';
import { NotesTab, PatientChart, PatientList, useClinicalPatients } from '../clinical/patients';
import DashboardHero from './DashboardHero';
import { MyWork, PunchButton, heroShift } from './EmployeeSelfServiceDashboard';
import { cn } from '@/utils';

const minutes = (t) => { const [, h, m, p] = t.match(/(\d+):(\d+) (AM|PM)/); return ((h % 12) + (p === 'PM' ? 12 : 0)) * 60 + Number(m); };

export default function NurseDashboard({ isIcu = false }) {
  const { user } = useAuth();
  const { patients, counts, reload, write, modal } = useClinicalPatients();
  const mine = useMyAttendance();
  const [tab, setTab] = useState('tasks');
  const [open, setOpen] = useState(null);
  const base = useMemo(() => NURSING_TASKS.filter((t) => !isIcu || /ICU/.test(t.bed)).sort((a, b) => minutes(a.due) - minutes(b.due)), [isIcu]);
  const [tasks, update] = useWorklist('ward', base);
  const unit = isIcu ? 'Intensive Care Unit' : 'Ward B and step-down telemetry';

  const inWard = patients.filter((p) => (isIcu ? /icu/i : /ward|icu|deluxe|emergency|post-op/i).test(p.ward || ''));
  const ward = inWard.length ? inWard : patients;
  const done = tasks.filter((t) => t.status === 'Completed').length;
  const left = tasks.length - done;
  const next = tasks.find((t) => t.status !== 'Completed');
  const patientOf = (t) => patients.find((p) => p.id === t.patientId) || { id: t.patientId, name: t.bed, wardBed: t.bed };
  const doses = ward.flatMap((p) => p.medications || []);

  return (
    <div className="space-y-5">
      <DashboardHero title={unit} detail={`${user.title}, ${user.empId}`} shift={heroShift(mine.shift)} action={<PunchButton mine={mine} />}
        stats={[
          { label: 'Your patients', value: ward.length, note: isIcu ? 'Critical care beds' : 'Ward and step-down beds' },
          { label: 'Doses to give', value: doses.filter((m) => m.status !== 'Completed').length, note: `${doses.length} on the charts` },
          { label: 'Critical', value: ward.filter((p) => toneFor(p.condition) === 'crit').length, note: 'Watch closely', tone: 'crit' },
          { label: 'Tasks left', value: left, note: `${done} of ${tasks.length} done`, tone: left ? 'warn' : 'ok' },
        ]} />

      <Tabs value={tab} onChange={setTab} label="Nursing workspace" tabs={[
        { id: 'tasks', label: 'Care tasks', icon: PillIcon, count: left },
        { id: 'patients', label: 'Assigned patients', icon: BedDouble, count: ward.length },
        { id: 'clinical_notes', label: 'Visit notes and Rx', icon: FileText },
        { id: 'hr', label: 'My work details', icon: UserCheck },
      ]} />
      <TabPanel value={tab}>
        {tab === 'tasks' && (
          <div className="grid items-start gap-5 lg:grid-cols-[1fr_21rem]">
            <Card title="Medication and care" description="In the order they are due. Everyone on the ward sees what is done." flush>
              <ol className="divide-y divide-line">
                {tasks.map((t) => {
                  const complete = t.status === 'Completed';
                  return (
                    <li key={t.id} className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors sm:px-6', t === next && 'bg-accent-soft')}>
                      <span className={cn('w-24 shrink-0 whitespace-nowrap text-lg font-semibold tabular-nums', complete && 'text-ink-2')}>{t.due.replace(/^0/, '')}</span>
                      <span className="min-w-0 flex-1 basis-56">
                        <span className={cn('block font-semibold', complete && 'text-ink-2 line-through decoration-ink-3')}>{t.task}</span>
                        <span className="block text-sm text-ink-2">{patientOf(t).name}, {t.bed}</span>
                        <span className="block text-xs text-ink-2">{t.type}, {t.id}. {complete && t.doneBy ? `Done by ${t.doneBy}` : t.nurse}</span>
                      </span>
                      <button type="button" onClick={() => write(patientOf(t), 'VISIT_NOTE')} className="btn-ghost btn-sm"><FileText className="h-4 w-4" aria-hidden />Note or Rx</button>
                      <button type="button" onClick={() => update(t, { status: complete ? 'Pending' : 'Completed' })} className={cn('min-w-36', complete ? 'btn-ghost' : t === next ? 'btn-primary' : 'btn-secondary')}>
                        {complete ? <><Undo2 className="h-4 w-4" aria-hidden />Undo</> : <><Check className="h-4 w-4" aria-hidden />{t.type === 'Medication' ? 'Mark given' : 'Mark done'}</>}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {!tasks.length && <EmptyState icon={Check} title="No tasks right now" />}
            </Card>
            <Card title="This shift">
              <div className="flex flex-col items-center gap-5 text-center">
                <Ring size={168} stroke={13} value={tasks.length ? (done / tasks.length) * 100 : 0} tone={left ? 'accent' : 'ok'} label={`${done} of ${tasks.length} tasks done`}>
                  <span className="text-4xl font-semibold leading-none tabular-nums">{done}</span><span className="mt-1.5 text-sm text-ink-2">of {tasks.length} done</span>
                </Ring>
                <p className="text-ink-2">{next ? <>Next at <strong className="font-semibold text-ink">{next.due.replace(/^0/, '')}</strong> for {patientOf(next).name}</> : 'Everything on your list is done.'}</p>
              </div>
              <ul className="mt-6 divide-y divide-line border-t border-line">
                {ward.filter((p) => p.vitals).slice(0, 5).map((p) => (
                  <li key={p.id}><button type="button" onClick={() => setOpen(p)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left text-sm hover:text-accent-ink"><HeartPulse className="h-4 w-4 shrink-0 text-ink-3" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="block text-xs text-ink-2 tabular-nums">SpO₂ {p.vitals.spo2}, BP {p.vitals.bp}</span></span><Pill>{p.condition}</Pill></button></li>
                ))}
              </ul>
            </Card>
          </div>
        )}
        {tab === 'patients' && <Card title={isIcu ? 'Patients in intensive care' : 'Patients on your wards'} description="Open a patient for vitals, medication and history." flush><PatientList patients={ward} counts={counts} onOpen={setOpen} onWrite={write} /></Card>}
        {tab === 'clinical_notes' && <NotesTab patients={patients} first={ward[0]} mode="VISIT_NOTE" onSaved={reload} />}
        {tab === 'hr' && <MyWork mine={mine} />}
      </TabPanel>
      {open && <PatientChart patient={open} onClose={() => setOpen(null)} onSaved={reload} />}
      {modal}
    </div>
  );
}
