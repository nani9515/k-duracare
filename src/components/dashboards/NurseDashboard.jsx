import { useState } from 'react';
import { BedDouble, Check, HeartPulse, Pill as PillIcon, Undo2, UserCheck } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { NURSING_TASKS, PATIENTS } from '../../data/clinicalData';
import { Card, EmptyState, Pill, Ring, StatStrip, TabPanel, Tabs } from '../ui';
import DashboardHero, { SHIFT } from './DashboardHero';
import { PatientChart, PatientList } from './DoctorDashboard';
import { cn } from '@/utils';

const minutes = (t) => { const [, h, m, p] = t.match(/(\d+):(\d+) (AM|PM)/); return ((h % 12) + (p === 'PM' ? 12 : 0)) * 60 + Number(m); };

export default function NurseDashboard({ isIcu = false }) {
  const { user, canAccessPatient } = useAuth();
  const patients = PATIENTS.filter(canAccessPatient);
  const ids = new Set(patients.map((p) => p.id));
  const [tasks, setTasks] = useState(() => NURSING_TASKS.filter((t) => ids.has(t.patientId)).sort((a, b) => minutes(a.due) - minutes(b.due)));
  const [tab, setTab] = useState('tasks');
  const [selected, setSelected] = useState(null);
  const unit = isIcu ? 'Intensive Care Unit' : user?.assignedWard || 'Ward B';

  const done = tasks.filter((t) => t.status === 'Completed').length;
  const next = tasks.find((t) => t.status !== 'Completed');
  const nameOf = (id) => patients.find((p) => p.id === id)?.name;

  const toggle = (task) => {
    const completed = task.status !== 'Completed';
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: completed ? 'Completed' : 'Pending' } : t)));
    toast.success(completed ? `${task.task} marked as done.` : `${task.task} is back on your list.`);
  };

  return (
    <div className="space-y-5">
      <DashboardHero title={unit} detail={`${isIcu ? 'Critical care' : 'Inpatient nursing and step-down telemetry'}, ${user?.empId}`} shift={SHIFT.A}
        stats={[
          { label: 'Your patients', value: patients.length, note: isIcu ? 'Critical care beds' : `${unit} beds` },
          { label: 'Medication doses', value: 8, note: 'Scheduled on Shift A' },
          { label: 'Vitals checks due', value: 4, note: 'Every 4 hours', tone: 'info' },
          { label: 'Tasks left', value: tasks.length - done, note: 'On your list', tone: tasks.length - done ? 'warn' : 'ok' },
        ]} />

      <Tabs value={tab} onChange={setTab} label="Nursing workspace" tabs={[
        { id: 'tasks', label: 'Care tasks', icon: PillIcon, count: tasks.length - done },
        { id: 'patients', label: 'Patients', icon: BedDouble, count: patients.length },
        { id: 'hr', label: 'My work details', icon: UserCheck },
      ]} />
      <TabPanel value={tab}>
        {tab === 'tasks' && (
          <div className="grid items-start gap-5 lg:grid-cols-[1fr_21rem]">
            <Card title="Medication and care" description="In the order they are due" flush>
              <ol className="divide-y divide-line">
                {tasks.map((t) => {
                  const complete = t.status === 'Completed';
                  return (
                    <li key={t.id} className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors sm:px-6', t === next && 'bg-accent-soft')}>
                      <span className={cn('w-24 shrink-0 whitespace-nowrap text-lg font-semibold tabular-nums', complete && 'text-ink-3')}>{t.due.replace(/^0/, '')}</span>
                      <span className="min-w-0 flex-1 basis-56">
                        <span className={cn('block font-semibold', complete && 'text-ink-2 line-through decoration-ink-3')}>{t.task}</span>
                        <span className="block text-sm text-ink-2">{nameOf(t.patientId)}, {t.bed}</span>
                        <span className="block text-xs text-ink-2">{t.type}, {t.nurse}, {t.id}</span>
                      </span>
                      <button type="button" onClick={() => toggle(t)} className={cn('min-w-36', complete ? 'btn-ghost' : t === next ? 'btn-primary' : 'btn-secondary')}>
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
                <Ring size={168} stroke={13} value={tasks.length ? (done / tasks.length) * 100 : 0} tone={done === tasks.length ? 'ok' : 'accent'} label={`${done} of ${tasks.length} tasks done`}>
                  <span className="text-4xl font-semibold leading-none tabular-nums">{done}</span><span className="mt-1.5 text-sm text-ink-2">of {tasks.length} done</span>
                </Ring>
                <p className="text-ink-2">{next ? <>Next at <strong className="font-semibold text-ink">{next.due.replace(/^0/, '')}</strong> for {nameOf(next.patientId)}</> : 'Everything on your list is done.'}</p>
              </div>
              <ul className="mt-6 divide-y divide-line border-t border-line">
                {patients.map((p) => (
                  <li key={p.id}><button type="button" onClick={() => setSelected(p)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left text-sm hover:text-accent-ink"><HeartPulse className="h-4 w-4 shrink-0 text-ink-3" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="block text-xs text-ink-2 tabular-nums">SpO₂ {p.vitals.spo2}, BP {p.vitals.bp}</span></span><Pill>{p.condition}</Pill></button></li>
                ))}
              </ul>
            </Card>
          </div>
        )}
        {tab === 'patients' && <Card title={`Patients in ${unit}`} description="Open a patient for vitals, medication and history." flush><PatientList patients={patients} onOpen={setSelected} /></Card>}
        {tab === 'hr' && (
          <StatStrip items={[
            { label: 'Attendance this month', value: '24 days', note: 'Punched in at 06:54 AM today', tone: 'ok' },
            { label: 'Leave balance', value: '9 days', note: 'CL 4, SL 5' },
            { label: 'Next shift', value: '07:00 AM', note: 'Tomorrow, Shift A (Morning)' },
          ]} />
        )}
      </TabPanel>
      {selected && <PatientChart patient={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
