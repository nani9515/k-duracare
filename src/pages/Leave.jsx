import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarOff, Check, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getAllEmployees } from '../services/employeeService';
import { HOLIDAYS, holidayOn } from '../data/leaves';
import { OFF, balancesFor, dayText, decideLeave, leaves, plannedShift, roster } from '../data/live';
import { isoDay } from '../utils/time';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { LeaveModal } from '../components/selfservice';
import { Avatar, Card, EmptyState, Field, Meter, Modal, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { AiNote, Pick, SearchBox, usePager, useRouteTab } from '../components/ui/extras';
import { cn } from '@/utils';

const PATHS = { requests: '/leave/requests', pending: '/leave/pending', calendar: '/leave/calendar', balance: '/leave/balance' };
const range = (r) => (r.from === r.to ? dayText(r.from) : `${dayText(r.from)} to ${dayText(r.to)}`);
const daysOf = (n) => `${n} ${Number(n) === 1 ? 'day' : 'days'}`;

/** What approving this request does to the department on its hardest day. */
function impactOf(req, rows, changes) {
  const staff = getAllEmployees().filter((e) => e.department === req.department);
  if (!staff.length) return null;
  let worst = null;
  const last = new Date(`${req.to}T12:00`);
  for (let d = new Date(`${req.from}T12:00`), i = 0; d <= last && i < 31; d.setDate(d.getDate() + 1), i += 1) {
    const day = isoDay(d);
    const away = new Set(rows.filter((r) => r.status === 'Approved' && r.from <= day && r.to >= day).map((r) => r.employeeId));
    const working = staff.filter((e) => e.id !== req.employeeId && e.status !== 'On Leave' && !away.has(e.id) && plannedShift(e.id, e.shift, day, changes) !== OFF).length;
    const cover = Math.round((working / staff.length) * 100);
    if (!worst || cover < worst.cover) worst = { day, working, cover };
  }
  return worst && { ...worst, staff: staff.length, level: worst.cover < 65 ? 'High' : worst.cover < 80 ? 'Medium' : 'Low' };
}

function RequestList({ rows, all, onReject, empty }) {
  const { user, canApproveLeave } = useAuth();
  const changes = roster.use();
  const { rows: page, pager } = usePager(rows, 8);
  if (!rows.length) return <EmptyState icon={CalendarOff} title={empty} />;
  return (
    <>
      <ul className="divide-y divide-line">
        {page.map((r) => {
          const mine = r.employeeId === user.empId;
          const decides = canApproveLeave() && !mine && r.status === 'Pending';
          const impact = decides ? impactOf(r, all, changes) : null;
          return (
            <li key={r.id} className="grid gap-x-8 gap-y-3 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="flex gap-4">
                <Avatar name={r.employeeName} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.employeeName}{mine && <span className="font-normal text-ink-2"> (you)</span>}</p>
                  <p className="text-sm text-ink-2">{r.department}, {r.employeeId}. Applied {dayText(r.appliedOn)}</p>
                  <p className="mt-2"><span className="font-semibold">{r.leaveType}</span>, <span className="tabular-nums">{range(r)}</span>, {daysOf(r.days)}</p>
                  <p className="text-sm text-ink-2">{r.reason || 'No reason given'}</p>
                  {r.approvedBy && <p className="mt-1 text-sm text-ink-2">{r.status} by {r.approvedBy}{r.rejectionReason ? `: ${r.rejectionReason}` : ''}</p>}
                  {impact && <AiNote className="mt-3">{impact.level} staffing risk. If you approve, {impact.working} of {impact.staff} {r.department} staff are working on {dayText(impact.day)}, the thinnest day.</AiNote>}
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-2 lg:justify-end">
                <Pill dot>{r.status}</Pill>
                {decides && <><button type="button" className="btn-ghost btn-sm" onClick={() => onReject(r)} aria-label={`Reject ${r.employeeName}`}><X className="h-4 w-4" aria-hidden />Reject</button><button type="button" className="btn-primary btn-sm" onClick={() => { decideLeave(r, 'Approved'); toast.success(`${r.employeeName}’s leave was approved.`); }} aria-label={`Approve ${r.employeeName}`}><Check className="h-4 w-4" aria-hidden />Approve</button></>}
                {mine && r.status === 'Pending' && <button type="button" className="btn-ghost btn-sm" onClick={() => { decideLeave(r, 'Cancelled'); toast.success('Request cancelled.'); }}>Cancel request</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {pager}
    </>
  );
}

function Calendar({ rows }) {
  const [at, setAt] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [picked, setPicked] = useState(isoDay());
  const today = isoDay();
  const first = new Date(at.y, at.m, 1);
  const count = new Date(at.y, at.m + 1, 0).getDate();
  const cells = [...Array((first.getDay() + 6) % 7).fill(null), ...Array.from({ length: count }, (_, i) => isoDay(new Date(at.y, at.m, i + 1)))];
  const live = rows.filter((r) => ['Approved', 'Pending'].includes(r.status));
  const on = (day) => live.filter((r) => r.from <= day && r.to >= day);
  const move = (by) => setAt(({ y, m }) => { const d = new Date(y, m + by, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const list = on(picked);
  const holiday = holidayOn(picked);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.7fr_1fr]">
      <Card title={first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} description="Staff leave and hospital holidays"
        action={<span className="flex"><button type="button" className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" /></button><button type="button" className="icon-btn" aria-label="Next month" onClick={() => move(1)}><ChevronRight className="h-5 w-5" /></button></span>}>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="pb-1 text-center text-xs text-ink-2">{d}</span>)}
          {cells.map((day, i) => {
            if (!day) return <span key={`e${i}`} />;
            const off = on(day); const h = holidayOn(day);
            return (
              <button key={day} type="button" onClick={() => setPicked(day)} aria-pressed={picked === day} aria-label={`${dayText(day, { day: 'numeric', month: 'long' })}. ${off.length} on leave${h ? `. ${h.title}` : ''}`}
                className={cn('flex min-h-16 flex-col items-start gap-1 rounded-2xl p-2 text-left transition-[background-color,box-shadow] sm:min-h-20 sm:p-2.5', h ? 'bg-plum-soft text-plum-ink' : day === today ? 'bg-accent-soft' : 'bg-well hover:bg-well-2', picked === day && 'shadow-[inset_0_0_0_2px_var(--accent)]')}>
                <span className={cn('text-sm font-semibold tabular-nums', day === today && 'text-accent-ink')}>{Number(day.slice(8))}</span>
                {h && <span className="hidden w-full truncate text-xs sm:block">{h.title}</span>}
                {off.length > 0 && <span className="mt-auto flex flex-wrap gap-1" aria-hidden>{off.slice(0, 4).map((r) => <span key={r.id} className={cn('h-2 w-2 rounded-full', r.status === 'Approved' ? 'bg-ok' : 'bg-warn')} />)}{off.length > 4 && <span className="text-xs leading-none">+{off.length - 4}</span>}</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">{[['bg-accent', 'Today'], ['bg-ok', 'Approved leave'], ['bg-warn', 'Waiting'], ['bg-plum', 'Holiday']].map(([c, t]) => <span key={t} className="flex items-center gap-2"><span className={cn('h-2.5 w-2.5 rounded-full', c)} aria-hidden />{t}</span>)}</p>
      </Card>
      <div className="space-y-5">
        <Card title={dayText(picked, { weekday: 'long', day: 'numeric', month: 'long' })} flush>
          {holiday && <p className="border-b border-line px-5 pb-4 sm:px-6"><span className="font-semibold text-plum-ink">{holiday.title}</span>, {holiday.type.toLowerCase()}. <span className="text-ink-2">{holiday.note}</span></p>}
          {list.length ? <ul className="divide-y divide-line">{list.map((r) => <li key={r.id} className="flex items-center gap-3 px-5 py-3 sm:px-6"><Avatar name={r.employeeName} size="sm" /><span className="min-w-0 flex-1"><span className="block font-semibold">{r.employeeName}</span><span className="block text-sm text-ink-2">{r.leaveType}, {range(r)}</span></span><Pill dot>{r.status}</Pill></li>)}</ul> : <p className="px-5 pb-5 text-ink-2 sm:px-6">Nobody is on leave.</p>}
        </Card>
        <Card title="Next holidays" flush><ul className="divide-y divide-line">{HOLIDAYS.filter((h) => h.date >= today).slice(0, 4).map((h) => <li key={h.date} className="flex justify-between gap-4 px-5 py-3 sm:px-6"><span className="font-medium">{h.title}</span><span className="tabular-nums text-ink-2">{dayText(h.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span></li>)}</ul></Card>
      </div>
    </div>
  );
}

function Balance({ rows }) {
  const { user } = useAuth();
  const mine = rows.filter((r) => r.employeeId === user.empId);
  return (
    <div className="space-y-5">
      <Card title="My leave this year" description="Approved and waiting requests are already counted">
        <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {balancesFor(user.empId, rows).map((b) => <li key={b.code}><p className="flex items-baseline justify-between gap-3"><span className="font-semibold">{b.type}</span><span className="text-sm text-ink-2">of {b.allocated} days</span></p><p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{b.available}<span className="ml-2 text-base font-normal text-ink-2">left</span></p><Meter value={(b.available / b.allocated) * 100} tone={b.available / b.allocated < 0.25 ? 'warn' : 'accent'} label={`${b.type} left`} className="mt-3 h-2.5" /><p className="mt-2 text-sm text-ink-2">{b.used} used{b.pending ? `, ${b.pending} waiting` : ''}</p></li>)}
        </ul>
      </Card>
      <Card title="My requests" flush><RequestList rows={mine} all={rows} empty="You have not applied for leave yet" /></Card>
    </div>
  );
}

export default function Leave() {
  const { canApproveLeave, canViewTeamAttendance } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useRouteTab(PATHS);
  const [applying, setApplying] = useState(false);
  const [rejecting, setRejecting] = useState(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const rows = leaves.use();
  const today = isoDay();
  const team = canApproveLeave() || canViewTeamAttendance();
  const pending = rows.filter((r) => r.status === 'Pending');
  const count = (s) => rows.filter((r) => r.status === s).length;
  const found = useMemo(() => rows.filter((r) => (!status || r.status === status) && `${r.employeeName} ${r.department} ${r.leaveType} ${r.employeeId}`.toLowerCase().includes(q.toLowerCase())), [rows, status, q]);
  const close = () => { setApplying(false); if (pathname === '/leave/apply') navigate(PATHS.requests); };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Leave" description={team ? 'Requests, holidays and who is away' : 'Your requests, balance and hospital holidays'} items={[{ label: 'Workforce' }, { label: 'Leave' }]} action={<button type="button" className="btn-primary" onClick={() => setApplying(true)}><Plus className="h-4 w-4" aria-hidden />Apply for leave</button>} />
      <StatStrip items={[
        { label: 'Waiting for a decision', value: pending.length, tone: pending.length ? 'warn' : 'neutral' }, { label: 'Approved', value: count('Approved'), tone: 'ok' },
        { label: team ? 'Away today' : 'Days off today', value: rows.filter((r) => r.status === 'Approved' && r.from <= today && r.to >= today).length }, { label: 'Rejected', value: count('Rejected'), tone: 'neutral' },
      ]} />
      <Tabs label="Leave views" value={tab} onChange={setTab} tabs={[{ id: 'requests', label: team ? 'All requests' : 'My requests', count: rows.length }, { id: 'pending', label: 'Pending action', count: pending.length }, { id: 'calendar', label: 'Hospital calendar' }, { id: 'balance', label: 'My leave balance' }]} />
      <TabPanel value={tab}>
        {tab === 'requests' && (
          <Card flush>
            <div className="flex flex-wrap gap-3 border-b border-line p-4 sm:px-6"><SearchBox label="Search requests" placeholder="Name, department or leave type" value={q} onChange={setQ} /><Pick label="Status" value={status} onChange={setStatus} options={[['', 'All statuses'], 'Pending', 'Approved', 'Rejected', 'Cancelled']} /></div>
            <RequestList rows={found} all={rows} onReject={setRejecting} empty="No requests match" />
          </Card>
        )}
        {tab === 'pending' && <Card flush><RequestList rows={pending} all={rows} onReject={setRejecting} empty="Nothing is waiting for a decision" /></Card>}
        {tab === 'calendar' && <Calendar rows={rows} />}
        {tab === 'balance' && <Balance rows={rows} />}
      </TabPanel>
      <LeaveModal open={applying || pathname === '/leave/apply'} onClose={close} />
      {rejecting && (
        <Modal open size="sm" onClose={() => setRejecting(null)} icon={X} title={`Reject ${rejecting.employeeName}’s leave?`} description={`${rejecting.leaveType}, ${range(rejecting)}. They see the reason you give.`} footer={<><button type="button" className="btn-secondary" onClick={() => setRejecting(null)}>Keep waiting</button><button type="submit" form="reject-form" className="btn-danger">Reject leave</button></>}>
          <form id="reject-form" onSubmit={(e) => { e.preventDefault(); decideLeave(rejecting, 'Rejected', new FormData(e.currentTarget).get('reason').trim()); toast.success(`${rejecting.employeeName}’s leave was rejected.`); setRejecting(null); }}><Field label="Reason" required><textarea name="reason" rows={3} required className="input-field" /></Field></form>
        </Modal>
      )}
    </div>
  );
}
