import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardPen, Info, Plane } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getAllEmployees } from '../../services/employeeService';
import { useAuth } from '../../context/AuthContext';
import { faceAttendanceApi } from '../../services/faceAttendanceApi';
import { HOLIDAYS, holidayOn } from '../../data/leaves';
import { OFF, balancesFor, clockText, dayText, leaves, plannedShift, put, roster, useShiftPatterns } from '../../data/live';
import { isoDay } from '../../utils/time';
import { Card, DataTable, EmptyState, Field, Meter, Modal, Pill, TONES } from '../ui';
import { cn } from '@/utils';

const DAY_TYPES = {
  present: { label: 'Present', tone: 'ok' }, absent: { label: 'No punch', tone: 'crit' }, leave: { label: 'Leave', tone: 'info' },
  off: { label: 'Weekly off', tone: 'neutral' }, holiday: { label: 'Holiday', tone: 'plum' }, future: { label: 'Upcoming', tone: 'neutral' }, none: { label: 'No record', tone: 'neutral' },
};
const plural = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const range = (r) => (r.from === r.to ? dayText(r.from) : `${dayText(r.from)} to ${dayText(r.to)}`);
const DayPill = ({ type }) => <Pill tone={DAY_TYPES[type].tone} dot>{DAY_TYPES[type].label}</Pill>;

/** What one day was for this person, from their punches, leave, roster and the holiday list. */
function dayFor(day, { history, usual, changes, requests, first }) {
  const record = history.find((r) => r.attendance_date === day);
  const shift = plannedShift(requests.me, usual, day, changes);
  const holiday = holidayOn(day);
  const leave = requests.rows.find((r) => r.status === 'Approved' && r.from <= day && r.to >= day);
  const type = record ? 'present' : leave ? 'leave' : holiday ? 'holiday' : shift === OFF ? 'off' : day > isoDay() || day === isoDay() ? 'future' : first && day >= first ? 'absent' : 'none';
  return { day, type, record, shift, note: leave?.leaveType || holiday?.title };
}

function useMyDays({ history, usual }) {
  const { user } = useAuth();
  const changes = roster.use();
  const rows = leaves.use().filter((r) => r.employeeId === user.empId);
  const first = history.at(-1)?.attendance_date;
  return (day) => dayFor(day, { history, usual, changes, requests: { me: user.empId, rows }, first });
}

export function CorrectionModal({ open, onClose, date, onSent }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      await faceAttendanceApi.submitCorrection({ employeeId: user.empId, employeeName: user.name, department: user.dept, attendanceDate: form.date, requestType: form.type, requestedValue: form.time, reason: form.reason });
      toast.success('Correction sent to the attendance officer.');
      onSent?.();
      onClose();
    } catch (err) { toast.error(err.message || 'The correction could not be sent.'); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} icon={ClipboardPen} title="Request a correction" description="For a missed or wrong punch."
      footer={<><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" form="correction" disabled={busy} className="btn-primary">{busy ? 'Sending' : 'Send request'}</button></>}>
      {open && (
        <form id="correction" key={date} onSubmit={submit} className="space-y-4">
          <Field label="What needs correcting">
            <select name="type" className="input-field">
              <option>Missing Punch Out</option><option>Missing Punch In</option>
              <option value="Late Regularization">Late arrival, on emergency duty</option>
              <option value="Shift Correction">Shift swap</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><input type="date" name="date" defaultValue={date} max={isoDay()} required className="input-field" /></Field>
            <Field label="Actual time"><input type="time" name="time" required className="input-field" /></Field>
          </div>
          <Field label="Reason" required><textarea name="reason" rows={3} required placeholder="For example, an emergency handover ran late" className="input-field" /></Field>
          <p className="flex gap-2.5 text-sm text-ink-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />The attendance officer, HR or your head of department decides. You are told when they do.</p>
        </form>
      )}
    </Modal>
  );
}

// These have no yearly balance; the approver decides.
const NO_BALANCE = ['Maternity Leave', 'Paternity Leave', 'Holiday Request'];

