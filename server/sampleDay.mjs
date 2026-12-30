/**
 * Sample attendance for the demo hospital, so the muster, dashboards and
 * reports move through the day like a real one. Staff "arrive" when their shift
 * starts and "leave" when it ends, following the roster. The demo sign-in
 * accounts get a few past weeks once, so their calendars are not empty; from the
 * first run on, their punches are always real. Enrolled faces are never touched.
 * Set KDC_SAMPLE_DATA=false to switch it off.
 */
import { db, withTransaction } from './db.mjs';
import { addDays, computeCheckInMetrics, computeCheckOutMetrics, getShiftWindowUtc, toKolkataDateString } from './frsLogic.mjs';
import { employees } from '../src/data/employees.js';
import { chance, weeklyOff } from '../src/data/cameraLife.js';
import { DEMO_USERS } from '../src/data/demoUsers.js';
import { resolveAuthoritativeEmployee } from './employeeRegistry.mjs';

const DAYS_BACK = 9;
const real = new Set(DEMO_USERS.map((u) => u.empId));
const PAST_WEEKS = 42;
const demoShift = (role) => (/Guard/.test(role) ? 'Night' : /Officer|Administrator|Management|HOD|Supervisor|Doctor/.test(role) ? 'General' : 'Morning');
const demoStaff = DEMO_USERS.map((u) => ({ id: u.empId, name: u.name, department: resolveAuthoritativeEmployee(u.empId).department, designation: u.title, shift: demoShift(u.role) }));
let checkedAt = 0;

export function ensureSampleAttendance(now = new Date()) {
  if (process.env.KDC_SAMPLE_DATA === 'false' || now - checkedAt < 45_000) return;
  checkedAt = Number(now);
  const shifts = new Map(db.prepare('SELECT * FROM shift_configurations').all().map((s) => [s.code, s]));
  const enrolled = new Set(db.prepare('SELECT employee_id FROM face_registrations').all().map((r) => r.employee_id));
  const today = toKolkataDateString(now);
  const add = db.prepare(`INSERT OR IGNORE INTO attendance_records (
    attendance_id, employee_id, employee_name, department, designation, attendance_date, shift_id, shift_name, check_in, attendance_state,
    attendance_status, check_in_method, camera_id, confidence, liveness_passed, verification_status, late_minutes, notes, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CHECKED_IN', ?, 'FRS Terminal', ?, ?, 1, 'Verified', ?, 'Sample record', ?, ?)`);
  const leave = db.prepare(`UPDATE attendance_records SET check_out = ?, attendance_state = 'CHECKED_OUT', check_out_method = 'FRS Terminal', work_minutes = ?,
    early_departure_minutes = ?, overtime_minutes = ?, updated_at = ? WHERE attendance_id = ? AND check_out IS NULL`);
  const open = new Set(db.prepare("SELECT attendance_id FROM attendance_records WHERE notes = 'Sample record' AND check_out IS NULL").all().map((r) => r.attendance_id));
  const known = new Set(db.prepare('SELECT attendance_id FROM attendance_records WHERE attendance_date >= ?').all(addDays(today, -DAYS_BACK)).map((r) => r.attendance_id));
  const onLeave = db.prepare("SELECT 1 FROM approved_leaves_holidays WHERE employee_id = ? AND status = 'Approved' AND start_date <= ? AND end_date >= ?");

  const saved = db.prepare("SELECT value FROM live_documents WHERE key = 'kd_roster'").get();
  const roster = saved ? JSON.parse(saved.value) : {};
  db.prepare("INSERT OR IGNORE INTO live_meta (key, value) VALUES ('sample_since', ?)").run(today);
  const since = db.prepare("SELECT value FROM live_meta WHERE key = 'sample_since'").get().value;
  const firstRun = !db.prepare("SELECT 1 FROM live_meta WHERE key = 'sample_past'").get();
  if (firstRun) db.prepare("INSERT INTO live_meta (key, value) VALUES ('sample_past', ?)").run(today);

  withTransaction(() => {
    for (let back = firstRun ? PAST_WEEKS : DAYS_BACK; back >= 0; back -= 1) {
      const date = addDays(today, -back);
      for (const e of [...(back <= DAYS_BACK ? employees.filter((p) => !real.has(p.id)) : []), ...(firstRun && date < since ? demoStaff : [])]) {
        const planned = roster[`${e.id}|${date}`];
        const shift = shifts.get(planned || e.shift) || shifts.get('Morning');
        if (!shift || planned === 'Off' || enrolled.has(e.id) || e.status === 'On Leave') continue;
        const id = `ATT-S-${date}-${e.id}`;
        if (known.has(id) && !open.has(id)) continue;
        const roll = (k) => chance(`${k}:${e.id}:${date}`);
        if (!known.has(id) && ((!planned && weeklyOff(e.id, date)) || roll('absent') < 0.05)) continue;
        const { startDt, endDt } = getShiftWindowUtc(shift, date);
        const late = roll('late') < 0.07 ? 18 + roll('by') * 35 : -14 + roll('by') * 22;
        const inAt = new Date(startDt.getTime() + late * 60e3);
        const outAt = new Date(endDt.getTime() + (roll('ot') < 0.1 ? 45 + roll('extra') * 80 : roll('extra') * 18) * 60e3);
        if (inAt > now) continue;
        if (!known.has(id)) {
          if (onLeave.get(e.id, date, date)) continue;
          const m = computeCheckInMetrics(shift, date, inAt);
          const gate = /ICU|OT/.test(e.department) ? 'FRS-DEV-ICU-03' : roll('gate') < 0.4 ? 'FRS-DEV-REC-01' : 'FRS-DEV-STAFF-02';
          add.run(id, e.id, e.name, e.department, e.designation, date, shift.shift_id, shift.name, inAt.toISOString(), m.status, gate,
            Number((88 + roll('match') * 11).toFixed(1)), m.lateMinutes, inAt.toISOString(), inAt.toISOString());
        }
        if (outAt <= now) {
          const m = computeCheckOutMetrics(shift, date, inAt.toISOString(), outAt);
          leave.run(outAt.toISOString(), m.workMinutes, m.earlyDepartureMinutes, m.overtimeMinutes, outAt.toISOString(), id);
        }
      }
    }
  });
}
