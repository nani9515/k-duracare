import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRouteTab } from '../components/ui/extras';
import { createStore } from '../utils/store';
import { Clock, Users, Plus, Edit3, Save, X, ChevronLeft, ChevronRight, Calendar, Search, Sliders, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { employees } from '../data/employees';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { faceAttendanceApi } from '../services/faceAttendanceApi';

const SHIFTS = [
  { id: 'A', name: 'Morning Shift', code: 'Shift A', start: '06:00', end: '14:00', color: '#f59e0b', staff: 128 },
  { id: 'B', name: 'Evening Shift', code: 'Shift B', start: '14:00', end: '22:00', color: '#4E686B', staff: 96 },
  { id: 'C', name: 'Night Shift',   code: 'Shift C', start: '22:00', end: '06:00', color: '#14313A', staff: 64 },
  { id: 'G', name: 'General Shift', code: 'General', start: '09:00', end: '17:00', color: '#10b981', staff: 42 },
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DEPT_COVERAGE = [
  { dept: 'ICU',          A: 14, B: 12, C: 10, G: 0  },
  { dept: 'OPD',          A: 20, B: 16, C: 4,  G: 8  },
  { dept: 'OT',           A: 8,  B: 6,  C: 4,  G: 2  },
  { dept: 'Nursing Wards',A: 22, B: 18, C: 14, G: 0  },
  { dept: 'Laboratory',   A: 6,  B: 4,  C: 2,  G: 4  },
  { dept: 'Reception',    A: 4,  B: 3,  C: 0,  G: 4  },
  { dept: 'Housekeeping', A: 10, B: 8,  C: 6,  G: 4  },
  { dept: 'Security',     A: 8,  B: 8,  C: 8,  G: 4  },
];

const generateRoster = () => {
  return employees.slice(0, 40).map(emp => ({
    ...emp,
    schedule: DAYS.map(() => {
      const roll = Math.random();
      if (roll < 0.1) return 'Off';
      const s = SHIFTS[Math.floor(Math.random() * SHIFTS.length)];
      return s.id;
    }),
  }));
};
const ROSTER = generateRoster();

// Head count per shift. The server has no columns for it yet, so it is kept in this browser.
const staffing = createStore('kd_shift_staffing', {});
const TAB_PATHS = { overview: '/shifts', roster: '/shifts/roster', coverage: '/shifts/coverage' };

function ShiftCard({ shift, plan, onClick, onDelete }) {
  const assigned = shift.staff + (plan?.members?.length || 0);
  return (
    <div
      className="group relative cursor-pointer rounded-2xl border border-line bg-surface p-5 shadow-theme-xs transition-all hover:border-accent hover:shadow-theme-md"
      onClick={() => onClick(shift)}
    >
      <div
        className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl"
        style={{ backgroundColor: shift.color }}
      />
      <div className="flex items-center justify-between mb-3">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${shift.color}15`, color: shift.color }}
        >
          <Clock className="w-5 h-5" />
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-2xl font-bold tracking-tight" style={{ color: `color-mix(in oklch, ${shift.color} 45%, var(--ink))` }}>
            {assigned}
          </span>
          {onDelete && (
            <button type="button" aria-label={`Delete ${shift.name}`} title="Delete shift" className="icon-btn text-crit-ink" onClick={(e) => { e.stopPropagation(); onDelete(shift); }}>
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <h3 className="text-base font-bold text-ink mb-0.5">{shift.name}</h3>
      <p className="font-mono text-xs text-ink-2">
        {shift.start} — {shift.end}
      </p>
      {plan?.needed > 0 && <p className="mt-1 text-xs font-semibold">{assigned} of {plan.needed} employees needed</p>}

      <div className="mt-4 h-1.5 w-full rounded-full bg-well-2 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, (assigned / 330) * 100)}%`, backgroundColor: shift.color }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-ink-2">
        <span>Workforce Share</span>
        <span className="font-mono font-semibold text-ink">{Math.round((assigned / 330) * 100)}%</span>
      </div>
    </div>
  );
}

function EditShiftModal({ shift, plan, onClose, onSave }) {
  const [needed, setNeeded] = useState(plan?.needed || '');
  const [members, setMembers] = useState(plan?.members || []);
  const [who, setWho] = useState('');
  const matches = employees.filter((e) => `${e.name} ${e.department} ${e.id}`.toLowerCase().includes(who.toLowerCase())).slice(0, 40);
  const [form, setForm] = useState({
    shift_id: shift?.shift_id || '',
    code: shift?.code || '',
    name: shift?.name || '',
    start: shift?.start || '09:00',
    end: shift?.end || '17:00',
    crosses_midnight: Boolean(shift?.crosses_midnight),
    grace_minutes: Number(shift?.grace_minutes ?? 15),
    overtime_threshold_minutes: Number(shift?.overtime_threshold_minutes ?? 30),
    color: shift?.color || '#14313A',
  });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-theme-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-line">
          <h3 className="text-base font-bold text-ink">
            {shift?.shift_id ? `Edit ${shift.name}` : 'Create New Hospital Shift'}
          </h3>
          <button onClick={onClose} className="text-ink-3 hover:text-ink-2">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Shift Code</label>
              <input
                className="tail-input text-xs"
                placeholder="e.g. Shift D"
                value={form.code}
                onChange={e => setForm(p => ({ ...p, code: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Display Color</label>
              <input
                type="color"
                className="h-9 w-full rounded-lg border border-line p-1"
                value={form.color}
                onChange={e => setForm(p => ({ ...p, color: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Shift Display Name</label>
            <input
              className="tail-input text-xs"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Start Time</label>
              <input
                type="time"
                className="tail-input text-xs"
                value={form.start}
                onChange={e => setForm(p => ({ ...p, start: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">End Time</label>
              <input
                type="time"
                className="tail-input text-xs"
                value={form.end}
                onChange={e => setForm(p => ({ ...p, end: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Grace Period (mins)</label>
              <input
                type="number"
                className="tail-input text-xs"
                value={form.grace_minutes}
                onChange={e => setForm(p => ({ ...p, grace_minutes: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">OT Threshold (mins)</label>
              <input
                type="number"
                className="tail-input text-xs"
                value={form.overtime_threshold_minutes}
                onChange={e => setForm(p => ({ ...p, overtime_threshold_minutes: Number(e.target.value) }))}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.crosses_midnight}
              onChange={e => setForm(p => ({ ...p, crosses_midnight: e.target.checked }))}
              className="h-4 w-4 accent-[#14313A]"
            />
            Cross-Midnight Night Shift (anchors check-out to start date)
          </label>
          <label className="block text-xs font-semibold">
            Employees needed per shift
            <input type="number" min="0" max="500" className="tail-input mt-1 text-xs" value={needed} onChange={(e) => setNeeded(e.target.value)} />
          </label>
          <fieldset>
            <legend className="mb-1 text-xs font-semibold">Add employees to this shift ({members.length} added)</legend>
            <input type="search" aria-label="Find an employee" placeholder="Name, department or ID" className="tail-input text-xs" value={who} onChange={(e) => setWho(e.target.value)} />
            <ul className="custom-scrollbar mt-2 max-h-36 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {matches.map((e) => (
                <li key={e.id}><label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs"><input type="checkbox" checked={members.includes(e.id)} onChange={() => setMembers((m) => (m.includes(e.id) ? m.filter((x) => x !== e.id) : [...m, e.id]))} /><span>{e.name}, {e.department}</span></label></li>
              ))}
              {!matches.length && <li className="px-3 py-3 text-xs">No one matches.</li>}
            </ul>
          </fieldset>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              startIcon={<Save className="w-3.5 h-3.5" />}
              onClick={async () => {
                await onSave({ ...shift, ...form }, { needed: Number(needed) || 0, members });
                onClose();
              }}
            >
              Save Shift to FRS DB
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Shifts() {
  const navigate = useNavigate();
  const { canManageShifts } = useAuth();
  const { config } = useHospitalConfig();

  const dynamicShifts = (config?.shifts || []).map((s, idx) => ({
    id: s.code || String.fromCharCode(65 + idx),
    name: s.name,
    code: s.code || `Shift ${String.fromCharCode(65 + idx)}`,
    start: s.startTime,
    end: s.endTime,
    color: s.color || '#14313A',
    staff: 40 + (idx * 28) % 90,
  }));

  const [shifts, setShifts] = useState(dynamicShifts.length ? dynamicShifts : SHIFTS);
  const [activeTab, setActiveTab] = useRouteTab(TAB_PATHS);
  const plans = staffing.use();

  const removeShift = async (shift) => {
    if (!window.confirm(`Delete ${shift.name}? This cannot be undone.`)) return;
    try {
      if (shift.shift_id) await faceAttendanceApi.deleteShift(shift.shift_id);
      setShifts((list) => list.filter((s) => s.id !== shift.id));
      staffing.set((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== shift.id)));
      toast.success(`${shift.name} deleted.`);
    } catch (err) {
      toast.error(err.message || 'Could not delete the shift.');
    }
  };
  const [editingShift, setEditingShift] = useState(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [rosterSearch, setRosterSearch] = useState('');

  useEffect(() => {
    faceAttendanceApi.getShifts().then((dbShifts) => {
      if (Array.isArray(dbShifts) && dbShifts.length > 0) {
        setShifts(dbShifts.map((s, idx) => ({
          id: s.code || s.shift_id,
          shift_id: s.shift_id,
          name: s.name,
          code: s.code,
          start: s.start_time,
          end: s.end_time,
          crosses_midnight: Boolean(s.crosses_midnight),
          grace_minutes: s.grace_minutes,
          overtime_threshold_minutes: s.overtime_threshold_minutes,
          color: s.color || '#14313A',
          staff: String(s.shift_id).startsWith('SHIFT-') && s.shift_id.length === 10 ? 0 : 42 + ((idx * 23) % 85),
        })));
      }
    }).catch(() => {});
  }, []);

  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1 + weekOffset * 7);
  const weekLabel = `${weekStart.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${new Date(
    weekStart.getTime() + 6 * 86400000
  ).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const filteredRoster = ROSTER.filter(
    r =>
      r.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
      r.department.toLowerCase().includes(rosterSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Workforce Shift & Roster Management"
          items={[{ label: 'Workforce', path: '/employees' }, { label: 'Shifts & Rosters' }]}
        />
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            startIcon={<Sliders className="w-4 h-4 text-accent-ink" />}
            onClick={() => navigate('/hospital-config')}
            className="border-line text-accent-ink hover:bg-well"
          >
            Shift Config Studio
          </Button>
          {canManageShifts() && (
            <Button
              variant="primary"
              size="sm"
              startIcon={<Plus className="w-4 h-4" />}
              onClick={() => setEditingShift({ code: '', name: '', start: '09:00', end: '17:00', crosses_midnight: false, grace_minutes: 15, overtime_threshold_minutes: 30, color: '#14313A' })}
              className="bg-accent hover:bg-accent"
            >
              Add Shift
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {[
          { id: 'overview', label: 'Shift Master' },
          { id: 'roster', label: 'Weekly Roster' },
          { id: 'coverage', label: 'Coverage Analysis' },
        ].map(tab => (
          <button
            key={tab.id}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-accent text-on-accent shadow-theme-xs'
                : 'text-ink-2 hover:text-ink hover:bg-well'
            }`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SHIFT MASTER */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {shifts.map(shift => (
              <ShiftCard key={shift.id} shift={shift} plan={plans[shift.id]} onClick={canManageShifts() ? setEditingShift : () => {}} onDelete={canManageShifts() ? removeShift : null} />
            ))}
          </div>

          {/* 24-Hour Timeline */}
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
            <h3 className="text-base font-bold text-ink mb-2">24-Hour Operational Timeline</h3>
            <p className="text-xs text-ink-2 mb-6">Continuous round-the-clock hospital shift progression</p>
            <div className="relative h-24 pt-4">
              {/* Hour markers */}
              {[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => (
                <div
                  key={h}
                  className="absolute top-0 h-full border-l border-line"
                  style={{ left: `${(h / 24) * 100}%` }}
                >
                  <span className="absolute -top-3.5 -translate-x-1/2 font-mono text-[10px] text-ink-2">
                    {String(h).padStart(2, '0')}:00
                  </span>
                </div>
              ))}
              {/* Shift bars */}
              {shifts.map((shift, i) => {
                const [sh, sm] = shift.start.split(':').map(Number);
                const [eh, em] = shift.end.split(':').map(Number);
                let startPct = ((sh * 60 + sm) / (24 * 60)) * 100;
                let endPct = ((eh * 60 + em) / (24 * 60)) * 100;
                if (shift.id === 'C') endPct = 100;
                const top = [0, 24, 48, 72][i % 4];
                return (
                  <div
                    key={shift.id}
                    className="absolute h-5 rounded-md flex items-center px-2 shadow-xs transition-transform hover:scale-y-110"
                    style={{
                      left: `${startPct}%`,
                      width: `${endPct - startPct}%`,
                      top: `${top}%`,
                      backgroundColor: `${shift.color}25`,
                      border: `1px solid ${shift.color}60`,
                    }}
                  >
                    <span className="font-mono text-[10px] font-bold truncate" style={{ color: `color-mix(in oklch, ${shift.color} 45%, var(--ink))` }}>
                      {shift.code} ({shift.start}–{shift.end})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY ROSTER */}
      {activeTab === 'roster' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-xs sm:text-sm font-bold text-ink px-2 font-mono">
                {weekLabel}
              </span>
              <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
              {weekOffset !== 0 && (
                <Button variant="ghost" size="sm" onClick={() => setWeekOffset(0)}>
                  Current Week
                </Button>
              )}
            </div>
            <div className="relative min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
              <input
                className="tail-input pl-9 text-xs border-line"
                placeholder="Search staff or department..."
                value={rosterSearch}
                onChange={e => setRosterSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-theme-xs">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-well text-ink-2 uppercase font-semibold tracking-wider">
                  <th className="py-3 px-4 text-left w-52">Personnel</th>
                  <th className="py-3 px-3 text-left">Wing</th>
                  {DAYS.map(day => (
                    <th key={day} className="py-3 px-2 text-center">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRoster.map(row => (
                  <tr key={row.id} className="hover:bg-well transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-on-accent font-bold text-xs">
                          {row.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-ink truncate max-w-[130px]">{row.name}</p>
                          <p className="text-[10px] text-ink-2 font-mono">{row.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-accent-ink font-medium">{row.department}</td>
                    {row.schedule.map((shiftId, di) => {
                      const shift = shifts.find(s => s.id === shiftId);
                      return (
                        <td key={di} className="py-3 px-2 text-center">
                          {shiftId === 'Off' ? (
                            <span className="font-mono text-[11px] text-ink-2 font-medium">Off</span>
                          ) : (
                            <span
                              className="inline-flex items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold"
                              style={{
                                backgroundColor: shift ? `${shift.color}15` : 'transparent',
                                color: shift?.color || '#14313A',
                                border: `1px solid ${shift ? `${shift.color}35` : 'transparent'}`,
                              }}
                            >
                              {shiftId}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COVERAGE ANALYSIS */}
      {activeTab === 'coverage' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-theme-xs">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-well text-ink-2 uppercase font-semibold tracking-wider">
                  <th className="py-3 px-4 text-left">Clinical Department</th>
                  <th className="py-3 px-3 text-center">Shift A (Morning)</th>
                  <th className="py-3 px-3 text-center">Shift B (Evening)</th>
                  <th className="py-3 px-3 text-center">Shift C (Night)</th>
                  <th className="py-3 px-3 text-center">General Shift</th>
                  <th className="py-3 px-4 text-right">Daily Requirement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {DEPT_COVERAGE.map(row => {
                  const total = row.A + row.B + row.C + row.G;
                  return (
                    <tr key={row.dept} className="hover:bg-well transition-colors">
                      <td className="py-3 px-4 font-semibold text-ink">{row.dept}</td>
                      <td className="py-3 px-3 text-center font-mono font-medium text-warn-ink">{row.A}</td>
                      <td className="py-3 px-3 text-center font-mono font-medium text-accent-ink">{row.B}</td>
                      <td className="py-3 px-3 text-center font-mono font-medium text-accent-ink">{row.C}</td>
                      <td className="py-3 px-3 text-center font-mono font-medium text-ok-ink">{row.G}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-ink">{total} staff/day</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingShift && (
        <EditShiftModal
          shift={editingShift}
          plan={plans[editingShift.id]}
          onClose={() => setEditingShift(null)}
          onSave={async (updated, plan) => {
            try {
              const savedRes = await faceAttendanceApi.saveShift({
                shift_id: updated.shift_id || undefined,
                code: updated.code || updated.name,
                name: updated.name,
                start_time: updated.start,
                end_time: updated.end,
                crosses_midnight: Boolean(updated.crosses_midnight),
                grace_minutes: updated.grace_minutes,
                overtime_threshold_minutes: updated.overtime_threshold_minutes,
                color: updated.color,
              });
              const s = savedRes.shift;
              const mapped = {
                id: s.code || s.shift_id,
                shift_id: s.shift_id,
                name: s.name,
                code: s.code,
                start: s.start_time,
                end: s.end_time,
                crosses_midnight: Boolean(s.crosses_midnight),
                grace_minutes: s.grace_minutes,
                overtime_threshold_minutes: s.overtime_threshold_minutes,
                color: s.color,
                staff: updated.staff ?? 0,
              };
              staffing.set((all) => ({ ...all, [mapped.id]: plan }));
              setShifts(prev => {
                const exists = prev.some(item => item.shift_id === mapped.shift_id || item.id === updated.id);
                return exists
                  ? prev.map(item => (item.shift_id === mapped.shift_id || item.id === updated.id ? mapped : item))
                  : [...prev, mapped];
              });
              toast.success(`Shift "${s.name}" saved to FRS database.`);
            } catch (err) {
              toast.error(err.message || 'Could not save shift.');
            }
          }}
        />
      )}
    </div>
  );
}
