import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, FileText, Plane, Plus, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { leaveRequests, leaveBalances, leaveCalendarData } from '../data/leaves';
import { employees } from '../data/employees';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, Card, EmptyState, Field, Modal, Pill, Ring, StatStrip, TabPanel, Tabs } from '../components/ui';
import { AiNote, Pick, useRouteTab } from '../components/ui/extras';
import { cn } from '@/utils';

const TYPES = ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Maternity Leave', 'Paternity Leave', 'Emergency Leave', 'Compensatory Leave', 'Holiday Request'];
const TONE = { 'Casual Leave': 'info', 'Sick Leave': 'crit', 'Earned Leave': 'ok', 'Maternity Leave': 'plum', 'Paternity Leave': 'plum', 'Emergency Leave': 'warn', 'Compensatory Leave': 'accent', 'Holiday Request': 'plum' };
const IMPACT = {
  'KD-EMP-0001': 'High effect on cover. Only 2 senior staff are scheduled, so a replacement is needed.',
  'KD-EMP-0002': 'Medium effect on cover. Night shift may drop below 80%, so the roster may need a change.',
  'KD-EMP-0005': 'Low effect on cover. There is enough backup, and a shift swap would close the gap.',
};
const PATHS = { requests: '/leave/requests', pending: '/leave/pending', calendar: '/leave/calendar', balance: '/leave/balance' };
const plural = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const shortDate = (d) => new Date(`${d}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const range = (r) => (r.from === r.to ? shortDate(r.from) : `${shortDate(r.from)} to ${shortDate(r.to)}`);
const daysBetween = (a, b) => (a && b ? Math.round((new Date(b) - new Date(a)) / 864e5) + 1 : 0);

function ApplyModal({ people, me, onClose, onSubmit }) {
  const [form, setForm] = useState({ empId: me, type: TYPES[0], from: '', to: '', reason: '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const days = daysBetween(form.from, form.to);
  const wrong = form.from && form.to && days < 1;
  return (
    <Modal open onClose={onClose} icon={Plane} title="Apply for leave" description="Your approver sees how it affects cover."
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="leave-form" className="btn-primary">Send request</button></>}>
      <form id="leave-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (!wrong) onSubmit({ ...form, days }); }}>
        {people && <div className="sm:col-span-2"><Field label="For"><select value={form.empId} onChange={set('empId')} className="input-field">{people.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.department}</option>)}</select></Field></div>}
        <div className="sm:col-span-2"><Field label="Kind of leave"><select value={form.type} onChange={set('type')} className="input-field">{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field></div>
        <Field label="First day" required><input type="date" required value={form.from} onChange={set('from')} className="input-field" /></Field>
        <Field label="Last day" required error={wrong && 'Choose a day on or after the first day.'} hint={days > 0 ? plural(days) : undefined}><input type="date" required min={form.from} value={form.to} onChange={set('to')} aria-invalid={wrong || undefined} className="input-field" /></Field>
        <div className="sm:col-span-2"><Field label="Reason" required><textarea required rows={3} value={form.reason} onChange={set('reason')} className="input-field" /></Field></div>
        {people && IMPACT[form.empId] && <AiNote className="sm:col-span-2">{IMPACT[form.empId]}</AiNote>}
      </form>
    </Modal>
  );
}

function Requests({ rows, onDecide, self }) {
  if (!rows.length) return <div className="surface"><EmptyState icon={FileText} title={self ? 'You have not asked for leave yet' : 'Nothing is waiting here'}>{self ? 'Requests you send appear here with their status.' : 'New requests appear as soon as staff send them.'}</EmptyState></div>;
  return (
    <ul className="surface divide-y divide-line overflow-hidden">
      {rows.map((r) => (
        <li key={r.id} className="grid gap-x-8 gap-y-4 px-5 py-5 sm:px-6 lg:grid-cols-[15rem_1fr_auto] lg:items-center">
          <div className="flex items-center gap-3.5"><Avatar name={r.employeeName} tone={TONE[r.leaveType]} /><div className="min-w-0"><p className="truncate font-semibold">{r.employeeName}</p><p className="text-sm text-ink-2">{r.department}</p></div></div>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-lg font-semibold tabular-nums">{range(r)}</span><span className="text-ink-2">{plural(r.days)}</span><Pill tone={TONE[r.leaveType]}>{r.leaveType}</Pill></p>
            <p className="mt-1 text-sm text-ink-2">{r.reason}{r.rejectionReason && ` Rejected: ${r.rejectionReason}`}{r.approvedBy && ` Decided by ${r.approvedBy}.`}</p>
            {onDecide && r.status === 'Pending' && IMPACT[r.employeeId] && <AiNote className="mt-3">{IMPACT[r.employeeId]}</AiNote>}
          </div>
          {onDecide && r.status === 'Pending' ? <div className="flex gap-2.5"><button type="button" onClick={() => onDecide(r, 'Approved')} className="btn-primary flex-1"><Check className="h-4 w-4" aria-hidden />Approve</button><button type="button" onClick={() => onDecide(r, 'Rejected')} className="btn-secondary flex-1"><X className="h-4 w-4" aria-hidden />Reject</button></div> : <Pill dot className="justify-self-start lg:justify-self-end">{r.status}</Pill>}
        </li>
      ))}
    </ul>
  );
}

function LeaveCalendar({ requests, names }) {
  const [month, setMonth] = useState(() => new Date(2026, 8, 1));
  const y = month.getFullYear();
  const m = month.getMonth();
  const blanks = (month.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date().toDateString();
  const move = (n) => setMonth(new Date(y, m + n, 1));
  return (
    <Card title={month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} description={names ? 'Who is away, and hospital holidays' : 'Hospital holidays and how many people are away'}
      action={<div className="flex items-center"><button type="button" className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" /></button><button type="button" className="btn-ghost btn-sm" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Today</button><button type="button" className="icon-btn" aria-label="Next month" onClick={() => move(1)}><ChevronRight className="h-5 w-5" /></button></div>}>
      <div key={month.getTime()} className="grid animate-fade-in grid-cols-7 gap-1 sm:gap-2">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="pb-1 text-center text-xs font-medium text-ink-2">{d}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
          const info = leaveCalendarData[key];
          const away = requests.filter((r) => r.status !== 'Rejected' && r.from <= key && r.to >= key);
          const isToday = new Date(y, m, i + 1).toDateString() === today;
          return (
            <div key={key} className={cn('min-h-14 rounded-xl p-1.5 sm:min-h-24 sm:rounded-2xl sm:p-2.5', info?.holiday ? 'bg-plum-soft' : (blanks + i) % 7 === 6 ? 'bg-well-2' : 'bg-well')}>
              <span className={cn('inline-grid h-7 min-w-7 place-items-center rounded-full text-sm font-semibold tabular-nums', isToday && 'bg-accent text-on-accent')}>{i + 1}</span>
              {info?.holiday && <span className="block truncate text-xs font-semibold text-plum-ink">{info.holidayName}</span>}
              {names ? <>
                {away.slice(0, 2).map((r) => <span key={r.id} className={cn('mt-1 hidden truncate rounded-lg px-1.5 py-0.5 text-xs font-medium sm:block', { info: 'bg-info-soft text-info-ink', crit: 'bg-crit-soft text-crit-ink', ok: 'bg-ok-soft text-ok-ink', warn: 'bg-warn-soft text-warn-ink' }[TONE[r.leaveType]] || 'bg-plum-soft text-plum-ink')}>{r.employeeName}</span>)}
                {away.length > 2 && <span className="hidden text-xs text-ink-2 sm:block">and {away.length - 2} more</span>}
                {away.length > 0 && <span className="mt-0.5 block text-center text-xs font-semibold text-accent-ink sm:hidden">{away.length}<span className="sr-only"> away</span></span>}
              </> : info?.onLeave > 0 && <span className="mt-1 hidden text-xs text-ink-2 sm:block">{info.onLeave} away</span>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Balances({ balances }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {balances.map((b) => (
        <li key={b.type} className="surface flex items-center gap-6 p-6">
          <Ring size={116} stroke={11} value={(b.available / b.allocated) * 100} tone={TONE[b.type]} label={`${b.available} of ${b.allocated} days left`}><span className="text-3xl font-semibold leading-none tabular-nums">{b.available}</span><span className="text-xs text-ink-2">left</span></Ring>
          <div><h3 className="text-lg font-semibold">{b.type}</h3><p className="mt-1 text-sm text-ink-2">{plural(b.allocated)} a year</p><p className="text-sm text-ink-2">{b.used} used{b.pending > 0 && `, ${b.pending} waiting`}</p></div>
        </li>
      ))}
    </ul>
  );
}

export default function Leave() {
  const { user, canApproveLeave } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useRouteTab(PATHS);
  const [requests, setRequests] = useState(leaveRequests);
  const [balances, setBalances] = useState(leaveBalances);
  const [status, setStatus] = useState('All');
  const approver = canApproveLeave();
  const applying = pathname === '/leave/apply';

  const visible = useMemo(() => requests.filter((r) => (approver ? !user.deptScope || r.department === user.deptScope : r.employeeId === user.empId)), [requests, approver, user]);
  const pending = visible.filter((r) => r.status === 'Pending');
  const people = approver && [{ id: user.empId, name: `${user.name} (you)`, department: user.dept }, ...employees.filter((e) => !user.deptScope || e.department === user.deptScope).slice(0, 25)];
  const count = (s) => visible.filter((r) => r.status === s).length;

  const decide = (r, next) => { setRequests((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: next, approvedBy: user.name } : x))); toast.success(`${r.employeeName}’s leave ${next.toLowerCase()}.`); };
  const submit = (form) => {
    const who = people?.find((p) => p.id === form.empId);
    const own = form.empId === user.empId;
    setRequests((prev) => [{ id: `LR-${Date.now()}`, employeeId: form.empId, employeeName: own ? user.name : who.name, department: own ? user.deptScope || user.dept : who.department, leaveType: form.type, from: form.from, to: form.to, days: form.days, reason: form.reason, status: 'Pending', approvedBy: null }, ...prev]);
    if (own) setBalances((prev) => prev.map((b) => (b.type === form.type ? { ...b, pending: b.pending + form.days, available: Math.max(0, b.available - form.days) } : b)));
    toast.success('Leave request sent.');
    navigate('/leave/requests');
  };

  const view = tab === 'pending' && !approver ? 'requests' : tab;
  const tabs = [{ id: 'requests', label: approver ? 'All requests' : 'My requests', icon: FileText }, approver && { id: 'pending', label: 'To decide', icon: Clock, count: pending.length }, { id: 'calendar', label: 'Calendar', icon: CalendarDays }, { id: 'balance', label: 'My balance', icon: Plane }].filter(Boolean);

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Leave" description={approver ? (user.deptScope ? `${user.deptScope} team requests, and your own leave` : 'Requests from every department, and your own leave') : 'Your requests, balance and hospital holidays'} items={[{ label: 'Planning' }, { label: 'Leave' }]} action={<button type="button" className="btn-primary" onClick={() => navigate('/leave/apply')}><Plus className="h-4 w-4" aria-hidden />Apply for leave</button>} />
      {approver && <StatStrip items={[{ label: 'To decide', value: pending.length, tone: pending.length ? 'warn' : 'ok' }, { label: 'Approved', value: count('Approved'), tone: 'ok' }, { label: 'Rejected', value: count('Rejected') }, { label: 'Days requested', value: visible.reduce((n, r) => n + r.days, 0) }]} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label="Leave views" value={view} onChange={setTab} tabs={tabs} />
        {view === 'requests' && approver && <Pick label="Status" value={status} onChange={setStatus} options={[['All', 'Any status'], 'Pending', 'Approved', 'Rejected']} />}
      </div>
      <TabPanel value={view}>
        {view === 'requests' && <Requests self={!approver} onDecide={approver && decide} rows={visible.filter((r) => status === 'All' || r.status === status)} />}
        {view === 'pending' && <Requests onDecide={decide} rows={pending} />}
        {view === 'calendar' && <LeaveCalendar requests={visible} names={approver} />}
        {view === 'balance' && <Balances balances={balances} />}
      </TabPanel>
      {applying && <ApplyModal people={people} me={user.empId} onClose={() => navigate('/leave/requests')} onSubmit={submit} />}
    </div>
  );
}
