// The live numbers behind the dashboards, and the lists people share.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createStore } from '../utils/store';
import { isoDay } from '../utils/time';
import { useAuth } from '../context/AuthContext';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { getAllEmployees } from '../services/employeeService';
import { getAllBeds, getAllIpdAdmissions, getAllOpdVisits } from '../services/billingAndClinicalService';
import { cameras, cameraAlerts } from './cameras';
import { cameraState, clipFor, weeklyOff } from './cameraLife';
import { leaveRequests, leaveTypes } from './leaves';

const shared = { shared: true };
export const leaves = createStore('kd_leave_requests', leaveRequests, shared);
export const alerts = createStore('kd_camera_alerts', cameraAlerts, shared);
export const cameraConfig = createStore('kd_camera_config', {}, shared);
export const roster = createStore('kd_roster', {}, shared);
export const staffing = createStore('kd_shift_staffing', {}, shared);
export const payrollRuns = createStore('kd_payroll_runs', [], shared);
export const extraDepartments = createStore('kd_departments', [], shared);
export const activityReviews = createStore('kd_activity_reviews', [], shared);
const tasks = createStore('kd_tasks', [], shared);

/** Adds or replaces one row by id in a shared list. */
export const put = (store, row) => store.set((list) => (list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? { ...r, ...row } : r)) : [row, ...list]));

/** Re-renders on a timer, for clocks and anything worked out from the time. */
export function useTick(ms = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) setNow(Date.now()); }, ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/* Worklists: what is done today is shared with everyone on the same list. */

/** `scope` names the list. Each row's `patch` is what changed about it today. */
export function useWorklist(scope, rows, idOf = (r) => r.id) {
  const all = tasks.use();
  const prefix = `${isoDay()}:${scope}:`;
  const merged = useMemo(() => {
    const today = new Map(all.filter((t) => String(t.id).startsWith(prefix)).map((t) => [t.id, t]));
    return rows.map((r) => { const t = today.get(prefix + idOf(r)); return t ? { ...r, ...t.patch, doneBy: t.by, doneAt: t.byAt } : r; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, rows, prefix]);
  const update = (row, patch) => put(tasks, { id: prefix + idOf(row), patch });
  return [merged, update];
}

/** Things added today, such as visitor passes, newest first. */
export function useDayLog(scope) {
  const prefix = `${isoDay()}:${scope}:`;
  const rows = tasks.use().filter((t) => String(t.id).startsWith(prefix));
  return [rows, (entry) => put(tasks, { id: `${prefix}${Date.now()}`, ...entry, at: new Date().toISOString() }), (row, patch) => put(tasks, { ...row, ...patch })];
}

/* Attendance */

const minutes = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
const STARTS = { Morning: 420, General: 540, Evening: 780, Night: 1140 };

/** Today's figures from the attendance server's list of punches, for the hospital or one department. */
export function summariseToday(punches, department) {
  const day = isoDay();
  const clock = nowMinutes();
  const staff = getAllEmployees().filter((e) => !department || e.department === department);
  const rows = (punches || []).filter((r) => !department || String(r.department).includes(department));
  const here = new Set(rows.map((r) => r.employee_id));
  const away = new Set(leaves.get().filter((l) => l.status === 'Approved' && l.from <= day && l.to >= day).map((l) => l.employeeId));
  const changes = roster.get();
  const missing = staff.filter((e) => !here.has(e.id));
  const isAway = (e) => e.status === 'On Leave' || away.has(e.id);
  const isOff = (e) => plannedShift(e.id, e.shift, day, changes) === OFF;
  const late30 = (e) => clock > (STARTS[plannedShift(e.id, e.shift, day, changes)] ?? 420) + 30;
  const byDept = {};
  const dept = (name) => (byDept[name] ??= { staff: 0, present: 0, onDuty: 0, due: 0, absent: 0 });
  staff.forEach((e) => { const d = dept(e.department); d.staff += 1; if (!isAway(e) && !isOff(e) && (here.has(e.id) || late30(e))) { d.due += 1; if (!here.has(e.id)) d.absent += 1; } });
  rows.forEach((r) => { if (!byDept[r.department]) return; const d = byDept[r.department]; d.present += 1; if (!r.check_out) d.onDuty += 1; });
  const byShift = {};
  staff.forEach((e) => { const s = plannedShift(e.id, e.shift, day, changes); byShift[s] = (byShift[s] || 0) + 1; });
  const onLeave = missing.filter(isAway).length;
  const off = missing.filter((e) => !isAway(e) && isOff(e)).length;
  const gone = missing.filter((e) => !isAway(e) && !isOff(e) && late30(e));
  const absent = gone.length;
  const onDuty = rows.filter((r) => !r.check_out).length;
  return {
    total: staff.length, present: rows.length, onDuty, out: rows.length - onDuty, late: rows.filter((r) => r.late_minutes > 0).length, overtime: rows.filter((r) => r.overtime_minutes > 0).length,
    absent, onLeave, off, notDue: Math.max(0, missing.length - onLeave - off - absent), cover: rows.length + absent ? Math.round((rows.length / (rows.length + absent)) * 100) : 100, byDept, byShift, rows, missing: new Set(gone.map((e) => e.id)),
  };
}

/** Today's muster, refreshed every 20 seconds. Null until it arrives or when the role has no access. */
export function useToday(department) {
  const { hasPermission } = useAuth();
  const allowed = hasPermission('attendance_team') || hasPermission('attendance_operate');
  const [data, setData] = useState(null);
  const requests = leaves.use();
  const changes = roster.use();
  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    const load = () => faceAttendanceApi.getDashboard().then((d) => { if (live) setData(d); }).catch(() => {});
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 20000);
    return () => { live = false; clearInterval(t); };
  }, [allowed]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (data ? summariseToday(data.liveAttendance, department) : null), [data, department, requests, changes]);
}

