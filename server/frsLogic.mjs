/**
 * K-DuraCare FRS Matching, Asia/Kolkata Timezone & Shift Reconciliation Logic
 *
 * Timezone Policy:
 *   - All timestamps stored in SQLite are canonical UTC ISO-8601 strings (e.g. 2026-12-03T01:35:00.000Z).
 *   - All hospital business dates, shift start/end boundaries, grace periods, late/OT calculations,
 *     and display strings are evaluated deterministically in Asia/Kolkata (IST, UTC+05:30).
 */

export const HOSPITAL_TIMEZONE = 'Asia/Kolkata';

const dateFmtIST = new Intl.DateTimeFormat('en-CA', {
  timeZone: HOSPITAL_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const time24FmtIST = new Intl.DateTimeFormat('en-GB', {
  timeZone: HOSPITAL_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const time12FmtIST = new Intl.DateTimeFormat('en-US', {
  timeZone: HOSPITAL_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

export function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return 1.5;
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

export function distanceToConfidence(distance) {
  // Calibrated to @vladmandic/face-api ResNet-34 L2 distance (default matcher threshold ~0.55-0.60)
  if (distance <= 0.55) {
    return Math.round(Math.max(0, Math.min(99.9, 100 - distance * 40)) * 10) / 10;
  }
  return Math.round(Math.max(0, 78 - (distance - 0.55) * 150) * 10) / 10;
}

export function parseTimeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '09:00').split(':').map(Number);
  return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
}

/**
 * Convert a Date or UTC ISO string into YYYY-MM-DD in Asia/Kolkata.
 */
export function toKolkataDateString(input = new Date()) {
  const dt = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dt.getTime())) return dateFmtIST.format(new Date());
  return dateFmtIST.format(dt); // en-CA yields YYYY-MM-DD
}

/**
 * Convert a Date or UTC ISO string into { hours, minutes, hhmm, display12h } in Asia/Kolkata.
 */
export function getKolkataTimeParts(input = new Date()) {
  const dt = input instanceof Date ? input : new Date(input);
  const safeDt = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const hhmm = time24FmtIST.format(safeDt); // "07:05" or "24:00" edge in some locales -> normalize
  const [rawH, rawM] = hhmm.split(':').map(Number);
  const hours = rawH === 24 ? 0 : rawH;
  const minutes = rawM || 0;
  return {
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    hhmm: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    display12h: time12FmtIST.format(safeDt),
  };
}

export function addDays(dateStr, deltaDays) {
  // Pure UTC calendar date arithmetic on YYYY-MM-DD
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Construct an exact UTC Date representing YYYY-MM-DD HH:mm in Asia/Kolkata (+05:30).
 */
export function kolkataDateTimeToUtcDate(dateStr, hhmm) {
  const [hStr, mStr] = String(hhmm || '00:00').split(':');
  const h = String(Number(hStr || 0)).padStart(2, '0');
  const m = String(Number(mStr || 0)).padStart(2, '0');
  return new Date(`${dateStr}T${h}:${m}:00+05:30`);
}

export function formatDuration(workMinutes) {
  const mins = Math.max(0, Math.round(Number(workMinutes || 0)));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} minutes`;
  if (m === 0) return `${h} hours`;
  return `${h} hours ${m} minutes`;
}

/**
 * Determine the canonical attendance_date (YYYY-MM-DD in Asia/Kolkata) for a punch given the shift.
 * Cross-Midnight Rule:
 *   For Night Shift (e.g., 19:00 -> 08:00, crosses_midnight=1),
 *   a punch occurring after midnight up to (end_time + 4 hours = 12:00 IST) belongs to YESTERDAY's shift start date.
 */
export function resolveShiftAttendanceDate(shift, nowUtc = new Date()) {
  const todayIST = toKolkataDateString(nowUtc);
  if (!shift || !shift.crosses_midnight) {
    return todayIST;
  }

  const { totalMinutes: minsNow } = getKolkataTimeParts(nowUtc);
  const endMins = parseTimeToMinutes(shift.end_time); // e.g., 08:00 = 480
  const startMins = parseTimeToMinutes(shift.start_time); // e.g., 19:00 = 1140
  const morningCutoff = Math.min(startMins - 60, endMins + 240);

  if (minsNow <= morningCutoff) {
    return addDays(todayIST, -1);
  }
  return todayIST;
}

/**
 * Compute scheduled shift start and end UTC Dates anchored to attendanceDateStr in Asia/Kolkata.
 */
export function getShiftWindowUtc(shift, attendanceDateStr) {
  const startDt = kolkataDateTimeToUtcDate(attendanceDateStr, shift.start_time || '09:00');
  const crosses =
    Boolean(shift.crosses_midnight) ||
    parseTimeToMinutes(shift.end_time) <= parseTimeToMinutes(shift.start_time);
  const endDateStr = crosses ? addDays(attendanceDateStr, 1) : attendanceDateStr;
  const endDt = kolkataDateTimeToUtcDate(endDateStr, shift.end_time || '17:30');
  return { startDt, endDt };
}

export function computeCheckInMetrics(shift, attendanceDateStr, punchUtc = new Date()) {
  const { startDt } = getShiftWindowUtc(shift, attendanceDateStr);
  const graceMs = (Number(shift.grace_minutes) || 15) * 60 * 1000;
  const diffMs = punchUtc.getTime() - startDt.getTime();
  const lateMinutes = diffMs > graceMs ? Math.round(diffMs / 60000) : 0;
  return {
    lateMinutes,
    status: lateMinutes > 0 ? 'Late' : 'Present',
  };
}

export function computeCheckOutMetrics(shift, attendanceDateStr, checkInUtcIso, checkOutUtc = new Date()) {
  const { endDt } = getShiftWindowUtc(shift, attendanceDateStr);
  let checkInDt = checkInUtcIso ? new Date(checkInUtcIso) : checkOutUtc;
  if (Number.isNaN(checkInDt.getTime())) checkInDt = checkOutUtc;

  const workMinutes = Math.max(0, Math.round((checkOutUtc.getTime() - checkInDt.getTime()) / 60000));
  const earlyGraceMs = (Number(shift.early_departure_grace_minutes) || 10) * 60 * 1000;
  const otThreshMins = Number(shift.overtime_threshold_minutes) || 30;

  let earlyDepartureMinutes = 0;
  if (endDt.getTime() - checkOutUtc.getTime() > earlyGraceMs) {
    earlyDepartureMinutes = Math.round((endDt.getTime() - checkOutUtc.getTime()) / 60000);
  }

  let overtimeMinutes = 0;
  if (checkOutUtc.getTime() > endDt.getTime()) {
    const rawOt = Math.round((checkOutUtc.getTime() - endDt.getTime()) / 60000);
    if (rawOt >= otThreshMins) {
      overtimeMinutes = rawOt;
    }
  }

  const workHours = workMinutes / 60;
  const halfDayHours = Number(shift.half_day_hours) || 4.0;
  let finalStatus = 'Checked Out';
  if (workHours < halfDayHours && earlyDepartureMinutes > 60) {
    finalStatus = 'Half Day';
  }

  return {
    workMinutes,
    durationFormatted: formatDuration(workMinutes),
    earlyDepartureMinutes,
    overtimeMinutes,
    finalStatus,
  };
}

/**
 * Enrich a DB attendance_records row with canonical state machine status and Asia/Kolkata formatted fields.
 */
export function formatAttendanceRow(row) {
  if (!row) return null;
  const checkInIst = row.check_in ? getKolkataTimeParts(row.check_in) : null;
  const checkOutIst = row.check_out ? getKolkataTimeParts(row.check_out) : null;

  let state = row.attendance_state;
  if (!state) {
    if (row.verification_status === 'Pending Review') state = 'PENDING_REVIEW';
    else if (row.check_in && row.check_out) state = 'CHECKED_OUT';
    else if (row.check_in) state = 'CHECKED_IN';
    else state = 'NOT_CHECKED_IN';
  }

  return {
    ...row,
    attendance_state: state,
    check_in_ist_time: checkInIst ? checkInIst.display12h : null,
    check_in_ist_24h: checkInIst ? checkInIst.hhmm : null,
    check_out_ist_time: checkOutIst ? checkOutIst.display12h : null,
    check_out_ist_24h: checkOutIst ? checkOutIst.hhmm : null,
    total_working_duration: row.check_out ? formatDuration(row.work_minutes) : null,
    timezone: HOSPITAL_TIMEZONE,
  };
}

export function findBestEmployeeMatch(probeVector, profiles, excludedEmployeeIds = new Set()) {
  let best = null;
  let secondBest = null;

  for (const profile of profiles) {
    if (excludedEmployeeIds.has(profile.employee_id)) continue;
    let minProfileDist = 99;
    for (const vec of profile.vectors) {
      const d = euclideanDistance(probeVector, vec);
      if (d < minProfileDist) minProfileDist = d;
    }
    const conf = distanceToConfidence(minProfileDist);
    const candidate = {
      employee_id: profile.employee_id,
      employee_name: profile.employee_name,
      department: profile.department,
      designation: profile.designation,
      shift_id: profile.shift_id,
      employee_photo_url: profile.employee_photo_url,
      distance: Math.round(minProfileDist * 10000) / 10000,
      confidence: conf,
    };

    if (!best || minProfileDist < best.distance) {
      secondBest = best;
      best = candidate;
    } else if (!secondBest || minProfileDist < secondBest.distance) {
      secondBest = candidate;
    }
  }

  const ambiguityMargin = best && secondBest ? secondBest.distance - best.distance : 1.0;
  return { best, secondBest, ambiguityMargin };
}

export function matchMultipleFacesDistinctly(detections, profiles) {
  const edges = [];
  for (let i = 0; i < detections.length; i += 1) {
    const det = detections[i];
    for (const profile of profiles) {
      let minDist = 99;
      for (const vec of profile.vectors) {
        const d = euclideanDistance(det.descriptor, vec);
        if (d < minDist) minDist = d;
      }
      edges.push({
        detIndex: i,
        employee_id: profile.employee_id,
        profile,
        distance: minDist,
        confidence: distanceToConfidence(minDist),
      });
    }
  }

  edges.sort((a, b) => a.distance - b.distance);

  const assignedDetections = new Map();
  const usedEmployees = new Set();

  for (const edge of edges) {
    if (assignedDetections.has(edge.detIndex)) continue;
    if (usedEmployees.has(edge.employee_id)) continue;
    if (edge.distance <= 0.65) {
      assignedDetections.set(edge.detIndex, edge);
      usedEmployees.add(edge.employee_id);
    }
  }

  return detections.map((det, idx) => {
    const chosen = assignedDetections.get(idx);
    if (chosen) {
      const otherEdges = edges.filter((e) => e.detIndex === idx && e.employee_id !== chosen.employee_id);
      const second = otherEdges[0];
      const margin = second ? second.distance - chosen.distance : 1.0;
      return {
        det,
        best: {
          employee_id: chosen.profile.employee_id,
          employee_name: chosen.profile.employee_name,
          department: chosen.profile.department,
          designation: chosen.profile.designation,
          shift_id: chosen.profile.shift_id,
          employee_photo_url: chosen.profile.employee_photo_url,
          distance: Math.round(chosen.distance * 10000) / 10000,
          confidence: chosen.confidence,
        },
        ambiguityMargin: margin,
      };
    }

    const fallback = findBestEmployeeMatch(det.descriptor, profiles, usedEmployees);
    return {
      det,
      best: fallback.best,
      ambiguityMargin: fallback.ambiguityMargin,
    };
  });
}
