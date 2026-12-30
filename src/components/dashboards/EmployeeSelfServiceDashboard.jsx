import { useState } from 'react';
import { CalendarDays, Check, ClipboardPen, Clock, Fingerprint, History, LogOut, Plane, RefreshCw, TriangleAlert, UserCheck } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { faceAttendanceApi } from '../../services/faceAttendanceApi';
import { balancesFor, clockText, dayText, leaves, toMinutes, useMyAttendance, useTick, useWorklist } from '../../data/live';
import { isoDay } from '../../utils/time';
import { Card, Pill, Ring, TabPanel, Tabs } from '../ui';
import { AttendanceCalendar, AttendanceHistory, CorrectionModal, HospitalCalendar, LeaveBalances, LeaveModal, MyShifts, RecentLeave } from '../selfservice';
import DashboardHero from './DashboardHero';
import { cn } from '@/utils';

const TABS = [
  { id: 'overview', label: 'Today', icon: UserCheck },
  { id: 'calendar', label: 'Attendance calendar', icon: CalendarDays },
  { id: 'history', label: 'History', icon: History },
  { id: 'leave', label: 'My leave', icon: Plane },
  { id: 'shift', label: 'My shifts', icon: Clock },
  { id: 'hospital_calendar', label: 'Hospital calendar', icon: CalendarDays },
];
const NONE = [];
const STATE = {
  NOT_CHECKED_IN: ['Not checked in', 'neutral'], CHECKED_IN: ['On duty', 'ok'], CHECKED_OUT: ['Shift complete', 'info'], PENDING_REVIEW: ['Needs review', 'warn'],
};
const span = (min) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;

/** Today's shift for the header line, from the shift the attendance server has for this person. */
export const heroShift = (s) => (s ? { name: String(s.name).replace(/\s*\(.*\)$/, ''), from: toMinutes(s.start_time) / 60, to: toMinutes(s.end_time) / 60 } : undefined);
const lengthOf = (s) => (s ? (toMinutes(s.end_time) - toMinutes(s.start_time) + 1440) % 1440 || 1440 : 480);

/** Check in or out for yourself. */
export function PunchButton({ mine }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const punch = async () => {
    setBusy(true);
    try {
      const res = mine.state === 'CHECKED_IN'
        ? await faceAttendanceApi.checkOutEmployee({ employeeId: user.empId, method: 'SELF_SERVICE_PORTAL' })
        : await faceAttendanceApi.checkInEmployee({ employeeId: user.empId, method: 'SELF_SERVICE_PORTAL', cameraId: 'PORTAL-WEB' });
      toast.success(res.statusMessage);
    } catch (err) { toast.error(err.payload?.statusMessage || err.message || 'That did not go through.'); }
    await mine.refresh();
    setBusy(false);
  };
  if (mine.state === 'CHECKED_OUT') return <span className="flex min-h-13 items-center gap-2 rounded-full bg-info-soft px-6 font-semibold text-info-ink"><Check className="h-5 w-5" aria-hidden />{mine.record?.total_working_duration || 'Shift'} done</span>;
  if (mine.state === 'PENDING_REVIEW') return <span className="flex min-h-13 items-center gap-2 rounded-full bg-warn-soft px-6 font-semibold text-warn-ink"><TriangleAlert className="h-5 w-5" aria-hidden />Waiting for review</span>;
  const inside = mine.state === 'CHECKED_IN';
  return (
    <button type="button" onClick={punch} disabled={busy || !mine.state} className={cn('min-h-13 px-6 text-base', inside ? 'btn-secondary' : 'btn-primary')}>
      {busy ? <RefreshCw className="h-5 w-5 animate-spin" aria-hidden /> : inside ? <LogOut className="h-5 w-5" aria-hidden /> : <Fingerprint className="h-5 w-5" aria-hidden />}{inside ? 'Check out' : 'Check in'}
    </button>
  );
}

function TodayPunches({ mine }) {
  const now = useTick(30000);
  const r = mine.record;
  const worked = r?.check_in ? ((r.check_out ? Date.parse(r.check_out) : now) - Date.parse(r.check_in)) / 6e4 : 0;
  const full = lengthOf(mine.shift);
  const [label, tone] = STATE[mine.state] || ['Checking', 'neutral'];
  return (
    <Card title="Today’s punches" description={dayText(r?.attendance_date || isoDay(), { weekday: 'long', day: 'numeric', month: 'long' })} action={<Pill tone={tone} dot>{label}</Pill>}>
      {mine.error && <p className="mb-5 rounded-xl bg-crit-soft px-4 py-3 text-sm text-crit-ink">{mine.error}</p>}
      <div className="flex flex-col items-center gap-8 sm:flex-row">
        <Ring value={(worked / full) * 100} tone={worked >= full ? 'ok' : 'accent'} label={`${span(worked)} worked`}><span className="text-xl font-semibold leading-none tabular-nums">{span(worked)}</span><span className="mt-1 text-xs text-ink-2">of {span(full)}</span></Ring>
        <dl className="grid w-full flex-1 grid-cols-2 gap-x-8 gap-y-5">
          {[
            ['Shift', mine.shift ? `${clockText(mine.shift.start_time)} to ${clockText(mine.shift.end_time)}` : 'Not set'],
            ['Check in', r?.check_in_ist_time || 'Not yet', r && (r.late_minutes > 0 ? `${r.late_minutes} min late` : 'On time'), r?.late_minutes > 0],
            ['Check out', r?.check_out_ist_time || 'Not yet', r?.overtime_minutes > 0 && `${r.overtime_minutes} min overtime`],
            ['Days recorded', mine.history.length],
          ].map(([k, v, note, bad]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="mt-0.5 font-semibold tabular-nums">{v}</dd>{note && <dd className={cn('text-xs', bad ? 'text-warn-ink' : 'text-ok-ink')}>{note}</dd>}</div>)}
        </dl>
      </div>
    </Card>
  );
}

/** One's own attendance, leave and shifts, for the clinical dashboards' "My work details" tab. */
export function MyWork({ mine }) {
  const [correction, setCorrection] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-3"><div className="lg:col-span-2"><TodayPunches mine={mine} /></div><LeaveBalances compact onApply={() => setLeaveOpen(true)} /></div>
      <MyShifts usual={mine.shift?.code} />
      <AttendanceHistory mine={{ ...mine, history: mine.history.slice(0, 7) }} onCorrect={setCorrection} />
      <CorrectionModal open={Boolean(correction)} date={correction || isoDay()} onClose={() => setCorrection(null)} />
      <LeaveModal open={leaveOpen} onClose={() => setLeaveOpen(false)} />
    </div>
  );
}

