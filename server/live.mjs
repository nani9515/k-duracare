/**
 * Shared hospital records.
 *
 * The screens keep their lists in the browser. This module holds the one shared
 * copy, so an admission made at reception is on the ward's screen a few seconds
 * later. Each record type says who may read it and who may change it, and those
 * rules are applied here whatever the screen shows.
 */
import crypto from 'node:crypto';
import { db, recordAudit, withTransaction } from './db.mjs';
import { can } from './auth.mjs';
import { ROLE_PERMISSIONS, roleChangeProblem, setRoleChanges } from '../src/config/permissions.js';
import { resolveAuthoritativeEmployee } from './employeeRegistry.mjs';
import { cameras, cameraAlerts } from '../src/data/cameras.js';
import { leaveRequests } from '../src/data/leaves.js';
import { NOTIFICATIONS } from '../src/data/notifications.js';
import { EVENT_SLOT, cameraState, eventIn } from '../src/data/cameraLife.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS live_documents (key TEXT PRIMARY KEY, value TEXT NOT NULL, version INTEGER NOT NULL, updated_by TEXT, updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS live_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS live_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT, permission TEXT, role TEXT, emp_id TEXT, except_emp TEXT, type TEXT NOT NULL,
    title TEXT NOT NULL, message TEXT NOT NULL, link TEXT, cam TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS live_notification_state (notification_id INTEGER NOT NULL, emp_id TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, dismissed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (notification_id, emp_id));
`);

const PATIENT = ['patients', 'clinical'];
const MONEY = ['patients', 'billing'];
const EVERYONE = ['dashboard'];
class Refused extends Error {}

const DOCS = {
  kduracare_patients_master: { read: [...PATIENT, 'billing'], write: PATIENT, after: patientsChanged },
  kduracare_opd_visits: { read: PATIENT, write: PATIENT, after: visitsChanged },
  kduracare_ipd_admissions: { read: [...PATIENT, 'billing'], write: [...PATIENT, 'billing'], after: admissionsChanged },
  kduracare_hospital_beds: { read: [...PATIENT, 'billing'], write: PATIENT, after: bedsChanged },
  kduracare_bed_transfers: { read: PATIENT, write: PATIENT, keep: true },
  kduracare_discharge_records: { read: [...PATIENT, 'billing'], write: [...PATIENT, 'billing'], after: dischargesChanged },
  kduracare_billable_items: { read: MONEY, write: MONEY },
  kduracare_financial_payments: { read: MONEY, write: MONEY, keep: true, after: paymentsChanged },
  kduracare_billing_invoices: { read: MONEY, write: MONEY },
  kduracare_charge_master: { read: [...MONEY, 'billing_setup'], write: ['billing_setup'] },
  kduracare_bill_templates: { read: [...MONEY, 'billing_setup'], write: ['billing_setup'] },
  kduracare_tpa_providers: { read: [...MONEY, 'billing_setup'], write: ['billing_setup'] },
  kduracare_billing_audit: { read: [...MONEY, 'billing_setup'], write: [...MONEY, 'billing_setup'], keep: true, quiet: true },
  kduracare_staff_catalog: { read: ['workforce', 'attendance_team', 'manage_shifts'], write: ['add_employee', 'edit_employee'] },
  kduracare_hospital_config: { read: EVERYONE, write: ['hospital_config'] },
  kd_role_access: { read: EVERYONE, write: ['manage_roles'], checkKey: accessRules, after: applyRoleAccess },
  kd_departments: { read: ['departments', 'workforce'], write: ['manage_departments'] },
  kd_leave_requests: { read: ['leave'], write: ['leave'], rows: leaveVisible, check: leaveRules, after: leaveChanged, start: leaveRequests },
  kd_roster: { read: ['shifts'], write: ['manage_shifts'], checkKey: rosterRules, after: rosterChanged },
  kd_shift_staffing: { read: ['shifts'], write: ['manage_shifts'] },
  kd_payroll_runs: { read: ['payroll'], write: ['process_payroll'], keep: true, check: stampReview, after: payrollChanged },
  kd_camera_alerts: { read: ['monitor'], write: ['resolve_alerts'], check: stampReview, start: cameraAlerts },
  kd_camera_config: { read: ['monitor'], write: ['manage_cameras'] },
  kd_activity_reviews: { read: ['activity'], write: ['activity'], check: stampReview },
  kd_tasks: { read: EVERYONE, write: EVERYONE, rows: tasksVisible, check: taskRules, quiet: true },
};

const meta = (key, make) => {
  const row = db.prepare('SELECT value FROM live_meta WHERE key = ?').get(key);
  if (row) return row.value;
  const value = String(make());
  db.prepare('INSERT OR IGNORE INTO live_meta (key, value) VALUES (?, ?)').run(key, value);
  return value;
};
const EPOCH = meta('epoch', () => crypto.randomUUID());
const currentVersion = () => db.prepare('SELECT COALESCE(MAX(version), 0) AS v FROM live_documents').get().v;
const load = (key) => { const row = db.prepare('SELECT value FROM live_documents WHERE key = ?').get(key); return row ? JSON.parse(row.value) : undefined; };
function store(key, value, by) {
  db.prepare(`INSERT INTO live_documents (key, value, version, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, version = excluded.version, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .run(key, JSON.stringify(value), currentVersion() + 1, by, new Date().toISOString());
}
for (const [key, doc] of Object.entries(DOCS)) if (doc.start && load(key) === undefined) store(key, doc.start, 'Sample data');

