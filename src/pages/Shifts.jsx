import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock, Moon, Pencil, Plus, Sliders, Sunrise, Trash2, Undo2, Users } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getAllEmployees } from '../services/employeeService';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { OFF, clockText, dayText, loadShifts, nowMinutes, plannedShift, roster, staffing, toMinutes, useMyAttendance, useShiftPatterns, useTick, weekDays } from '../data/live';
import { isoDay } from '../utils/time';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { MyShifts } from '../components/selfservice';
import { AnimatedNumber, Avatar, Card, EmptyState, Field, Meter, Modal, Segmented, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox, ShiftChip, shiftShort, shiftSoft, usePager, useRouteTab } from '../components/ui/extras';
import { cn } from '@/utils';

const PATHS = { overview: '/shifts', roster: '/shifts/roster', coverage: '/shifts/coverage' };
const spans = (s) => { const a = toMinutes(s.start); const b = toMinutes(s.end); return b > a ? [[a, b]] : [[a, 1440], [0, b]]; };
const isOn = (s, m) => spans(s).some(([a, b]) => m >= a && m < b);
const hours = (s) => { const n = (toMinutes(s.end) - toMinutes(s.start) + 1440) % 1440; return n % 60 ? (n / 60).toFixed(1) : n / 60; };
const atText = (m) => clockText(`${Math.floor(m / 60) % 24}:${m % 60}`);
const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`;

/** Who is planned on each shift for a day: { shiftId: [employees] }. */
function planFor(staff, day, changes) {
  const plan = {};
  staff.forEach((e) => { (plan[plannedShift(e.id, e.shift, day, changes)] ??= []).push(e); });
  return plan;
}

function ShiftForm({ shift, plan, onClose, onSave }) {
  const [members, setMembers] = useState([]);
  const [q, setQ] = useState('');
  const [color, setColor] = useState(shift.color);
  const [times, setTimes] = useState({ start: shift.start, end: shift.end });
  const [busy, setBusy] = useState(false);
  const staff = getAllEmployees();
  const matches = staff.filter((e) => `${e.name} ${e.department} ${e.id}`.toLowerCase().includes(q.toLowerCase())).slice(0, 40);
  const toggle = (id) => setMembers((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const overnight = toMinutes(times.end) <= toMinutes(times.start);
  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    await onSave({
      shift_id: shift.shift_id, code: f.code.trim() || f.name.trim(), name: f.name.trim(), start_time: times.start, end_time: times.end, crosses_midnight: overnight,
      grace_minutes: Number(f.grace), overtime_threshold_minutes: Number(f.overtime), color,
    }, Number(f.needed) || 0, members);
    setBusy(false);
  };
  const time = (key) => ({ type: 'time', required: true, value: times[key], onChange: (e) => setTimes((t) => ({ ...t, [key]: e.target.value })), className: 'input-field' });
  return (
    <Modal open onClose={onClose} icon={Clock} title={shift.shift_id ? `Edit ${shift.name}` : 'Add a shift'} description="Check-in, late marks and overtime follow these times."
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="shift-form" disabled={busy} className="btn-primary">{busy ? 'Saving' : 'Save shift'}</button></>}>
      <form id="shift-form" className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <Field label="Name" required><input name="name" required defaultValue={shift.name} placeholder="Weekend Shift" className="input-field" /></Field>
        <Field label="Short code" hint={shift.shift_id ? 'Fixed, because rosters use it.' : 'Shown on the roster.'}><input name="code" maxLength={12} readOnly={Boolean(shift.shift_id)} defaultValue={shift.code} placeholder="WKND" className="input-field" /></Field>
        <Field label="Starts"><input {...time('start')} /></Field>
        <Field label="Ends" hint={overnight ? 'Ends the next morning. Check-out counts for the day it started.' : undefined}><input {...time('end')} /></Field>
        <Field label="Grace time, minutes"><input type="number" name="grace" min="0" max="120" required defaultValue={shift.grace_minutes} className="input-field" /></Field>
        <Field label="Overtime starts after, minutes"><input type="number" name="overtime" min="0" max="240" required defaultValue={shift.overtime_threshold_minutes} className="input-field" /></Field>
        <Field label="Employees needed"><input type="number" name="needed" min="0" max="500" defaultValue={plan?.needed || ''} className="input-field" /></Field>
        <Field label="Colour"><span className="flex items-center gap-3"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-xl border border-line bg-raised p-1" /><span className="rounded-xl px-3 py-2 text-sm font-semibold" style={shiftSoft({ color })}>How it looks</span></span></Field>
        <fieldset className="sm:col-span-2">
          <legend className="input-label">Put employees on this shift ({members.length} chosen)</legend>
          <SearchBox label="Find an employee" placeholder="Name, department or ID" value={q} onChange={setQ} />
          <ul className="custom-scrollbar mt-2 max-h-52 divide-y divide-line overflow-y-auto rounded-2xl border border-line">
            {matches.map((e) => <li key={e.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={members.includes(e.id)} onChange={() => toggle(e.id)} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{e.name}</span><span className="block text-xs text-ink-2">{e.department}, {e.id}. Usually {e.shift.toLowerCase()}</span></span></label></li>)}
            {!matches.length && <li className="px-3.5 py-4 text-sm text-ink-2">No one matches.</li>}
          </ul>
          <p className="mt-2 text-sm text-ink-2">Their working days for the next two weeks move to this shift, starting tomorrow.</p>
        </fieldset>
      </form>
    </Modal>
  );
}

function Overview({ shifts, today, needs, onEdit, onDelete }) {
  useTick(30000);
  const [scrub, setScrub] = useState(null);
  const now = nowMinutes();
  const at = scrub ?? now;
  const on = shifts.filter((s) => isOn(s, at));
  const planned = (s) => today[s.id]?.length || 0;
  const total = shifts.reduce((n, s) => n + planned(s), 0) || 1;
  const x = (m) => `calc(7rem + (100% - 8rem) * ${m / 1440})`;
  return (
    <div className="space-y-5">
      <Card title="Around the clock" description="Drag across the day to see who is planned at any hour"
        action={scrub !== null && <button type="button" className="btn-ghost btn-sm" onClick={() => setScrub(null)}><Undo2 className="h-4 w-4" aria-hidden />Back to now</button>}>
        <p className="mb-5 flex flex-wrap items-baseline gap-x-3" aria-live="polite">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">{atText(at)}</span>
          <span className="text-ink-2">{on.length ? `${people(on.reduce((n, s) => n + planned(s), 0))} planned on ${on.map((s) => s.name).join(', ')}` : 'No shift is running at this hour'}</span>
        </p>
        <div className="custom-scrollbar overflow-x-auto pb-1">
          <div className="relative min-w-[42rem] pb-7 pt-3">
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h} className="absolute bottom-0 top-0 border-l border-line" style={{ left: x(h * 60) }} aria-hidden><span className="absolute bottom-0 -translate-x-1/2 text-xs tabular-nums text-ink-2">{String(h).padStart(2, '0')}</span></span>)}
            <ul className="space-y-2.5">
              {shifts.map((s) => (
                <li key={s.id} className="flex items-center">
                  <span className="w-28 shrink-0 truncate pr-3 text-sm font-semibold">{s.name}</span>
                  <span className="relative mr-4 h-11 flex-1">
                    {spans(s).map(([a, b]) => <span key={a} className={cn('absolute inset-y-0 flex items-center overflow-hidden rounded-2xl px-3.5 text-sm font-semibold tabular-nums transition-opacity duration-300', !isOn(s, at) && 'opacity-45')} style={{ ...shiftSoft(s), left: `${(a / 1440) * 100}%`, width: `${((b - a) / 1440) * 100}%`, boxShadow: `inset 0 0 0 1px color-mix(in oklch, ${s.color} 40%, transparent)` }}>{(a > 0 || spans(s).length === 1) && <span className="truncate">{s.start} to {s.end}</span>}</span>)}
                  </span>
                </li>
              ))}
            </ul>
            <span className="pointer-events-none absolute bottom-6 top-0 w-0.5 rounded-full bg-ink" style={{ left: x(at) }} aria-hidden><span className="absolute -top-1 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-raised bg-ink" /></span>
            <input type="range" min="0" max="1439" step="15" value={at} onChange={(e) => setScrub(Number(e.target.value))} aria-label="Time of day" aria-valuetext={atText(at)} className="absolute inset-y-0 cursor-ew-resize opacity-0" style={{ left: '7rem', width: 'calc(100% - 8rem)' }} />
          </div>
        </div>
      </Card>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {shifts.map((s) => {
          const need = needs[s.id]?.needed; const n = planned(s); const active = isOn(s, now); const Icon = spans(s).length > 1 ? Moon : toMinutes(s.start) < 600 ? Sunrise : Clock;
          return (
            <li key={s.id} className="surface flex flex-col p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={shiftSoft(s)}><Icon className="h-6 w-6" aria-hidden /></span>
                <div className="min-w-0 flex-1"><h3 className="text-lg font-semibold leading-snug">{s.name}</h3><p className="text-sm tabular-nums text-ink-2">{clockText(s.start)} to {clockText(s.end)}, {hours(s)} hours</p></div>
                {active && <span className="flex items-center gap-1.5 text-sm font-semibold text-ok-ink"><span className="h-2 w-2 rounded-full bg-ok" aria-hidden />On now</span>}
              </div>
              <p className="mt-5 tabular-nums"><span className="text-4xl font-semibold tracking-tight"><AnimatedNumber value={n} /></span> <span className="text-sm text-ink-2">{need ? `of ${need} needed today` : 'planned today'}</span></p>
              <Meter value={need ? (n / need) * 100 : (n / total) * 100} tone={need && n < need ? 'warn' : 'ok'} label={`${s.name} staffing`} className="mt-2.5 h-2.5" />
              <p className="mt-2 text-sm text-ink-2">{Math.round((n / total) * 100)}% of the day’s workforce. {s.grace_minutes} min grace.</p>
              {onEdit && <span className="mt-auto flex gap-2 pt-5"><button type="button" className="btn-secondary btn-sm" onClick={() => onEdit(s)}><Pencil className="h-4 w-4" aria-hidden />Edit<span className="sr-only"> {s.name}</span></button><button type="button" className="btn-ghost btn-sm text-crit-ink" onClick={() => onDelete(s)}><Trash2 className="h-4 w-4" aria-hidden />Delete<span className="sr-only"> {s.name}</span></button></span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Roster({ shifts, staff, manage }) {
  const changes = roster.use();
  const [week, setWeek] = useState(0);
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [brush, setBrush] = useState(null);
  const [draft, setDraft] = useState({});
  const [undo, setUndo] = useState([]);
  const painting = useRef(null);
  const days = weekDays(week);
  const today = isoDay();
  const byId = useMemo(() => new Map(shifts.map((s) => [s.id, s])), [shifts]);
  const depts = [...new Set(staff.map((e) => e.department))].sort();
  const found = staff.filter((e) => (!dept || e.department === dept) && `${e.name} ${e.department} ${e.id}`.toLowerCase().includes(q.toLowerCase()));
  const { rows, pager } = usePager(found, 12);
  const value = (e, day) => draft[`${e.id}|${day}`] ?? plannedShift(e.id, e.shift, day, changes);

  const save = (cells) => {
    const real = Object.entries(cells);
    if (!real.length) return;
    const before = roster.get();
    setUndo((u) => [...u.slice(-9), real.map(([k]) => [k, before[k]])]);
    roster.set((r) => ({ ...r, ...cells }));
  };
  const paint = (e, day) => {
    const key = `${e.id}|${day}`;
    if (day < today || plannedShift(e.id, e.shift, day, changes) === brush) return;
    painting.current[key] = brush;
    setDraft({ ...painting.current });
  };
  useEffect(() => {
    const stop = () => { if (!painting.current) return; save(painting.current); painting.current = null; setDraft({}); };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => { window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
  }, []);
  const back = () => {
    const last = undo.at(-1);
    roster.set((r) => { const next = { ...r }; last.forEach(([k, v]) => { if (v === undefined) delete next[k]; else next[k] = v; }); return next; });
    setUndo((u) => u.slice(0, -1));
    toast.success('Last change undone.');
  };

  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
        <div className="flex items-center"><button type="button" className="icon-btn" aria-label="Previous week" onClick={() => setWeek(week - 1)}><ChevronLeft className="h-5 w-5" /></button><p className="min-w-40 text-center font-semibold tabular-nums" aria-live="polite">{dayText(days[0])} to {dayText(days[6])}</p><button type="button" className="icon-btn" aria-label="Next week" onClick={() => setWeek(week + 1)}><ChevronRight className="h-5 w-5" /></button>{week !== 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setWeek(0)}>This week</button>}</div>
        <span className="flex flex-1 flex-wrap justify-end gap-3">{depts.length > 1 && <Pick label="Department" value={dept} onChange={setDept} options={[['', 'All departments'], ...depts.map((d) => [d, d])]} />}<SearchBox label="Search the roster" placeholder="Name, department or ID" value={q} onChange={setQ} className="sm:max-w-72" /></span>
      </div>
      {manage && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-well px-4 py-3 sm:px-6">
          <span className="mr-1 text-sm text-ink-2">{brush ? 'Click or drag across days' : 'Pick a shift, then fill in days'}</span>
          {[...shifts, { id: OFF, name: 'Off', color: '#8b9698' }].map((s) => <button key={s.id} type="button" aria-pressed={brush === s.id} onClick={() => setBrush(brush === s.id ? null : s.id)} style={shiftSoft(s)} className={cn('min-h-10 rounded-xl px-3.5 text-sm font-semibold transition-[scale,box-shadow] active:scale-95', brush === s.id && 'shadow-[0_0_0_2px_var(--raised),0_0_0_4px_var(--accent)]')}>{s.id === OFF ? 'Off' : s.name.replace(/ shift$/i, '')}</button>)}
          <button type="button" className="btn-ghost btn-sm ml-auto" disabled={!undo.length} onClick={back}><Undo2 className="h-4 w-4" aria-hidden />Undo</button>
        </div>
      )}
      {rows.length ? (
        <div className="custom-scrollbar overflow-x-auto" tabIndex={0} role="region" aria-label="Weekly roster">
          <table className="data-table min-w-[50rem] select-none">
            <caption className="sr-only">Weekly roster</caption>
            <thead><tr><th scope="col">Name</th>{days.map((d) => <th key={d} scope="col" className={cn('text-center', d === today && 'text-accent-ink')}>{dayText(d, { weekday: 'short' })}<span className="block font-normal tabular-nums">{d === today ? 'Today' : dayText(d)}</span></th>)}</tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td><span className="flex items-center gap-3"><Avatar name={e.name} size="sm" /><span><span className="block whitespace-nowrap font-semibold">{e.name}</span><span className="block text-xs text-ink-2">{e.department}, {e.id}</span></span></span></td>
                  {days.map((d) => {
                    const id = value(e, d); const s = byId.get(id); const edited = changes[`${e.id}|${d}`] !== undefined;
                    const chip = <span className="relative inline-grid"><ShiftChip shift={s} />{edited && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent" title="Changed on the roster" />}</span>;
                    const label = `${e.name}, ${dayText(d, { weekday: 'long' })}: ${s ? s.name : 'Off'}`;
                    return <td key={d} className={cn('px-1 text-center', d === today && 'bg-accent-soft/50')}>{manage && brush && d >= today
                      ? <button type="button" aria-label={`${label}. Change to ${brush}`} className="rounded-xl transition-[scale] hover:scale-110 active:scale-95"
                        onPointerDown={(ev) => { if (ev.pointerType !== 'mouse' || ev.button) return; painting.current = {}; paint(e, d); }}
                        onPointerEnter={() => { if (painting.current) paint(e, d); }}
                        onClick={(ev) => { if (ev.nativeEvent.pointerType === 'mouse' && ev.detail) return; if (id !== brush) save({ [`${e.id}|${d}`]: brush }); }}>{chip}</button>
                      : <span className={cn(d < today && 'opacity-60')} title={label}>{chip}</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState icon={Users} title="No one matches" />}
      {pager}
      <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-3 text-sm text-ink-2 sm:px-6">{shifts.map((s) => <span key={s.id}><strong className="font-semibold text-ink">{shiftShort(s)}</strong> {s.name}, {s.start} to {s.end}</span>)}<span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" aria-hidden />Changed from the usual</span></p>
    </div>
  );
}

function Coverage({ shifts, staff }) {
  const changes = roster.use();
  const needs = staffing.use();
  const days = weekDays(0);
  const [day, setDay] = useState(isoDay());
  const [open, setOpen] = useState(null);
  const plan = planFor(staff, day, changes);
  const depts = [...new Set(staff.map((e) => e.department))].sort();
  const cell = (dept, s) => (plan[s.id] || []).filter((e) => e.department === dept);
  const used = shifts.filter((s) => plan[s.id]?.length || needs[s.id]?.needed);
  const most = Math.max(1, ...depts.flatMap((d) => used.map((s) => cell(d, s).length)));
  return (
    <>
      <Card title="Staff by department and shift" description="Bigger circles mean more people. Select one to see who they are." flush action={<Segmented label="Day" value={day} onChange={setDay} options={days.map((d) => ({ id: d, label: d === isoDay() ? 'Today' : dayText(d, { weekday: 'short' }) }))} />}>
        <div className="custom-scrollbar overflow-x-auto" tabIndex={0} role="region" aria-label="Coverage">
          <table className="data-table min-w-[44rem]">
            <thead><tr><th scope="col">Department</th>{used.map((s) => <th key={s.id} scope="col" className="text-center"><span className="text-sm text-ink">{s.name}</span><span className="block font-normal tabular-nums">{s.start} to {s.end}</span></th>)}<th scope="col" className="text-right">Staff that day</th></tr></thead>
            <tbody>
              {depts.map((d) => <tr key={d}><th scope="row" className="px-4 text-left text-base font-semibold">{d}</th>{used.map((s) => { const list = cell(d, s); const size = 30 + (list.length / most) * 28; return <td key={s.id}><span className="grid h-14 place-items-center">{list.length ? <button type="button" onClick={() => setOpen({ dept: d, shift: s, list })} aria-label={`${d}, ${s.name}: ${people(list.length)}`} className="grid place-items-center rounded-full font-semibold tabular-nums transition-[width,height,scale] duration-300 hover:scale-110" style={{ ...shiftSoft(s), width: size, height: size }}>{list.length}</button> : <span className="text-ink-3">0</span>}</span></td>; })}<td className="text-right text-xl font-semibold tabular-nums">{used.reduce((n, s) => n + cell(d, s).length, 0)}</td></tr>)}
              <tr><th scope="row" className="px-4 text-left text-base font-semibold">Planned{used.some((s) => needs[s.id]?.needed) ? ' against needed' : ' in total'}</th>{used.map((s) => { const n = plan[s.id]?.length || 0; const need = needs[s.id]?.needed; return <td key={s.id} className={cn('text-center font-semibold tabular-nums', need && n < need && 'text-warn-ink')}>{n}{need ? ` of ${need}` : ''}</td>; })}<td className="text-right text-xl font-semibold tabular-nums">{used.reduce((n, s) => n + (plan[s.id]?.length || 0), 0)}</td></tr>
            </tbody>
          </table>
        </div>
      </Card>
      {open && <Modal open size="sm" onClose={() => setOpen(null)} icon={Users} title={`${open.dept}, ${open.shift.name}`} description={`${people(open.list.length)} on ${dayText(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}><ul className="-mx-2 divide-y divide-line">{open.list.map((e) => <li key={e.id} className="flex items-center gap-3 px-2 py-2.5"><Avatar name={e.name} size="sm" /><span><span className="block font-semibold">{e.name}</span><span className="block text-sm text-ink-2">{e.designation}</span></span></li>)}</ul></Modal>}
    </>
  );
}