export default function EmployeeSelfServiceDashboard({ customTitle, customSubtitle, tasksList = NONE, assignedArea }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [correction, setCorrection] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const mine = useMyAttendance();
  const [tasks, update] = useWorklist(`mine-${user.empId}`, tasksList, (t) => t.name);
  const done = tasks.filter((t) => t.done).length;
  const requests = leaves.use();
  const balances = balancesFor(user.empId, requests).slice(0, 3);
  const waiting = requests.filter((r) => r.employeeId === user.empId && r.status === 'Pending');
  const onTime = mine.history.length ? Math.round((mine.history.filter((r) => !(r.late_minutes > 0)).length / mine.history.length) * 100) : null;

  return (
    <div className="space-y-5">
      <DashboardHero
        title={customTitle || user?.title}
        detail={customSubtitle || [user?.dept, assignedArea, user?.empId].filter(Boolean).join(', ')}
        shift={heroShift(mine.shift)}
        action={(
          <>
            <PunchButton mine={mine} />
            <button type="button" onClick={() => setCorrection(isoDay())} className="btn-ghost min-h-13 text-base"><ClipboardPen className="h-5 w-5" aria-hidden />Request a correction</button>
          </>
        )}
        stats={[
          { label: 'Days this month', value: mine.thisMonth, unit: 'days', note: onTime === null ? 'No punches yet' : `On time ${onTime}% of the last ${mine.history.length} days`, tone: 'ok' },
          { label: 'Leave available', value: balances.reduce((n, b) => n + b.available, 0), unit: 'days', note: `${balances.reduce((n, b) => n + b.used, 0)} used` },
          { label: 'Waiting for approval', value: waiting.length, unit: waiting.length === 1 ? 'request' : 'requests', note: waiting[0] ? `${waiting[0].leaveType}, ${dayText(waiting[0].from)}` : 'Nothing pending', tone: waiting.length ? 'warn' : 'neutral' },
          tasks.length ? { label: 'Tasks left', value: tasks.length - done, note: `of ${tasks.length} today`, tone: done === tasks.length ? 'ok' : 'neutral' } : { label: 'Status', value: (STATE[mine.state] || ['Checking'])[0], note: mine.record?.check_in_ist_time ? `In at ${mine.record.check_in_ist_time}` : 'Check in when you arrive' },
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
                    {tasks.map((t) => (
                      <li key={t.name}>
                        <button type="button" role="checkbox" aria-checked={Boolean(t.done)} onClick={() => update(t, { done: !t.done })} className="flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-well sm:px-6">
                          <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors', t.done ? 'border-ok bg-ok text-on-accent' : 'border-line-2')}>{t.done && <Check className="h-4.5 w-4.5 animate-scale-in" strokeWidth={3} aria-hidden />}</span>
                          <span className={cn('flex-1 text-base', t.done ? 'text-ink-2 line-through decoration-ink-3' : 'font-medium')}>{t.name}</span>
                          <span className="text-sm text-ink-2">{t.done ? 'Done' : 'To do'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <TodayPunches mine={mine} />
            </div>
            <LeaveBalances compact onApply={() => setLeaveOpen(true)} />
          </div>
        )}
        {tab === 'calendar' && <AttendanceCalendar mine={mine} usual={mine.shift?.code} onCorrect={setCorrection} />}
        {tab === 'history' && <AttendanceHistory mine={mine} onCorrect={setCorrection} />}
        {tab === 'leave' && <div className="space-y-5"><LeaveBalances onApply={() => setLeaveOpen(true)} /><RecentLeave /></div>}
        {tab === 'shift' && <MyShifts usual={mine.shift?.code} />}
        {tab === 'hospital_calendar' && <HospitalCalendar />}
      </TabPanel>

      <CorrectionModal open={Boolean(correction)} date={correction || isoDay()} onClose={() => setCorrection(null)} />
      <LeaveModal open={leaveOpen} onClose={() => setLeaveOpen(false)} />
    </div>
  );
}
