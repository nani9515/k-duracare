import { useState } from 'react';
import { CalendarDays, ClipboardPen, Info, Plane } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Card, DataTable, Field, Meter, Modal, Pill, TONES } from '../ui';
import { cn } from '@/utils';
import { BALANCES, DAY_TYPES, HOLIDAYS, LEADING_BLANKS, MY_SHIFTS, SEPTEMBER } from './data';

const DayPill = ({ type }) => <Pill tone={DAY_TYPES[type].tone} dot>{DAY_TYPES[type].label}</Pill>;

export function CorrectionModal({ open, onClose, date }) {
  const [form, setForm] = useState({ type: 'Missing Punch Out', time: '14:07', reason: '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    onClose();
    setForm((f) => ({ ...f, reason: '' }));
    toast.success('Correction sent to your supervisor and the attendance officer.');
  };
  return (
    <Modal open={open} onClose={onClose} icon={ClipboardPen} title="Request a correction" description="For a missed or wrong punch."
      footer={<><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" form="correction" className="btn-primary">Send request</button></>}>
      <form id="correction" key={date} onSubmit={submit} className="space-y-4">
        <Field label="What needs correcting">
          <select value={form.type} onChange={set('type')} className="input-field">
            <option>Missing Punch Out</option><option>Missing Punch In</option>
            <option value="Late Regularization">Late Regularization (Emergency On-Duty)</option>
            <option value="Shift Correction">Shift Swap Correction</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><input type="date" name="date" defaultValue={date} required className="input-field" /></Field>
          <Field label="Actual time"><input type="time" value={form.time} onChange={set('time')} required className="input-field" /></Field>
        </div>
        <Field label="Reason" required><textarea rows={3} value={form.reason} onChange={set('reason')} required placeholder="For example, an emergency handover ran late" className="input-field" /></Field>
        <p className="flex gap-2.5 text-sm text-ink-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Your supervisor reviews it first, then HR or the attendance officer.</p>
      </form>
    </Modal>
  );
}

export function LeaveModal({ open, onClose }) {
  const [form, setForm] = useState({ type: 'Casual Leave', from: '2026-09-28', to: '2026-09-29', reason: '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const days = Math.round((new Date(form.to) - new Date(form.from)) / 864e5) + 1;
  // A holiday request has no balance to run out of.
  const left = BALANCES.find((b) => b.name === form.type)?.available ?? Infinity;
  const over = days > left;
  const submit = (e) => {
    e.preventDefault();
    onClose();
    toast.success(`${form.type} request sent to your HOD and HR.`);
  };
  return (
    <Modal open={open} onClose={onClose} icon={Plane} title="Apply for leave"
      footer={<><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" form="leave-form" disabled={over || !(days > 0)} className="btn-primary">Send request</button></>}>
      <form id="leave-form" onSubmit={submit} className="space-y-4">
        <Field label="Leave type">
          <select value={form.type} onChange={set('type')} className="input-field">
            {BALANCES.map((b) => <option key={b.code} value={b.name}>{b.name} ({b.available} days left)</option>)}
            <option value="Holiday Request">Holiday request</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From"><input type="date" value={form.from} onChange={set('from')} required className="input-field" /></Field>
          <Field label="To"><input type="date" min={form.from} value={form.to} onChange={set('to')} required className="input-field" /></Field>
        </div>
        <p aria-live="polite" className={cn('rounded-xl px-4 py-3 text-sm', over || !(days > 0) ? 'bg-crit-soft text-crit-ink' : 'bg-well text-ink-2')}>
          {!(days > 0) ? 'The end date is before the start date.' : over ? `That is ${days} days and you have ${left} left.` : `${days} ${days === 1 ? 'day' : 'days'}.${Number.isFinite(left) ? ` You will have ${left - days} left.` : ' Your HOD decides.'}`}
        </p>
        <Field label="Reason" required><textarea rows={3} value={form.reason} onChange={set('reason')} required className="input-field" /></Field>
      </form>
    </Modal>
  );
}

export function AttendanceCalendar({ onCorrect }) {
  const [picked, setPicked] = useState(null);
  return (
    <Card title="September 2026" description="Choose a day to see its punches."
      action={<ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">{Object.values(DAY_TYPES).slice(0, 5).map((t) => <li key={t.label} className="flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', TONES[t.tone].solid)} aria-hidden />{t.label}</li>)}</ul>}>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="pb-1 text-center text-xs font-medium text-ink-2">{d}</div>)}
        {Array.from({ length: LEADING_BLANKS }, (_, i) => <span key={`b${i}`} />)}
        {SEPTEMBER.map((d) => {
          const t = DAY_TYPES[d.type];
          return (
            <button key={d.day} type="button" onClick={() => setPicked(d)} aria-label={`${d.day} September, ${t.label}${d.isToday ? ', today' : ''}`} aria-current={d.isToday ? 'date' : undefined}
              className={cn('flex min-h-14 flex-col justify-between rounded-xl p-1.5 text-left transition-shadow hover:ring-2 hover:ring-line-2 sm:min-h-20 sm:rounded-2xl sm:p-2.5', d.type === 'future' ? 'bg-well text-ink-2' : TONES[t.tone].soft, d.isToday && 'ring-2 ring-accent hover:ring-accent')}>
              <span className="font-semibold tabular-nums">{d.day}</span>
              <span className="hidden truncate text-xs sm:block">{d.total !== '—' && d.type === 'present' ? d.total : t.label}</span>
              <span className={cn('h-1.5 w-1.5 rounded-full sm:hidden', TONES[t.tone].solid)} aria-hidden />
            </button>
          );
        })}
      </div>
      <Modal open={Boolean(picked)} onClose={() => setPicked(null)} size="sm" icon={CalendarDays} title={picked ? `${picked.day} September 2026` : 'Day'}
        footer={onCorrect && <button type="button" className="btn-primary w-full" onClick={() => { const day = `2026-09-${String(picked.day).padStart(2, '0')}`; setPicked(null); onCorrect(day); }}>Request a correction for this day</button>}>
        {picked && (
          <dl className="divide-y divide-line text-sm">
            {[['Status', <DayPill key="s" type={picked.type} />], ['Shift', picked.shift], ['Punch in', picked.in], ['Punch out', picked.out], ['Total worked', picked.total], picked.overtime && ['Overtime', picked.overtime]].filter(Boolean).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-6 py-3"><dt className="text-ink-2">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        )}
      </Modal>
    </Card>
  );
}

export function AttendanceHistory({ onCorrect }) {
  return (
    <Card title="My attendance history" flush action={<button type="button" onClick={() => onCorrect('2026-09-24')} className="btn-secondary btn-sm">Request a correction</button>}>
      <DataTable caption="My attendance in September 2026" rowKey={(d) => d.day} rows={SEPTEMBER.filter((d) => d.type !== 'future').reverse()}
        columns={[
          { key: 'day', label: 'Date', render: (d) => <span className="whitespace-nowrap font-semibold">{d.day} Sep 2026</span> },
          { key: 'type', label: 'Status', render: (d) => <DayPill type={d.type} /> },
          { key: 'shift', label: 'Shift', className: 'min-w-48' }, { key: 'in', label: 'Punch in' }, { key: 'out', label: 'Punch out' }, { key: 'total', label: 'Total worked' },
        ]} />
    </Card>
  );
}

export function LeaveBalances({ onApply, compact }) {
  return (
    <Card title="My leave" action={!compact && <button type="button" onClick={onApply} className="btn-primary btn-sm">Apply for leave</button>}>
      <ul className={cn('grid gap-x-10', !compact && 'md:grid-cols-3')}>
        {BALANCES.map((b, i) => (
          <li key={b.code} className={cn('py-3', compact && i > 0 && 'border-t border-line')}>
            <div className="flex items-baseline justify-between gap-3"><span className="text-sm font-medium">{b.name}</span><span className="text-sm text-ink-2"><strong className="text-xl font-semibold text-ink tabular-nums">{b.available}</strong> of {b.allocated} left</span></div>
            <Meter value={(b.available / b.allocated) * 100} tone={b.tone} label={`${b.name} remaining`} className="mt-2" />
            <p className="mt-1.5 text-xs text-ink-2">{b.used} used{b.pending ? `, ${b.pending} waiting for approval` : ''}</p>
          </li>
        ))}
      </ul>
      {compact && <button type="button" onClick={onApply} className="btn-primary mt-3 w-full">Apply for leave</button>}
    </Card>
  );
}

export function RecentLeave() {
  return (
    <Card title="Recent requests">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-semibold">Casual Leave, 25 Sep 2026 (1 day)</p><p className="text-sm text-ink-2">Family medical requirement. Applied 22 Sep.</p></div>
        <Pill tone="warn" dot>Pending HOD approval</Pill>
      </div>
    </Card>
  );
}

export function MyShifts() {
  return (
    <Card title="My next shifts" description="Assigned by the Nursing Superintendent and HOD.">
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {MY_SHIFTS.map((s, i) => (
          <li key={s.day} className={cn('rounded-2xl p-4', i === 0 ? 'bg-accent-soft' : 'bg-well')}>
            <p className="text-sm text-ink-2">{s.day}{s.weekday && `, ${s.weekday}`}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{s.time}</p>
            <p className="mb-3 text-sm text-ink-2">{s.name}</p>
            <Pill tone={s.tone}>{s.note}</Pill>
          </li>
        ))}
      </ol>
      <p className="mt-5 flex gap-2.5 text-sm text-ink-2"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />To swap a shift, ask your Nursing Supervisor or HOD at least 24 hours before it starts.</p>
    </Card>
  );
}

export function HospitalCalendar() {
  return (
    <Card title="Hospital calendar" description="Holidays, September to November 2026" flush>
      <ul className="divide-y divide-line">
        {HOLIDAYS.map((h) => {
          const [d, m] = h.date.split(' ');
          return (
            <li key={h.date} className="flex items-center gap-5 px-5 py-4 sm:px-6">
              <span className="grid h-14 w-14 shrink-0 place-content-center rounded-2xl bg-plum-soft text-center text-plum-ink"><span className="text-lg font-semibold leading-none tabular-nums">{Number(d)}</span><span className="text-xs">{m}</span></span>
              <div className="min-w-0 flex-1"><p className="font-semibold">{h.title}</p><p className="text-sm text-ink-2">{h.note}</p></div>
              <span className="hidden text-sm text-ink-2 sm:block">{h.type}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