/** Present, late and absent for each of the last seven days. */
export function useWeek() {
  const [week, setWeek] = useState([]);
  useEffect(() => {
    let live = true;
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
    const staff = getAllEmployees().filter((e) => e.status !== 'On Leave');
    const listed = new Set(staff.map((e) => e.id));
    const away = leaves.get().filter((l) => l.status === 'Approved');
    Promise.all(days.map((d) => faceAttendanceApi.getDailySummary(isoDay(d)).then((s) => {
      const date = isoDay(d);
      const came = (s.items || []).filter((r) => listed.has(r.employee_id));
      const here = new Set(came.map((r) => r.employee_id));
      const missing = staff.filter((e) => !here.has(e.id) && plannedShift(e.id, e.shift, date) !== OFF && !away.some((l) => l.employeeId === e.id && l.from <= date && l.to >= date));
      return { day: d.toLocaleDateString('en-IN', { weekday: 'short' }), present: came.length, late: came.filter((r) => r.late_minutes > 0).length, absent: missing.length };
    }))).then((rows) => { if (live) setWeek(rows.map((r, i) => (i === 6 ? { ...r, day: 'Today' } : r))); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return week;
}

/** Attendance corrections waiting for a decision, and how to decide them. */
export function useCorrections() {
  const [rows, setRows] = useState([]);
  const refresh = useCallback(() => faceAttendanceApi.getCorrections().then((list) => setRows(Array.isArray(list) ? list : [])).catch(() => {}), []);
  useEffect(() => { refresh(); const t = setInterval(() => { if (!document.hidden) refresh(); }, 15000); return () => clearInterval(t); }, [refresh]);
  const decide = async (row, action, note) => { await faceAttendanceApi.reviewCorrection(row.correction_id, action, note); await refresh(); };
  return { rows, pending: rows.filter((r) => r.status === 'Pending'), decide, refresh };
}

/** The signed-in person's own record, with check-in and check-out. */
export function useMyAttendance() {
  const { user } = useAuth();
  const [mine, setMine] = useState({ state: null, record: null, shift: null, history: [], error: '' });
  const refresh = useCallback(async () => {
    try {
      const [status, history] = await Promise.all([faceAttendanceApi.getEmployeeAttendanceStatus(user.empId), faceAttendanceApi.getEmployeeHistory(user.empId)]);
      setMine({ state: status.state, record: status.record, shift: status.shift, history: history.items || [], error: '' });
    } catch (err) { setMine((m) => ({ ...m, error: err.message })); }
  }, [user.empId]);
  useEffect(() => { refresh(); }, [refresh]);
  const month = isoDay().slice(0, 7);
  return { ...mine, refresh, thisMonth: mine.history.filter((r) => r.attendance_date.startsWith(month)).length };
}

/* Patients and beds */

export function useHospital() {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const again = () => setTurn((n) => n + 1);
    window.addEventListener('kduracare:billing_data_updated', again);
    return () => window.removeEventListener('kduracare:billing_data_updated', again);
  }, []);
  return useMemo(() => {
    const beds = getAllBeds();
    const inpatients = getAllIpdAdmissions().filter((a) => !/discharged/i.test(a.status || ''));
    const visits = getAllOpdVisits();
    const free = beds.filter((b) => /available|vacant/i.test(b.status)).length;
    const taken = beds.filter((b) => /occupied/i.test(b.status)).length;
    return { beds, free, taken, cleaning: beds.filter((b) => /clean/i.test(b.status)).length, occupancy: beds.length ? Math.round((taken / beds.length) * 100) : 0, inpatients, visits, waiting: visits.filter((v) => /wait|regist|queue/i.test(v.status || '')).length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
}

/* Cameras */

export function useCameras(ms = 3000) {
  const now = useTick(ms);
  const config = cameraConfig.use();
  return useMemo(() => cameras.map((c) => {
    const own = config[c.id] || {};
    return { ...c, ...clipFor(c), ...own, ...cameraState(c, now, own), config: own };
  }), [now, config]);
}

/* Leave */

const TAKEN = { CL: 4, SL: 2, EL: 3 };
/** What a person has left: the yearly allowance, minus leave taken before this system, minus their requests here. */
export function balancesFor(empId, rows = leaves.get()) {
  const mine = rows.filter((r) => r.employeeId === empId);
  const days = (type, status) => mine.filter((r) => r.leaveType === type && r.status === status).reduce((n, r) => n + Number(r.days || 0), 0);
  return leaveTypes.filter((t) => ['CL', 'SL', 'EL', 'EmL', 'CompL'].includes(t.code)).map((t) => {
    const allocated = t.allocated || 2;
    const used = (TAKEN[t.code] || 0) + days(t.name, 'Approved');
    const pending = days(t.name, 'Pending');
    return { type: t.name, code: t.code, allocated, used, pending, available: Math.max(0, allocated - used - pending) };
  });
}

export function decideLeave(row, status, rejectionReason) { put(leaves, { ...row, status, ...(rejectionReason ? { rejectionReason } : {}) }); }

export const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const toMinutes = minutes;

/* Shifts and the roster */

const TONE = { Morning: 'warn', Evening: 'info', Afternoon: 'info', Night: 'plum', General: 'ok' };
const patterns = createStore('kd_shift_patterns', []);
const shortName = (name) => String(name).replace(/\s*\(.*\)\s*$/, '');
const toShift = (s) => ({
  id: s.code || s.shift_id, shift_id: s.shift_id, code: s.code, name: shortName(s.name), start: s.start_time, end: s.end_time, crosses_midnight: Boolean(s.crosses_midnight),
  grace_minutes: s.grace_minutes, overtime_threshold_minutes: s.overtime_threshold_minutes, color: s.color || '#4E686B', tone: TONE[s.code] || 'accent',
});
export const loadShifts = () => faceAttendanceApi.getShifts().then((list) => { if (Array.isArray(list)) patterns.set(list.map(toShift)); }).catch(() => {});
/** The hospital's shift patterns, from the attendance server. */
export function useShiftPatterns() {
  useEffect(() => { loadShifts(); }, []);
  return patterns.use();
}

export const OFF = 'Off';
/** The shift someone is down for on a day: what the roster says, otherwise their usual one. */
export const plannedShift = (empId, usual, day, changes = roster.get()) => changes[`${empId}|${day}`] ?? (weeklyOff(empId, day) ? OFF : usual);
/** Seven YYYY-MM-DD days, Monday first, `offset` weeks from this one. */
export function weekDays(offset = 0) {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return isoDay(d); });
}
export const dayText = (day, options = { day: 'numeric', month: 'short' }) => new Date(`${day}T00:00`).toLocaleDateString('en-IN', options);
export const clockText = (time) => { const [h, m] = String(time).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