function MyWeek() { const mine = useMyAttendance(); return <MyShifts usual={mine.shift?.code} />; }

export default function Shifts() {
  const { user, canManageShifts, hasPermission } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const shifts = useShiftPatterns();
  const changes = roster.use();
  const needs = staffing.use();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const manage = canManageShifts();
  const everyone = getAllEmployees().filter((e) => e.status !== 'On Leave');
  // A head of department plans their own department. Shift times stay with HR and administration.
  const staff = user.deptScope ? everyone.filter((e) => e.department === user.deptScope) : everyone;
  const setsTimes = manage && !user.deptScope;
  const today = planFor(everyone, isoDay(), changes);

  const save = async (form, needed, members) => {
    try {
      const { shift } = await faceAttendanceApi.saveShift(form);
      await loadShifts();
      if ((needs[shift.code]?.needed || 0) !== needed) staffing.set((all) => ({ ...all, [shift.code]: { ...all[shift.code], needed } }));
      if (members.length) {
        const cells = {};
        const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return isoDay(d); });
        everyone.filter((e) => members.includes(e.id)).forEach((e) => days.forEach((d) => { if (plannedShift(e.id, e.shift, d, changes) !== OFF) cells[`${e.id}|${d}`] = shift.code; }));
        roster.set((r) => ({ ...r, ...cells }));
      }
      toast.success(`${form.name} saved.`);
      setEditing(null);
    } catch (err) { toast.error(err.message || 'Could not save the shift.'); }
  };
  const remove = async () => {
    try { await faceAttendanceApi.deleteShift(removing.shift_id); await loadShifts(); toast.success(`${removing.name} deleted.`); setRemoving(null); } catch (err) { toast.error(err.message || 'Could not delete the shift.'); }
  };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Shifts and rosters" description="Who works when, and how each hour is covered" items={[{ label: 'Workforce' }, { label: 'Shifts' }]}
        action={(hasPermission('hospital_config') || setsTimes) && <span className="flex flex-wrap gap-2">{hasPermission('hospital_config') && <Link to="/hospital-config" className="btn-secondary"><Sliders className="h-4 w-4" aria-hidden />Shift Config Studio</Link>}{setsTimes && <button type="button" className="btn-primary" onClick={() => setEditing({ code: '', name: '', start: '09:00', end: '17:00', grace_minutes: 15, overtime_threshold_minutes: 30, color: '#0d9488' })}><Plus className="h-4 w-4" aria-hidden />Add a shift</button>}</span>} />
      <Tabs label="Shift views" value={tab} onChange={setTab} tabs={[{ id: 'overview', label: 'Shift master' }, { id: 'roster', label: 'Weekly roster' }, { id: 'coverage', label: 'Coverage analysis' }]} />
      <TabPanel value={tab}>
        {tab === 'overview' && <Overview shifts={shifts} today={today} needs={needs} onEdit={setsTimes && setEditing} onDelete={setRemoving} />}
        {tab === 'roster' && <div className="space-y-5">{!manage && <MyWeek />}<Roster shifts={shifts} staff={staff} manage={manage} /></div>}
        {tab === 'coverage' && <Coverage shifts={shifts} staff={staff} />}
      </TabPanel>
      {editing && <ShiftForm shift={editing} plan={needs[editing.id]} onClose={() => setEditing(null)} onSave={save} />}
      {removing && <Modal open size="sm" onClose={() => setRemoving(null)} icon={Trash2} title={`Delete ${removing.name}?`} description={today[removing.id]?.length ? `${people(today[removing.id].length)} planned on it today will show as off until you give them another shift. Past attendance keeps its record.` : 'Nobody is planned on it today. Past attendance keeps its record.'} footer={<><button type="button" className="btn-secondary" onClick={() => setRemoving(null)}>Keep it</button><button type="button" className="btn-danger" onClick={remove}>Delete shift</button></>} />}
    </div>
  );
}