export function LeaveModal({ open, onClose }) {
  const { user, canApproveLeave } = useAuth();
  const all = leaves.use();
  // Someone who approves leave can also apply for a person who has no access to a screen.
  const [forId, setForId] = useState(user.empId);
  const people = canApproveLeave() ? getAllEmployees().filter((e) => e.id !== user.empId && (!user.deptScope || e.department === user.deptScope)) : [];
  const person = people.find((e) => e.id === forId) || { id: user.empId, name: user.name, department: user.deptScope || user.dept };
  const balances = balancesFor(person.id, all);
  const [form, setForm] = useState({ type: 'Casual Leave', from: '', to: '', reason: '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const days = form.from && form.to ? Math.round((new Date(form.to) - new Date(form.from)) / 864e5) + 1 : null;
  // A holiday request has no balance to run out of.
  const left = balances.find((b) => b.type === form.type)?.available ?? Infinity;
  const clash = days > 0 && all.find((r) => r.employeeId === person.id && ['Pending', 'Approved'].includes(r.status) && r.from <= form.to && r.to >= form.from);
  const problem = days === null ? null : days < 1 ? 'The end date is before the start date.' : clash ? `There is already ${clash.leaveType.toLowerCase()} for ${range(clash)}.` : days > left ? `That is ${plural(days)} and only ${left} left.` : null;
  const submit = (e) => {
    e.preventDefault();
    if (problem || !days) return;
    put(leaves, { id: `LR-${Date.now()}`, employeeId: person.id, employeeName: person.name, department: person.department, leaveType: form.type, from: form.from, to: form.to, days, reason: form.reason, status: 'Pending', appliedOn: isoDay(), approvedBy: null });
    toast.success(`${form.type} request sent.`);
    setForm({ type: 'Casual Leave', from: '', to: '', reason: '' });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} icon={Plane} title="Apply for leave"
      footer={<><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" form="my-leave-form" disabled={Boolean(problem)} className="btn-primary">Send request</button></>}>
      <form id="my-leave-form" onSubmit={submit} className="space-y-4">
        {people.length > 0 && <Field label="For"><select value={forId} onChange={(e) => setForId(e.target.value)} className="input-field"><option value={user.empId}>Myself</option>{people.map((e) => <option key={e.id} value={e.id}>{e.name}, {e.department}</option>)}</select></Field>}
        <Field label="Leave type">
          <select value={form.type} onChange={set('type')} className="input-field">
            {balances.map((b) => <option key={b.code} value={b.type}>{b.type} ({plural(b.available)} left)</option>)}
            {NO_BALANCE.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From"><input type="date" value={form.from} onChange={set('from')} required className="input-field" /></Field>
          <Field label="To"><input type="date" min={form.from} value={form.to} onChange={set('to')} required className="input-field" /></Field>
        </div>
        {days !== null && (
          <p aria-live="polite" className={cn('rounded-xl px-4 py-3 text-sm', problem ? 'bg-crit-soft text-crit-ink' : 'bg-well text-ink-2')}>
            {problem || `${plural(days)}.${Number.isFinite(left) ? ` That leaves ${left - days}.` : ' The head of department decides.'}`}
          </p>
        )}
        <Field label="Reason" required><textarea rows={3} value={form.reason} onChange={set('reason')} required className="input-field" /></Field>
      </form>
    </Modal>
  );
}

export function AttendanceCalendar({ mine, usual, onCorrect }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [picked, setPicked] = useState(null);
  const dayOf = useMyDays({ history: mine.history, usual });
  const y = month.getFullYear();
  const m = month.getMonth();
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => dayOf(isoDay(new Date(y, m, i + 1))));
  const move = (n) => setMonth(new Date(y, m + n, 1));
  const r = picked?.record;
  return (
    <Card title={month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} description="Choose a day to see its punches."
      action={<div className="flex items-center"><button type="button" className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" /></button><button type="button" className="icon-btn" aria-label="Next month" onClick={() => move(1)}><ChevronRight className="h-5 w-5" /></button></div>}>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">{['present', 'absent', 'leave', 'off', 'holiday'].map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', TONES[DAY_TYPES[k].tone].solid)} aria-hidden />{DAY_TYPES[k].label}</li>)}</ul>
      <div key={month.getTime()} className="grid animate-fade-in grid-cols-7 gap-1 sm:gap-2">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="pb-1 text-center text-xs font-medium text-ink-2">{d}</div>)}
        {Array.from({ length: (month.getDay() + 6) % 7 }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const t = DAY_TYPES[d.type];
          const today = d.day === isoDay();
          return (
            <button key={d.day} type="button" onClick={() => setPicked(d)} aria-label={`${dayText(d.day, { day: 'numeric', month: 'long' })}, ${t.label}${today ? ', today' : ''}`} aria-current={today ? 'date' : undefined}
              className={cn('flex min-h-14 flex-col justify-between rounded-xl p-1.5 text-left transition-shadow hover:ring-2 hover:ring-line-2 sm:min-h-20 sm:rounded-2xl sm:p-2.5', ['future', 'none', 'off'].includes(d.type) ? 'bg-well text-ink-2' : TONES[t.tone].soft, today && 'ring-2 ring-accent hover:ring-accent')}>
              <span className="font-semibold tabular-nums">{Number(d.day.slice(8))}</span>
              <span className="hidden truncate text-xs sm:block">{d.record?.total_working_duration || d.note || (d.type === 'future' && d.shift) || t.label}</span>
              <span className={cn('h-1.5 w-1.5 rounded-full sm:hidden', TONES[t.tone].solid)} aria-hidden />
            </button>
          );
        })}
      </div>
      <Modal open={Boolean(picked)} onClose={() => setPicked(null)} size="sm" icon={CalendarDays} title={picked ? dayText(picked.day, { day: 'numeric', month: 'long', year: 'numeric' }) : 'Day'}
        footer={onCorrect && picked && picked.day <= isoDay() && <button type="button" className="btn-primary w-full" onClick={() => { setPicked(null); onCorrect(picked.day); }}>Request a correction for this day</button>}>
        {picked && (
          <dl className="divide-y divide-line text-sm">
            {[['Status', <DayPill key="s" type={picked.type} />], picked.note && ['Why', picked.note], ['Shift', r?.shift_name || (picked.shift === OFF ? 'Weekly off' : picked.shift || 'Not set')], ['Punch in', r?.check_in_ist_time || 'None'], ['Punch out', r?.check_out_ist_time || 'None'], ['Total worked', r?.total_working_duration || 'None'], r?.late_minutes > 0 && ['Late by', `${r.late_minutes} min`], r?.overtime_minutes > 0 && ['Overtime', `${r.overtime_minutes} min`]].filter(Boolean).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-6 py-3"><dt className="text-ink-2">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        )}
      </Modal>
    </Card>
  );
}

export function AttendanceHistory({ mine, onCorrect }) {
  return (
    <Card title="My attendance history" flush action={onCorrect && <button type="button" onClick={() => onCorrect(isoDay())} className="btn-secondary btn-sm">Request a correction</button>}>
      <DataTable caption="My attendance history" rowKey={(r) => r.attendance_id} rows={mine.history} empty={<EmptyState icon={CalendarDays} title="No punches yet">Your check-ins and check-outs are listed here.</EmptyState>}
        columns={[
          { key: 'date', label: 'Date', render: (r) => <span className="whitespace-nowrap font-semibold">{dayText(r.attendance_date, { weekday: 'short', day: 'numeric', month: 'short' })}</span> },
          { key: 'status', label: 'Status', render: (r) => <Pill tone={r.late_minutes > 0 ? 'warn' : 'ok'} dot>{r.late_minutes > 0 ? `Late ${r.late_minutes} min` : 'Present'}</Pill> },
          { key: 'shift', label: 'Shift', className: 'min-w-40', render: (r) => r.shift_name }, { key: 'in', label: 'Punch in', render: (r) => r.check_in_ist_time }, { key: 'out', label: 'Punch out', render: (r) => r.check_out_ist_time || 'Not yet' },
          { key: 'total', label: 'Worked', render: (r) => r.total_working_duration || 'On duty' }, { key: 'ot', label: 'Overtime', render: (r) => (r.overtime_minutes > 0 ? `${r.overtime_minutes} min` : 'None') },
        ]} />
    </Card>
  );
}

const BALANCE_TONE = { CL: 'info', SL: 'ok', EL: 'plum', EmL: 'warn', CompL: 'accent' };
export function LeaveBalances({ onApply, compact }) {
  const { user } = useAuth();
  const balances = balancesFor(user.empId, leaves.use()).slice(0, 3);
  return (
    <Card title="My leave" action={!compact && <button type="button" onClick={onApply} className="btn-primary btn-sm">Apply for leave</button>}>
      <ul className={cn('grid gap-x-10', !compact && 'md:grid-cols-3')}>
        {balances.map((b, i) => (
          <li key={b.code} className={cn('py-3', compact && i > 0 && 'border-t border-line')}>
            <div className="flex items-baseline justify-between gap-3"><span className="text-sm font-medium">{b.type}</span><span className="text-sm text-ink-2"><strong className="text-xl font-semibold text-ink tabular-nums">{b.available}</strong> of {b.allocated} left</span></div>
            <Meter value={(b.available / b.allocated) * 100} tone={BALANCE_TONE[b.code]} label={`${b.type} remaining`} className="mt-2" />
            <p className="mt-1.5 text-xs text-ink-2">{b.used} used{b.pending ? `, ${b.pending} waiting for approval` : ''}</p>
          </li>
        ))}
      </ul>
      {compact && <button type="button" onClick={onApply} className="btn-primary mt-3 w-full">Apply for leave</button>}
    </Card>
  );
}

export function RecentLeave() {
  const { user } = useAuth();
  const rows = leaves.use().filter((r) => r.employeeId === user.empId);
  const cancel = (r) => { put(leaves, { ...r, status: 'Cancelled' }); toast.success('Request cancelled.'); };
  return (
    <Card title="My requests" flush action={<Link to="/leave/requests" className="btn-ghost btn-sm">All leave</Link>}>
      {rows.length ? (
        <ul className="divide-y divide-line">
          {rows.slice(0, 6).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div className="min-w-0 flex-1 basis-60"><p className="font-semibold">{r.leaveType}, {range(r)} ({plural(r.days)})</p><p className="text-sm text-ink-2">{r.reason}{r.approvedBy && `. Decided by ${r.approvedBy}`}{r.rejectionReason && `: ${r.rejectionReason}`}</p></div>
              <Pill dot>{r.status}</Pill>
              {r.status === 'Pending' && <button type="button" onClick={() => cancel(r)} className="btn-ghost btn-sm">Cancel request</button>}
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={Plane} title="You have not asked for leave yet">Requests you send appear here with their status.</EmptyState>}
    </Card>
  );
}

export function MyShifts({ usual }) {
  const { user } = useAuth();
  const shifts = useShiftPatterns();
  const changes = roster.use();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return isoDay(d); });
  return (
    <Card title="My next seven days" description="Changes made to the roster show here straight away.">
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {days.map((day, i) => {
          const id = plannedShift(user.empId, usual, day, changes);
          const s = shifts.find((x) => x.id === id);
          const moved = changes[`${user.empId}|${day}`] !== undefined;
          return (
            <li key={day} className={cn('rounded-2xl p-4', i === 0 ? 'bg-accent-soft' : 'bg-well')}>
              <p className="text-sm text-ink-2">{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayText(day, { weekday: 'long' })}, {dayText(day)}</p>
              <p className="mt-1 font-semibold">{s ? s.name : 'Weekly off'}</p>
              <p className="mb-3 text-sm tabular-nums text-ink-2">{s ? `${clockText(s.start)} to ${clockText(s.end)}` : 'Rest day'}</p>
              <Pill tone={moved ? 'warn' : s ? s.tone : 'neutral'}>{moved ? 'Changed' : s ? s.id : 'Off'}</Pill>
            </li>
          );
        })}
      </ol>
      <p className="mt-5 flex gap-2.5 text-sm text-ink-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />To swap a shift, ask your supervisor or head of department at least 24 hours before it starts.</p>
    </Card>
  );
}

export function HospitalCalendar() {
  const today = isoDay();
  const list = HOLIDAYS.filter((h) => h.date >= today).slice(0, 8);
  return (
    <Card title="Hospital calendar" description="The next hospital and public holidays" flush>
      <ul className="divide-y divide-line">
        {list.map((h) => (
          <li key={h.date} className="flex items-center gap-5 px-5 py-4 sm:px-6">
            <span className="grid h-14 w-14 shrink-0 place-content-center rounded-2xl bg-plum-soft text-center text-plum-ink"><span className="text-lg font-semibold leading-none tabular-nums">{Number(h.date.slice(8))}</span><span className="text-xs">{dayText(h.date, { month: 'short' })}</span></span>
            <div className="min-w-0 flex-1"><p className="font-semibold">{h.title}</p><p className="text-sm text-ink-2">{h.note}</p></div>
            <span className="hidden text-sm text-ink-2 sm:block">{dayText(h.date, { weekday: 'long' })}, {h.type.toLowerCase()}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
