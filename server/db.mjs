import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Hosts with a read-only disk set KDC_DATA_DIR to somewhere writable.
export const DATA_DIR = process.env.KDC_DATA_DIR || __dirname;
const DB_PATH = process.env.FRS_DB_PATH || path.join(DATA_DIR, 'kduracare_frs.sqlite');
const KEY_PATH = path.join(DATA_DIR, '.biometric.key');
export const CLINICAL_UPLOADS_DIR = path.join(DATA_DIR, 'uploads', 'clinical');
fs.mkdirSync(CLINICAL_UPLOADS_DIR, { recursive: true });

function getOrCreateEncryptionKey() {
  if (process.env.FRS_BIOMETRIC_KEY && process.env.FRS_BIOMETRIC_KEY.length >= 64) {
    return Buffer.from(process.env.FRS_BIOMETRIC_KEY.slice(0, 64), 'hex');
  }
  if (fs.existsSync(KEY_PATH)) {
    const hex = fs.readFileSync(KEY_PATH, 'utf8').trim();
    if (hex.length === 64) return Buffer.from(hex, 'hex');
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_PATH, key.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  return key;
}

const BIOMETRIC_KEY = getOrCreateEncryptionKey();

export function encryptEmbedding(descriptorArray) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', BIOMETRIC_KEY, iv);
  const payload = JSON.stringify(Array.from(descriptorArray));
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedVector: encrypted.toString('base64'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
}

export function decryptEmbedding(encryptedVector, ivHex, authTagHex) {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    BIOMETRIC_KEY,
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedVector, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8'));
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

/**
 * Concurrency-safe immediate SQLite transaction wrapper.
 * Prevents simultaneous check-in / check-out race conditions.
 */
export function withTransaction(fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shift_configurations (
      shift_id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      crosses_midnight INTEGER NOT NULL DEFAULT 0,
      grace_minutes INTEGER NOT NULL DEFAULT 15,
      early_departure_grace_minutes INTEGER NOT NULL DEFAULT 10,
      half_day_hours REAL NOT NULL DEFAULT 4.0,
      full_day_hours REAL NOT NULL DEFAULT 7.5,
      overtime_threshold_minutes INTEGER NOT NULL DEFAULT 30,
      color TEXT DEFAULT '#2E4E55',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS camera_devices (
      camera_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      device_label TEXT,
      browser_device_id TEXT,
      camera_type TEXT NOT NULL DEFAULT 'Built-in Webcam',
      source_type TEXT NOT NULL DEFAULT 'kiosk',
      location TEXT NOT NULL,
      attendance_allowed INTEGER NOT NULL DEFAULT 1,
      attendance_enabled INTEGER NOT NULL DEFAULT 1,
      direction_mode TEXT NOT NULL DEFAULT 'AUTO',
      allowed_modes TEXT NOT NULL DEFAULT 'INDIVIDUAL,GROUP',
      status TEXT NOT NULL DEFAULT 'Online',
      last_seen_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS face_registrations (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL UNIQUE,
      employee_name TEXT NOT NULL,
      department TEXT NOT NULL,
      designation TEXT NOT NULL,
      category TEXT,
      shift_id TEXT,
      employee_photo_url TEXT,
      registration_status TEXT NOT NULL DEFAULT 'Active',
      consent_recorded INTEGER NOT NULL DEFAULT 1,
      consent_timestamp TEXT NOT NULL,
      registered_by TEXT NOT NULL,
      registered_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      retention_until TEXT,
      samples_count INTEGER NOT NULL DEFAULT 0,
      quality_score REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS face_embeddings (
      id TEXT PRIMARY KEY,
      registration_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      encrypted_vector TEXT NOT NULL,
      iv TEXT NOT NULL,
      auth_tag TEXT NOT NULL,
      angle_label TEXT DEFAULT 'Frontal',
      quality_score REAL NOT NULL DEFAULT 0,
      model_version TEXT NOT NULL DEFAULT 'face-api-resnet34-128d',
      created_at TEXT NOT NULL,
      FOREIGN KEY (registration_id) REFERENCES face_registrations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      session_id TEXT PRIMARY KEY,
      camera_id TEXT NOT NULL,
      camera_label TEXT,
      mode TEXT NOT NULL,
      session_type TEXT NOT NULL DEFAULT 'CHECK_IN',
      started_by TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      frames_processed INTEGER NOT NULL DEFAULT 0,
      faces_detected INTEGER NOT NULL DEFAULT 0,
      faces_recognized INTEGER NOT NULL DEFAULT 0,
      unrecognized_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      attendance_id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      department TEXT NOT NULL,
      designation TEXT NOT NULL,
      attendance_date TEXT NOT NULL,
      shift_id TEXT NOT NULL,
      shift_name TEXT NOT NULL,
      check_in TEXT,
      check_out TEXT,
      attendance_state TEXT NOT NULL DEFAULT 'CHECKED_IN',
      attendance_status TEXT NOT NULL,
      check_in_method TEXT,
      check_out_method TEXT,
      camera_id TEXT,
      confidence REAL DEFAULT 0,
      liveness_passed INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'Verified',
      late_minutes INTEGER NOT NULL DEFAULT 0,
      early_departure_minutes INTEGER NOT NULL DEFAULT 0,
      overtime_minutes INTEGER NOT NULL DEFAULT 0,
      work_minutes INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(employee_id, shift_id, attendance_date)
    );

    CREATE TABLE IF NOT EXISTS face_recognition_logs (
      log_id TEXT PRIMARY KEY,
      session_id TEXT,
      camera_id TEXT,
      mode TEXT,
      track_id TEXT,
      matched_employee_id TEXT,
      matched_employee_name TEXT,
      department TEXT,
      confidence REAL DEFAULT 0,
      distance REAL DEFAULT 1,
      liveness_passed INTEGER NOT NULL DEFAULT 0,
      liveness_detail TEXT,
      quality_score REAL DEFAULT 0,
      outcome TEXT NOT NULL,
      message TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_corrections (
      correction_id TEXT PRIMARY KEY,
      attendance_id TEXT,
      employee_id TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      department TEXT NOT NULL,
      attendance_date TEXT NOT NULL,
      shift_id TEXT,
      request_type TEXT NOT NULL,
      original_value TEXT,
      requested_value TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      requested_by TEXT NOT NULL,
      reviewed_by TEXT,
      review_note TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS approved_leaves_holidays (
      id TEXT PRIMARY KEY,
      record_type TEXT NOT NULL, -- LEAVE | HOLIDAY | WEEKLY_OFF
      employee_id TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      label TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Approved'
    );

    CREATE TABLE IF NOT EXISTS frs_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS frs_audit_logs (
      audit_id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_clinical_reviews (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      admission_id TEXT,
      entry_type TEXT NOT NULL DEFAULT 'VISIT_NOTE', -- 'PRESCRIPTION_DOSES' | 'VISIT_NOTE'
      title TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      ward_bed TEXT,
      vitals_json TEXT,
      medications_json TEXT,
      notes_text TEXT,
      author_id TEXT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      for_patient_review INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_clinical_attachments (
      id TEXT PRIMARY KEY,
      review_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_kind TEXT NOT NULL DEFAULT 'DOCUMENT', -- 'IMAGE' | 'DOCUMENT'
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      storage_name TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (review_id) REFERENCES patient_clinical_reviews(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS frs_hardware_devices (
      device_id TEXT PRIMARY KEY,
      device_name TEXT NOT NULL,
      vendor TEXT NOT NULL DEFAULT 'ZKTeco / eSSL',
      location TEXT NOT NULL,
      ip_address TEXT,
      serial_number TEXT,
      sync_mode TEXT NOT NULL DEFAULT 'WEBHOOK_PUSH', -- 'WEBHOOK_PUSH' | 'POLL_API' | 'BATCH_IMPORT'
      direction_mode TEXT NOT NULL DEFAULT 'BOTH', -- 'CHECK_IN' | 'CHECK_OUT' | 'BOTH'
      api_key TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Online', -- 'Online' | 'Standby' | 'Offline'
      last_sync_at TEXT,
      total_punches_synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS frs_device_punch_logs (
      punch_id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      device_name TEXT,
      device_vendor TEXT,
      external_event_id TEXT,
      employee_id TEXT NOT NULL,
      employee_name TEXT,
      department TEXT,
      punch_type TEXT NOT NULL, -- 'CHECK_IN' | 'CHECK_OUT'
      punch_timestamp TEXT NOT NULL,
      confidence REAL DEFAULT 99.0,
      temperature TEXT,
      mask_status TEXT,
      sync_source TEXT NOT NULL DEFAULT 'DEVICE_WEBHOOK',
      attendance_id TEXT,
      processing_status TEXT NOT NULL, -- 'APPLIED' | 'DUPLICATE_IGNORED' | 'REJECTED' | 'UNREGISTERED_EMPLOYEE'
      message TEXT,
      raw_payload TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_face_emb_emp ON face_embeddings(employee_id);
    CREATE INDEX IF NOT EXISTS idx_att_rec_date ON attendance_records(attendance_date);
    CREATE INDEX IF NOT EXISTS idx_att_rec_emp ON attendance_records(employee_id);
    CREATE INDEX IF NOT EXISTS idx_att_rec_dept ON attendance_records(department);
    CREATE INDEX IF NOT EXISTS idx_frs_logs_created ON face_recognition_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_frs_logs_sess ON face_recognition_logs(session_id);
    CREATE INDEX IF NOT EXISTS idx_cln_rev_patient ON patient_clinical_reviews(patient_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_cln_att_review ON patient_clinical_attachments(review_id);
    CREATE INDEX IF NOT EXISTS idx_frs_dev_punch_time ON frs_device_punch_logs(created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_frs_dev_ext_evt ON frs_device_punch_logs(device_id, external_event_id) WHERE external_event_id IS NOT NULL AND external_event_id != '';
  `);

  // Safe column migrations for existing databases
  const sessCols = db.prepare('PRAGMA table_info(attendance_sessions)').all().map((c) => c.name);
  if (!sessCols.includes('session_type')) {
    db.exec(`ALTER TABLE attendance_sessions ADD COLUMN session_type TEXT NOT NULL DEFAULT 'CHECK_IN';`);
  }
  const attCols = db.prepare('PRAGMA table_info(attendance_records)').all().map((c) => c.name);
  if (!attCols.includes('attendance_state')) {
    db.exec(`ALTER TABLE attendance_records ADD COLUMN attendance_state TEXT NOT NULL DEFAULT 'CHECKED_IN';`);
    db.exec(`UPDATE attendance_records SET attendance_state = 'CHECKED_OUT' WHERE check_out IS NOT NULL;`);
  }

  seedInitialConfig();
}

function seedInitialConfig() {
  const now = new Date().toISOString();

  const shiftCount = db.prepare('SELECT COUNT(*) AS cnt FROM shift_configurations').get().cnt;
  if (shiftCount === 0) {
    const insertShift = db.prepare(`
      INSERT INTO shift_configurations (
        shift_id, code, name, start_time, end_time, crosses_midnight,
        grace_minutes, early_departure_grace_minutes, half_day_hours,
        full_day_hours, overtime_threshold_minutes, color, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    const defaultShifts = [
      ['SHIFT-MORN', 'Morning', 'Morning Shift (07:00 AM – 02:00 PM)', '07:00', '14:00', 0, 15, 10, 3.5, 6.5, 30, '#f59e0b'],
      ['SHIFT-AFT', 'Afternoon', 'Afternoon Shift (01:00 PM – 08:00 PM)', '13:00', '20:00', 0, 15, 10, 3.5, 6.5, 30, '#0ea5e9'],
      ['SHIFT-EVE', 'Evening', 'Evening Shift (01:00 PM – 08:00 PM)', '13:00', '20:00', 0, 15, 10, 3.5, 6.5, 30, '#6366f1'],
      ['SHIFT-NIGHT', 'Night', 'Night Shift (07:00 PM – 08:00 AM)', '19:00', '08:00', 1, 20, 15, 6.0, 12.0, 30, '#8b5cf6'],
      ['SHIFT-GEN', 'General', 'General Shift (09:00 AM – 05:30 PM)', '09:00', '17:30', 0, 15, 10, 4.0, 8.0, 30, '#10b981'],
      ['SHIFT-ICU12', 'ICU-12', 'ICU 12-Hour Shift (08:00 AM – 08:00 PM)', '08:00', '20:00', 0, 10, 10, 6.0, 11.5, 30, '#e11d48'],
    ];
    for (const s of defaultShifts) {
      insertShift.run(...s, now, now);
    }
  }

  // Evening and night used to share nearly the same grey.
  db.exec("UPDATE shift_configurations SET color = '#6366f1' WHERE shift_id = 'SHIFT-EVE' AND color = '#4E686B'; UPDATE shift_configurations SET color = '#8b5cf6' WHERE shift_id = 'SHIFT-NIGHT' AND color = '#2E4E55'");

  const camCount = db.prepare('SELECT COUNT(*) AS cnt FROM camera_devices').get().cnt;
  if (camCount === 0) {
    const insertCam = db.prepare(`
      INSERT INTO camera_devices (
        camera_id, name, device_label, browser_device_id, camera_type, source_type,
        location, attendance_allowed, attendance_enabled, direction_mode, allowed_modes,
        status, last_seen_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const defaultCams = [
      ['LAPTOP-CAM-01', 'Laptop Built-in Webcam (Reception Check)', 'Integrated Webcam', '', 'Built-in Webcam', 'webcam', 'Reception / Admin Laptop', 1, 1, 'CHECK_IN', 'INDIVIDUAL,GROUP', 'Ready', now, now],
      ['USB-WEBCAM-01', 'External USB HD Webcam (Desk Terminal)', 'External USB Camera', '', 'External USB Webcam', 'usb', 'Main Reception Desk', 1, 1, 'CHECK_IN', 'INDIVIDUAL,GROUP', 'Standby', now, now],
      ['KIOSK-REC-01', 'Reception Fixed Biometric Terminal', 'Fixed Kiosk Camera', '', 'Reception Kiosk', 'kiosk', 'Main Reception Lobby · Counter 1', 1, 1, 'CHECK_IN', 'INDIVIDUAL,GROUP', 'Online', now, now],
      ['CAM-SEC-01', 'Main Security Gate Terminal', 'Security Gate Camera', '', 'IP/CCTV', 'cctv', 'Hospital Main Entrance Gate', 1, 1, 'IN', 'INDIVIDUAL', 'Online', now, now],
      ['CAM-STAFF-01', 'Staff Entry Corridor Terminal', 'Staff Corridor Camera', '', 'IP/CCTV', 'cctv', 'Rear Staff Entrance', 1, 1, 'CHECK_IN', 'INDIVIDUAL,GROUP', 'Online', now, now],
    ];
    for (const c of defaultCams) {
      insertCam.run(...c);
    }
  }

  const defaultSettings = {
    recognitionThreshold: 76, // minimum confidence % (0-100) for automatic match
    uncertainMargin: 10, // [threshold - 10, threshold) triggers manual review
    duplicateCooldownSeconds: 120,
    minCheckoutMinutes: 30, // minimum minutes after check-in before auto check-out without confirmation
    requireCheckoutConfirmation: true,
    requireLiveness: true,
    livenessMode: 'balanced', // 'strict_active' | 'balanced' | 'passive_only'
    frameIntervalMs: 800,
    maxFacesPerFrame: 10,
    biometricRetentionDays: 365,
    autoClockOutHoursAfterShift: 4,
    storeVideoSnapshots: false, // no continuous video recording by default
    allowManualFallback: true,
    frsOperationMode: 'MOBILE_TEST_DEVICE', // 'MOBILE_TEST_DEVICE' | 'PRODUCTION_HARDWARE'
  };

  const upsertSetting = db.prepare(`
    INSERT OR IGNORE INTO frs_settings (key, value, updated_at) VALUES (?, ?, ?)
  `);
  for (const [k, v] of Object.entries(defaultSettings)) {
    upsertSetting.run(k, JSON.stringify(v), now);
  }

  const clinicalCount = db.prepare('SELECT COUNT(*) AS cnt FROM patient_clinical_reviews').get().cnt;
  if (clinicalCount === 0) {
    const insRev = db.prepare(`
      INSERT INTO patient_clinical_reviews (
        id, patient_id, patient_name, admission_id, entry_type, title, visit_date,
        ward_bed, vitals_json, medications_json, notes_text, author_id, author_name,
        author_role, for_patient_review, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insRev.run(
      'CLN-REV-SEED-001',
      'PT-1024',
      'Rajesh Varma',
      'IPD-1024',
      'PRESCRIPTION_DOSES',
      'Morning Physician Prescription & Antibiotic Dose Schedule',
      now,
      'Ward B – Bed 04',
      JSON.stringify({ bp: '128/84', pulse: '78', spo2: '97%', temp: '98.6°F' }),
      JSON.stringify([
        { medicineName: 'Inj. Ceftriaxone 1g', dose: '1 Vial IV', frequency: 'BD (10 AM / 10 PM)', duration: '5 Days', instructions: 'Slow IV over 15 mins' },
        { medicineName: 'Nebulization Duolin', dose: '1 Respule', frequency: 'TDS (8 AM / 2 PM / 8 PM)', duration: '3 Days', instructions: 'Follow with chest physiotherapy' },
      ]),
      'Dual antibiotic and nebulization chart uploaded for patient & ward nursing review. Monitor SpO2 pre- and post-nebulization.',
      'KD-DOC-001',
      'Dr. Ravi Shankar',
      'Doctor',
      1,
      now,
      now
    );
    insRev.run(
      'CLN-REV-SEED-002',
      'PT-1024',
      'Rajesh Varma',
      'IPD-1024',
      'VISIT_NOTE',
      'Ward B Morning Nursing Visit & Vitals Observation',
      now,
      'Ward B – Bed 04',
      JSON.stringify({ bp: '126/82', pulse: '76', spo2: '97%', temp: '98.4°F' }),
      JSON.stringify([
        { medicineName: 'Inj. Ceftriaxone 1g', dose: '1 Vial IV', frequency: 'Morning Dose Given', duration: 'Administered 10:05 AM', instructions: 'IV cannula patent, no phlebitis' },
      ]),
      'Visited bedside at 10:05 AM. Patient comfortable, tolerating oral liquids well, morning IV antibiotic dose administered without reaction.',
      'KD-NUR-001',
      'Mrs. Lakshmi Devi',
      'Nurse',
      1,
      now,
      now
    );
    insRev.run(
      'CLN-REV-SEED-003',
      'KD-PAT-2026-1001',
      'Venkata Ramanamurthy',
      'KD-IPD-2026-2001',
      'VISIT_NOTE',
      'ICU Consultant Cardiology Round Note',
      now,
      'ICU – ICU-B01',
      JSON.stringify({ bp: '132/80', pulse: '74', spo2: '98%', temp: '98.4°F' }),
      JSON.stringify([
        { medicineName: 'Tab. Telmisartan 40mg', dose: '1 Tab PO', frequency: 'OD Morning', duration: 'Ongoing', instructions: 'After breakfast' },
      ]),
      'Hemodynamically stable in ICU-B01. Continue antihypertensive and diabetic regimen; repeat Troponin-I at 6 PM.',
      'KD-DOC-001',
      'Dr. Ravi Shankar',
      'Doctor',
      1,
      now,
      now
    );
  }

  const frsDevCount = db.prepare('SELECT COUNT(*) AS cnt FROM frs_hardware_devices').get().cnt;
  if (frsDevCount === 0) {
    const insDev = db.prepare(`
      INSERT INTO frs_hardware_devices (
        device_id, device_name, vendor, location, ip_address, serial_number,
        sync_mode, direction_mode, api_key, status, last_sync_at, total_punches_synced,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insDev.run(
      'FRS-DEV-REC-01',
      'Reception Fixed FRS Terminal (ZKTeco SpeedFace-V5L)',
      'ZKTeco / eSSL',
      'Main Reception Lobby · Entrance Counter 1',
      '192.168.10.51',
      'ZKSF-KDH-2026-001',
      'WEBHOOK_PUSH',
      'BOTH',
      'kdc-frs-rec-01-key',
      'Online',
      now,
      0,
      now,
      now
    );
    insDev.run(
      'FRS-DEV-STAFF-02',
      'Clinical Staff Gate FRS Terminal (Hikvision MinMoe)',
      'Hikvision DS-K1T671',
      'Ground Floor Staff & Doctor Entrance Corridor',
      '192.168.10.52',
      'HIKM-KDH-2026-002',
      'WEBHOOK_PUSH',
      'BOTH',
      'kdc-frs-staff-02-key',
      'Online',
      now,
      0,
      now,
      now
    );
    insDev.run(
      'FRS-DEV-ICU-03',
      'ICU & OT Sterile Zone FRS Terminal',
      'Dahua ASI7213X',
      '2nd Floor ICU & Operation Theatre Entry',
      '192.168.10.53',
      'DHF-KDH-2026-003',
      'POLL_API',
      'BOTH',
      'kdc-frs-icu-03-key',
      'Standby',
      now,
      0,
      now,
      now
    );
  }

  const insMobileTest = db.prepare(`
    INSERT OR IGNORE INTO frs_hardware_devices (
      device_id, device_name, vendor, location, ip_address, serial_number,
      sync_mode, direction_mode, api_key, status, last_sync_at, total_punches_synced,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insMobileTest.run(
    'FRS-DEV-MOBILE-TEST',
    'Mobile Phone Biometric Test Device (All Employees)',
    'Mobile Browser WebRTC / Camera',
    'Reception / Mobile Testing Handset',
    'Wi-Fi LAN (HTTPS :5443)',
    'MOB-TEST-2026',
    'MOBILE_TEST_TERMINAL',
    'BOTH',
    process.env.KDC_MOBILE_KEY || 'kdc-mobile-test-key',
    'Online',
    now,
    0,
    now,
    now
  );
}

export function getSettings() {
  const rows = db.prepare('SELECT key, value FROM frs_settings').all();
  const result = {};
  for (const row of rows) {
    try {
      result[row.key] = JSON.parse(row.value);
    } catch {
      result[row.key] = row.value;
    }
  }
  return result;
}

export function updateSettings(patch, actor = 'Admin', actorRole = 'Super Administrator') {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO frs_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  for (const [k, v] of Object.entries(patch)) {
    stmt.run(k, JSON.stringify(v), now);
  }
  recordAudit(actor, actorRole, 'FRS_SETTINGS_UPDATED', 'frs_settings', 'global', patch);
  return getSettings();
}

/** The address a request came from, so audit rows can say so without every caller passing it. */
export const requestContext = new AsyncLocalStorage();

// Each row's fingerprint covers the row before it, so editing or removing one breaks every later one.
const fingerprint = (row, before) => crypto.createHash('sha256').update(JSON.stringify([before || '', row.audit_id, row.actor, row.actor_role, row.action, row.target_type, row.target_id, row.details, row.created_at, row.ip || ''])).digest('hex');
export function recordAudit(actor, actorRole, action, targetType, targetId, detailsObj) {
  const row = {
    audit_id: `AUD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`, actor: actor || 'System', actor_role: actorRole || 'System', action, target_type: targetType, target_id: targetId || '',
    details: typeof detailsObj === 'string' ? detailsObj : JSON.stringify(detailsObj || {}), created_at: new Date().toISOString(), ip: requestContext.getStore()?.ip || '',
  };
  const last = db.prepare('SELECT hash FROM frs_audit_logs ORDER BY rowid DESC LIMIT 1').get();
  db.prepare('INSERT INTO frs_audit_logs (audit_id, actor, actor_role, action, target_type, target_id, details, created_at, ip, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(...Object.values(row), fingerprint(row, last?.hash));
}

/** Counts for the audit page, and whether every fingerprint still matches. */
export function auditSummary(startOfDay) {
  const rows = db.prepare('SELECT * FROM frs_audit_logs ORDER BY rowid').all();
  let before = '';
  const broken = rows.find((r) => { const ok = r.hash === fingerprint(r, before); before = r.hash; return !ok; });
  return { total: rows.length, today: rows.filter((r) => r.created_at >= startOfDay).length, refused: rows.filter((r) => /FAILED|REFUSED/.test(r.action)).length, intact: !broken, brokenAt: broken?.audit_id || null };
}

initDatabase();

// Older databases get the address and fingerprint columns, then one pass to fill the fingerprints.
for (const column of ['ip', 'hash']) {
  if (!db.prepare('PRAGMA table_info(frs_audit_logs)').all().some((c) => c.name === column)) db.exec(`ALTER TABLE frs_audit_logs ADD COLUMN ${column} TEXT`);
}
{
  let before = '';
  const save = db.prepare('UPDATE frs_audit_logs SET hash = ? WHERE audit_id = ?');
  if (db.prepare('SELECT 1 FROM frs_audit_logs WHERE hash IS NULL LIMIT 1').get() && !db.prepare('SELECT 1 FROM frs_audit_logs WHERE hash IS NOT NULL LIMIT 1').get()) {
    withTransaction(() => { for (const row of db.prepare('SELECT * FROM frs_audit_logs ORDER BY rowid').all()) { before = fingerprint(row, before); save.run(before, row.audit_id); } });
  }
}

