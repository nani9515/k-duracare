import { useState } from 'react';
import { CalendarDays, Clock, Fingerprint, History, LogOut, Plane, UserCheck, Check, ClipboardPen } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { Card, Pill, Ring, TabPanel, Tabs } from '../ui';
import { AttendanceCalendar, AttendanceHistory, CorrectionModal, HospitalCalendar, LeaveBalances, LeaveModal, MyShifts, RecentLeave } from '../selfservice';
import DashboardHero, { SHIFT } from './DashboardHero';
import { cn } from '@/utils';

const TABS = [
  { id: 'overview', label: 'Today', icon: UserCheck },
  { id: 'calendar', label: 'Attendance', icon: CalendarDays },
  { id: 'history', label: 'History', icon: History },
  { id: 'leave', label: 'My leave', icon: Plane },
  { id: 'shift', label: 'My shifts', icon: Clock },
  { id: 'hospital_calendar', label: 'Hospital calendar', icon: CalendarDays },
];

export default function EmployeeSelfServiceDashboard({ customTitle, customSubtitle, tasksList, assignedArea }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [punchedIn, setPunchedIn] = useState(true);
  const [correction, setCorrection] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [tasks, setTasks] = useState(tasksList || []);
  const done = tasks.filter((t) => t.done).length;

  const togglePunch = () => {
    setPunchedIn(!punchedIn);
    toast.success(punchedIn ? 'Punched out at 02:08 PM. You worked 7h 11m.' : 'Punched in at Bio-Terminal 01 (ICU/Ward Gate).');
  };
  const toggleTask = (index) => setTasks((prev) => prev.map((t, i) => (i === index ? { ...t, done: !t.done } : t)));

  return (
    <div className="space-y-5">
      <DashboardHero
        title={customTitle || user?.title}
        detail={customSubtitle || [user?.dept, assignedArea, user?.empId].filter(Boolean).join(', ')}
        shift={SHIFT.A}
        action={(
          <>
            <button type="button" onClick={togglePunch} className={cn('min-h-13 px-6 text-base', punchedIn ? 'btn-secondary' : 'btn-primary')}>
              {punchedIn ? <LogOut className="h-5 w-5" aria-hidden /> : <Fingerprint className="h-5 w-5" aria-hidden />}{punchedIn ? 'Punch out' : 'Punch in'}
            </button>
            <button type="button" onClick={() => setCorrection('2026-09-24')} className="btn-ghost min-h-13 text-base"><ClipboardPen className="h-5 w-5" aria-hidden />Request a correction</button>
          </>
        )}
        stats={[
          { label: 'Attendance this month', value: 24, unit: 'days', note: '96% on-duty rate', tone: 'ok' },
          { label: 'Leave available', value: 29, unit: 'days', note: '5 used' },
          { label: 'Waiting for approval', value: 1, unit: 'request', note: 'Casual Leave, 25 Sep', tone: 'warn' },
          { label: 'Current shift', value: '07–02 PM', note: 'Morning ward duty' },
        ]}
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} label="My workspace" />
      <TabPanel value={tab}>
        {tab === 'overview' && (
          <div className="grid items-start gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              {tasks.length > 0 && (
                <Card title="Today’s tasks" action={<span className="text-sm tabular-nums text-ink-2">{done} of {tasks.length} done</span>} flush>
                  <ul className="divide-y divide-line">
                    {tasks.map((t, i) => (
                      <li key={t.name}>
                        <button type="button" role="checkbox" aria-checked={t.done} onClick={() => toggleTask(i)} className="flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-well sm:px-6">
                          <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors', t.done ? 'border-ok bg-ok text-on-accent' : 'border-line-2')}>{t.done && <Check className="h-4.5 w-4.5 animate-scale-in" strokeWidth={3} aria-hidden />}</span>
                          <span className={cn('flex-1 text-base', t.done ? 'text-ink-2 line-through decoration-ink-3' : 'font-medium')}>{t.name}</span>
                          <span className="text-sm text-ink-2">{t.done ? 'Done' : 'To do'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <Card title="Today’s punches" description="24 September 2026" action={<Pill tone="ok" dot>Present</Pill>}>
                <div className="flex flex-col items-center gap-8 sm:flex-row">
                  <Ring value={100} tone="ok" label="7 hours 11 minutes worked, a full day"><span className="text-xl font-semibold leading-none tabular-nums">7h 11m</span><span className="mt-1 text-xs text-ink-2">Full day</span></Ring>
                  <dl className="grid w-full flex-1 grid-cols-2 gap-x-8 gap-y-5">
                    {[['Shift', '07:00 AM – 02:00 PM'], ['Punch in', '06:57 AM', '3 minutes early'], ['Punch out', '02:08 PM', '8 minutes overtime'], ['Counted as', 'Full day']].map(([k, v, note]) => (
                      <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-0.5 font-semibold tabular-nums">{v}</dd>{note && <dd className="text-xs text-ok-ink">{note}</dd>}</div>
                    ))}
                  </dl>
                </div>
              </Card>
            </div>
            <LeaveBalances compact onApply={() => setLeaveOpen(true)} />
          </div>
        )}
        {tab === 'calendar' && <AttendanceCalendar onCorrect={setCorrection} />}
        {tab === 'history' && <AttendanceHistory onCorrect={setCorrection} />}
        {tab === 'leave' && <div className="space-y-5"><LeaveBalances onApply={() => setLeaveOpen(true)} /><RecentLeave /></div>}
        {tab === 'shift' && <MyShifts />}
        {tab === 'hospital_calendar' && <HospitalCalendar />}
      </TabPanel>

      <CorrectionModal open={Boolean(correction)} date={correction || '2026-09-24'} onClose={() => setCorrection(null)} />
      <LeaveModal open={leaveOpen} onClose={() => setLeaveOpen(false)} />
    </div>
  );
}