/* Role access */

export function applyRoleAccess() { setRoleChanges(load('kd_role_access')); }
function accessRules(actor, role, next) {
  const problem = roleChangeProblem(actor.role, role, next === undefined ? ROLE_PERMISSIONS[role] || [] : next);
  if (problem) throw new Refused(problem);
}
applyRoleAccess();

/* Notifications */

export function notify({ permission = null, role = null, empId = null, except = null, type = 'info', title, message, link = null, cam = null, at }) {
  db.prepare('INSERT INTO live_notifications (permission, role, emp_id, except_emp, type, title, message, link, cam, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(permission, role, empId, except, type, title, message, link, cam, at || new Date().toISOString());
}

if (!db.prepare('SELECT 1 FROM live_notifications LIMIT 1').get()) {
  const age = (text) => parseFloat(text) * (/hr/.test(text) ? 36e5 : 6e4);
  [...NOTIFICATIONS].reverse().forEach((n) => notify({ ...n, at: new Date(Date.now() - age(n.time)).toISOString() }));
}

function notificationsFor(actor) {
  return db.prepare(`SELECT n.*, COALESCE(s.is_read, 0) AS is_read FROM live_notifications n
    LEFT JOIN live_notification_state s ON s.notification_id = n.id AND s.emp_id = ?
    WHERE COALESCE(s.dismissed, 0) = 0 AND (n.except_emp IS NULL OR n.except_emp != ?) ORDER BY n.created_at DESC LIMIT 300`)
    .all(actor.employeeId, actor.employeeId)
    .filter((n) => (n.emp_id ? n.emp_id === actor.employeeId : n.role ? n.role === actor.role : can(actor.account, n.permission)))
    .slice(0, 60)
    .map((n) => ({ id: n.id, type: n.type, title: n.title, message: n.message, link: n.link, cam: n.cam, at: n.created_at, read: Boolean(n.is_read) }));
}

function markNotifications(actor, { ids, read, dismiss }) {
  const mine = new Set(notificationsFor(actor).map((n) => n.id));
  const put = db.prepare(`INSERT INTO live_notification_state (notification_id, emp_id, is_read, dismissed) VALUES (?, ?, ?, ?)
    ON CONFLICT(notification_id, emp_id) DO UPDATE SET is_read = MAX(is_read, excluded.is_read), dismissed = MAX(dismissed, excluded.dismissed)`);
  for (const id of ids === 'all' ? mine : (ids || []).map(Number)) if (mine.has(id)) put.run(id, actor.employeeId, read || dismiss ? 1 : 0, dismiss ? 1 : 0);
}

/* Rules for single rows */

const seesAllLeave = (actor) => can(actor.account, 'leave_approvals', 'attendance_team');
// A department head sees and decides leave for their own department only.
const inScope = (actor, row) => !actor.account.deptScope || String(row.department || '').includes(actor.account.deptScope);
function leaveVisible(actor, rows) { return rows.filter((r) => r.employeeId === actor.employeeId || (seesAllLeave(actor) && inScope(actor, r))); }

// Daily worklists share one document, so each list says who may see and change it.
// Lab, ward, theatre and physio lists name patients and stay with the people treating them.
const LISTS = {
  lab: { roles: ['Laboratory Staff'], see: ['clinical'] },
  ward: { see: ['clinical'], change: ['clinical'] },
  ot: { roles: ['OT Staff'], see: ['clinical'] },
  physio: { roles: ['Physiotherapy Staff'], see: ['clinical'] },
  opd: { see: ['patients'], change: ['patients'] },
  clean: { roles: ['Housekeeping Supervisor'], see: ['analytics'] },
  laundry: { roles: ['Dhobi'], see: ['analytics'] },
  gate: { roles: ['Security Guard', 'Security Supervisor'], see: ['monitor'] },
};
function listAccess(actor, id, change) {
  const scope = String(id).split(':')[1] || '';
  if (scope.startsWith('mine-')) return scope === `mine-${actor.employeeId}`;
  const list = Object.hasOwn(LISTS, scope) ? LISTS[scope] : null;
  if (!list) return false;
  return actor.role === 'Super Administrator' || Boolean(list.roles?.includes(actor.role)) || can(actor.account, ...((change ? list.change : list.see) || []));
}
function tasksVisible(actor, rows) { return rows.filter((r) => listAccess(actor, r.id, false)); }
function taskRules(actor, before, row) {
  if (!listAccess(actor, row.id, true)) throw new Refused('Your account cannot change this list.');
  return stampReview(actor, before, row);
}

function leaveRules(actor, before, row) {
  if (!before) {
    if (row.employeeId !== actor.employeeId && !(can(actor.account, 'leave_approvals') && inScope(actor, row))) throw new Refused('You can only apply for your own leave.');
    if (!row.from || !row.to || row.to < row.from) throw new Refused('Choose an end date on or after the start date.');
    return { ...row, status: 'Pending', approvedBy: null, days: Math.round((new Date(row.to) - new Date(row.from)) / 864e5) + 1, appliedBy: actor.name, appliedOn: new Date().toLocaleDateString('en-CA') };
  }
  if (before.status !== 'Pending') throw new Refused(`This request was already ${before.status.toLowerCase()}.`);
  if (row.status === 'Cancelled') {
    if (before.employeeId !== actor.employeeId) throw new Refused('Only the person who applied can cancel a request.');
    return { ...before, status: 'Cancelled' };
  }
  if (!can(actor.account, 'leave_approvals')) throw new Refused('Your account cannot decide leave.');
  if (!inScope(actor, before)) throw new Refused('That request belongs to another department.');
  if (before.employeeId === actor.employeeId) throw new Refused('Someone else has to decide your own leave.');
  if (!['Approved', 'Rejected'].includes(row.status)) throw new Refused('Choose approve or reject.');
  return { ...before, status: row.status, approvedBy: actor.name, decidedAt: new Date().toISOString(), rejectionReason: row.status === 'Rejected' ? String(row.rejectionReason || '').slice(0, 300) : undefined };
}

// One roster cell is `employee|day`. Days already worked stay as they were.
function rosterRules(actor, key, value) {
  const [empId, day] = key.split('|');
  const employee = resolveAuthoritativeEmployee(empId) || (load('kduracare_staff_catalog') || []).find((e) => e.id === empId);
  if (!employee || !/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw new Refused('That is not a place on the roster.');
  if (!inScope(actor, employee)) throw new Refused('You can only change the roster of your own department.');
  if (day < new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10)) throw new Refused('Past days cannot be changed.');
  if (value !== undefined && value !== 'Off' && !db.prepare('SELECT 1 FROM shift_configurations WHERE code = ? AND active >= 0').get(String(value))) throw new Refused('That shift no longer exists.');
}

function stampReview(actor, before, row) { return { ...before, ...row, by: actor.name, byAt: new Date().toISOString() }; }

/* What a change sets off */

const who = (r) => r.patientName || r.name || 'A patient';
function patientsChanged(actor, { added }) {
  added.forEach((p) => notify({ permission: 'patients', except: actor.employeeId, title: 'New patient registered', message: `${who(p)}, ${p.uhid || p.id}. Registered by ${actor.name}.`, link: '/patients' }));
}
function visitsChanged(actor, { added }) {
  added.forEach((v) => notify({ permission: 'clinical', except: actor.employeeId, title: 'New outpatient in the queue', message: `${who(v)}${v.doctorName ? ` for ${v.doctorName}` : ''}${v.tokenNumber ? `, token ${v.tokenNumber}` : ''}.`, link: '/opd' }));
}
function admissionsChanged(actor, { added }) {
  added.forEach((a) => notify({ permission: 'patients', except: actor.employeeId, type: 'medium', title: 'Patient admitted', message: `${who(a)}${a.ward || a.wardName ? ` to ${a.ward || a.wardName}` : ''}. Admitted by ${actor.name}.`, link: '/ipd' }));
}
function bedsChanged(actor, { changed }) {
  changed.filter(([was, now]) => /clean/i.test(now.status) && was.status !== now.status).forEach(([, bed]) => {
    ['Housekeeping Supervisor', 'Aayah'].forEach((role) => notify({ role, type: 'medium', title: 'Bed needs cleaning', message: `${bed.bedNumber || bed.id}${bed.ward || bed.wardName ? `, ${bed.ward || bed.wardName}` : ''} was just vacated.`, link: '/dashboard' }));
  });
}
function dischargesChanged(actor, { added }) {
  added.forEach((d) => notify({ permission: 'billing', except: actor.employeeId, type: 'medium', title: 'Discharge started', message: `${who(d)} needs billing clearance.`, link: '/billing' }));
}
function paymentsChanged(actor, { added }) {
  added.forEach((p) => notify({ permission: 'billing', except: actor.employeeId, title: 'Payment received', message: `₹${Number(p.amount || 0).toLocaleString('en-IN')} from ${who(p)}, taken by ${actor.name}.`, link: '/billing' }));
}
function rosterChanged(actor, { keys }) {
  const people = [...new Set(keys.map((k) => k.split('|')[0]))].slice(0, 60);
  people.filter((id) => id !== actor.employeeId).forEach((empId) => notify({ empId, title: 'Your roster changed', message: `${actor.name} updated your shifts.`, link: '/shifts/roster' }));
}
function payrollChanged(actor, { added }) {
  added.forEach((run) => ['payroll', 'analytics'].forEach((permission) => notify({ permission, except: actor.employeeId, title: 'Payroll processed', message: `${run.id} payroll was run by ${actor.name}.`, link: permission === 'payroll' ? '/payroll/process' : '/dashboard' })));
}
function leaveChanged(actor, { added, changed }) {
  const dates = (r) => (r.from === r.to ? r.from : `${r.from} to ${r.to}`);
  added.forEach((r) => notify({ permission: 'leave_approvals', except: r.employeeId, type: 'medium', title: 'Leave request to decide', message: `${r.employeeName}, ${r.leaveType}, ${dates(r)}.`, link: '/leave/pending' }));
  changed.filter(([was, now]) => was.status !== now.status && now.status !== 'Cancelled').forEach(([, r]) => {
    notify({ empId: r.employeeId, type: r.status === 'Rejected' ? 'medium' : 'info', title: `Leave ${r.status.toLowerCase()}`, message: `${r.leaveType}, ${dates(r)}. Decided by ${actor.name}.${r.rejectionReason ? ` ${r.rejectionReason}` : ''}`, link: '/leave/requests' });
    if (r.status === 'Approved') {
      db.prepare(`INSERT OR REPLACE INTO approved_leaves_holidays (id, record_type, employee_id, start_date, end_date, label, status) VALUES (?, 'LEAVE', ?, ?, ?, ?, 'Approved')`)
        .run(r.id, r.employeeId, r.from, r.to, r.leaveType);
    }
  });
}

/* Demo camera events */

let lastTick = 0;
function tickCameras(now = Date.now()) {
  if (process.env.KDC_SAMPLE_DATA === 'false' || now - lastTick < 10_000) return;
  lastTick = now;
  const slot = Math.floor(now / EVENT_SLOT);
  const done = Number(meta('camera_slot', () => slot - 20));
  const list = load('kd_camera_alerts') || [];
  const known = new Set(list.map((a) => a.id));
  const fresh = [];
  for (let s = Math.max(done, slot - 20); s <= slot; s += 1) {
    const event = eventIn(s, cameras);
    if (event && Date.parse(event.at) <= now && !known.has(event.id)) fresh.unshift(event);
  }
  const settings = load('kd_camera_config') || {};
  let back = false;
  const settled = list.map((a) => {
    const camera = a.sample && a.type === 'Camera Offline' && a.status !== 'Resolved' && cameras.find((c) => c.id === a.camera);
    if (!camera || cameraState(camera, now, settings[a.camera]).status === 'Offline') return a;
    back = true;
    return { ...a, status: 'Resolved', by: 'Camera reconnected', byAt: new Date(now).toISOString() };
  });
  db.prepare("UPDATE live_meta SET value = ? WHERE key = 'camera_slot'").run(String(slot));
  if (!fresh.length && !back) return;
  store('kd_camera_alerts', [...fresh, ...settled].slice(0, 80), 'Cameras');
  fresh.filter((e) => /Critical|High/.test(e.severity) && now - Date.parse(e.at) < 30 * 60e3)
    .forEach((e) => notify({ permission: 'monitor', type: e.severity.toLowerCase(), title: e.type, message: `${e.message}.`, link: '/monitor/alerts', cam: e.camera, at: e.at }));
}

/* Requests */

function snapshot(actor, since, epoch) {
  tickCameras();
  const from = epoch === EPOCH ? since : -1;
  const docs = {};
  for (const row of db.prepare('SELECT * FROM live_documents WHERE version > ?').all(from)) {
    const doc = DOCS[row.key];
    if (!doc || !can(actor.account, ...doc.read)) continue;
    const value = JSON.parse(row.value);
    docs[row.key] = doc.rows ? doc.rows(actor, value) : value;
  }
  return { epoch: EPOCH, version: currentVersion(), now: new Date().toISOString(), docs, notifications: notificationsFor(actor) };
}

const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
const safeKey = (k) => typeof k === 'string' && !['__proto__', 'constructor', 'prototype'].includes(k);

function change(actor, key, patch) {
  const doc = DOCS[key];
  const before = load(key);
  const effect = { added: [], changed: [], removed: [], keys: [] };
  let next;
  if (patch.rows) {
    const list = Array.isArray(before) ? before : Array.isArray(patch.base) && !doc.check && !doc.keep ? patch.base : before || (doc.check || doc.keep ? [] : patch.base) || [];
    const byId = new Map(list.map((r) => [r.id, r]));
    const fresh = [];
    for (const row of patch.rows) {
      if (!plain(row) || row.id === undefined) throw new Refused('A record is missing its id.');
      const was = byId.get(row.id);
      if (doc.keep && was) throw new Refused('Saved entries here cannot be edited.');
      const now = doc.check ? doc.check(actor, was, row) : row;
      if (was) { byId.set(row.id, now); effect.changed.push([was, now]); } else { fresh.push(now); effect.added.push(now); }
    }
    const gone = new Set(patch.remove || []);
    if (gone.size && (doc.keep || doc.rows)) throw new Refused('Saved entries here cannot be deleted.');
    effect.removed = list.filter((r) => gone.has(r.id));
    const rest = list.filter((r) => !gone.has(r.id)).map((r) => byId.get(r.id));
    next = patch.atEnd ? [...rest, ...fresh] : [...fresh, ...rest];
    if (doc.quiet) next = next.slice(patch.atEnd ? -600 : 0, patch.atEnd ? undefined : 600);
  } else if (plain(patch.set) || patch.unset) {
    next = { ...(plain(before) ? before : {}) };
    for (const [k, v] of Object.entries(patch.set || {})) if (safeKey(k)) { doc.checkKey?.(actor, k, v); next[k] = v; effect.keys.push(k); }
    for (const k of patch.unset || []) if (safeKey(k)) { doc.checkKey?.(actor, k); delete next[k]; effect.keys.push(k); }
  } else throw new Refused('Nothing to save.');
  store(key, next, actor.name);
  if (!doc.quiet) {
    recordAudit(actor.name, actor.role, 'RECORD_CHANGED', key, [...effect.added.map((r) => r.id), ...effect.changed.map(([, r]) => r.id), ...effect.removed.map((r) => r.id), ...effect.keys].slice(0, 6).join(', '), {
      added: effect.added.length, changed: effect.changed.length || effect.keys.length, removed: effect.removed.length,
    });
  }
  doc.after?.(actor, effect);
  return doc.rows ? doc.rows(actor, next) : next;
}

export function handleLive(actor, method, route, params, body) {
  if (method === 'GET' && !route) return { status: 200, data: snapshot(actor, Number(params.get('since') ?? -1), params.get('epoch')) };
  if (method === 'POST' && route === '/notifications') {
    markNotifications(actor, body);
    return { status: 200, data: { notifications: notificationsFor(actor) } };
  }
  const key = route.slice(1);
  const doc = Object.hasOwn(DOCS, key) ? DOCS[key] : null;
  if (method !== 'POST' || !doc) return { status: 404, data: { detail: 'There is nothing at that address.' } };
  if (!can(actor.account, ...doc.write)) {
    recordAudit(actor.name, actor.role, 'ACCESS_REFUSED', key, '', { method });
    return { status: 403, data: { detail: `${actor.role} accounts cannot change this.` } };
  }
  try {
    const value = withTransaction(() => change(actor, key, body));
    return { status: 200, data: { epoch: EPOCH, version: currentVersion(), value } };
  } catch (err) {
    if (err instanceof Refused) return { status: 422, data: { detail: err.message } };
    throw err;
  }
}
