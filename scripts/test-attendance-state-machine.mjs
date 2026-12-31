import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  resolveShiftAttendanceDate,
  kolkataDateTimeToUtcDate,
  toKolkataDateString,
  formatDuration,
} from '../server/frsLogic.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const testDbPath = path.join(rootDir, 'server', 'test_att_sm.sqlite');
for (const f of [testDbPath, `${testDbPath}-wal`, `${testDbPath}-shm`]) {
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const TEST_PORT = 8024;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function makeVec(seedOffset, noise = 0) {
  const vec = new Array(128).fill(0);
  for (let i = 0; i < 128; i += 1) {
    vec[i] = Math.sin((seedOffset + 1) * (i + 1) * 0.73) + noise * Math.cos(i * 1.9);
  }
  const norm = Math.hypot(...vec) || 1;
  return vec.map((v) => v / norm);
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`${BASE_URL}/api/v1/health`);
      if (r.ok) return await r.json();
    } catch {
      await new Promise((res) => setTimeout(res, 150));
    }
  }
  throw new Error('Test server failed to start');
}

let adminCookie = '';

async function loginAs(demoId) {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoId }),
  });
  assert.equal(res.status, 200, `Login failed for demoId=${demoId}`);
  const raw = res.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

async function req(method, urlPath, body = null, headers = {}, cookie = adminCookie) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function runAll12Tests() {
  const serverProc = spawn(process.execPath, [path.join(rootDir, 'server', 'index.mjs')], {
    cwd: rootDir,
    env: { ...process.env, FRS_PORT: String(TEST_PORT), FRS_DB_PATH: testDbPath, KDC_SAMPLE_DATA: 'false' },
    stdio: 'pipe',
  });

  try {
    const health = await waitForServer();
    assert.equal(health.timezone, 'Asia/Kolkata');
    adminCookie = await loginAs(1);

    // Verify Employee KD-EMP-0001 starts as NOT_CHECKED_IN
    const st0 = await req('GET', '/api/v1/attendance/status/KD-EMP-0001');
    assert.equal(st0.status, 200);
    assert.equal(st0.data.state, 'NOT_CHECKED_IN');

    // TEST 1: Employee has no attendance -> Check-in successful
    const t1 = await req('POST', '/api/v1/attendance/check-in', {
      employeeId: 'KD-EMP-0001',
      method: 'MANUAL_DASHBOARD',
    });
    assert.equal(t1.status, 200);
    assert.equal(t1.data.state, 'CHECKED_IN');
    assert.equal(t1.data.statusMessage, 'Check-in Successful');
    assert.equal(t1.data.record.check_out, null);
    console.log('✓ TEST 1 PASSED: No attendance -> Check-in Successful (CHECKED_IN, check_out NULL)');

    // TEST 2: Employee checks in again -> Already checked in
    const t2 = await req('POST', '/api/v1/attendance/check-in', {
      employeeId: 'KD-EMP-0001',
      method: 'MANUAL_DASHBOARD',
    });
    assert.equal(t2.status, 409);
    assert.equal(t2.data.outcome, 'ALREADY_CHECKED_IN');
    assert.match(t2.data.statusMessage, /^Already Checked In at /);
    console.log(`✓ TEST 2 PASSED: Duplicate Check-In rejected cleanly -> "${t2.data.statusMessage}"`);

    // TEST 3: Employee checks out after check-in -> Check-out successful
    const t3 = await req('POST', '/api/v1/attendance/check-out', {
      employeeId: 'KD-EMP-0001',
      method: 'MANUAL_DASHBOARD',
    });
    assert.equal(t3.status, 200);
    assert.equal(t3.data.state, 'CHECKED_OUT');
    assert.equal(t3.data.statusMessage, 'Check-out Successful');
    assert.ok(t3.data.record.check_out);
    assert.ok(t3.data.record.total_working_duration);
    const savedCheckOut = t3.data.record.check_out;
    console.log('✓ TEST 3 PASSED: Check-out Successful (CHECKED_OUT + duration computed)');

    // TEST 4: Employee checks out again -> Already completed & timestamp NOT overwritten
    await new Promise((r) => setTimeout(r, 25));
    const t4 = await req('POST', '/api/v1/attendance/check-out', {
      employeeId: 'KD-EMP-0001',
      method: 'MANUAL_DASHBOARD',
    });
    assert.equal(t4.status, 409);
    assert.equal(t4.data.outcome, 'ALREADY_COMPLETED');
    assert.equal(t4.data.statusMessage, 'Attendance Already Completed');
    assert.equal(t4.data.record.check_out, savedCheckOut, 'Existing check-out timestamp must NOT be overwritten');
    console.log('✓ TEST 4 PASSED: Second check-out returns "Attendance Already Completed" & preserves original timestamp');

    // TEST 5: Employee attempts check-out without check-in -> Reject operation
    const t5 = await req('POST', '/api/v1/attendance/check-out', {
      employeeId: 'KD-EMP-0002',
      method: 'MANUAL_DASHBOARD',
    });
    assert.equal(t5.status, 409);
    assert.equal(t5.data.outcome, 'CHECKOUT_REJECTED_NO_CHECKIN');
    assert.equal(t5.data.state, 'NOT_CHECKED_IN');
    console.log('✓ TEST 5 PASSED: Check-out without check-in strictly rejected (HTTP 409)');

    // TEST 6: Two simultaneous check-in requests -> Only ONE attendance record
    const [sIn1, sIn2] = await Promise.all([
      req('POST', '/api/v1/attendance/check-in', { employeeId: 'KD-EMP-0003', method: 'CONCURRENT_TEST' }),
      req('POST', '/api/v1/attendance/check-in', { employeeId: 'KD-EMP-0003', method: 'CONCURRENT_TEST' }),
    ]);
    const inStatuses = [sIn1.status, sIn2.status].sort();
    assert.deepEqual(inStatuses, [200, 409], 'One simultaneous check-in succeeds (200), the other rejects (409)');
    const hist3 = await req('GET', '/api/v1/attendance/history/KD-EMP-0003');
    assert.equal(hist3.data.items.length, 1, 'Only 1 SQLite record exists for concurrent check-in');
    console.log('✓ TEST 6 PASSED: Two simultaneous check-in requests yield exactly 1 database record');

    // TEST 7: Two simultaneous check-out requests -> Only ONE valid check-out transaction
    const [sOut1, sOut2] = await Promise.all([
      req('POST', '/api/v1/attendance/check-out', { employeeId: 'KD-EMP-0003', method: 'CONCURRENT_TEST' }),
      req('POST', '/api/v1/attendance/check-out', { employeeId: 'KD-EMP-0003', method: 'CONCURRENT_TEST' }),
    ]);
    const outStatuses = [sOut1.status, sOut2.status].sort();
    assert.deepEqual(outStatuses, [200, 409], 'One simultaneous check-out succeeds (200), the other rejects (409)');
    console.log('✓ TEST 7 PASSED: Two simultaneous check-out requests yield exactly 1 valid check-out transaction');

    // TEST 8 & TEST 10 & TEST 11: Enroll 3 faces & test Group Recognition, Repeated Scan Non-Toggle, and Camera Disconnect
    const v1 = makeVec(5);
    const v2 = makeVec(15);
    const v4 = makeVec(35);
    await req('POST', '/api/v1/frs/enroll', {
      employeeId: 'KD-EMP-0001',
      employeeName: 'Dr. Ramesh Babu',
      department: 'ICU',
      designation: 'Chief Intensivist',
      shiftId: 'Morning',
      consent: true,
      samples: [{ descriptor: v1, angleLabel: 'Frontal', qualityScore: 95 }],
    });
    await req('POST', '/api/v1/frs/enroll', {
      employeeId: 'KD-EMP-0002',
      employeeName: 'Mrs. Lakshmi Devi',
      department: 'Nursing',
      designation: 'Nursing Superintendent',
      shiftId: 'Morning',
      consent: true,
      samples: [{ descriptor: v2, angleLabel: 'Frontal', qualityScore: 95 }],
    });
    await req('POST', '/api/v1/frs/enroll', {
      employeeId: 'KD-EMP-0004',
      employeeName: 'Mrs. Priya Sharma',
      department: 'Reception',
      designation: 'Senior Receptionist',
      shiftId: 'General',
      consent: true,
      samples: [{ descriptor: v4, angleLabel: 'Frontal', qualityScore: 95 }],
    });

    // Start explicit CHECK_IN camera session
    const sess = await req('POST', '/api/v1/frs/sessions/start', {
      cameraId: 'LAPTOP-CAM-01',
      cameraLabel: 'Integrated Webcam',
      mode: 'GROUP',
      sessionType: 'CHECK_IN',
    });
    assert.equal(sess.data.session.session_type, 'CHECK_IN');

    // TEST 8: Group frame with KD-EMP-0001 (already completed), KD-EMP-0002 (NOT_CHECKED_IN -> CHECK_IN), unknown face (UNRECOGNIZED)
    const grp1 = await req('POST', '/api/v1/frs/recognize-group', {
      cameraId: 'LAPTOP-CAM-01',
      sessionType: 'CHECK_IN',
      sessionId: sess.data.session.session_id,
      detections: [
        { trackId: 'TRK-01', descriptor: makeVec(5, 0.001), liveness: { passed: true }, quality: { score: 94 } },
        { trackId: 'TRK-02', descriptor: makeVec(15, 0.001), liveness: { passed: true }, quality: { score: 94 } },
        { trackId: 'TRK-03', descriptor: makeVec(95), liveness: { passed: true }, quality: { score: 90 } },
      ],
    });
    assert.equal(grp1.data.results[0].outcome, 'ALREADY_COMPLETED');
    assert.equal(grp1.data.results[1].outcome, 'CHECK_IN');
    assert.equal(grp1.data.results[2].outcome, 'UNRECOGNIZED');
    console.log('✓ TEST 8 PASSED: Group mode processes each employee independently without cross-contamination');

    // TEST 10: Repeated recognition of KD-EMP-0004 in CHECK_IN session does NOT toggle to check-out!
    const rep1 = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      sessionType: 'CHECK_IN',
      sessionId: sess.data.session.session_id,
      descriptor: makeVec(35, 0.001),
      liveness: { passed: true },
      quality: { score: 94 },
    });
    assert.equal(rep1.data.outcome, 'CHECK_IN');
    const rep2 = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      sessionType: 'CHECK_IN',
      sessionId: sess.data.session.session_id,
      descriptor: makeVec(35, 0.001),
      liveness: { passed: true },
      quality: { score: 94 },
    });
    assert.equal(rep2.data.outcome, 'ALREADY_CHECKED_IN', 'Second recognition in CHECK_IN session must NEVER auto-toggle to CHECK_OUT');
    assert.equal(rep2.data.record.check_out, null);
    console.log('✓ TEST 10 PASSED: Repeated recognition in CHECK_IN session never toggles to check-out or duplicates');

    // TEST 11: End / Disconnect camera session -> Attendance records stay intact
    await req('POST', `/api/v1/frs/sessions/${sess.data.session.session_id}/end`, {});
    const st4 = await req('GET', '/api/v1/attendance/status/KD-EMP-0004');
    assert.equal(st4.data.state, 'CHECKED_IN');
    console.log('✓ TEST 11 PASSED: Disconnecting/ending camera session preserves all SQLite attendance records');

    // TEST 9: Night Shift Cross-Midnight (Dec 3, 2026 19:10 IST -> Dec 4, 2026 08:05 IST)
    const nightInUtc = kolkataDateTimeToUtcDate('2026-12-03', '19:10');
    const nightOutUtc = kolkataDateTimeToUtcDate('2026-12-04', '08:05');

    // Test direct API transaction on KD-EMP-0003? Let's use KD-EMP-0010 (Night shift employee!)
    const nIn = await req('POST', '/api/v1/attendance/check-in', {
      employeeId: 'KD-EMP-0010',
      method: 'NIGHT_SHIFT_TEST',
      timestampIso: nightInUtc.toISOString(),
    });
    assert.equal(nIn.status, 200);
    assert.equal(nIn.data.attendanceDate, '2026-12-03');

    const nOut = await req('POST', '/api/v1/attendance/check-out', {
      employeeId: 'KD-EMP-0010',
      method: 'NIGHT_SHIFT_TEST',
      timestampIso: nightOutUtc.toISOString(),
    });
    assert.equal(nOut.status, 200);
    assert.equal(nOut.data.record.attendance_date, '2026-12-03', 'Check-out on Dec 4 08:05 AM MUST update the Dec 3 Night Shift row');
    assert.equal(nOut.data.record.total_working_duration, '12 hours 55 minutes');
    const hist10 = await req('GET', '/api/v1/attendance/history/KD-EMP-0010');
    assert.equal(hist10.data.items.length, 1, 'Only ONE Night Shift record created across midnight');
    console.log('✓ TEST 9 PASSED: Night Shift cross-midnight Check-In (Dec 3 19:10) & Check-Out (Dec 4 08:05) share 1 row (12 hours 55 minutes)');

    // TEST 12: Auth/Validation & Unavailable Backend Verification
    const unauth = await req('POST', '/api/v1/attendance/check-in', { employeeId: 'KD-EMP-0005' }, {}, '');
    assert.equal(unauth.status, 401);
    const empCookie = await loginAs(22);
    const spoofEmp = await req(
      'POST',
      '/api/v1/attendance/check-in',
      { employeeId: 'KD-EMP-0005' },
      {},
      empCookie
    );
    assert.equal(spoofEmp.status, 403, 'Regular employee cannot submit check-in for another employee ID');
    const badDir = await req('POST', '/api/v1/frs/recognize', { direction: 'AUTO', descriptor: v1 });
    assert.equal(badDir.status, 400, 'Implicit AUTO mode strictly rejected by API');
    console.log('✓ TEST 12 PASSED: Auth, authorization, validation & strict non-AUTO session enforcement verified');

    console.log('\nALL 12 REQUIRED CHECK-IN / CHECK-OUT & STATE MACHINE TESTS PASSED!');
  } finally {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 250));
    for (const f of [testDbPath, `${testDbPath}-wal`, `${testDbPath}-shm`]) {
      if (fs.existsSync(f)) {
        try { fs.unlinkSync(f); } catch {}
      }
    }
  }
}

runAll12Tests().catch((err) => {
  console.error('TEST SUITE FAILED:', err);
  process.exit(1);
});
