import { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Pencil, Plus } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { employees } from '../data/employees';
import { SHIFT_PATTERNS } from '../data/shiftPatterns';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { MyShifts } from '../components/selfservice';
import { AnimatedNumber, Avatar, Card, DataTable, EmptyState, Field, Modal, TabPanel, Tabs, TONES } from '../components/ui';
import { SearchBox, ShiftChip, usePager, useRouteTab } from '../components/ui/extras';
import { cn } from '@/utils';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const COVER = [
  { dept: 'ICU', A: 14, B: 12, C: 10, G: 0 }, { dept: 'OPD', A: 20, B: 16, C: 4, G: 8 }, { dept: 'OT', A: 8, B: 6, C: 4, G: 2 }, { dept: 'Wards', A: 22, B: 18, C: 14, G: 0 },
  { dept: 'Lab', A: 6, B: 4, C: 2, G: 4 }, { dept: 'Pharmacy', A: 4, B: 3, C: 2, G: 2 }, { dept: 'Reception', A: 4, B: 3, C: 0, G: 4 }, { dept: 'Housekeeping', A: 10, B: 8, C: 6, G: 4 },
];
// Shifts rotate forwards with a day off, so nobody goes from a night straight into a morning.
const ROTA = ['A', 'A', 'B', 'B', 'Off', 'C', 'C', 'Off', 'G', 'G', 'Off'];
const ROSTER = employees.slice(0, 40).map((e, i) => ({ ...e, schedule: DAYS.map((_, d) => ROTA[(i * 3 + d) % ROTA.length]) }));
const PATHS = { overview: '/shifts', roster: '/shifts/roster', coverage: '/shifts/coverage' };
const hours = (t) => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
const spans = (s) => { const a = hours(s.start); const b = hours(s.end); return b > a ? [[a, b]] : [[a, 24], [0, b]]; };
const length = (s) => (hours(s.end) - hours(s.start) + 24) % 24;

function ShiftForm({ shift, onClose, onSave }) {
  return (
    <Modal open onClose={onClose} icon={Clock} title={shift.id ? `Edit the ${shift.name.toLowerCase()} shift` : 'Add a shift'} description="Staff on this shift see the new times straight away."
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="shift-form" className="btn-primary">Save shift</button></>}>
      <form id="shift-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); onSave(Object.fromEntries(new FormData(e.currentTarget))); }}>
        <div className="sm:col-span-2"><Field label="Name" required><input name="name" required defaultValue={shift.name} className="input-field" /></Field></div>
        <Field label="Starts"><input type="time" name="start" required defaultValue={shift.start} className="input-field" /></Field>
        <Field label="Ends" hint="An earlier time means the next day."><input type="time" name="end" required defaultValue={shift.end} className="input-field" /></Field>
      </form>
    </Modal>
  );
}

function Overview({ shifts, onEdit }) {
  const total = shifts.reduce((n, s) => n + s.staff, 0) || 1;
  const now = new Date().getHours() + new Date().getMinutes() / 60;
  return (
    <div className="space-y-5">
      <Card title="Around the clock" description="Each overlap is a handover">
        <div className="custom-scrollbar overflow-x-auto pb-1" tabIndex={0} role="region" aria-label="Shifts across 24 hours">
          <div className="relative min-w-[40rem] pb-7 pt-3">
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h} className="absolute bottom-0 top-0 border-l border-line" style={{ left: `calc(6.5rem + (100% - 8rem) * ${h / 24})` }} aria-hidden><span className="absolute bottom-0 -translate-x-1/2 bg-transparent text-xs tabular-nums text-ink-2">{String(h).padStart(2, '0')}</span></span>)}
            <ul className="relative space-y-2.5">
              {shifts.map((s) => (
                <li key={s.id} className="flex items-center">
                  <span className="w-[6.5rem] shrink-0 truncate pr-3 text-sm font-semibold">{s.name}</span>
                  <span className="relative mr-6 h-12 flex-1">
                    {spans(s).map(([a, b]) => <span key={a} className={cn('absolute inset-y-0 flex items-center overflow-hidden rounded-2xl px-3.5 text-sm font-semibold tabular-nums', TONES[s.tone].solid, 'text-on-accent')} style={{ left: `${(a / 24) * 100}%`, width: `${((b - a) / 24) * 100}%` }}>{(a > 0 || spans(s).length === 1) && <span className="truncate">{s.start} to {s.end}</span>}</span>)}
                  </span>
                </li>
              ))}
            </ul>
            <span className="absolute bottom-5 top-0 w-0.5 rounded-full bg-ink" style={{ left: `calc(6.5rem + (100% - 8rem) * ${now / 24})` }}><span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-ink" /><span className="sr-only">Now</span></span>
          </div>
        </div>
      </Card>
      <ul className="surface divide-y divide-line overflow-hidden">
        {shifts.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4 sm:px-6">
            <ShiftChip id={s.id} />
            <div className="min-w-40 flex-1"><h3 className="text-lg font-semibold">{s.name}</h3><p className="text-sm tabular-nums text-ink-2">{s.start} to {s.end}, {length(s)} hours</p></div>
            <p className="w-44 tabular-nums"><span className="text-3xl font-semibold tracking-tight"><AnimatedNumber value={s.staff} /></span> <span className="text-sm text-ink-2">staff, {Math.round((s.staff / total) * 100)}%</span></p>
            {onEdit && <button type="button" className="btn-secondary btn-sm" onClick={() => onEdit(s)}><Pencil className="h-4 w-4" aria-hidden />Edit<span className="sr-only"> {s.name}</span></button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Roster({ scope }) {
  const [week, setWeek] = useState(0);
  const [q, setQ] = useState('');
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + week * 7);
  const sunday = new Date(monday.getTime() + 6 * 864e5);
  const text = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const found = ROSTER.filter((e) => (!scope || e.department === scope) && `${e.name} ${e.department}`.toLowerCase().includes(q.toLowerCase()));
  const { rows, pager } = usePager(found, 12);
  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
        <div className="flex items-center"><button type="button" className="icon-btn" aria-label="Previous week" onClick={() => setWeek(week - 1)}><ChevronLeft className="h-5 w-5" /></button><p className="min-w-40 text-center font-semibold tabular-nums" aria-live="polite">{text(monday)} to {text(sunday)}</p><button type="button" className="icon-btn" aria-label="Next week" onClick={() => setWeek(week + 1)}><ChevronRight className="h-5 w-5" /></button>{week !== 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setWeek(0)}>This week</button>}</div>
        <SearchBox label="Search the roster" placeholder="Name or department" value={q} onChange={setQ} className="sm:ml-auto sm:max-w-72" />
      </div>
      <DataTable caption="Weekly roster" rows={rows} empty={<EmptyState title="No one matches" />} columns={[
        { key: 'name', label: 'Name', render: (e) => <span className="flex items-center gap-3"><Avatar name={e.name} size="sm" /><span><span className="block whitespace-nowrap font-semibold">{e.name}</span><span className="block text-xs text-ink-2">{e.department}</span></span></span> },
        ...DAYS.map((d, i) => ({ key: d, label: d, className: 'text-center', render: (e) => <span className="grid place-items-center"><ShiftChip id={e.schedule[(i + Math.abs(week) * 2) % 7]} /></span> })),
      ]} />
      {pager}
    </div>
  );
}

