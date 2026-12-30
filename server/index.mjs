import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { URL } from 'node:url';
import {
  auditSummary,
  CLINICAL_UPLOADS_DIR,
  db,
  decryptEmbedding,
  encryptEmbedding,
  getSettings,
  recordAudit,
  requestContext,
  updateSettings,
  withTransaction,
} from './db.mjs';
import {
  addDays,
  computeCheckInMetrics,
  computeCheckOutMetrics,
  findBestEmployeeMatch,
  formatAttendanceRow,
  getKolkataTimeParts,
  matchMultipleFacesDistinctly,
  resolveShiftAttendanceDate,
  toKolkataDateString,
} from './frsLogic.mjs';
import { getAllCatalogEmployees, resolveAuthoritativeEmployee } from './employeeRegistry.mjs';
import { DEMO_MODE, accountFor, can, checkPassword, endSession, refuse, startSession } from './auth.mjs';
import { handleLive, notify } from './live.mjs';
import { ensureSampleAttendance } from './sampleDay.mjs';
import { DEMO_USERS } from '../src/data/demoUsers.js';

function getPrimaryLanIp() {
  const nets = os.networkInterfaces();
  for (const addrs of Object.values(nets)) {
    for (const a of addrs || []) {
      if (a.family === 'IPv4' && !a.internal) {
        return a.address;
      }
    }
  }
  return '127.0.0.1';
}

const PORT = Number(process.env.FRS_PORT || 8000);
const HOST = process.env.FRS_HOST || '127.0.0.1';

// Short anti-spam cooldown in GROUP live-stream scanning (prevents redundant DB hits on same frame stream)
const cooldownCache = new Map();

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, limitBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

// Who is asking comes from the signed session, never from headers or the request body.
function getActor(req) {
  const account = accountFor(req);
  return {
    authenticated: Boolean(account),
    name: account?.name || 'Guest',
    role: account?.role || '',
    employeeId: account?.empId || '',
    account,
  };
}

const canViewFrsDeviceAttendance = (actor) => can(actor?.account, 'frs_device_attendance');

const canOperateAttendanceForTarget = (actor, targetEmployeeId) =>
  can(actor.account, 'attendance_operate')
  || Boolean(actor.employeeId && targetEmployeeId && actor.employeeId.toUpperCase() === targetEmployeeId.toUpperCase());

function normalizeSessionType(input) {
  const val = String(input || '').trim().toUpperCase();
  if (val === 'OUT' || val === 'CHECK_OUT' || val === 'CHECKOUT' || val === 'CHECK-OUT') {
    return 'CHECK_OUT';
  }
  if (val === 'IN' || val === 'CHECK_IN' || val === 'CHECKIN' || val === 'CHECK-IN') {
    return 'CHECK_IN';
  }
  return null; // Reject implicit/ambiguous AUTO modes unless explicit
}

function loadActiveDecryptedProfiles() {
  const regs = db.prepare(`
    SELECT id, employee_id, employee_name, department, designation, category, shift_id, employee_photo_url
    FROM face_registrations
    WHERE registration_status = 'Active' AND consent_recorded = 1
  `).all();

  if (regs.length === 0) return [];

  const embStmt = db.prepare(`
    SELECT encrypted_vector, iv, auth_tag
    FROM face_embeddings
    WHERE registration_id = ?
  `);

  const profiles = [];
  for (const reg of regs) {
    const embRows = embStmt.all(reg.id);
    const vectors = [];
    for (const er of embRows) {
      try {
        const vec = decryptEmbedding(er.encrypted_vector, er.iv, er.auth_tag);
        if (Array.isArray(vec) && vec.length === 128) {
          vectors.push(vec);
        }
      } catch (e) {
        console.error('Failed to decrypt biometric template for', reg.employee_id, e.message);
      }
    }
    if (vectors.length > 0) {
      profiles.push({
        ...reg,
        vectors,
      });
    }
  }
  return profiles;
}

function resolveEmployeeShift(employeeShiftId) {
  if (employeeShiftId) {
    const byIdOrCode = db.prepare(`
      SELECT * FROM shift_configurations
      WHERE (shift_id = ? OR LOWER(code) = LOWER(?) OR LOWER(name) LIKE LOWER(?)) AND active = 1
      LIMIT 1
    `).get(employeeShiftId, employeeShiftId, `${employeeShiftId}%`);
    if (byIdOrCode) return byIdOrCode;
  }
  return (
    db.prepare(`SELECT * FROM shift_configurations WHERE active = 1 ORDER BY start_time ASC LIMIT 1`).get() || {
      shift_id: 'SHIFT-MORN',
      code: 'Morning',
      name: 'Morning Shift (07:00 AM – 02:00 PM)',
      start_time: '07:00',
      end_time: '14:00',
      crosses_midnight: 0,
      grace_minutes: 15,
      early_departure_grace_minutes: 10,
      half_day_hours: 3.5,
      full_day_hours: 6.5,
      overtime_threshold_minutes: 30,
    }
  );
}

function checkLeaveOrHoliday(employeeId, dateStr) {
  const leave = db.prepare(`
    SELECT * FROM approved_leaves_holidays
    WHERE record_type = 'LEAVE' AND employee_id = ? AND status = 'Approved'
      AND start_date <= ? AND end_date >= ?
    LIMIT 1
  `).get(employeeId, dateStr, dateStr);
  if (leave) return leave;

  const holiday = db.prepare(`
    SELECT * FROM approved_leaves_holidays
    WHERE record_type IN ('HOLIDAY', 'WEEKLY_OFF') AND (employee_id IS NULL OR employee_id = '' OR employee_id = ?)
      AND start_date <= ? AND end_date >= ?
    LIMIT 1
  `).get(employeeId, dateStr, dateStr);
  return holiday || null;
}

function findCurrentShiftAttendanceRecord(employeeId, shift, nowUtc = new Date()) {
  const attendanceDate = resolveShiftAttendanceDate(shift, nowUtc);
  let row = db.prepare(`
    SELECT * FROM attendance_records
    WHERE employee_id = ? AND shift_id = ? AND attendance_date = ?
    LIMIT 1
  `).get(employeeId, shift.shift_id, attendanceDate);

  if (!row) {
    // Also check an open (checked-in, not checked-out) night/yesterday shift record so check-out after midnight matches it cleanly
    const todayIST = toKolkataDateString(nowUtc);
    const yesterdayIST = addDays(todayIST, -1);
    const openYesterday = db.prepare(`
      SELECT * FROM attendance_records
      WHERE employee_id = ? AND attendance_date = ? AND check_in IS NOT NULL AND check_out IS NULL
      ORDER BY created_at DESC LIMIT 1
    `).get(employeeId, yesterdayIST);

    if (openYesterday) {
      const openShift = resolveEmployeeShift(openYesterday.shift_id);
      const { totalMinutes } = getKolkataTimeParts(nowUtc);
      if (openShift.crosses_midnight || totalMinutes < 12 * 60) {
        row = openYesterday;
      }
    }
  }

  return { row, attendanceDate };
}

