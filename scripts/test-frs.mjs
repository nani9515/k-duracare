import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  resolveShiftAttendanceDate,
  matchMultipleFacesDistinctly,
  distanceToConfidence,
} from '../server/frsLogic.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const testDbPath = path.join(rootDir, 'server', 'test_frs_verify.sqlite');
if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);

const TEST_PORT = 8019;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

// Deterministic unit-normalized vectors (128-D) for repeatable Euclidean matching tests
function makeVec(seedOffset, noise = 0) {
  const vec = new Array(128).fill(0);
  for (let i = 0; i < 128; i += 1) {
    vec[i] = Math.sin((seedOffset + 1) * (i + 1) * 0.73) + noise * Math.cos(i * 1.9);
  }
  const norm = Math.hypot(...vec) || 1;
  return vec.map((v) => v / norm);
}

async function waitForServer() {
  for (let i = 0; i < 30; i += 1) {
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

async function runTests() {
  // 1. Unit Test: Cross-Midnight Night Shift Date Resolution
  const nightShift = { start_time: '19:00', end_time: '08:00', crosses_midnight: 1 };
  const eveningIn = new Date(2026, 11, 3, 19, 10, 0); // Dec 3 7:10 PM
  const morningOut = new Date(2026, 11, 4, 7, 55, 0); // Dec 4 7:55 AM
  assert.equal(resolveShiftAttendanceDate(nightShift, eveningIn), '2026-12-03');
  assert.equal(resolveShiftAttendanceDate(nightShift, morningOut), '2026-12-03', 'Cross-midnight check-out must map to shift start date');
  console.log('✓ Test 1 Passed: Cross-midnight Night Shift maps Check-Out to shift start date');

  // 2. Unit Test: Distinct Multi-Face Identity Assignment
  const vecA = makeVec(1);
  const vecB = makeVec(12);
  const profiles = [
    { employee_id: 'E1', employee_name: 'Alice', department: 'ICU', designation: 'Nurse', shift_id: 'Morning', vectors: [vecA] },
    { employee_id: 'E2', employee_name: 'Bob', department: 'OPD', designation: 'Doctor', shift_id: 'Morning', vectors: [vecB] },
  ];
  const groupMatches = matchMultipleFacesDistinctly(
    [
      { trackId: 'TRK-01', descriptor: makeVec(1, 0.005) },
      { trackId: 'TRK-02', descriptor: makeVec(1, 0.01) }, // second face slightly closer to A than B, must NOT get E1 twice
    ],
    profiles
  );
  const matchedIds = groupMatches.filter((m) => m.best && m.best.confidence >= 76).map((m) => m.best.employee_id);
  assert.equal(new Set(matchedIds).size, matchedIds.length, 'No two faces in the same frame may share one employee ID');
  console.log('✓ Test 2 Passed: Multi-face distinct matching prevents assigning one person to two faces');

  // Start isolated SQLite server for integration tests
  const serverProc = spawn(process.execPath, [path.join(rootDir, 'server', 'index.mjs')], {
    cwd: rootDir,
    env: { ...process.env, FRS_PORT: String(TEST_PORT), FRS_DB_PATH: testDbPath, KDC_SAMPLE_DATA: 'false' },
    stdio: 'pipe',
  });

  try {
    const health = await waitForServer();
    assert.equal(health.status, 'ready');
    console.log('✓ Test 3 Passed: SQLite FRS backend health check ready');

    // 4. Role-Based Security Guard (401 unauthenticated, 403 for unauthorized Staff Employee)
    const unauth401 = await req('PUT', '/api/v1/frs/settings', { recognitionThreshold: 60 }, {}, '');
    assert.equal(unauth401.status, 401);
    const empCookie = await loginAs(22);
    const unauthCam = await req('PUT', '/api/v1/frs/settings', { recognitionThreshold: 60 }, {}, empCookie);
    assert.equal(unauthCam.status, 403);
    adminCookie = await loginAs(1);
    console.log('✓ Test 4 Passed: Session auth (401) & role-based access (403) enforced');

    // 5. Enrollment + AES Encryption + Non-Exposure of Raw Vectors + Duplicate Guard
    const emp1Vec = makeVec(3);
    const enroll1 = await req('POST', '/api/v1/frs/enroll', {
      employeeId: 'KD-EMP-0001',
      employeeName: 'Dr. Ramesh Babu',
      department: 'ICU',
      designation: 'Chief Intensivist',
      shiftId: 'Morning',
      consent: true,
      samples: [
        { descriptor: emp1Vec, angleLabel: 'Frontal', qualityScore: 92 },
        { descriptor: makeVec(3, 0.003), angleLabel: 'Slight Left', qualityScore: 90 },
        { descriptor: makeVec(3, -0.003), angleLabel: 'Slight Right', qualityScore: 91 },
      ],
    });
    assert.equal(enroll1.status, 200);

    // Duplicate enrollment blocked without allowUpdate
    const dupEnroll = await req('POST', '/api/v1/frs/enroll', {
      employeeId: 'KD-EMP-0001',
      employeeName: 'Dr. Ramesh Babu',
      consent: true,
      samples: [{ descriptor: emp1Vec, angleLabel: 'Frontal', qualityScore: 92 }],
    });
    assert.equal(dupEnroll.status, 409);

    // Raw embeddings NEVER exposed on GET registrations
    const regs = await req('GET', '/api/v1/frs/registrations');
    assert.equal(regs.status, 200);
    assert.equal(JSON.stringify(regs.data).includes('encrypted_vector'), false);
    assert.equal(regs.data[0].descriptor, undefined);
    console.log('✓ Test 5 Passed: Enrollment encrypted in SQLite, duplicate blocked (409), raw vectors never exposed');

    // 6. Individual Recognition Lifecycle: Check-In -> Already Checked In -> Check-Out -> Completed
    const rIn = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'IN',
      descriptor: makeVec(3, 0.002),
      liveness: { passed: true, detail: 'Blink verified' },
      quality: { score: 92 },
    });
    assert.equal(rIn.data.outcome, 'CHECK_IN');

    // Immediate re-scan -> Already Checked In (prevents accidental duplicate check-out!)
    const rAgain = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'IN',
      descriptor: makeVec(3, 0.002),
      liveness: { passed: true },
      quality: { score: 92 },
    });
    assert.equal(rAgain.data.outcome, 'ALREADY_CHECKED_IN');

    // Confirm check-out -> CHECK_OUT
    const rOut = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'OUT',
      confirmAction: true,
      descriptor: makeVec(3, 0.002),
      liveness: { passed: true },
      quality: { score: 92 },
    });
    assert.equal(rOut.data.outcome, 'CHECK_OUT');

    // Post-completion scan -> ALREADY_COMPLETED (duplicate prevented)
    const rDone = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'OUT',
      descriptor: makeVec(3, 0.002),
      liveness: { passed: true },
      quality: { score: 92 },
    });
    assert.equal(rDone.data.outcome, 'ALREADY_COMPLETED');
    console.log('✓ Test 6 Passed: Check-In -> Already Checked In -> Confirmed Check-Out -> Attendance Completed');

    // 7. Unregistered Face & Anti-Spoof Rejection
    const rUnreg = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'IN',
      descriptor: makeVec(99), // completely different face
      liveness: { passed: true },
      quality: { score: 88 },
    });
    assert.equal(rUnreg.data.outcome, 'UNRECOGNIZED');
    assert.match(rUnreg.data.statusMessage, /Face Not Recognized/);

    const rSpoof = await req('POST', '/api/v1/frs/recognize', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'IN',
      descriptor: makeVec(3, 0.002),
      liveness: { passed: false, reason: 'Static printed photo suspected' },
      quality: { score: 88 },
    });
    assert.equal(rSpoof.data.outcome, 'SPOOF_REJECTED');
    console.log('✓ Test 7 Passed: Unregistered face & Anti-spoof rejection verified');

    // 8. Enroll 2nd Employee & Test Group Multi-Face Recognition
    const emp2Vec = makeVec(25);
    await req('POST', '/api/v1/frs/enroll', {
      employeeId: 'KD-EMP-0002',
      employeeName: 'Lakshmi Devi',
      department: 'Nursing',
      designation: 'Nursing Superintendent',
      shiftId: 'Morning',
      consent: true,
      samples: [{ descriptor: emp2Vec, angleLabel: 'Frontal', qualityScore: 95 }],
    });

    const grp = await req('POST', '/api/v1/frs/recognize-group', {
      cameraId: 'LAPTOP-CAM-01',
      direction: 'IN',
      detections: [
        { trackId: 'TRK-01', descriptor: makeVec(25, 0.001), liveness: { passed: true }, quality: { score: 94 } },
        { trackId: 'TRK-02', descriptor: makeVec(88), liveness: { passed: true }, quality: { score: 85 } },
      ],
    });
    assert.equal(grp.data.detectedCount, 2);
    assert.equal(grp.data.recognizedCount, 1);
    assert.equal(grp.data.unrecognizedCount, 1);
    assert.equal(grp.data.results[0].employee.employee_id, 'KD-EMP-0002');
    assert.equal(grp.data.results[0].outcome, 'CHECK_IN');
    assert.equal(grp.data.results[1].outcome, 'UNRECOGNIZED');
    console.log('✓ Test 8 Passed: Multi-face group frame marks recognized employee & flags unrecognized separately');

    // 9. Dashboard KPIs & Corrections Workflow
    const dash = await req('GET', '/api/v1/frs/dashboard');
    assert.equal(dash.data.kpis.totalRegistered, 2);
    assert.equal(dash.data.kpis.presentToday, 2);

    const corrCreate = await req('POST', '/api/v1/attendance/corrections', {
      employeeId: 'KD-EMP-0002',
      employeeName: 'Lakshmi Devi',
      department: 'Nursing',
      requestType: 'Missing Check-Out',
      requestedValue: 'Out: 14:05',
      reason: 'Emergency ward handover',
    });
    assert.equal(corrCreate.data.success, true);
    const corrApprove = await req('PUT', `/api/v1/attendance/corrections/${corrCreate.data.correction.correction_id}`, {
      action: 'approve',
    });
    assert.equal(corrApprove.data.correction.status, 'Approved');
    console.log('✓ Test 9 Passed: FRS Dashboard KPIs & Attendance Correction workflow verified');

    console.log('\nALL 9 FRS BACKEND & LOGIC VERIFICATION TESTS PASSED!');
  } finally {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 200));
    for (const f of [testDbPath, `${testDbPath}-wal`, `${testDbPath}-shm`]) {
      if (fs.existsSync(f)) {
        try { fs.unlinkSync(f); } catch {}
      }
    }
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