function Coverage() {
  const most = Math.max(...COVER.flatMap((r) => SHIFT_PATTERNS.map((s) => r[s.id])));
  return (
    <Card title="Staff by department and shift, today" description="Bigger circles mean more people" flush>
      <div className="custom-scrollbar overflow-x-auto" tabIndex={0} role="region" aria-label="Coverage">
        <table className="data-table min-w-[40rem]">
          <thead><tr><th scope="col">Department</th>{SHIFT_PATTERNS.map((s) => <th key={s.id} scope="col" className="text-center"><span className="text-sm text-ink">{s.name}</span><span className="block font-normal tabular-nums">{s.start} to {s.end}</span></th>)}<th scope="col" className="text-right">Total</th></tr></thead>
          <tbody>{COVER.map((r) => <tr key={r.dept}><th scope="row" className="px-4 text-left text-base font-semibold">{r.dept}</th>{SHIFT_PATTERNS.map((s) => { const v = r[s.id]; const size = 28 + (v / most) * 30; return <td key={s.id}><span className="grid h-14 place-items-center">{v ? <span className={cn('grid place-items-center rounded-full font-semibold tabular-nums', TONES[s.tone].soft)} style={{ width: size, height: size }}>{v}</span> : <span className="text-ink-3">0</span>}</span></td>; })}<td className="text-right text-xl font-semibold tabular-nums">{r.A + r.B + r.C + r.G}</td></tr>)}</tbody>
        </table>
      </div>
    </Card>
  );
}

export default function Shifts() {
  const { user, canManageShifts, canViewTeamAttendance } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const [shifts, setShifts] = useState(SHIFT_PATTERNS);
  const [editing, setEditing] = useState(null);
  const manage = canManageShifts();
  const team = manage || canViewTeamAttendance();

  const save = (form) => {
    if (editing.id) setShifts((prev) => prev.map((s) => (s.id === editing.id ? { ...s, ...form } : s)));
    else setShifts((prev) => [...prev, { ...form, id: `N${prev.length}`, tone: 'accent', staff: 0 }]);
    toast.success(`${form.name} shift saved.`);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Shifts" description={team ? 'Patterns, rosters and cover' : 'When you work, and how the hospital day is split'} items={[{ label: 'Planning' }, { label: 'Shifts' }]} action={manage && <button type="button" className="btn-primary" onClick={() => setEditing({ name: '', start: '08:00', end: '16:00' })}><Plus className="h-4 w-4" aria-hidden />Add a shift</button>} />
      <Tabs label="Shift views" value={tab} onChange={setTab} tabs={[{ id: 'overview', label: 'Patterns' }, { id: 'roster', label: team ? 'Weekly roster' : 'My roster' }, canViewTeamAttendance() && { id: 'coverage', label: 'Coverage' }].filter(Boolean)} />
      <TabPanel value={tab}>
        {tab === 'overview' && <Overview shifts={shifts} onEdit={manage && setEditing} />}
        {tab === 'roster' && (team ? <Roster scope={user.deptScope} /> : <MyShifts />)}
        {tab === 'coverage' && <Coverage />}
      </TabPanel>
      {editing && <ShiftForm shift={editing} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}