function logRecognitionEvent({
  sessionId,
  cameraId,
  mode,
  trackId,
  matchedEmployeeId,
  matchedEmployeeName,
  department,
  confidence,
  distance,
  livenessPassed,
  livenessDetail,
  qualityScore,
  outcome,
  message,
}) {
  const logId = `RLOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO face_recognition_logs (
      log_id, session_id, camera_id, mode, track_id, matched_employee_id,
      matched_employee_name, department, confidence, distance, liveness_passed,
      liveness_detail, quality_score, outcome, message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    logId,
    sessionId || null,
    cameraId || 'LAPTOP-CAM-01',
    mode || 'INDIVIDUAL',
    trackId || null,
    matchedEmployeeId || null,
    matchedEmployeeName || null,
    department || null,
    Number(confidence || 0),
    Number(distance || 1),
    livenessPassed ? 1 : 0,
    livenessDetail || '',
    Number(qualityScore || 0),
    outcome,
    message || '',
    nowIso
  );
  return logId;
}

/**
 * Concurrency-Safe Atomic Check-In State Transition (NOT_CHECKED_IN -> CHECKED_IN)
 */
function executeCheckInTransaction({
  employee,
  method = 'FRS_INDIVIDUAL',
  cameraId = 'LAPTOP-CAM-01',
  confidence = 100,
  livenessPassed = true,
  confirmLeaveOverride = false,
  nowOverride = null,
}) {
  const nowUtc = nowOverride instanceof Date ? nowOverride : new Date();
  const nowIso = nowUtc.toISOString();
  const shift = resolveEmployeeShift(employee.shift_id);

  return withTransaction(() => {
    const { row: existing, attendanceDate } = findCurrentShiftAttendanceRecord(
      employee.employee_id,
      shift,
      nowUtc
    );

    if (existing) {
      const formatted = formatAttendanceRow(existing);
      if (existing.check_out || existing.attendance_state === 'CHECKED_OUT') {
        return {
          ok: false,
          httpStatus: 409,
          outcome: 'ALREADY_COMPLETED',
          state: 'CHECKED_OUT',
          statusMessage: 'Attendance Already Completed',
          detail: `${employee.employee_name} already completed Check-In (${formatted.check_in_ist_time}) and Check-Out (${formatted.check_out_ist_time}) for ${existing.shift_name} (${existing.attendance_date}).`,
          attendanceDate: existing.attendance_date,
          shift,
          record: formatted,
        };
      }
      if (existing.attendance_state === 'PENDING_REVIEW') {
        return {
          ok: false,
          httpStatus: 409,
          outcome: 'PENDING_REVIEW',
          state: 'PENDING_REVIEW',
          statusMessage: 'Verification Required',
          detail: `${employee.employee_name} has an attendance entry pending review for ${existing.attendance_date}.`,
          attendanceDate: existing.attendance_date,
          shift,
          record: formatted,
        };
      }
      return {
        ok: false,
        httpStatus: 409,
        outcome: 'ALREADY_CHECKED_IN',
        state: 'CHECKED_IN',
        statusMessage: `Already Checked In at ${formatted.check_in_ist_time}`,
        detail: `${employee.employee_name} checked in at ${formatted.check_in_ist_time} for ${existing.shift_name}. Duplicate check-in prevented.`,
        attendanceDate: existing.attendance_date,
        shift,
        record: formatted,
      };
    }

    // Check Approved Leave / Holiday before inserting Check-In
    const leaveOrHoliday = checkLeaveOrHoliday(employee.employee_id, attendanceDate);
    if (leaveOrHoliday && !confirmLeaveOverride) {
      return {
        ok: false,
        httpStatus: 409,
        outcome: 'LEAVE_BLOCKED',
        state: 'PENDING_REVIEW',
        statusMessage: 'Verification Required',
        detail: `${employee.employee_name} has approved ${leaveOrHoliday.record_type} (${leaveOrHoliday.label}) on ${attendanceDate}.`,
        requiresConfirmation: true,
        confirmationType: 'LEAVE_OVERRIDE',
        attendanceDate,
        shift,
        record: null,
      };
    }

    const { lateMinutes, status } = computeCheckInMetrics(shift, attendanceDate, nowUtc);
    const finalStatus = leaveOrHoliday ? 'On Duty' : status;
    const attendanceId = `ATT-${attendanceDate.replace(/-/g, '')}-${employee.employee_id}-${shift.shift_id}`;
    const istParts = getKolkataTimeParts(nowUtc);

    db.prepare(`
      INSERT INTO attendance_records (
        attendance_id, employee_id, employee_name, department, designation,
        attendance_date, shift_id, shift_name, check_in, check_out,
        attendance_state, attendance_status, check_in_method, check_out_method,
        camera_id, confidence, liveness_passed, verification_status, late_minutes,
        early_departure_minutes, overtime_minutes, work_minutes, notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'CHECKED_IN', ?, ?, NULL, ?, ?, ?, 'Verified', ?, 0, 0, 0, ?, ?, ?)
    `).run(
      attendanceId,
      employee.employee_id,
      employee.employee_name,
      employee.department,
      employee.designation,
      attendanceDate,
      shift.shift_id,
      shift.name,
      nowIso,
      finalStatus,
      method,
      cameraId,
      confidence,
      livenessPassed ? 1 : 0,
      lateMinutes,
      leaveOrHoliday ? `Marked On Duty (${leaveOrHoliday.label} override)` : '',
      nowIso,
      nowIso
    );

    const inserted = db.prepare('SELECT * FROM attendance_records WHERE attendance_id = ?').get(attendanceId);
    const formatted = formatAttendanceRow(inserted);

    return {
      ok: true,
      httpStatus: 200,
      outcome: 'CHECK_IN',
      state: 'CHECKED_IN',
      statusMessage: 'Check-in Successful',
      detail:
        lateMinutes > 0
          ? `Checked in at ${istParts.display12h} (${lateMinutes}m late for ${shift.name}).`
          : `Checked in on time at ${istParts.display12h} (${shift.name}).`,
      attendanceDate,
      shift,
      record: formatted,
    };
  });
}

/**
 * Concurrency-Safe Atomic Check-Out State Transition (CHECKED_IN -> CHECKED_OUT)
 */
function executeCheckOutTransaction({
  employee,
  method = 'FRS_INDIVIDUAL',
  nowOverride = null,
}) {
  const nowUtc = nowOverride instanceof Date ? nowOverride : new Date();
  const nowIso = nowUtc.toISOString();
  const shift = resolveEmployeeShift(employee.shift_id);

  return withTransaction(() => {
    const { row: existing, attendanceDate } = findCurrentShiftAttendanceRecord(
      employee.employee_id,
      shift,
      nowUtc
    );

    // Reject check-out if employee has NOT checked in!
    if (!existing || !existing.check_in || existing.attendance_state === 'NOT_CHECKED_IN') {
      return {
        ok: false,
        httpStatus: 409,
        outcome: 'CHECKOUT_REJECTED_NO_CHECKIN',
        state: 'NOT_CHECKED_IN',
        statusMessage: 'Check-out Rejected: Not Checked In',
        detail: `${employee.employee_name} has no active Check-In for ${shift.name} (${attendanceDate}). Employees must check in before checking out.`,
        attendanceDate,
        shift,
        record: null,
      };
    }

    const formattedExisting = formatAttendanceRow(existing);

    // Reject duplicate check-out if already CHECKED_OUT — never overwrite timestamps!
    if (existing.check_out || existing.attendance_state === 'CHECKED_OUT') {
      return {
        ok: false,
        httpStatus: 409,
        outcome: 'ALREADY_COMPLETED',
        state: 'CHECKED_OUT',
        statusMessage: 'Attendance Already Completed',
        detail: `${employee.employee_name} already checked out at ${formattedExisting.check_out_ist_time} (Duration: ${formattedExisting.total_working_duration}).`,
        attendanceDate: existing.attendance_date,
        shift,
        record: formattedExisting,
      };
    }

    const { workMinutes, durationFormatted, earlyDepartureMinutes, overtimeMinutes, finalStatus } =
      computeCheckOutMetrics(shift, existing.attendance_date, existing.check_in, nowUtc);

    const istParts = getKolkataTimeParts(nowUtc);

    const upd = db.prepare(`
      UPDATE attendance_records
      SET check_out = ?,
          check_out_method = ?,
          attendance_state = 'CHECKED_OUT',
          attendance_status = ?,
          early_departure_minutes = ?,
          overtime_minutes = ?,
          work_minutes = ?,
          updated_at = ?
      WHERE attendance_id = ? AND check_out IS NULL
    `).run(
      nowIso,
      method,
      finalStatus,
      earlyDepartureMinutes,
      overtimeMinutes,
      workMinutes,
      nowIso,
      existing.attendance_id
    );

    if (upd.changes !== 1) {
      const fresh = formatAttendanceRow(
        db.prepare('SELECT * FROM attendance_records WHERE attendance_id = ?').get(existing.attendance_id)
      );
      return {
        ok: false,
        httpStatus: 409,
        outcome: 'ALREADY_COMPLETED',
        state: 'CHECKED_OUT',
        statusMessage: 'Attendance Already Completed',
        detail: `${employee.employee_name} was already checked out concurrently.`,
        attendanceDate: existing.attendance_date,
        shift,
        record: fresh,
      };
    }

    const updated = formatAttendanceRow(
      db.prepare('SELECT * FROM attendance_records WHERE attendance_id = ?').get(existing.attendance_id)
    );

    return {
      ok: true,
      httpStatus: 200,
      outcome: 'CHECK_OUT',
      state: 'CHECKED_OUT',
      statusMessage: 'Check-out Successful',
      detail: `Checked out at ${istParts.display12h} · Total Working Duration: ${durationFormatted}${overtimeMinutes > 0 ? ` (+${overtimeMinutes}m OT)` : ''}.`,
      attendanceDate: existing.attendance_date,
      shift,
      record: updated,
    };
  });
}

function handleSingleProbe({
  probe,
  profiles,
  settings,
  cameraId,
  mode,
  sessionType, // MUST be 'CHECK_IN' | 'CHECK_OUT' — NO AUTO TOGGLE
  sessionId,
  confirmAction = false,
  manualEmployeeId = null,
}) {
  const { descriptor, liveness = {}, quality = {}, trackId = null } = probe;

  // 1. Quality Check
  if (quality.score !== undefined && quality.score < 35) {
    logRecognitionEvent({
      sessionId,
      cameraId,
      mode,
      trackId,
      confidence: 0,
      distance: 1,
      livenessPassed: false,
      livenessDetail: 'Low image quality / poor lighting',
      qualityScore: quality.score,
      outcome: 'UNRECOGNIZED',
      message: `Image quality too low (${quality.score}%).`,
    });
    return {
      recognized: false,
      outcome: 'UNRECOGNIZED',
      state: 'NOT_CHECKED_IN',
      statusMessage: 'Verification Required',
      detail: `Poor image quality (${Math.round(quality.score)}%). ${quality.reason || 'Improve lighting and face camera directly.'}`,
      trackId,
      quality,
    };
  }

  // 2. Anti-Spoofing & Liveness Check
  const livenessRequired = Boolean(settings.requireLiveness);
  const livenessPassed = liveness.passed !== undefined ? Boolean(liveness.passed) : true;
  if (livenessRequired && !livenessPassed && !confirmAction) {
    logRecognitionEvent({
      sessionId,
      cameraId,
      mode,
      trackId,
      confidence: 0,
      distance: 1,
      livenessPassed: false,
      livenessDetail: liveness.reason || 'Failed liveness / static photo suspected',
      qualityScore: quality.score || 0,
      outcome: 'SPOOF_REJECTED',
      message: liveness.reason || 'Liveness verification failed.',
    });
    return {
      recognized: false,
      outcome: 'SPOOF_REJECTED',
      state: 'PENDING_REVIEW',
      statusMessage: 'Verification Required',
      detail: liveness.reason || 'Liveness check failed (possible photo/screen spoof). Blink naturally or move slightly.',
      trackId,
      liveness,
    };
  }

  if (!Array.isArray(descriptor) || descriptor.length !== 128) {
    return {
      recognized: false,
      outcome: 'UNRECOGNIZED',
      state: 'NOT_CHECKED_IN',
      statusMessage: 'Face Not Recognized – Please Contact Hospital Administration.',
      detail: 'Valid 128-D facial embedding could not be extracted.',
      trackId,
    };
  }

  // 3. Identity Matching
  let matchResult;
  if (manualEmployeeId && confirmAction) {
    const manualProf = profiles.find((p) => p.employee_id === manualEmployeeId);
    if (!manualProf) {
      return {
        recognized: false,
        outcome: 'UNRECOGNIZED',
        state: 'NOT_CHECKED_IN',
        statusMessage: 'Face Not Recognized – Please Contact Hospital Administration.',
        detail: 'Employee biometric profile not active.',
        trackId,
      };
    }
    const { best } = findBestEmployeeMatch(descriptor, [manualProf]);
    matchResult = { best, ambiguityMargin: 1.0 };
  } else {
    matchResult = findBestEmployeeMatch(descriptor, profiles);
  }

  const { best, ambiguityMargin } = matchResult;
  const threshold = Number(settings.recognitionThreshold ?? 76);
  const uncertainFloor = Math.max(50, threshold - Number(settings.uncertainMargin ?? 10));

  if (!best || (!confirmAction && best.confidence < uncertainFloor)) {
    logRecognitionEvent({
      sessionId,
      cameraId,
      mode,
      trackId,
      confidence: best?.confidence || 0,
      distance: best?.distance || 1,
      livenessPassed,
      qualityScore: quality.score || 0,
      outcome: 'UNRECOGNIZED',
      message: 'Face Not Recognized – Please Contact Hospital Administration.',
    });
    return {
      recognized: false,
      outcome: 'UNRECOGNIZED',
      state: 'NOT_CHECKED_IN',
      statusMessage: 'Face Not Recognized – Please Contact Hospital Administration.',
      detail:
        profiles.length === 0
          ? 'No employees have active face registrations yet. Enroll your face first in Face Registration.'
          : `No matching biometric template found (closest similarity ${best?.confidence ?? 0}% < required ${threshold}%).`,
      confidence: best?.confidence || 0,
      trackId,
    };
  }

  // 4. Uncertain / Ambiguous Match -> PENDING_REVIEW
  const isAmbiguousCloseMatch = ambiguityMargin < 0.035 && profiles.length > 1;
  if (!confirmAction && (best.confidence < threshold || isAmbiguousCloseMatch)) {
    const detail = isAmbiguousCloseMatch
      ? `Multiple close facial matches detected (${best.employee_name} at ${best.confidence}%). Verification Required.`
      : `Match confidence ${best.confidence}% is below threshold (${threshold}%). Verification Required.`;

    logRecognitionEvent({
      sessionId,
      cameraId,
      mode,
      trackId,
      matchedEmployeeId: best.employee_id,
      matchedEmployeeName: best.employee_name,
      department: best.department,
      confidence: best.confidence,
      distance: best.distance,
      livenessPassed,
      qualityScore: quality.score || 0,
      outcome: 'PENDING_REVIEW',
      message: detail,
    });

    return {
      recognized: false,
      uncertainMatch: true,
      outcome: 'PENDING_REVIEW',
      state: 'PENDING_REVIEW',
      statusMessage: 'Verification Required',
      detail,
      candidate: {
        employee_id: best.employee_id,
        employee_name: best.employee_name,
        department: best.department,
        designation: best.designation,
        employee_photo_url: best.employee_photo_url,
        confidence: best.confidence,
      },
      requiresConfirmation: true,
      confirmationType: 'UNCERTAIN_MATCH',
      trackId,
    };
  }

  // Resolve authoritative shift/employee metadata
  const authEmployee = resolveAuthoritativeEmployee(best.employee_id, best) || best;

  // 5. Execute STRICT Check-In OR Check-Out transaction (NEVER auto-toggles!)
  const attendanceRes =
    sessionType === 'CHECK_OUT'
      ? executeCheckOutTransaction({
          employee: authEmployee,
          method: `FRS_${mode}`,
        })
      : executeCheckInTransaction({
          employee: authEmployee,
          method: `FRS_${mode}`,
          cameraId,
          confidence: best.confidence,
          livenessPassed,
          confirmLeaveOverride: confirmAction,
        });

  logRecognitionEvent({
    sessionId,
    cameraId,
    mode,
    trackId,
    matchedEmployeeId: authEmployee.employee_id,
    matchedEmployeeName: authEmployee.employee_name,
    department: authEmployee.department,
    confidence: best.confidence,
    distance: best.distance,
    livenessPassed,
    livenessDetail: liveness.detail || 'Verified',
    qualityScore: quality.score || 0,
    outcome: attendanceRes.outcome,
    message: `${attendanceRes.statusMessage} — ${attendanceRes.detail}`,
  });

  return {
    recognized: true,
    ...attendanceRes,
    employee: {
      employee_id: authEmployee.employee_id,
      employee_name: authEmployee.employee_name,
      department: authEmployee.department,
      designation: authEmployee.designation,
      employee_photo_url: authEmployee.employee_photo_url,
    },
    confidence: best.confidence,
    livenessPassed,
    trackId,
  };
}

function ingestExternalDevicePunch(punchInput, deviceRow, syncSource = 'DEVICE_WEBHOOK') {
  const deviceId = deviceRow?.device_id || String(punchInput.deviceId || 'FRS-DEV-REC-01');
  const deviceName = deviceRow?.device_name || deviceId;
  const deviceVendor = deviceRow?.vendor || 'External FRS Hardware';
  const rawEmpId = String(punchInput.employeeId || punchInput.employee_id || punchInput.empId || '').trim();
  const externalEventId = punchInput.externalEventId || punchInput.eventId || '';

  const parsedTime = punchInput.punchTimestamp || punchInput.timestamp || punchInput.punchTime;
  let nowUtc = parsedTime ? new Date(parsedTime) : new Date();
  if (Number.isNaN(nowUtc.getTime())) nowUtc = new Date();
  const nowIso = nowUtc.toISOString();
  const createdIso = new Date().toISOString();

  // Idempotent duplicate check if hardware re-transmits the exact same externalEventId
  if (externalEventId) {
    const existingEvent = db
      .prepare('SELECT * FROM frs_device_punch_logs WHERE device_id = ? AND external_event_id = ?')
      .get(deviceId, String(externalEventId));
    if (existingEvent) {
      return {
        ok: true,
        duplicateEvent: true,
        processingStatus: 'DUPLICATE_IGNORED',
        message: `Event ${externalEventId} already synced from ${deviceId}.`,
        punchLog: existingEvent,
      };
    }
  }

  const reg = rawEmpId
    ? db.prepare('SELECT * FROM face_registrations WHERE UPPER(employee_id) = UPPER(?)').get(rawEmpId)
    : null;
  const employee = rawEmpId ? resolveAuthoritativeEmployee(rawEmpId, reg) : null;

  if (!employee) {
    const rejectId = `PUNCH-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.prepare(`
      INSERT INTO frs_device_punch_logs (
        punch_id, device_id, device_name, device_vendor, external_event_id,
        employee_id, employee_name, department, punch_type, punch_timestamp,
        confidence, temperature, mask_status, sync_source, attendance_id,
        processing_status, message, raw_payload, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      rejectId,
      deviceId,
      deviceName,
      deviceVendor,
      externalEventId ? String(externalEventId) : null,
      rawEmpId || 'UNKNOWN',
      String(punchInput.employeeName || 'Unregistered Personnel'),
      String(punchInput.department || 'Unassigned'),
      normalizeSessionType(punchInput.punchType || punchInput.direction) || 'CHECK_IN',
      nowIso,
      Number(punchInput.confidence || 0),
      punchInput.temperature || null,
      punchInput.maskStatus || null,
      syncSource,
      null,
      'UNREGISTERED_EMPLOYEE',
      `Employee ID "${rawEmpId}" from ${deviceName} is not registered in K-DuraCare.`,
      JSON.stringify(punchInput),
      createdIso
    );
    return {
      ok: false,
      httpStatus: 404,
      processingStatus: 'UNREGISTERED_EMPLOYEE',
      message: `Employee "${rawEmpId}" not found in K-DuraCare registry.`,
    };
  }

  let punchType = normalizeSessionType(punchInput.punchType || punchInput.direction || punchInput.mode);
  if (!punchType) {
    if (deviceRow?.direction_mode === 'CHECK_IN' || deviceRow?.direction_mode === 'CHECK_OUT') {
      punchType = deviceRow.direction_mode;
    } else {
      // For bidirectional FRS device push without direction tag, inspect active shift record
      const shift = resolveEmployeeShift(employee.shift_id);
      const { row: existing } = findCurrentShiftAttendanceRecord(employee.employee_id, shift, nowUtc);
      punchType = existing && existing.check_in && !existing.check_out ? 'CHECK_OUT' : 'CHECK_IN';
    }
  }

  const confidence = Number(punchInput.confidence || 98.5);
  const attendanceRes =
    punchType === 'CHECK_OUT'
      ? executeCheckOutTransaction({
          employee,
          method: 'FRS_DEVICE',
          nowOverride: nowUtc,
        })
      : executeCheckInTransaction({
          employee,
          method: 'FRS_DEVICE',
          cameraId: deviceId,
          confidence,
          livenessPassed: true,
          confirmLeaveOverride: Boolean(punchInput.confirmLeaveOverride),
          nowOverride: nowUtc,
        });

  const processingStatus = attendanceRes.ok
    ? 'APPLIED'
    : attendanceRes.outcome === 'ALREADY_CHECKED_IN' || attendanceRes.outcome === 'ALREADY_COMPLETED'
    ? 'DUPLICATE_IGNORED'
    : 'REJECTED';

  const punchId = `PUNCH-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const attendanceId = attendanceRes.record?.attendance_id || null;

  db.prepare(`
    INSERT INTO frs_device_punch_logs (
      punch_id, device_id, device_name, device_vendor, external_event_id,
      employee_id, employee_name, department, punch_type, punch_timestamp,
      confidence, temperature, mask_status, sync_source, attendance_id,
      processing_status, message, raw_payload, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    punchId,
    deviceId,
    deviceName,
    deviceVendor,
    externalEventId ? String(externalEventId) : null,
    employee.employee_id,
    employee.employee_name,
    employee.department,
    punchType,
    nowIso,
    confidence,
    punchInput.temperature || '98.4°F',
    punchInput.maskStatus || 'Verified',
    syncSource,
    attendanceId,
    processingStatus,
    `${attendanceRes.statusMessage} — ${attendanceRes.detail}`,
    JSON.stringify(punchInput),
    createdIso
  );

  if (deviceRow) {
    db.prepare(`
      UPDATE frs_hardware_devices
      SET last_sync_at = ?,
          total_punches_synced = total_punches_synced + ?,
          status = 'Online',
          updated_at = ?
      WHERE device_id = ?
    `).run(createdIso, attendanceRes.ok ? 1 : 0, createdIso, deviceId);
  }

  return {
    ok: attendanceRes.ok,
    httpStatus: attendanceRes.ok ? 200 : attendanceRes.httpStatus,
    processingStatus,
    punchId,
    punchType,
    employee,
    attendanceResult: attendanceRes,
    message: attendanceRes.detail || attendanceRes.statusMessage,
  };
}

export function handle(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim().replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1');
  return requestContext.run({ ip }, () => answer(req, res));
}

async function answer(req, res) {
  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true });
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = parsedUrl.pathname;

  try {
    const refusal = refuse(req, pathname);
    if (refusal) {
      if (refusal.status === 403) {
        const who = getActor(req);
        recordAudit(who.name, who.role, 'ACCESS_REFUSED', 'endpoint', pathname, { method: req.method });
      }
      return sendJson(res, refusal.status, { detail: refusal.detail });
    }

    // 0. Sign-in
    if (pathname === '/api/v1/auth/me' && req.method === 'GET') {
      return sendJson(res, 200, { user: accountFor(req), demoMode: DEMO_MODE });
    }
    if (pathname === '/api/v1/auth/logout' && req.method === 'POST') {
      const who = getActor(req);
      if (who.authenticated) recordAudit(who.name, who.role, 'SIGNED_OUT', 'session', who.employeeId, {});
      endSession(req, res);
      return sendJson(res, 200, { success: true });
    }
    if (pathname === '/api/v1/auth/login' && req.method === 'POST') {
      const body = await readJsonBody(req, 10_000);
      const persona = body.demoId !== undefined;
      if (persona && !DEMO_MODE) return sendJson(res, 403, { detail: 'Demo sign-in is switched off.' });
      const account = persona ? DEMO_USERS.find((u) => u.id === body.demoId) : checkPassword(req, body.identifier, body.password);
      if (account === 'locked') return sendJson(res, 429, { detail: 'Too many tries. Wait five minutes, then try again.' });
      if (!account) {
        recordAudit(String(body.identifier || 'unknown').slice(0, 60), 'Not signed in', 'SIGN_IN_FAILED', 'session', '', {});
        return sendJson(res, 401, { detail: 'That ID and password don’t match. Check both and try again.' });
      }
      startSession(req, res, account);
      recordAudit(account.name, account.role, 'SIGNED_IN', 'session', account.empId, { demo: persona });
      return sendJson(res, 200, { user: account });
    }

    if (pathname === '/api/v1/live' || pathname.startsWith('/api/v1/live/')) {
      const body = req.method === 'GET' ? null : await readJsonBody(req, 12 * 1024 * 1024);
      const reply = handleLive(getActor(req), req.method, pathname.slice('/api/v1/live'.length), parsedUrl.searchParams, body);
      return sendJson(res, reply.status, reply.data);
    }

    if (req.method === 'GET' && /^\/api\/v1\/(attendance|frs\/dashboard)/.test(pathname)) ensureSampleAttendance();

    // 1. Health Check
    if (req.method === 'GET' && pathname === '/api/v1/health') {
      const regCount = db.prepare(`SELECT COUNT(*) AS cnt FROM face_registrations WHERE registration_status = 'Active'`).get().cnt;
      const activeSessions = db.prepare(`SELECT COUNT(*) AS cnt FROM attendance_sessions WHERE status = 'ACTIVE'`).get().cnt;
      return sendJson(res, 200, {
        status: 'ready',
        service: 'K-DuraCare SQLite Biometric & Attendance Engine',
        timezone: 'Asia/Kolkata',
        database: 'SQLite (AES-256-GCM Encrypted Templates)',
        recognition_model_configured: true,
        attendance_writes_enabled: true,
        registered_faces_count: regCount,
        active_camera_sessions: activeSessions,
        server_time_utc: new Date().toISOString(),
        server_date_ist: toKolkataDateString(),
      });
    }

    // 2. Settings
    if (req.method === 'GET' && pathname === '/api/v1/frs/settings') {
      return sendJson(res, 200, getSettings());
    }
    if (req.method === 'PUT' && pathname === '/api/v1/frs/settings') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const updated = updateSettings(body, actor.name, actor.role);
      return sendJson(res, 200, { success: true, settings: updated });
    }

    // 3. Cameras CRUD
    if (req.method === 'GET' && pathname === '/api/v1/cameras') {
      const rows = db.prepare('SELECT * FROM camera_devices ORDER BY camera_id ASC').all();
      return sendJson(res, 200, rows.map((r) => ({
        ...r,
        id: r.camera_id,
        attendance_allowed: Boolean(r.attendance_allowed),
        attendance_enabled: Boolean(r.attendance_enabled),
        direction: r.direction_mode,
      })));
    }
    if ((req.method === 'POST' && pathname === '/api/v1/cameras') || (req.method === 'PUT' && pathname.startsWith('/api/v1/cameras/'))) {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const cameraId = req.method === 'PUT'
        ? decodeURIComponent(pathname.replace('/api/v1/cameras/', ''))
        : (body.camera_id || body.id || `CAM-${Date.now().toString().slice(-5)}`);
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO camera_devices (
          camera_id, name, device_label, browser_device_id, camera_type, source_type,
          location, attendance_allowed, attendance_enabled, direction_mode, allowed_modes,
          status, last_seen_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(camera_id) DO UPDATE SET
          name = excluded.name,
          device_label = excluded.device_label,
          browser_device_id = excluded.browser_device_id,
          camera_type = excluded.camera_type,
          source_type = excluded.source_type,
          location = excluded.location,
          attendance_allowed = excluded.attendance_allowed,
          attendance_enabled = excluded.attendance_enabled,
          direction_mode = excluded.direction_mode,
          allowed_modes = excluded.allowed_modes,
          status = excluded.status,
          last_seen_at = excluded.last_seen_at,
          updated_at = excluded.updated_at
      `).run(
        cameraId,
        body.name || body.device_label || cameraId,
        body.device_label || body.name || '',
        body.browser_device_id || '',
        body.camera_type || 'Built-in Webcam',
        body.source_type || 'webcam',
        body.location || 'Reception Desk',
        body.attendance_allowed === false ? 0 : 1,
        body.attendance_enabled === false ? 0 : 1,
        body.direction_mode || body.direction || 'CHECK_IN',
        body.allowed_modes || 'INDIVIDUAL,GROUP',
        body.status || 'Online',
        now,
        now
      );

      recordAudit(actor.name, actor.role, 'CAMERA_CONFIG_SAVED', 'camera_devices', cameraId, body);
      const saved = db.prepare('SELECT * FROM camera_devices WHERE camera_id = ?').get(cameraId);
      return sendJson(res, 200, {
        success: true,
        message: `Camera ${saved.name} saved.`,
        camera: {
          ...saved,
          id: saved.camera_id,
          attendance_allowed: Boolean(saved.attendance_allowed),
          attendance_enabled: Boolean(saved.attendance_enabled),
          direction: saved.direction_mode,
        },
      });
    }

    // 4. Shifts Configuration CRUD
    if (req.method === 'GET' && pathname === '/api/v1/shifts') {
      // active = -1 marks a deleted shift: past attendance still points at it.
      const rows = db.prepare('SELECT * FROM shift_configurations WHERE active >= 0 ORDER BY start_time ASC').all();
      return sendJson(res, 200, rows.map((r) => ({ ...r, crosses_midnight: Boolean(r.crosses_midnight), active: Boolean(r.active) })));
    }
    if (req.method === 'POST' && pathname === '/api/v1/shifts') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const now = new Date().toISOString();
      const shiftId = body.shift_id || `SHIFT-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      db.prepare(`
        INSERT INTO shift_configurations (
          shift_id, code, name, start_time, end_time, crosses_midnight,
          grace_minutes, early_departure_grace_minutes, half_day_hours,
          full_day_hours, overtime_threshold_minutes, color, active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(shift_id) DO UPDATE SET
          code = excluded.code,
          name = excluded.name,
          start_time = excluded.start_time,
          end_time = excluded.end_time,
          crosses_midnight = excluded.crosses_midnight,
          grace_minutes = excluded.grace_minutes,
          early_departure_grace_minutes = excluded.early_departure_grace_minutes,
          half_day_hours = excluded.half_day_hours,
          full_day_hours = excluded.full_day_hours,
          overtime_threshold_minutes = excluded.overtime_threshold_minutes,
          color = excluded.color,
          active = excluded.active,
          updated_at = excluded.updated_at
      `).run(
        shiftId,
        body.code || shiftId,
        body.name || 'Custom Shift',
        body.start_time || '09:00',
        body.end_time || '17:00',
        body.crosses_midnight ? 1 : 0,
        Number(body.grace_minutes ?? 15),
        Number(body.early_departure_grace_minutes ?? 10),
        Number(body.half_day_hours ?? 4.0),
        Number(body.full_day_hours ?? 7.5),
        Number(body.overtime_threshold_minutes ?? 30),
        body.color || '#2E4E55',
        body.active === false ? 0 : 1,
        now,
        now
      );
      recordAudit(actor.name, actor.role, 'SHIFT_UPSERTED', 'shift_configurations', shiftId, body);
      const saved = db.prepare('SELECT * FROM shift_configurations WHERE shift_id = ?').get(shiftId);
      return sendJson(res, 200, { success: true, shift: { ...saved, crosses_midnight: Boolean(saved.crosses_midnight), active: Boolean(saved.active) } });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/v1/shifts/')) {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const shiftId = decodeURIComponent(pathname.split('/').pop());
      const done = db.prepare('UPDATE shift_configurations SET active = -1, updated_at = ? WHERE shift_id = ? AND active >= 0').run(new Date().toISOString(), shiftId);
      if (!done.changes) return sendJson(res, 404, { detail: 'Shift not found.' });
      recordAudit(actor.name, actor.role, 'SHIFT_DELETED', 'shift_configurations', shiftId, {});
      return sendJson(res, 200, { success: true });
    }

    // 5. Face Registrations & Enrollment (Raw embeddings NEVER exposed in GET)
    if (req.method === 'GET' && pathname === '/api/v1/frs/registrations') {
      const rows = db.prepare(`
        SELECT id, employee_id, employee_name, department, designation, category, shift_id,
               employee_photo_url, registration_status, consent_recorded, consent_timestamp,
               registered_by, registered_at, updated_at, retention_until, samples_count, quality_score
        FROM face_registrations
        ORDER BY updated_at DESC
      `).all();
      return sendJson(res, 200, rows.map((r) => ({ ...r, consent_recorded: Boolean(r.consent_recorded) })));
    }

    if (req.method === 'POST' && pathname === '/api/v1/frs/enroll') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const {
        employeeId,
        employeeName,
        department,
        designation,
        category = '',
        shiftId = 'Morning',
        employeePhotoUrl = '',
        consent,
        samples = [],
        allowUpdate = false,
      } = body;

      if (!employeeId || !employeeName) {
        return sendJson(res, 400, { detail: 'Employee ID and Name are required.' });
      }
      if (!consent) {
        return sendJson(res, 400, { detail: 'Explicit employee biometric consent is required before enrollment.' });
      }
      const validSamples = (Array.isArray(samples) ? samples : []).filter(
        (s) => Array.isArray(s.descriptor) && s.descriptor.length === 128
      );
      if (validSamples.length === 0) {
        return sendJson(res, 400, { detail: 'Capture at least 1 valid sample with 128-D facial embedding.' });
      }

      const existing = db.prepare('SELECT * FROM face_registrations WHERE employee_id = ?').get(employeeId);
      if (existing && !allowUpdate) {
        return sendJson(res, 409, {
          detail: `${employeeName} (${employeeId}) is already enrolled. Use the authorized Update / Re-Enroll workflow.`,
          alreadyRegistered: true,
        });
      }

      const settings = getSettings();
      const retentionDays = Number(settings.biometricRetentionDays || 365);
      const retentionDt = new Date(Date.now() + retentionDays * 86400000).toISOString();
      const now = new Date().toISOString();
      const avgQuality = Math.round(
        (validSamples.reduce((acc, s) => acc + Number(s.qualityScore || 90), 0) / validSamples.length) * 10
      ) / 10;

      const regId = existing?.id || `REG-${employeeId}`;
      withTransaction(() => {
        if (existing) {
          db.prepare('DELETE FROM face_embeddings WHERE registration_id = ?').run(regId);
          db.prepare(`
            UPDATE face_registrations
            SET employee_name = ?, department = ?, designation = ?, category = ?, shift_id = ?,
                employee_photo_url = COALESCE(NULLIF(?, ''), employee_photo_url),
                registration_status = 'Active', consent_recorded = 1, consent_timestamp = ?,
                registered_by = ?, updated_at = ?, retention_until = ?, samples_count = ?, quality_score = ?
            WHERE id = ?
          `).run(
            employeeName,
            department || 'Medical',
            designation || 'Staff',
            category,
            shiftId,
            employeePhotoUrl,
            now,
            actor.name,
            now,
            retentionDt,
            validSamples.length,
            avgQuality,
            regId
          );
        } else {
          db.prepare(`
            INSERT INTO face_registrations (
              id, employee_id, employee_name, department, designation, category, shift_id,
              employee_photo_url, registration_status, consent_recorded, consent_timestamp,
              registered_by, registered_at, updated_at, retention_until, samples_count, quality_score
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', 1, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            regId,
            employeeId,
            employeeName,
            department || 'Medical',
            designation || 'Staff',
            category,
            shiftId,
            employeePhotoUrl,
            now,
            actor.name,
            now,
            now,
            retentionDt,
            validSamples.length,
            avgQuality
          );
        }

        const insertEmb = db.prepare(`
          INSERT INTO face_embeddings (
            id, registration_id, employee_id, encrypted_vector, iv, auth_tag,
            angle_label, quality_score, model_version, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'face-api-resnet34-128d', ?)
        `);

        for (let i = 0; i < validSamples.length; i += 1) {
          const s = validSamples[i];
          const enc = encryptEmbedding(s.descriptor);
          insertEmb.run(
            `EMB-${Date.now()}-${i}-${crypto.randomBytes(2).toString('hex')}`,
            regId,
            employeeId,
            enc.encryptedVector,
            enc.iv,
            enc.authTag,
            s.angleLabel || `Angle ${i + 1}`,
            Number(s.qualityScore || avgQuality),
            now
          );
        }
      });

      recordAudit(
        actor.name,
        actor.role,
        existing ? 'FACE_REENROLLED' : 'FACE_ENROLLED',
        'face_registrations',
        employeeId,
        { samplesCount: validSamples.length, avgQuality }
      );

      const saved = db.prepare(`
        SELECT id, employee_id, employee_name, department, designation, category, shift_id,
               employee_photo_url, registration_status, consent_recorded, consent_timestamp,
               registered_by, registered_at, updated_at, retention_until, samples_count, quality_score
        FROM face_registrations WHERE id = ?
      `).get(regId);

      return sendJson(res, 200, {
        success: true,
        message: `${existing ? 'Re-enrolled' : 'Enrolled'} ${validSamples.length} encrypted biometric templates for ${employeeName} (${employeeId}).`,
        registration: { ...saved, consent_recorded: Boolean(saved.consent_recorded) },
      });
    }

    if (req.method === 'PUT' && pathname.match(/^\/api\/v1\/frs\/registrations\/[^/]+\/status$/)) {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const empId = decodeURIComponent(pathname.split('/')[5]);
      const newStatus = body.status === 'Deactivated' ? 'Deactivated' : 'Active';
      db.prepare('UPDATE face_registrations SET registration_status = ?, updated_at = ? WHERE employee_id = ?').run(
        newStatus,
        new Date().toISOString(),
        empId
      );
      recordAudit(actor.name, actor.role, 'FACE_STATUS_CHANGED', 'face_registrations', empId, { status: newStatus });
      return sendJson(res, 200, { success: true, employeeId: empId, status: newStatus });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/v1/frs/registrations/')) {
      const actor = getActor(req);
      const empId = decodeURIComponent(pathname.replace('/api/v1/frs/registrations/', ''));
      db.prepare('DELETE FROM face_registrations WHERE employee_id = ?').run(empId);
      recordAudit(actor.name, actor.role, 'FACE_DELETED_RETENTION', 'face_registrations', empId, { reason: 'Retention / Withdrawal' });
      return sendJson(res, 200, { success: true, message: `Biometric records permanently deleted for ${empId}.` });
    }

    // 6. Explicit Attendance Camera Sessions (CHECK_IN vs CHECK_OUT)
    if (req.method === 'POST' && pathname === '/api/v1/frs/sessions/start') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!actor.authenticated) {
        return sendJson(res, 401, { detail: 'Authentication required to start an attendance session.' });
      }
      const sessionType = normalizeSessionType(body.sessionType || body.direction || 'CHECK_IN');
      if (!sessionType) {
        return sendJson(res, 400, { detail: 'sessionType must explicitly be CHECK_IN or CHECK_OUT.' });
      }

      const sessionId = `SESS-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO attendance_sessions (
          session_id, camera_id, camera_label, mode, session_type, started_by, started_at, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
      `).run(
        sessionId,
        body.cameraId || 'LAPTOP-CAM-01',
        body.cameraLabel || 'Laptop Built-in Webcam',
        body.mode || 'INDIVIDUAL',
        sessionType,
        actor.name,
        now
      );
      recordAudit(actor.name, actor.role, 'FRS_SESSION_STARTED', 'attendance_sessions', sessionId, { cameraId: body.cameraId, mode: body.mode, sessionType });
      const sess = db.prepare('SELECT * FROM attendance_sessions WHERE session_id = ?').get(sessionId);
      return sendJson(res, 200, { success: true, session: sess });
    }

    if (req.method === 'POST' && pathname.match(/^\/api\/v1\/frs\/sessions\/[^/]+\/(pause|resume|end)$/)) {
      const parts = pathname.split('/');
      const sessionId = decodeURIComponent(parts[5]);
      const action = parts[6];
      const now = new Date().toISOString();
      const statusMap = { pause: 'PAUSED', resume: 'ACTIVE', end: 'ENDED' };
      const nextStatus = statusMap[action];
      if (action === 'end') {
        db.prepare('UPDATE attendance_sessions SET status = ?, ended_at = ? WHERE session_id = ?').run(nextStatus, now, sessionId);
      } else {
        db.prepare('UPDATE attendance_sessions SET status = ? WHERE session_id = ?').run(nextStatus, sessionId);
      }
      const sess = db.prepare('SELECT * FROM attendance_sessions WHERE session_id = ?').get(sessionId);
      return sendJson(res, 200, { success: true, session: sess });
    }

    if (req.method === 'GET' && pathname === '/api/v1/frs/sessions/active') {
      const active = db.prepare(`SELECT * FROM attendance_sessions WHERE status IN ('ACTIVE', 'PAUSED') ORDER BY started_at DESC`).all();
      return sendJson(res, 200, { activeSessions: active, primary: active[0] || null });
    }

    if (req.method === 'GET' && pathname === '/api/v1/frs/sessions') {
      const rows = db.prepare('SELECT * FROM attendance_sessions ORDER BY started_at DESC LIMIT 30').all();
      return sendJson(res, 200, rows);
    }

    // 7. Required Attendance Direct Endpoints (Status, Check-In, Check-Out, History, Dept, Daily Summary)
    if (req.method === 'GET' && pathname.startsWith('/api/v1/attendance/status/')) {
      const empId = decodeURIComponent(pathname.replace('/api/v1/attendance/status/', ''));
      const employee = resolveAuthoritativeEmployee(
        empId,
        db.prepare('SELECT * FROM face_registrations WHERE employee_id = ?').get(empId)
      );
      if (!employee) {
        return sendJson(res, 404, { detail: `Employee ${empId} not found.` });
      }
      const shift = resolveEmployeeShift(employee.shift_id);
      const { row, attendanceDate } = findCurrentShiftAttendanceRecord(employee.employee_id, shift, new Date());
      const formatted = formatAttendanceRow(row);
      return sendJson(res, 200, {
        employee,
        shift,
        attendanceDate,
        state: formatted ? formatted.attendance_state : 'NOT_CHECKED_IN',
        record: formatted,
        timezone: 'Asia/Kolkata',
      });
    }

    if (req.method === 'POST' && pathname === '/api/v1/attendance/check-in') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!actor.authenticated) {
        return sendJson(res, 401, { detail: 'Authentication headers required for Check-In.' });
      }
      const targetId = body.employeeId || actor.employeeId;
      if (!targetId) {
        return sendJson(res, 400, { detail: 'employeeId is required.' });
      }
      if (!canOperateAttendanceForTarget(actor, targetId)) {
        return sendJson(res, 403, { detail: 'Authorization denied: you can only check in for your own employee ID.' });
      }
      const reg = db.prepare('SELECT * FROM face_registrations WHERE employee_id = ?').get(targetId);
      const employee = resolveAuthoritativeEmployee(targetId, reg);
      if (!employee) {
        return sendJson(res, 404, { detail: `Employee ${targetId} does not exist in K-DuraCare directory.` });
      }

      const nowOverride = body.timestampIso ? new Date(body.timestampIso) : null;
      const resTx = executeCheckInTransaction({
        employee,
        method: body.method || 'MANUAL_DASHBOARD',
        cameraId: body.cameraId || 'SELF-SERVICE',
        confidence: Number(body.confidence ?? 100),
        livenessPassed: true,
        confirmLeaveOverride: Boolean(body.confirmLeaveOverride),
        nowOverride,
      });

      recordAudit(actor.name, actor.role, 'ATTENDANCE_CHECK_IN', 'attendance_records', targetId, {
        outcome: resTx.outcome,
        state: resTx.state,
        statusMessage: resTx.statusMessage,
      });

      return sendJson(res, resTx.httpStatus, {
        success: resTx.ok,
        employee,
        ...resTx,
      });
    }

    if (req.method === 'POST' && pathname === '/api/v1/attendance/check-out') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!actor.authenticated) {
        return sendJson(res, 401, { detail: 'Authentication headers required for Check-Out.' });
      }
      const targetId = body.employeeId || actor.employeeId;
      if (!targetId) {
        return sendJson(res, 400, { detail: 'employeeId is required.' });
      }
      if (!canOperateAttendanceForTarget(actor, targetId)) {
        return sendJson(res, 403, { detail: 'Authorization denied: you can only check out for your own employee ID.' });
      }
      const reg = db.prepare('SELECT * FROM face_registrations WHERE employee_id = ?').get(targetId);
      const employee = resolveAuthoritativeEmployee(targetId, reg);
      if (!employee) {
        return sendJson(res, 404, { detail: `Employee ${targetId} does not exist in K-DuraCare directory.` });
      }

      const nowOverride = body.timestampIso ? new Date(body.timestampIso) : null;
      const resTx = executeCheckOutTransaction({
        employee,
        method: body.method || 'MANUAL_DASHBOARD',
        nowOverride,
      });

      recordAudit(actor.name, actor.role, 'ATTENDANCE_CHECK_OUT', 'attendance_records', targetId, {
        outcome: resTx.outcome,
        state: resTx.state,
        statusMessage: resTx.statusMessage,
      });

      return sendJson(res, resTx.httpStatus, {
        success: resTx.ok,
        employee,
        ...resTx,
      });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/v1/attendance/history/')) {
      const empId = decodeURIComponent(pathname.replace('/api/v1/attendance/history/', ''));
      const rows = db.prepare(`
        SELECT * FROM attendance_records WHERE employee_id = ? ORDER BY attendance_date DESC, created_at DESC LIMIT 90
      `).all(empId);
      return sendJson(res, 200, { employeeId: empId, items: rows.map(formatAttendanceRow) });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/v1/attendance/department/')) {
      const dept = decodeURIComponent(pathname.replace('/api/v1/attendance/department/', ''));
      const dateStr = parsedUrl.searchParams.get('date') || toKolkataDateString();
      const rows = db.prepare(`
        SELECT * FROM attendance_records WHERE department = ? AND attendance_date = ? ORDER BY updated_at DESC
      `).all(dept, dateStr);
      return sendJson(res, 200, { department: dept, date: dateStr, items: rows.map(formatAttendanceRow) });
    }

    if (req.method === 'GET' && pathname === '/api/v1/attendance/summary/daily') {
      const dateStr = parsedUrl.searchParams.get('date') || toKolkataDateString();
      const rows = db.prepare('SELECT * FROM attendance_records WHERE attendance_date = ?').all(dateStr);
      const formatted = rows.map(formatAttendanceRow);
      return sendJson(res, 200, {
        date: dateStr,
        timezone: 'Asia/Kolkata',
        totalRecords: formatted.length,
        checkedInActive: formatted.filter((r) => r.attendance_state === 'CHECKED_IN').length,
        checkedOut: formatted.filter((r) => r.attendance_state === 'CHECKED_OUT').length,
        lateCount: formatted.filter((r) => r.late_minutes > 0).length,
        items: formatted,
      });
    }

    // 8. Individual Face Recognition Endpoint (STRICT Check-In vs Check-Out Session Mode)
    if (req.method === 'POST' && pathname === '/api/v1/frs/recognize') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!actor.authenticated) {
        return sendJson(res, 401, { detail: 'Operator authentication required for FRS recognition.' });
      }

      const sessionType = normalizeSessionType(body.sessionType || body.direction);
      if (!sessionType) {
        return sendJson(res, 400, {
          detail: 'Explicit sessionType (CHECK_IN or CHECK_OUT) is required. Automatic toggling is disabled.',
        });
      }

      const {
        cameraId = 'LAPTOP-CAM-01',
        sessionId = null,
        descriptor,
        liveness = {},
        quality = {},
        confirmAction = false,
        manualEmployeeId = null,
      } = body;

      const cam = db.prepare('SELECT * FROM camera_devices WHERE camera_id = ?').get(cameraId);
      if (cam && (!cam.attendance_allowed || !cam.attendance_enabled)) {
        return sendJson(res, 403, { detail: `Camera ${cameraId} is disabled or not approved for attendance.` });
      }

      const settings = getSettings();
      const profiles = loadActiveDecryptedProfiles();

      const result = handleSingleProbe({
        probe: { descriptor, liveness, quality },
        profiles,
        settings,
        cameraId,
        mode: 'INDIVIDUAL',
        sessionType,
        sessionId,
        confirmAction,
        manualEmployeeId,
      });

      if (sessionId) {
        db.prepare(`
          UPDATE attendance_sessions
          SET frames_processed = frames_processed + 1,
              faces_detected = faces_detected + 1,
              faces_recognized = faces_recognized + ?,
              unrecognized_count = unrecognized_count + ?
          WHERE session_id = ?
        `).run(result.recognized ? 1 : 0, result.recognized ? 0 : 1, sessionId);
      }

      return sendJson(res, 200, result);
    }

    // 9. Multiple Face Recognition Endpoint (Independent per-employee transactions + Isolated Errors)
    if (req.method === 'POST' && pathname === '/api/v1/frs/recognize-group') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!actor.authenticated) {
        return sendJson(res, 401, { detail: 'Operator authentication required for Group FRS recognition.' });
      }

      const sessionType = normalizeSessionType(body.sessionType || body.direction);
      if (!sessionType) {
        return sendJson(res, 400, {
          detail: 'Explicit sessionType (CHECK_IN or CHECK_OUT) is required for group sessions.',
        });
      }

      const {
        cameraId = 'LAPTOP-CAM-01',
        sessionId = null,
        detections = [],
      } = body;

      const settings = getSettings();
      const profiles = loadActiveDecryptedProfiles();
      const maxFaces = Number(settings.maxFacesPerFrame || 10);
      const capped = detections.slice(0, maxFaces);

      // Distinct 1:1 face-to-employee assignment
      const assigned = matchMultipleFacesDistinctly(capped, profiles);

      const results = [];
      for (const item of assigned) {
        const { det, best, ambiguityMargin } = item;
        try {
          const threshold = Number(settings.recognitionThreshold ?? 76);
          const uncertainFloor = Math.max(50, threshold - Number(settings.uncertainMargin ?? 10));
          const livenessRequired = Boolean(settings.requireLiveness);
          const livenessPassed = det.liveness?.passed !== undefined ? Boolean(det.liveness.passed) : true;

          if (det.quality?.score !== undefined && det.quality.score < 30) {
            results.push({
              trackId: det.trackId,
              box: det.box,
              recognized: false,
              outcome: 'UNRECOGNIZED',
              state: 'NOT_CHECKED_IN',
              statusMessage: 'Low Quality Frame',
              detail: det.quality.reason || 'Face too small or poorly lit',
            });
            continue;
          }

          if (livenessRequired && !livenessPassed) {
            logRecognitionEvent({
              sessionId,
              cameraId,
              mode: 'GROUP',
              trackId: det.trackId,
              confidence: best?.confidence || 0,
              distance: best?.distance || 1,
              livenessPassed: false,
              livenessDetail: det.liveness?.reason || 'Static photo suspected',
              qualityScore: det.quality?.score || 0,
              outcome: 'SPOOF_REJECTED',
              message: 'Group frame liveness verification failed.',
            });
            results.push({
              trackId: det.trackId,
              box: det.box,
              recognized: false,
              outcome: 'SPOOF_REJECTED',
              state: 'PENDING_REVIEW',
              statusMessage: 'Verification Required',
              detail: det.liveness?.reason || 'Liveness failed (static image suspected)',
            });
            continue;
          }

          if (!best || best.confidence < uncertainFloor) {
            logRecognitionEvent({
              sessionId,
              cameraId,
              mode: 'GROUP',
              trackId: det.trackId,
              confidence: best?.confidence || 0,
              distance: best?.distance || 1,
              livenessPassed,
              qualityScore: det.quality?.score || 0,
              outcome: 'UNRECOGNIZED',
              message: 'Face Not Recognized in Group Frame',
            });
            results.push({
              trackId: det.trackId,
              box: det.box,
              recognized: false,
              outcome: 'UNRECOGNIZED',
              state: 'NOT_CHECKED_IN',
              statusMessage: 'Face Not Recognized',
              detail: 'Unregistered individual detected in frame.',
              confidence: best?.confidence || 0,
            });
            continue;
          }

          if (best.confidence < threshold || (ambiguityMargin < 0.035 && profiles.length > 1)) {
            results.push({
              trackId: det.trackId,
              box: det.box,
              recognized: false,
              uncertainMatch: true,
              outcome: 'PENDING_REVIEW',
              state: 'PENDING_REVIEW',
              statusMessage: 'Verification Required',
              detail: `Closest match ${best.employee_name} (${best.confidence}%) requires manual verification.`,
              candidate: {
                employee_id: best.employee_id,
                employee_name: best.employee_name,
                department: best.department,
                designation: best.designation,
                employee_photo_url: best.employee_photo_url,
                confidence: best.confidence,
              },
            });
            continue;
          }

          const authEmployee = resolveAuthoritativeEmployee(best.employee_id, best) || best;

          // Live stream debounce (only prevents spamming DB every 800ms while face stands still; backend transaction STILL enforces state machine!)
          const cacheKey = `${authEmployee.employee_id}:${cameraId}:${sessionType}`;
          const lastSeenMs = cooldownCache.get(cacheKey);
          const debounceMs = Math.min(Number(settings.duplicateCooldownSeconds ?? 60), 15) * 1000;
          if (lastSeenMs && Date.now() - lastSeenMs < debounceMs) {
            const shift = resolveEmployeeShift(authEmployee.shift_id);
            const { row } = findCurrentShiftAttendanceRecord(authEmployee.employee_id, shift, new Date());
            const formatted = formatAttendanceRow(row);
            const statusMsg =
              sessionType === 'CHECK_OUT'
                ? formatted?.attendance_state === 'CHECKED_OUT'
                  ? 'Attendance Already Completed'
                  : 'Check-out Rejected: Not Checked In'
                : formatted?.attendance_state === 'CHECKED_OUT'
                ? 'Attendance Already Completed'
                : `Already Checked In at ${formatted?.check_in_ist_time || ''}`;
            results.push({
              trackId: det.trackId,
              box: det.box,
              recognized: true,
              cooldownActive: true,
              outcome:
                sessionType === 'CHECK_OUT' && !formatted?.check_in
                  ? 'CHECKOUT_REJECTED_NO_CHECKIN'
                  : formatted?.attendance_state === 'CHECKED_OUT'
                  ? 'ALREADY_COMPLETED'
                  : 'ALREADY_CHECKED_IN',
              state: formatted?.attendance_state || 'NOT_CHECKED_IN',
              statusMessage: statusMsg,
              detail: formatted
                ? `State: ${formatted.attendance_state}`
                : 'No active check-in found.',
              employee: {
                employee_id: authEmployee.employee_id,
                employee_name: authEmployee.employee_name,
                department: authEmployee.department,
                designation: authEmployee.designation,
                employee_photo_url: authEmployee.employee_photo_url,
              },
              confidence: best.confidence,
              livenessPassed,
              record: formatted,
            });
            continue;
          }

          // Execute independent atomic transaction for this employee
          const attendanceRes =
            sessionType === 'CHECK_OUT'
              ? executeCheckOutTransaction({
                  employee: authEmployee,
                  method: 'FRS_GROUP',
                })
              : executeCheckInTransaction({
                  employee: authEmployee,
                  method: 'FRS_GROUP',
                  cameraId,
                  confidence: best.confidence,
                  livenessPassed,
                });

          cooldownCache.set(cacheKey, Date.now());
          logRecognitionEvent({
            sessionId,
            cameraId,
            mode: 'GROUP',
            trackId: det.trackId,
            matchedEmployeeId: authEmployee.employee_id,
            matchedEmployeeName: authEmployee.employee_name,
            department: authEmployee.department,
            confidence: best.confidence,
            distance: best.distance,
            livenessPassed,
            qualityScore: det.quality?.score || 0,
            outcome: attendanceRes.outcome,
            message: `${attendanceRes.statusMessage} — ${attendanceRes.detail}`,
          });

          results.push({
            trackId: det.trackId,
            box: det.box,
            recognized: true,
            ...attendanceRes,
            employee: {
              employee_id: authEmployee.employee_id,
              employee_name: authEmployee.employee_name,
              department: authEmployee.department,
              designation: authEmployee.designation,
              employee_photo_url: authEmployee.employee_photo_url,
            },
            confidence: best.confidence,
            livenessPassed,
          });
        } catch (indErr) {
          // Isolate error to this single detection so other employees in the group frame succeed!
          results.push({
            trackId: det.trackId,
            box: det.box,
            recognized: false,
            outcome: 'ERROR',
            state: 'PENDING_REVIEW',
            statusMessage: 'Transaction Error',
            detail: indErr?.message || 'Failed to process this employee',
          });
        }
      }

      if (sessionId) {
        const recCnt = results.filter((r) => r.recognized).length;
        const unrecCnt = results.filter((r) => !r.recognized).length;
        db.prepare(`
          UPDATE attendance_sessions
          SET frames_processed = frames_processed + 1,
              faces_detected = faces_detected + ?,
              faces_recognized = faces_recognized + ?,
              unrecognized_count = unrecognized_count + ?
          WHERE session_id = ?
        `).run(results.length, recCnt, unrecCnt, sessionId);
      }

      return sendJson(res, 200, {
        processedAt: new Date().toISOString(),
        sessionType,
        detectedCount: results.length,
        recognizedCount: results.filter((r) => r.recognized).length,
        unrecognizedCount: results.filter((r) => !r.recognized).length,
        results,
      });
    }

    // 10. Manual Verification / Confirmation Fallback
    if (req.method === 'POST' && pathname === '/api/v1/frs/manual-confirm') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const sessionType = normalizeSessionType(body.sessionType || body.direction || 'CHECK_IN');
      const reg = db.prepare('SELECT * FROM face_registrations WHERE employee_id = ?').get(body.employeeId);
      const employee = resolveAuthoritativeEmployee(body.employeeId, reg);
      if (!employee) {
        return sendJson(res, 404, { detail: `Employee ${body.employeeId} not found.` });
      }

      const attendanceRes =
        sessionType === 'CHECK_OUT'
          ? executeCheckOutTransaction({
              employee,
              method: 'MANUAL_VERIFIED',
            })
          : executeCheckInTransaction({
              employee,
              method: 'MANUAL_VERIFIED',
              cameraId: body.cameraId || 'LAPTOP-CAM-01',
              confidence: Number(body.confidence || 100),
              livenessPassed: true,
              confirmLeaveOverride: true,
            });

      recordAudit(actor.name, actor.role, 'FRS_MANUAL_CONFIRM', 'attendance_records', employee.employee_id, {
        sessionType,
        outcome: attendanceRes.outcome,
      });
      return sendJson(res, attendanceRes.httpStatus, { recognized: true, employee, ...attendanceRes });
    }

    // 11. Filtered Attendance Records Query
    if (req.method === 'GET' && pathname === '/api/v1/attendance') {
      const q = parsedUrl.searchParams;
      const clauses = [];
      const params = [];

      if (q.get('date')) {
        clauses.push('attendance_date = ?');
        params.push(q.get('date'));
      }
      if (q.get('month')) {
        clauses.push('attendance_date LIKE ?');
        params.push(`${q.get('month')}%`);
      }
      if (q.get('department') && q.get('department') !== 'All') {
        clauses.push('department = ?');
        params.push(q.get('department'));
      }
      if (q.get('designation') && q.get('designation') !== 'All') {
        clauses.push('designation = ?');
        params.push(q.get('designation'));
      }
      if (q.get('shiftId') && q.get('shiftId') !== 'All') {
        clauses.push('(shift_id = ? OR shift_name LIKE ?)');
        params.push(q.get('shiftId'), `%${q.get('shiftId')}%`);
      }
      if (q.get('status') && q.get('status') !== 'All') {
        clauses.push('(attendance_status = ? OR attendance_state = ?)');
        params.push(q.get('status'), q.get('status'));
      }
      const viewer = getActor(req);
      const onlyId = can(viewer.account, 'attendance_team', 'attendance_operate') ? q.get('employeeId') : viewer.employeeId;
      if (onlyId) {
        clauses.push('employee_id = ?');
        params.push(onlyId);
      }
      if (q.get('missingCheckout') === 'true') {
        clauses.push('check_in IS NOT NULL AND check_out IS NULL');
      }
      if (q.get('lateOnly') === 'true') {
        clauses.push('late_minutes > 0');
      }
      if (q.get('overtimeOnly') === 'true') {
        clauses.push('overtime_minutes > 0');
      }

      const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db.prepare(`SELECT * FROM attendance_records ${whereSql} ORDER BY updated_at DESC LIMIT ${q.get('month') || q.get('date') ? 20000 : 500}`).all(...params);
      return sendJson(res, 200, { items: rows.map(formatAttendanceRow) });
    }

    // 12. FRS Dashboard Stats + Live Feeds
    if (req.method === 'GET' && pathname === '/api/v1/frs/dashboard') {
      const today = parsedUrl.searchParams.get('date') || toKolkataDateString();
      const totalRegistered = db.prepare(`SELECT COUNT(*) AS cnt FROM face_registrations WHERE registration_status = 'Active'`).get().cnt;
      const todayRecords = db.prepare('SELECT * FROM attendance_records WHERE attendance_date = ? ORDER BY updated_at DESC').all(today).map(formatAttendanceRow);

      const presentToday = todayRecords.length;
      const lateArrivals = todayRecords.filter((r) => r.late_minutes > 0 || r.attendance_status === 'Late').length;
      const checkedOut = todayRecords.filter((r) => r.attendance_state === 'CHECKED_OUT' || Boolean(r.check_out)).length;
      const currentlyOnDuty = todayRecords.filter((r) => r.attendance_state === 'CHECKED_IN' && !r.check_out).length;
      const absentToday = Math.max(0, totalRegistered - presentToday);

      const recentLogs = db.prepare('SELECT * FROM face_recognition_logs ORDER BY created_at DESC LIMIT 40').all();
      const unrecognizedToday = db.prepare(`
        SELECT COUNT(*) AS cnt FROM face_recognition_logs
        WHERE outcome IN ('UNRECOGNIZED', 'SPOOF_REJECTED') AND created_at LIKE ?
      `).get(`${today}%`).cnt;
      const activeSessions = db.prepare(`SELECT * FROM attendance_sessions WHERE status IN ('ACTIVE', 'PAUSED') ORDER BY started_at DESC`).all();

      return sendJson(res, 200, {
        date: today,
        timezone: 'Asia/Kolkata',
        kpis: {
          totalRegistered,
          presentToday,
          absentToday,
          lateArrivals,
          checkedOut,
          currentlyOnDuty,
          unrecognizedToday,
          activeCameraSessions: activeSessions.filter((s) => s.status === 'ACTIVE').length,
        },
        liveAttendance: todayRecords,
        activeSessions,
        recentLogs,
      });
    }

    // 13. Attendance Corrections
    if (req.method === 'GET' && pathname === '/api/v1/attendance/corrections') {
      const viewer = getActor(req);
      const empId = can(viewer.account, 'attendance_corrections', 'attendance_team') ? parsedUrl.searchParams.get('employeeId') : viewer.employeeId;
      const rows = empId
        ? db.prepare('SELECT * FROM attendance_corrections WHERE employee_id = ? ORDER BY created_at DESC').all(empId)
        : db.prepare('SELECT * FROM attendance_corrections ORDER BY created_at DESC').all();
      return sendJson(res, 200, rows);
    }

    if (req.method === 'POST' && pathname === '/api/v1/attendance/corrections') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!canOperateAttendanceForTarget(actor, body.employeeId)) {
        return sendJson(res, 403, { detail: 'You can only ask for corrections to your own attendance.' });
      }
      const corrId = `COR-${Date.now().toString().slice(-6)}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO attendance_corrections (
          correction_id, attendance_id, employee_id, employee_name, department,
          attendance_date, shift_id, request_type, original_value, requested_value,
          reason, status, requested_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)
      `).run(
        corrId,
        body.attendanceId || null,
        body.employeeId,
        body.employeeName,
        body.department || 'Medical',
        body.attendanceDate || toKolkataDateString(),
        body.shiftId || 'Morning',
        body.requestType || 'Missing Punch',
        body.originalValue || '—',
        body.requestedValue,
        body.reason,
        actor.name,
        now
      );
      recordAudit(actor.name, actor.role, 'CORRECTION_REQUESTED', 'attendance_corrections', corrId, body);
      notify({ permission: 'attendance_corrections', type: 'medium', title: 'Correction to review', message: `${body.employeeName}: ${body.requestType || 'Missing punch'} on ${body.attendanceDate || toKolkataDateString()}.`, link: '/attendance/corrections', except: actor.employeeId });
      const row = db.prepare('SELECT * FROM attendance_corrections WHERE correction_id = ?').get(corrId);
      return sendJson(res, 200, { success: true, correction: row });
    }

    if (req.method === 'PUT' && pathname.startsWith('/api/v1/attendance/corrections/')) {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const corrId = decodeURIComponent(pathname.replace('/api/v1/attendance/corrections/', ''));
      const status = body.action === 'approve' ? 'Approved' : 'Rejected';
      const asked = db.prepare('SELECT * FROM attendance_corrections WHERE correction_id = ?').get(corrId);
      if (!asked) return sendJson(res, 404, { detail: 'That request no longer exists.' });
      if (asked.status !== 'Pending') return sendJson(res, 409, { detail: `This was already ${asked.status.toLowerCase()} by ${asked.reviewed_by}.` });
      if (asked.employee_id === actor.employeeId) return sendJson(res, 403, { detail: 'Someone else has to review your own request.' });
      const now = new Date().toISOString();
      db.prepare(`
        UPDATE attendance_corrections
        SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = ?
        WHERE correction_id = ?
      `).run(status, actor.name, body.reviewNote || '', now, corrId);

      if (status === 'Approved') {
        const corr = db.prepare('SELECT * FROM attendance_corrections WHERE correction_id = ?').get(corrId);
        if (corr && corr.attendance_id) {
          db.prepare(`UPDATE attendance_records SET verification_status = 'Corrected', notes = ?, updated_at = ? WHERE attendance_id = ?`).run(
            `Correction approved (${corr.requested_value}) by ${actor.name}`,
            now,
            corr.attendance_id
          );
        }
      }
      recordAudit(actor.name, actor.role, `CORRECTION_${status.toUpperCase()}`, 'attendance_corrections', corrId, body);
      notify({ empId: asked.employee_id, type: 'info', title: `Correction ${status.toLowerCase()}`, message: `${asked.request_type} on ${asked.attendance_date}, decided by ${actor.name}.`, link: '/attendance/me' });
      const updated = db.prepare('SELECT * FROM attendance_corrections WHERE correction_id = ?').get(corrId);
      return sendJson(res, 200, { success: true, correction: updated });
    }

    // 14. Approved Leaves & Holidays Sync
    if (req.method === 'GET' && pathname === '/api/v1/frs/leaves-holidays') {
      const rows = db.prepare('SELECT * FROM approved_leaves_holidays ORDER BY start_date DESC').all();
      return sendJson(res, 200, rows);
    }

    if (req.method === 'POST' && pathname === '/api/v1/frs/leaves-holidays') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items : [body];
      const stmt = db.prepare(`
        INSERT INTO approved_leaves_holidays (id, record_type, employee_id, start_date, end_date, label, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          record_type = excluded.record_type,
          employee_id = excluded.employee_id,
          start_date = excluded.start_date,
          end_date = excluded.end_date,
          label = excluded.label,
          status = excluded.status
      `);
      for (const it of items) {
        stmt.run(
          it.id || `LH-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          it.record_type || 'LEAVE',
          it.employee_id || null,
          it.start_date || toKolkataDateString(),
          it.end_date || it.start_date || toKolkataDateString(),
          it.label || 'Approved Leave',
          it.status || 'Approved'
        );
      }
      return sendJson(res, 200, { success: true, synced: items.length });
    }

    // 15. Audit Logs
    if (req.method === 'GET' && pathname === '/api/v1/frs/audit-logs/summary') {
      return sendJson(res, 200, auditSummary(new Date(`${toKolkataDateString()}T00:00:00+05:30`).toISOString()));
    }
    if (req.method === 'GET' && pathname === '/api/v1/frs/audit-logs') {
      const rows = db.prepare('SELECT * FROM frs_audit_logs ORDER BY created_at DESC LIMIT 400').all();
      return sendJson(res, 200, rows);
    }

    // 16. Clinical Patient Review Notes, Prescriptions & Medical Doses (Doc / Image / Text)
    if (req.method === 'GET' && pathname.startsWith('/api/v1/clinical/attachments/') && pathname.endsWith('/content')) {
      const attId = decodeURIComponent(
        pathname.slice('/api/v1/clinical/attachments/'.length, -'/content'.length)
      );
      const att = db.prepare('SELECT * FROM patient_clinical_attachments WHERE id = ?').get(attId);
      if (!att) {
        return sendJson(res, 404, { detail: 'Attachment not found.' });
      }
      const filePath = path.join(CLINICAL_UPLOADS_DIR, att.storage_name);
      if (!fs.existsSync(filePath)) {
        return sendJson(res, 404, { detail: 'Attachment file missing from storage.' });
      }
      const isDownload = parsedUrl.searchParams.get('download') === '1';
      const safeHeaderName = String(att.file_name || 'attachment').replace(/["\r\n]/g, '_');
      res.writeHead(200, {
        'Content-Type': att.mime_type || 'application/octet-stream',
        'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${safeHeaderName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
        'Cache-Control': 'private, no-store',
      });
      return fs.createReadStream(filePath).pipe(res);
    }

    if (req.method === 'GET' && pathname === '/api/v1/clinical/reviews') {
      const patientId = parsedUrl.searchParams.get('patientId');
      const entryType = parsedUrl.searchParams.get('entryType');
      const authorRole = parsedUrl.searchParams.get('authorRole');

      const clauses = [];
      const params = [];
      if (patientId) {
        clauses.push('patient_id = ?');
        params.push(patientId);
      }
      if (entryType && entryType !== 'ALL') {
        clauses.push('entry_type = ?');
        params.push(entryType);
      }
      if (authorRole && authorRole !== 'ALL') {
        clauses.push('LOWER(author_role) LIKE ?');
        params.push(`%${authorRole.toLowerCase()}%`);
      }

      const sql = `SELECT * FROM patient_clinical_reviews ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY created_at DESC LIMIT 300`;
      const rows = db.prepare(sql).all(...params);
      const attRows = patientId
        ? db.prepare('SELECT * FROM patient_clinical_attachments WHERE patient_id = ? ORDER BY created_at ASC').all(patientId)
        : db.prepare('SELECT * FROM patient_clinical_attachments ORDER BY created_at ASC').all();

      const attByReview = new Map();
      for (const a of attRows) {
        if (!attByReview.has(a.review_id)) attByReview.set(a.review_id, []);
        attByReview.get(a.review_id).push({
          id: a.id,
          reviewId: a.review_id,
          patientId: a.patient_id,
          fileName: a.file_name,
          fileKind: a.file_kind,
          mimeType: a.mime_type,
          fileSize: a.file_size,
          uploadedBy: a.uploaded_by,
          createdAt: a.created_at,
          contentUrl: `/api/v1/clinical/attachments/${encodeURIComponent(a.id)}/content`,
          downloadUrl: `/api/v1/clinical/attachments/${encodeURIComponent(a.id)}/content?download=1`,
        });
      }

      const reviews = rows.map((r) => {
        let vitals = null;
        let medications = [];
        try { vitals = r.vitals_json ? JSON.parse(r.vitals_json) : null; } catch { vitals = null; }
        try { medications = r.medications_json ? JSON.parse(r.medications_json) : []; } catch { medications = []; }
        return {
          id: r.id,
          patientId: r.patient_id,
          patientName: r.patient_name,
          admissionId: r.admission_id,
          entryType: r.entry_type,
          title: r.title,
          visitDate: r.visit_date,
          wardBed: r.ward_bed,
          vitals,
          medications: Array.isArray(medications) ? medications : [],
          notesText: r.notes_text || '',
          authorId: r.author_id,
          authorName: r.author_name,
          authorRole: r.author_role,
          forPatientReview: Boolean(r.for_patient_review),
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          attachments: attByReview.get(r.id) || [],
        };
      });

      const countRows = db.prepare(`
        SELECT patient_id, COUNT(*) AS total_count,
               SUM(CASE WHEN entry_type = 'PRESCRIPTION_DOSES' THEN 1 ELSE 0 END) AS rx_count,
               SUM(CASE WHEN entry_type = 'VISIT_NOTE' THEN 1 ELSE 0 END) AS visit_count
        FROM patient_clinical_reviews
        GROUP BY patient_id
      `).all();
      const countsByPatient = {};
      for (const c of countRows) {
        countsByPatient[c.patient_id] = {
          total: c.total_count,
          rx: c.rx_count || 0,
          visits: c.visit_count || 0,
        };
      }

      return sendJson(res, 200, { reviews, countsByPatient });
    }

    if (req.method === 'POST' && pathname === '/api/v1/clinical/reviews') {
      const body = await readJsonBody(req, 30 * 1024 * 1024);
      const actor = getActor(req, body);

      const patientId = String(body.patientId || '').trim();
      const patientName = String(body.patientName || '').trim();
      if (!patientId || !patientName) {
        return sendJson(res, 400, { detail: 'patientId and patientName are required.' });
      }

      const entryType = body.entryType === 'PRESCRIPTION_DOSES' ? 'PRESCRIPTION_DOSES' : 'VISIT_NOTE';
      const notesText = String(body.notesText || '').trim();
      const medications = Array.isArray(body.medications) ? body.medications.filter((m) => m && m.medicineName) : [];
      const incomingAttachments = Array.isArray(body.attachments) ? body.attachments : [];

      if (!notesText && medications.length === 0 && incomingAttachments.length === 0) {
        return sendJson(res, 400, { detail: 'Provide at least visit text notes, medical doses, a document, or an image attachment.' });
      }

      const now = new Date().toISOString();
      const reviewId = `CLN-REV-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const defaultTitle = entryType === 'PRESCRIPTION_DOSES'
        ? 'Prescription & Medical Doses for Patient Review'
        : `${actor.role} Patient Visit Note`;

      const savedAttachments = [];
      for (const att of incomingAttachments) {
        const dataUrl = String(att?.dataUrl || '');
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
        if (!match) {
          return sendJson(res, 400, { detail: `Invalid attachment payload for "${att?.fileName || 'file'}".` });
        }
        const mimeType = att.mimeType || match[1] || 'application/octet-stream';
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length > 15 * 1024 * 1024) {
          return sendJson(res, 400, { detail: `Attachment "${att?.fileName}" exceeds 15 MB limit.` });
        }
        const attId = `CLN-ATT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const rawName = path.basename(String(att.fileName || `clinical_${attId}`)).replace(/[^a-zA-Z0-9._-]/g, '_');
        const storageName = `${attId}_${rawName}`;
        fs.writeFileSync(path.join(CLINICAL_UPLOADS_DIR, storageName), buffer);

        const fileKind = mimeType.toLowerCase().startsWith('image/') ? 'IMAGE' : 'DOCUMENT';
        savedAttachments.push({
          id: attId,
          reviewId,
          patientId,
          fileName: String(att.fileName || rawName),
          fileKind,
          mimeType,
          fileSize: buffer.length,
          storageName,
          uploadedBy: actor.name,
          createdAt: now,
        });
      }

      withTransaction(() => {
        db.prepare(`
          INSERT INTO patient_clinical_reviews (
            id, patient_id, patient_name, admission_id, entry_type, title, visit_date,
            ward_bed, vitals_json, medications_json, notes_text, author_id, author_name,
            author_role, for_patient_review, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          reviewId,
          patientId,
          patientName,
          body.admissionId || null,
          entryType,
          String(body.title || defaultTitle).trim(),
          body.visitDate || now,
          body.wardBed || '',
          body.vitals ? JSON.stringify(body.vitals) : null,
          JSON.stringify(medications),
          notesText,
          actor.employeeId || '',
          actor.name,
          actor.role,
          body.forPatientReview === false ? 0 : 1,
          now,
          now
        );

        const insAtt = db.prepare(`
          INSERT INTO patient_clinical_attachments (
            id, review_id, patient_id, file_name, file_kind, mime_type, file_size,
            storage_name, uploaded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const a of savedAttachments) {
          insAtt.run(a.id, a.reviewId, a.patientId, a.fileName, a.fileKind, a.mimeType, a.fileSize, a.storageName, a.uploadedBy, a.createdAt);
        }
      });

      recordAudit(actor.name, actor.role, 'CLINICAL_REVIEW_CREATED', 'patient_clinical_reviews', reviewId, {
        patientId,
        entryType,
        attachmentsCount: savedAttachments.length,
        medicationsCount: medications.length,
      });

      return sendJson(res, 201, {
        success: true,
        review: {
          id: reviewId,
          patientId,
          patientName,
          admissionId: body.admissionId || null,
          entryType,
          title: String(body.title || defaultTitle).trim(),
          visitDate: body.visitDate || now,
          wardBed: body.wardBed || '',
          vitals: body.vitals || null,
          medications,
          notesText,
          authorId: actor.employeeId || '',
          authorName: actor.name,
          authorRole: actor.role,
          forPatientReview: body.forPatientReview !== false,
          createdAt: now,
          updatedAt: now,
          attachments: savedAttachments.map((a) => ({
            id: a.id,
            reviewId: a.reviewId,
            patientId: a.patientId,
            fileName: a.fileName,
            fileKind: a.fileKind,
            mimeType: a.mimeType,
            fileSize: a.fileSize,
            uploadedBy: a.uploadedBy,
            createdAt: a.createdAt,
            contentUrl: `/api/v1/clinical/attachments/${encodeURIComponent(a.id)}/content`,
            downloadUrl: `/api/v1/clinical/attachments/${encodeURIComponent(a.id)}/content?download=1`,
          })),
        },
      });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/v1/clinical/reviews/')) {
      const reviewId = decodeURIComponent(pathname.replace('/api/v1/clinical/reviews/', ''));
      const actor = getActor(req, {});
      const existing = db.prepare('SELECT * FROM patient_clinical_reviews WHERE id = ?').get(reviewId);
      if (!existing) {
        return sendJson(res, 404, { detail: 'Clinical review entry not found.' });
      }
      if (existing.author_id !== actor.employeeId && !can(actor.account, 'audit')) {
        return sendJson(res, 403, { detail: 'Only the person who wrote a note can delete it.' });
      }
      const atts = db.prepare('SELECT * FROM patient_clinical_attachments WHERE review_id = ?').all(reviewId);
      for (const a of atts) {
        const fp = path.join(CLINICAL_UPLOADS_DIR, a.storage_name);
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      db.prepare('DELETE FROM patient_clinical_reviews WHERE id = ?').run(reviewId);
      recordAudit(actor.name, actor.role, 'CLINICAL_REVIEW_DELETED', 'patient_clinical_reviews', reviewId, {
        patientId: existing.patient_id,
      });
      return sendJson(res, 200, { success: true, deletedId: reviewId });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/v1/clinical/attachments/')) {
      const attId = decodeURIComponent(pathname.replace('/api/v1/clinical/attachments/', ''));
      const actor = getActor(req, {});
      const att = db.prepare('SELECT * FROM patient_clinical_attachments WHERE id = ?').get(attId);
      if (!att) {
        return sendJson(res, 404, { detail: 'Attachment not found.' });
      }
      if (att.uploaded_by !== actor.name && !can(actor.account, 'audit')) {
        return sendJson(res, 403, { detail: 'Only the person who added a file can delete it.' });
      }
      const fp = path.join(CLINICAL_UPLOADS_DIR, att.storage_name);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
      db.prepare('DELETE FROM patient_clinical_attachments WHERE id = ?').run(attId);
      return sendJson(res, 200, { success: true, deletedAttachmentId: attId });
    }

    // 17. External FRS Hardware Device Integration (Visible ONLY to Super Admin, HR, Payroll Officer, Hospital Administrator)
    if (req.method === 'GET' && pathname === '/api/v1/frs-devices') {
      const actor = getActor(req, {});
      if (!canViewFrsDeviceAttendance(actor)) {
        return sendJson(res, 403, {
          detail: 'Access Restricted: External FRS Device Attendance is visible only to Super Admin, HR, Payroll Officer, and Hospital Administrator.',
        });
      }

      const today = parsedUrl.searchParams.get('date') || toKolkataDateString();
      const devices = db.prepare('SELECT * FROM frs_hardware_devices ORDER BY created_at ASC').all();
      const punchLogs = db.prepare('SELECT * FROM frs_device_punch_logs ORDER BY created_at DESC LIMIT 200').all();
      const todayAttendance = db
        .prepare('SELECT * FROM attendance_records WHERE attendance_date = ? ORDER BY updated_at DESC')
        .all(today)
        .map(formatAttendanceRow);

      const deviceSyncedToday = todayAttendance.filter(
        (r) => String(r.check_in_method || '').includes('FRS') || String(r.check_out_method || '').includes('FRS')
      );
      const todayPunches = punchLogs.filter((p) =>
        toKolkataDateString(new Date(p.punch_timestamp)) === today || p.created_at.startsWith(today)
      );

      const cfgSettings = getSettings();
      const lanIp = getPrimaryLanIp();
      const mobileHttpsPort = Number(process.env.MOBILE_HTTPS_PORT || 5443);
      const mobileDev = devices.find((d) => d.device_id === 'FRS-DEV-MOBILE-TEST');
      const mobileKey = mobileDev?.api_key || '';

      return sendJson(res, 200, {
        date: today,
        timezone: 'Asia/Kolkata',
        webhookEndpoint: '/api/v1/frs-device/webhook',
        frsOperationMode: cfgSettings.frsOperationMode || 'MOBILE_TEST_DEVICE',
        lanIp,
        mobileHttpsPort,
        mobileTerminalUrl: `https://${lanIp}:${mobileHttpsPort}/mobile-frs?key=${encodeURIComponent(mobileKey)}`,
        mobileLocalUrl: `/mobile-frs?key=${encodeURIComponent(mobileKey)}`,
        kpis: {
          totalDevices: devices.length,
          onlineDevices: devices.filter((d) => d.status === 'Online').length,
          punchesSyncedToday: todayPunches.filter((p) => p.processing_status === 'APPLIED').length,
          checkedInToday: todayAttendance.length,
          checkedOutToday: todayAttendance.filter((r) => Boolean(r.check_out)).length,
          deviceAttendanceCount: deviceSyncedToday.length,
          duplicatesBlockedToday: todayPunches.filter((p) => p.processing_status === 'DUPLICATE_IGNORED').length,
        },
        devices,
        punchLogs,
        attendanceRecords: todayAttendance,
      });
    }

    if ((req.method === 'POST' && pathname === '/api/v1/frs-devices') || (req.method === 'PUT' && pathname.startsWith('/api/v1/frs-devices/'))) {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!canViewFrsDeviceAttendance(actor)) {
        return sendJson(res, 403, { detail: 'Only Super Admin, HR, Payroll Officer, or Hospital Administrator can manage FRS devices.' });
      }
      const now = new Date().toISOString();
      const deviceId = req.method === 'PUT'
        ? decodeURIComponent(pathname.replace('/api/v1/frs-devices/', ''))
        : String(body.device_id || `FRS-DEV-${Date.now().toString().slice(-4)}`).trim();
      const existing = db.prepare('SELECT * FROM frs_hardware_devices WHERE device_id = ?').get(deviceId);
      const apiKey = body.regenerateKey
        ? `kdc-frs-${crypto.randomBytes(6).toString('hex')}`
        : (body.api_key || existing?.api_key || `kdc-frs-${crypto.randomBytes(6).toString('hex')}`);

      db.prepare(`
        INSERT INTO frs_hardware_devices (
          device_id, device_name, vendor, location, ip_address, serial_number,
          sync_mode, direction_mode, api_key, status, last_sync_at, total_punches_synced,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(device_id) DO UPDATE SET
          device_name = excluded.device_name,
          vendor = excluded.vendor,
          location = excluded.location,
          ip_address = excluded.ip_address,
          serial_number = excluded.serial_number,
          sync_mode = excluded.sync_mode,
          direction_mode = excluded.direction_mode,
          api_key = excluded.api_key,
          status = excluded.status,
          updated_at = excluded.updated_at
      `).run(
        deviceId,
        body.device_name || existing?.device_name || deviceId,
        body.vendor || existing?.vendor || 'ZKTeco / eSSL',
        body.location || existing?.location || 'Hospital Entrance',
        body.ip_address || existing?.ip_address || '192.168.10.60',
        body.serial_number || existing?.serial_number || deviceId,
        body.sync_mode || existing?.sync_mode || 'WEBHOOK_PUSH',
        body.direction_mode || existing?.direction_mode || 'BOTH',
        apiKey,
        body.status || existing?.status || 'Online',
        existing?.last_sync_at || null,
        existing?.total_punches_synced || 0,
        existing?.created_at || now,
        now
      );

      recordAudit(actor.name, actor.role, 'FRS_HARDWARE_DEVICE_SAVED', 'frs_hardware_devices', deviceId, {
        vendor: body.vendor,
        ip_address: body.ip_address,
      });
      const saved = db.prepare('SELECT * FROM frs_hardware_devices WHERE device_id = ?').get(deviceId);
      return sendJson(res, 200, { success: true, device: saved });
    }

    if (req.method === 'POST' && (pathname === '/api/v1/frs-device/webhook' || pathname === '/api/v1/frs-device/ingest' || pathname === '/api/v1/frs-device/batch-import')) {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      const deviceId = String(body.deviceId || body.device_id || req.headers['x-device-id'] || 'FRS-DEV-REC-01').trim();
      const deviceKey = String(req.headers['x-device-key'] || body.deviceKey || body.apiKey || '').trim();
      const deviceRow = db.prepare('SELECT * FROM frs_hardware_devices WHERE device_id = ?').get(deviceId);

      const validDeviceAuth = Boolean(deviceRow && deviceKey && deviceKey === deviceRow.api_key);
      const validRoleAuth = canViewFrsDeviceAttendance(actor);

      if (!validDeviceAuth && !validRoleAuth) {
        return sendJson(res, 403, {
          detail: 'Device API Key (X-Device-Key) or Super Admin / HR / Payroll / Hospital Admin authorization required.',
        });
      }

      const syncSource =
        pathname.endsWith('/batch-import')
          ? 'BATCH_IMPORT'
          : validDeviceAuth
          ? 'DEVICE_WEBHOOK'
          : body.syncSource || 'DEVICE_SYNC';

      const punches = Array.isArray(body.punches)
        ? body.punches
        : Array.isArray(body.records)
        ? body.records
        : [body];

      const results = punches.map((p) => ingestExternalDevicePunch(p, deviceRow, syncSource));
      const appliedCount = results.filter((r) => r.processingStatus === 'APPLIED').length;

      recordAudit(
        validDeviceAuth ? `FRS Device (${deviceId})` : actor.name,
        validDeviceAuth ? 'FRS_HARDWARE_TERMINAL' : actor.role,
        'FRS_DEVICE_PUNCH_SYNC',
        'frs_device_punch_logs',
        deviceId,
        { count: punches.length, appliedCount, syncSource }
      );

      if (punches.length === 1) {
        const single = results[0];
        return sendJson(res, single.httpStatus || 200, {
          success: Boolean(single.ok),
          ...single,
        });
      }

      return sendJson(res, 200, {
        success: true,
        totalProcessed: results.length,
        appliedCount,
        results,
      });
    }

    // 18. One-Switch FRS Operation Mode Cutover (MOBILE_TEST_DEVICE <-> PRODUCTION_HARDWARE)
    if (req.method === 'PUT' && pathname === '/api/v1/frs/mode') {
      const body = await readJsonBody(req);
      const actor = getActor(req, body);
      if (!canViewFrsDeviceAttendance(actor)) {
        return sendJson(res, 403, { detail: 'Only Super Admin, HR, Payroll Officer, or Hospital Administrator can change FRS operation mode.' });
      }
      const nextMode = body.frsOperationMode === 'PRODUCTION_HARDWARE' ? 'PRODUCTION_HARDWARE' : 'MOBILE_TEST_DEVICE';
      const updated = updateSettings({ frsOperationMode: nextMode }, actor.name, actor.role);
      recordAudit(actor.name, actor.role, 'FRS_OPERATION_MODE_CHANGED', 'frs_settings', 'frsOperationMode', { nextMode });
      return sendJson(res, 200, { success: true, frsOperationMode: updated.frsOperationMode, settings: updated });
    }

    // 19. Mobile Phone Biometric Test Terminal APIs (Disabled automatically in PRODUCTION_HARDWARE mode)
    if (pathname.startsWith('/api/v1/frs/mobile-terminal/')) {
      const mobileDev = db.prepare('SELECT * FROM frs_hardware_devices WHERE device_id = ?').get('FRS-DEV-MOBILE-TEST');
      const settings = getSettings();
      const mode = settings.frsOperationMode || 'MOBILE_TEST_DEVICE';
      const actor = getActor(req, {});
      const providedKey = String(
        req.headers['x-device-key'] || parsedUrl.searchParams.get('key') || ''
      ).trim();

      const validKey = Boolean(mobileDev && providedKey && providedKey === mobileDev.api_key);
      const validAdmin = canViewFrsDeviceAttendance(actor);

      if (!validKey && !validAdmin) {
        return sendJson(res, 403, { detail: 'Valid Mobile FRS Device Key is required to access this terminal.' });
      }

      if (mode !== 'MOBILE_TEST_DEVICE') {
        return sendJson(res, 403, {
          disabledForProduction: true,
          mode,
          detail: 'Mobile Phone FRS Test Terminal is locked because K-DuraCare is switched to Production Hardware Mode.',
        });
      }

      if (req.method === 'GET' && pathname === '/api/v1/frs/mobile-terminal/config') {
        const enrolledRows = db
          .prepare(`SELECT employee_id, samples_count, quality_score, updated_at FROM face_registrations WHERE registration_status = 'Active'`)
          .all();
        const enrolledMap = new Map(enrolledRows.map((r) => [r.employee_id.toUpperCase(), r]));
        const catalog = getAllCatalogEmployees().map((emp) => {
          const reg = enrolledMap.get(emp.employee_id.toUpperCase());
          return {
            ...emp,
            faceEnrolled: Boolean(reg),
            samplesCount: reg?.samples_count || 0,
            qualityScore: reg?.quality_score || 0,
          };
        });
        return sendJson(res, 200, {
          enabled: true,
          mode,
          device: {
            device_id: mobileDev?.device_id || 'FRS-DEV-MOBILE-TEST',
            device_name: mobileDev?.device_name || 'Mobile Phone Biometric Test Device',
            location: mobileDev?.location || 'Reception / Mobile Testing Handset',
          },
          recognitionThreshold: settings.recognitionThreshold ?? 76,
          livenessMode: settings.livenessMode || 'balanced',
          enrolledCount: enrolledRows.length,
          totalEmployees: catalog.length,
          employees: catalog,
        });
      }

      if (req.method === 'POST' && pathname === '/api/v1/frs/mobile-terminal/enroll') {
        const body = await readJsonBody(req);
        const empId = String(body.employeeId || '').trim();
        const resolved = resolveAuthoritativeEmployee(empId, null);
        const employeeName = resolved?.employee_name || String(body.employeeName || '').trim();
        const department = resolved?.department || String(body.department || 'Hospital Staff').trim();
        const designation = resolved?.designation || String(body.designation || 'Staff').trim();
        const shiftId = resolved?.shift_id || String(body.shiftId || 'Morning').trim();

        if (!empId || !employeeName) {
          return sendJson(res, 400, { detail: 'Select a valid Employee ID to enroll on the mobile FRS device.' });
        }

        const samples = (Array.isArray(body.samples) ? body.samples : []).filter(
          (s) => Array.isArray(s?.descriptor) && s.descriptor.length === 128
        );
        if (samples.length === 0) {
          return sendJson(res, 400, { detail: 'Capture at least 1 clear face sample using the phone camera.' });
        }

        const existing = db.prepare('SELECT * FROM face_registrations WHERE employee_id = ?').get(empId);
        const regId = existing?.id || `REG-${empId}`;
        const now = new Date().toISOString();
        const retentionDt = new Date(Date.now() + Number(settings.biometricRetentionDays || 365) * 86400000).toISOString();
        const avgQuality = Math.round(
          (samples.reduce((acc, s) => acc + Number(s.qualityScore || 90), 0) / samples.length) * 10
        ) / 10;

        withTransaction(() => {
          if (existing) {
            db.prepare('DELETE FROM face_embeddings WHERE registration_id = ?').run(regId);
            db.prepare(`
              UPDATE face_registrations
              SET employee_name = ?, department = ?, designation = ?, shift_id = ?,
                  employee_photo_url = COALESCE(NULLIF(?, ''), employee_photo_url),
                  registration_status = 'Active', consent_recorded = 1, consent_timestamp = ?,
                  registered_by = 'Mobile FRS Device', updated_at = ?, retention_until = ?, samples_count = ?, quality_score = ?
              WHERE id = ?
            `).run(employeeName, department, designation, shiftId, body.employeePhotoUrl || '', now, now, retentionDt, samples.length, avgQuality, regId);
          } else {
            db.prepare(`
              INSERT INTO face_registrations (
                id, employee_id, employee_name, department, designation, category, shift_id,
                employee_photo_url, registration_status, consent_recorded, consent_timestamp,
                registered_by, registered_at, updated_at, retention_until, samples_count, quality_score
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', 1, ?, 'Mobile FRS Device', ?, ?, ?, ?, ?)
            `).run(regId, empId, employeeName, department, designation, department, shiftId, body.employeePhotoUrl || resolved?.employee_photo_url || '/images/user/user-01.jpg', now, now, now, retentionDt, samples.length, avgQuality);
          }

          const insEmb = db.prepare(`
            INSERT INTO face_embeddings (
              id, registration_id, employee_id, encrypted_vector, iv, auth_tag,
              angle_label, quality_score, model_version, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'face-api-resnet34-128d', ?)
          `);
          samples.forEach((s, i) => {
            const enc = encryptEmbedding(s.descriptor);
            insEmb.run(
              `EMB-${Date.now()}-${i}-${crypto.randomBytes(2).toString('hex')}`,
              regId,
              empId,
              enc.encryptedVector,
              enc.iv,
              enc.authTag,
              s.angleLabel || `Mobile Angle ${i + 1}`,
              Number(s.qualityScore || avgQuality),
              now
            );
          });
        });

        recordAudit('Mobile FRS Device', 'MOBILE_TEST_TERMINAL', existing ? 'MOBILE_FACE_REENROLLED' : 'MOBILE_FACE_ENROLLED', 'face_registrations', empId, {
          samplesCount: samples.length,
        });

        return sendJson(res, 200, {
          success: true,
          message: `${employeeName} (${empId}) enrolled on Mobile FRS Test Device (${samples.length} sample(s)).`,
          employeeId: empId,
          employeeName,
          samplesCount: samples.length,
        });
      }

      if (req.method === 'POST' && pathname === '/api/v1/frs/mobile-terminal/punch') {
        const body = await readJsonBody(req);
        const sessionType = normalizeSessionType(body.sessionType || body.direction || 'CHECK_IN') || 'CHECK_IN';
        const descriptor = body.descriptor;
        if (!Array.isArray(descriptor) || descriptor.length !== 128) {
          return sendJson(res, 400, { detail: 'Invalid facial descriptor vector.' });
        }

        const profiles = loadActiveDecryptedProfiles();
        if (profiles.length === 0) {
          return sendJson(res, 200, {
            recognized: false,
            outcome: 'NO_REGISTERED_FACES',
            statusMessage: 'No Employees Enrolled Yet — Use "Enroll Employee" Tab on Mobile Phone First',
          });
        }

        const { best } = findBestEmployeeMatch(descriptor, profiles);
        const threshold = Number(settings.recognitionThreshold ?? 76);

        if (!best || best.confidence < threshold) {
          return sendJson(res, 200, {
            recognized: false,
            outcome: 'UNRECOGNIZED',
            confidence: best?.confidence || 0,
            statusMessage: 'Face Not Recognized — Please Enroll This Employee First',
          });
        }

        const punchResult = ingestExternalDevicePunch(
          {
            employeeId: best.employee_id,
            punchType: sessionType,
            confidence: best.confidence,
            temperature: body.temperature || '98.4°F',
            punchTimestamp: new Date().toISOString(),
            externalEventId: `MOB-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            confirmLeaveOverride: Boolean(body.confirmAction),
          },
          mobileDev,
          'MOBILE_TEST_DEVICE'
        );

        return sendJson(res, punchResult.httpStatus || 200, {
          recognized: true,
          confidence: best.confidence,
          ...punchResult,
          ...(punchResult.attendanceResult || {}),
        });
      }
    }

    return sendJson(res, 404, { detail: `Endpoint not found: ${req.method} ${pathname}` });
  } catch (err) {
    console.error('[FRS API Error]', err);
    const known = /^(Invalid JSON body|Payload too large)$/.test(err.message);
    return sendJson(res, known ? 400 : 500, { detail: known ? err.message : 'Something went wrong on the server.' });
  }
}

if (!process.env.KDC_SERVERLESS) {
  http.createServer(handle).listen(PORT, HOST, () => {
    console.log(`[K-DuraCare FRS Server] SQLite Biometric & Attendance API listening on http://${HOST}:${PORT} (Timezone: Asia/Kolkata)`);
  });
}
