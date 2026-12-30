import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Laptop,
  MonitorDot,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Sliders,
  Usb,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import LiveCameraStage from '../components/face/LiveCameraStage';
import { listVideoInputDevices } from '../services/cameraService';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { useAuth } from '../context/AuthContext';

export default function CameraManagement() {
  const { user, hasPermission } = useAuth();
  const canEditSettings =
    hasPermission('settings') ||
    hasPermission('monitor') ||
    hasPermission('camera_management');

  const testVideoRef = useRef(null);
  const [devices, setDevices] = useState([]);
  const [detectedWebcams, setDetectedWebcams] = useState([]);
  const [settings, setSettings] = useState({
    recognitionThreshold: 76,
    uncertainMargin: 10,
    duplicateCooldownSeconds: 120,
    minCheckoutMinutes: 30,
    requireCheckoutConfirmation: true,
    requireLiveness: true,
    livenessMode: 'balanced',
    frameIntervalMs: 800,
    maxFacesPerFrame: 10,
    biometricRetentionDays: 365,
    storeVideoSnapshots: false,
  });
  const [savingId, setSavingId] = useState('');
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadAll = async () => {
    try {
      const [cams, cfg, webcams] = await Promise.all([
        faceAttendanceApi.cameras(),
        faceAttendanceApi.getSettings(),
        listVideoInputDevices(),
      ]);
      setDevices(Array.isArray(cams) ? cams : []);
      if (cfg) setSettings((prev) => ({ ...prev, ...cfg }));
      setDetectedWebcams(webcams);
    } catch (e) {
      toast.error(e.message || 'Could not load camera registry from FRS server.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const activeCount = useMemo(
    () => devices.filter((d) => d.attendance_enabled).length,
    [devices]
  );

  const updateLocalDevice = (cameraId, patch) => {
    setDevices((curr) =>
      curr.map((d) =>
        (d.camera_id || d.id) === cameraId ? { ...d, ...patch } : d
      )
    );
  };

  const handleSaveDevice = async (cam) => {
    const id = cam.camera_id || cam.id;
    setSavingId(id);
    try {
      const res = await faceAttendanceApi.saveCamera({
        ...cam,
        camera_id: id,
        direction_mode: cam.direction_mode || cam.direction || 'AUTO',
      });
      toast.success(res.message || `${cam.name} saved to SQLite.`);
      await loadAll();
    } catch (e) {
      toast.error(e.message || 'Failed to save camera device.');
    } finally {
      setSavingId('');
    }
  };

  const handleBindWebcamToTerminal = async (webcam, targetCameraId) => {
    const existing = devices.find((d) => (d.camera_id || d.id) === targetCameraId);
    const payload = {
      ...(existing || {}),
      camera_id: targetCameraId,
      name: existing?.name || webcam.label,
      device_label: webcam.label,
      browser_device_id: webcam.deviceId,
      camera_type: webcam.cameraType,
      source_type: webcam.isExternalUsb ? 'usb' : 'webcam',
      location: existing?.location || 'Hospital Reception Desk',
      attendance_allowed: true,
      attendance_enabled: true,
      direction_mode: existing?.direction_mode || 'AUTO',
      status: 'Online',
    };
    await handleSaveDevice(payload);
  };

  const handleSavePolicies = async () => {
    setSavingPolicy(true);
    try {
      const res = await faceAttendanceApi.updateSettings(settings);
      setSettings(res.settings || settings);
      toast.success('FRS Recognition & Anti-Spoofing settings saved.');
    } catch (e) {
      toast.error(e.message || 'Failed to save settings.');
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb
        pageTitle="Camera Access & FRS Terminal Management"
        breadcrumbs={[
          { label: 'Attendance & FRS', path: '/attendance/face' },
          { label: 'Camera Management' },
        ]}
      />

      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">
            Detected Laptop / USB Cams
          </p>
          <p className="mt-2 text-2xl font-bold text-accent-ink">{detectedWebcams.length}</p>
          <p className="mt-1 text-[11px] text-ink-2">Via navigator.mediaDevices</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">
            Registered Attendance Nodes
          </p>
          <p className="mt-2 text-2xl font-bold text-ink">{devices.length}</p>
          <p className="mt-1 text-[11px] text-ink-2">{activeCount} enabled for punches</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">
            Match Threshold
          </p>
          <p className="mt-2 text-2xl font-bold text-ok-ink">
            {settings.recognitionThreshold}%
          </p>
          <p className="mt-1 text-[11px] text-ink-2">
            Uncertain band: {settings.recognitionThreshold - settings.uncertainMargin}%–{settings.recognitionThreshold}%
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">
            Anti-Spoofing Liveness
          </p>
          <div className="mt-2 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent-ink" />
            <span className="text-sm font-bold text-ink">
              {settings.requireLiveness
                ? settings.livenessMode === 'strict_active'
                  ? 'Strict Blink/Turn'
                  : 'Balanced Live Check'
                : 'Disabled'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-ink-2">
            No continuous video stored
          </p>
        </div>
      </div>

      {/* Live Laptop / USB Webcam Diagnostic & Permission Tester */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-well p-2 text-accent-ink">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Laptop Built-in & External USB Camera Test
                </h2>
                <p className="text-xs text-ink-2">
                  Grant browser permission, switch cameras, and verify live preview
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Scan Hardware
            </button>
          </div>

          <LiveCameraStage
            videoRef={testVideoRef}
            onStreamReady={async () => {
              const updated = await listVideoInputDevices();
              setDetectedWebcams(updated);
              toast.success('Laptop camera connected and streaming live.');
            }}
          />

          {/* Detected Browser Webcams List */}
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-2">
              Connected Video Input Hardware ({detectedWebcams.length})
            </h3>
            {detectedWebcams.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line p-3 text-xs text-ink-2">
                Start the camera above to unlock full hardware device labels and bind them to FRS terminals.
              </p>
            ) : (
              <div className="space-y-2">
                {detectedWebcams.map((cam, idx) => (
                  <div
                    key={cam.deviceId || idx}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-well p-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {cam.isExternalUsb ? (
                        <Usb className="h-4 w-4 text-info-ink shrink-0" />
                      ) : (
                        <Laptop className="h-4 w-4 text-accent-ink shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink truncate">{cam.label}</p>
                        <p className="text-[10px] font-mono text-ink-2">
                          Type: {cam.cameraType}
                        </p>
                      </div>
                    </div>
                    {canEditSettings && (
                      <button
                        type="button"
                        onClick={() =>
                          handleBindWebcamToTerminal(
                            cam,
                            cam.isExternalUsb ? 'USB-WEBCAM-01' : 'LAPTOP-CAM-01'
                          )
                        }
                        className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-bold text-on-accent hover:bg-accent"
                      >
                        Assign as {cam.isExternalUsb ? 'USB-WEBCAM-01' : 'LAPTOP-CAM-01'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FRS AI Threshold & Anti-Spoofing Configuration */}
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-well p-2 text-accent-ink">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">
                  FRS Recognition & Security Rules
                </h2>
                <p className="text-xs text-ink-2">
                  Configured for {user?.name || 'Administrator'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSavePolicies}
              disabled={savingPolicy || !canEditSettings}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-on-accent hover:bg-accent disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 text-accent-ink" />
              {savingPolicy ? 'Saving...' : 'Save Rules'}
            </button>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between font-semibold text-ink mb-1">
                <span>Face Recognition Confidence Threshold</span>
                <span className="font-mono text-accent-ink">{settings.recognitionThreshold}%</span>
              </div>
              <input
                type="range"
                min={65}
                max={92}
                value={settings.recognitionThreshold}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, recognitionThreshold: Number(e.target.value) }))
                }
                className="w-full accent-[#14313A]"
              />
              <p className="text-[11px] text-ink-2">
                Higher threshold reduces false matches; scores within {settings.uncertainMargin}% below trigger Manual Verification.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="font-semibold text-ink">Frame Processing Interval (ms)</span>
                <select
                  value={settings.frameIntervalMs}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, frameIntervalMs: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
                >
                  <option value={500}>500 ms (Fast Kiosk)</option>
                  <option value={800}>800 ms (Recommended Laptop)</option>
                  <option value={1200}>1200 ms (Battery Saver)</option>
                  <option value={2000}>2000 ms (Low CPU Mode)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold text-ink">Duplicate Punch Cooldown (sec)</span>
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={settings.duplicateCooldownSeconds}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      duplicateCooldownSeconds: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-ink">Min Minutes Before Auto Check-Out</span>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={settings.minCheckoutMinutes}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, minCheckoutMinutes: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-ink">Anti-Spoof Liveness Mode</span>
                <select
                  value={settings.livenessMode}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, livenessMode: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
                >
                  <option value="balanced">Balanced (Motion + Anti-Photo Glare)</option>
                  <option value="strict_active">Strict (Require Blink / Head Turn)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold text-ink">Max Faces Per Frame (Group)</span>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={settings.maxFacesPerFrame}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, maxFacesPerFrame: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-ink">Biometric Retention (Days)</span>
                <input
                  type="number"
                  min={30}
                  max={1825}
                  value={settings.biometricRetentionDays}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      biometricRetentionDays: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
                />
              </label>
            </div>

            <div className="space-y-2 rounded-xl border border-line bg-well p-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.requireLiveness)}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, requireLiveness: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#14313A]"
                />
                <span className="font-semibold text-ink">
                  Enforce Anti-Spoofing Liveness Verification (Block static photos/screens)
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.requireCheckoutConfirmation)}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      requireCheckoutConfirmation: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#14313A]"
                />
                <span className="font-semibold text-ink">
                  Require Explicit Confirmation Before Check-Out in Auto Mode
                </span>
              </label>
            </div>
          </div>
        </section>
      </div>

      {/* Security Policy Callout */}
      <div className="rounded-2xl border border-line bg-well p-4 text-xs leading-relaxed text-accent-ink">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-4 w-4 text-accent-ink" />
          Hospital Biometric Security & Privacy Policy
        </div>
        <p className="mt-1 text-[11px] text-accent-ink">
          Only approved reception webcams, USB kiosks, and staff gate checkpoints are authorized for biometric recognition. Patient bedside and ICU ward cameras remain excluded. No continuous video recording is stored by default; 128-D templates are AES-256-GCM encrypted in SQLite.
        </p>
      </div>

      {/* Configured Camera Terminals */}
      <div className="space-y-3">
        {devices.map((cam) => {
          const id = cam.camera_id || cam.id;
          return (
            <div
              key={id}
              className="rounded-2xl border border-line bg-surface p-5 shadow-sm hover:border-accent transition-all"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-well p-2.5 text-accent-ink">
                    {cam.camera_type?.includes('USB') ? (
                      <Usb className="h-5 w-5" />
                    ) : cam.source_type === 'cctv' ? (
                      <Video className="h-5 w-5" />
                    ) : (
                      <MonitorDot className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-ink">{cam.name}</h3>
                      <span className="rounded-md bg-well px-2 py-0.5 font-mono text-[10px] font-bold text-accent-ink">
                        {id}
                      </span>
                      <span className="rounded-md bg-well-2 px-2 py-0.5 text-[10px] font-semibold text-ink-2">
                        {cam.camera_type}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-2">
                      Location: {cam.location} {cam.device_label ? `· Hardware: ${cam.device_label}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                    cam.attendance_enabled
                      ? 'bg-ok-soft text-ok-ink border border-ok/35'
                      : 'bg-well-2 text-ink-2'
                  }`}
                >
                  {cam.attendance_enabled ? 'ACTIVE FOR ATTENDANCE' : 'DISABLED'}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-3.5 sm:grid-cols-3 items-center">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(cam.attendance_enabled)}
                    disabled={!canEditSettings}
                    onChange={(e) =>
                      updateLocalDevice(id, { attendance_enabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#14313A]"
                  />
                  Enable FRS Attendance
                </label>

                <label className="text-xs font-semibold text-accent-ink">
                  Attendance Direction Mode
                  <select
                    value={cam.direction_mode || cam.direction || 'AUTO'}
                    disabled={!cam.attendance_enabled || !canEditSettings}
                    onChange={(e) =>
                      updateLocalDevice(id, {
                        direction_mode: e.target.value,
                        direction: e.target.value,
                      })
                    }
                    className="mt-1 block w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
                  >
                    <option value="AUTO">AUTO (Smart Check-In / Check-Out)</option>
                    <option value="IN">IN Only (Entry Terminal)</option>
                    <option value="OUT">OUT Only (Exit Terminal)</option>
                    <option value="DISABLED">Disabled</option>
                  </select>
                </label>

                <div className="flex items-center justify-end gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ok-ink">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {cam.status || 'Online'}
                  </span>
                  {canEditSettings && (
                    <button
                      type="button"
                      disabled={savingId === id}
                      onClick={() => handleSaveDevice(cam)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent hover:bg-accent disabled:opacity-50"
                    >
                      <Settings2 className="h-3.5 w-3.5 text-accent-ink" />
                      {savingId === id ? 'Saving...' : 'Save Config'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
