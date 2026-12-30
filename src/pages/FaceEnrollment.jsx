import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Fingerprint,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserRound,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import LiveCameraStage from '../components/face/LiveCameraStage';
import { getAllEmployees } from '../services/employeeService';
import { analyzeVideoFrame, initFaceAiModels } from '../services/faceAiEngine';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { useAuth } from '../context/AuthContext';

const ANGLE_PROMPTS = [
  'Sample 1: Look straight at camera (Frontal)',
  'Sample 2: Turn slightly left (~10°)',
  'Sample 3: Turn slightly right (~10°)',
  'Sample 4: Natural expression / slight nod',
  'Sample 5: Final frontal verification',
];

export default function FaceEnrollment() {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const canManageBiometrics =
    hasPermission('workforce') || hasPermission('face_enrollment') || hasPermission('settings');

  const videoRef = useRef(null);
  const trackStateRef = useRef(new Map());
  const livenessTrackerRef = useRef(new Map());
  const nextTrackRef = useRef(1);

  const [employeesList, setEmployeesList] = useState([]);
  const [activeTab, setActiveTab] = useState('enroll'); // enroll | directory
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [employeeId, setEmployeeId] = useState('');

  const [registeredList, setRegisteredList] = useState([]);
  const [samples, setSamples] = useState([]); // { preview, descriptor, angleLabel, qualityScore }
  const [consent, setConsent] = useState(true);
  const [allowUpdateWorkflow, setAllowUpdateWorkflow] = useState(false);

  const [cameraLive, setCameraLive] = useState(false);
  const [modelsStatus, setModelsStatus] = useState('loading'); // loading | ready | error
  const [modelProgressText, setModelProgressText] = useState('Loading AI Face Models...');
  const [liveDetections, setLiveDetections] = useState([]);
  const [capturing, setCapturing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const staff = getAllEmployees();
    setEmployeesList(staff);
    if (staff.length > 0 && !employeeId) {
      setEmployeeId(staff[0].id);
    }
    try {
      const regs = await faceAttendanceApi.getRegistrations();
      setRegisteredList(Array.isArray(regs) ? regs : []);
    } catch (e) {
      toast.error(e.message || 'Could not load registered faces from FRS server.');
    }
  }, [employeeId]);

  useEffect(() => {
    loadData();
    initFaceAiModels((msg) => setModelProgressText(msg))
      .then(() => setModelsStatus('ready'))
      .catch((e) => {
        setModelsStatus('error');
        setModelProgressText(e.message);
      });
  }, [loadData]);

  const categories = useMemo(
    () => ['All', ...new Set(employeesList.map((e) => e.category || e.department).filter(Boolean))],
    [employeesList]
  );

  const filteredEmployees = useMemo(() => {
    return employeesList
      .filter((item) => {
        const cat = item.category || item.department;
        const matchesCat = categoryFilter === 'All' || cat === categoryFilter;
        const matchesQuery = `${item.id} ${item.name} ${item.department} ${item.designation}`
          .toLowerCase()
          .includes(query.toLowerCase());
        return matchesCat && matchesQuery;
      })
      .slice(0, 60);
  }, [employeesList, categoryFilter, query]);

  const selectedEmployee = useMemo(
    () => employeesList.find((item) => item.id === employeeId) || null,
    [employeesList, employeeId]
  );

  const existingRegistration = useMemo(
    () => registeredList.find((r) => r.employee_id === employeeId) || null,
    [registeredList, employeeId]
  );

  // Live detection loop while camera is running for visual alignment & quality meter
  useEffect(() => {
    if (!cameraLive || modelsStatus !== 'ready' || activeTab !== 'enroll') {
      setLiveDetections([]);
      return;
    }
    let cancelled = false;
    const timer = setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const dets = await analyzeVideoFrame(videoRef.current, {
          detector: 'tiny',
          scoreThreshold: 0.48,
          trackState: trackStateRef.current,
          livenessTracker: livenessTrackerRef.current,
          nextTrackCounterRef: nextTrackRef,
        });
        if (!cancelled) {
          setLiveDetections(
            dets.map((d) => ({
              ...d,
              outcome: dets.length === 1 && d.quality.score >= 55 ? 'MATCH' : 'UNCERTAIN_MANUAL_REVIEW',
              label:
                dets.length > 1
                  ? 'Multiple faces — Keep 1 person'
                  : `${d.geometry.angleLabel} · Quality ${Math.round(d.quality.score)}%`,
            }))
          );
        }
      } catch {
        // ignore transient frame errors
      }
    }, 500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cameraLive, modelsStatus, activeTab]);

  // Reset samples when switching employee
  const handleSelectEmployee = (id) => {
    setEmployeeId(id);
    setSamples([]);
    setAllowUpdateWorkflow(false);
  };

  // Capture a genuine webcam frame, validate single clear face, and extract 128-D descriptor
  const handleCaptureSample = async () => {
    if (!cameraLive || !videoRef.current) {
      return toast.error('Start the laptop camera before capturing face samples.');
    }
    if (modelsStatus !== 'ready') {
      return toast.error('AI face recognition models are still loading.');
    }
    if (samples.length >= 5) {
      return toast.error('Maximum of 5 samples per employee reached.');
    }
    if (existingRegistration && !allowUpdateWorkflow) {
      return toast.error('Duplicate protection: Click "Authorize Update / Re-Enroll" first.');
    }

    setCapturing(true);
    try {
      const dets = await analyzeVideoFrame(videoRef.current, {
        detector: 'ssd', // high accuracy SSD MobileNet for enrollment
        scoreThreshold: 0.55,
        trackState: trackStateRef.current,
        livenessTracker: livenessTrackerRef.current,
        nextTrackCounterRef: nextTrackRef,
      });

      if (dets.length === 0) {
        toast.error('No clear face detected in frame. Center your face with good lighting.');
        return;
      }
      if (dets.length > 1) {
        toast.error('Multiple faces detected! Ensure only the enrolling employee is in front of the camera.');
        return;
      }

      const face = dets[0];
      if (face.quality.score < 50) {
        toast.error(`Image quality too low (${face.quality.score}%): ${face.quality.reason}`);
        return;
      }

      // Create cropped portrait thumbnail for confirmation strip (no raw embedding displayed)
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      const pad = Math.round(face.box.width * 0.25);
      const sx = Math.max(0, face.box.x - pad);
      const sy = Math.max(0, face.box.y - pad);
      const sw = Math.min(video.videoWidth - sx, face.box.width + pad * 2);
      const sh = Math.min(video.videoHeight - sy, face.box.height + pad * 2);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, 240, 240);
      const previewDataUrl = canvas.toDataURL('image/jpeg', 0.88);

      setSamples((prev) => [
        ...prev,
        {
          preview: previewDataUrl,
          descriptor: face.descriptor,
          angleLabel: face.geometry.angleLabel,
          qualityScore: face.quality.score,
        },
      ]);
      toast.success(
        `Sample #${samples.length + 1} captured (${face.geometry.angleLabel} · Quality ${face.quality.score}%)`
      );
    } catch (e) {
      toast.error(e.message || 'Failed to analyze facial frame.');
    } finally {
      setCapturing(false);
    }
  };

  const handleSubmitEnrollment = async () => {
    if (!selectedEmployee) return toast.error('Select an employee first.');
    if (samples.length < 3) {
      return toast.error('Capture at least 3 facial samples across angles for reliable recognition.');
    }
    if (!consent) {
      return toast.error('Employee biometric consent must be confirmed.');
    }

    setSaving(true);
    try {
      const res = await faceAttendanceApi.enrollEmployeeFace({
        employeeId: selectedEmployee.id,
        employeeName: selectedEmployee.name,
        department: selectedEmployee.department,
        designation: selectedEmployee.designation,
        category: selectedEmployee.category || selectedEmployee.department,
        shiftId: selectedEmployee.shift || 'Morning',
        employeePhotoUrl: selectedEmployee.photo || samples[0]?.preview || '',
        consent,
        allowUpdate: allowUpdateWorkflow,
        samples: samples.map((s) => ({
          descriptor: s.descriptor,
          angleLabel: s.angleLabel,
          qualityScore: s.qualityScore,
        })),
      });
      toast.success(res.message || `Biometrics saved for ${selectedEmployee.name}!`, {
        duration: 4500,
      });
      setSamples([]);
      setAllowUpdateWorkflow(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Enrollment failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (reg) => {
    const nextStatus = reg.registration_status === 'Active' ? 'Deactivated' : 'Active';
    try {
      await faceAttendanceApi.updateRegistrationStatus(reg.employee_id, nextStatus);
      toast.success(`${reg.employee_name} biometric profile set to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not update status.');
    }
  };

  const handleDeleteBiometrics = async (reg) => {
    if (
      !window.confirm(
        `Permanently delete encrypted biometric embeddings for ${reg.employee_name} (${reg.employee_id}) per retention policy?`
      )
    ) {
      return;
    }
    try {
      await faceAttendanceApi.deleteEnrollment(reg.employee_id);
      toast.success(`Deleted biometric template for ${reg.employee_name}.`);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    }
  };

  const startReEnroll = (reg) => {
    setEmployeeId(reg.employee_id);
    setAllowUpdateWorkflow(true);
    setSamples([]);
    setActiveTab('enroll');
    toast(`Authorized Re-Enrollment mode active for ${reg.employee_name}.`);
  };

  const primaryLiveDet = liveDetections[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageBreadcrumb
          pageTitle="Employee Face Registration & Enrollment"
          breadcrumbs={[
            { label: 'Workforce', path: '/employees' },
            { label: 'Face Registration' },
          ]}
        />
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
              modelsStatus === 'ready'
                ? 'bg-ok-soft text-ok-ink border-ok/35'
                : modelsStatus === 'error'
                ? 'bg-crit-soft text-crit-ink border-crit/35'
                : 'bg-info-soft text-info-ink border-info/35'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {modelsStatus === 'ready' ? 'ResNet-34 128-D AI Ready' : modelProgressText}
          </span>
          <button
            type="button"
            onClick={() => navigate('/attendance/face')}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent shadow-sm hover:bg-accent transition-all cursor-pointer"
          >
            <Camera className="h-4 w-4 text-accent-ink" />
            Launch FRS Attendance
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line">
        <button
          type="button"
          onClick={() => setActiveTab('enroll')}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'enroll'
              ? 'border-accent text-accent-ink'
              : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          <UserRound className="h-4 w-4" />
          Enroll / Update Employee Face
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'directory'
              ? 'border-accent text-accent-ink'
              : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          <Users className="h-4 w-4" />
          Enrolled Biometric Registry ({registeredList.length})
        </button>
      </div>

      {activeTab === 'enroll' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.88fr_1.12fr]">
          {/* Left Column: Employee Directory Selection */}
          <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-well p-2.5 text-accent-ink">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">1. Select Hospital Employee</h2>
                <p className="text-xs text-ink-2">
                  All clinical, nursing, diagnostic, support & security categories
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID, name, role..."
                  className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-accent"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Staff Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {filteredEmployees.map((item) => {
                const isSelected = employeeId === item.id;
                const reg = registeredList.find((r) => r.employee_id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectEmployee(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl p-2.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-well border border-line shadow-xs'
                        : 'bg-well border border-transparent hover:border-line'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={item.photo || '/images/user/user-01.jpg'}
                        alt={item.name}
                        className="h-9 w-9 rounded-full object-cover border border-line shrink-0"
                        onError={(e) => {
                          e.currentTarget.src = '/images/user/user-01.jpg';
                        }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-ink truncate">
                            {item.name}
                          </span>
                          {reg && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                reg.registration_status === 'Active'
                                  ? 'bg-ok-soft text-ok-ink'
                                  : 'bg-warn-soft text-warn-ink'
                              }`}
                            >
                              {reg.registration_status === 'Active' ? 'ENROLLED' : 'INACTIVE'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-ink-2 truncate">
                          {item.id} · {item.designation} ({item.department})
                        </p>
                      </div>
                    </div>
                    {isSelected && <BadgeCheck className="h-5 w-5 text-accent-ink shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Selected Employee Profile Card */}
            {selectedEmployee && (
              <div className="rounded-2xl border border-line bg-well p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <img
                    src={selectedEmployee.photo || '/images/user/user-01.jpg'}
                    alt={selectedEmployee.name}
                    className="h-14 w-14 rounded-2xl object-cover border-2 border-line shadow-sm shrink-0"
                    onError={(e) => {
                      e.currentTarget.src = '/images/user/user-01.jpg';
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <span className="font-mono text-[10px] font-bold uppercase text-accent-ink">
                      {selectedEmployee.id} · {selectedEmployee.category || selectedEmployee.department}
                    </span>
                    <h3 className="text-sm font-bold text-ink">{selectedEmployee.name}</h3>
                    <p className="text-xs text-accent-ink">
                      {selectedEmployee.designation} · {selectedEmployee.department}
                    </p>
                    <p className="text-[11px] text-ink-2 mt-0.5">
                      Assigned Shift: <strong>{selectedEmployee.shift || 'Morning'}</strong>
                    </p>
                  </div>
                </div>

                {existingRegistration && (
                  <div className="rounded-xl border border-warn/35 bg-warn-soft p-3 text-xs text-warn-ink space-y-2">
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5">
                        <ShieldAlert className="h-4 w-4 text-warn-ink" />
                        Existing Biometric Record Found
                      </span>
                      <span className="font-mono text-[10px]">
                        {existingRegistration.samples_count} Templates
                      </span>
                    </div>
                    <p className="text-[11px] text-warn-ink">
                      Enrolled on {existingRegistration.registered_at?.slice(0, 10)} by{' '}
                      {existingRegistration.registered_by}. Duplicate registration is locked unless authorized.
                    </p>
                    {!allowUpdateWorkflow && canManageBiometrics && (
                      <button
                        type="button"
                        onClick={() => setAllowUpdateWorkflow(true)}
                        className="rounded-lg bg-warn px-3 py-1.5 text-[11px] font-bold text-white hover:bg-warn transition-colors cursor-pointer"
                      >
                        Authorize Re-Enrollment / Update Workflow
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right Column: Live Webcam Capture & Quality Validation */}
          <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-well p-2 text-accent-ink">
                  <Fingerprint className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-ink">
                    2. Capture Multi-Angle Biometric Samples (3–5 Required)
                  </h2>
                  <p className="text-xs text-ink-2">
                    {ANGLE_PROMPTS[Math.min(samples.length, ANGLE_PROMPTS.length - 1)]}
                  </p>
                </div>
              </div>
              {primaryLiveDet && (
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                    primaryLiveDet.quality.score >= 65
                      ? 'bg-ok-soft text-ok-ink border-ok/35'
                      : 'bg-warn-soft text-warn-ink border-warn/35'
                  }`}
                >
                  Quality: {primaryLiveDet.quality.score}% · {primaryLiveDet.geometry.angleLabel}
                </span>
              )}
            </div>

            <LiveCameraStage
              videoRef={videoRef}
              overlayDetections={liveDetections}
              onStreamReady={() => setCameraLive(true)}
              onStreamStopped={() => {
                setCameraLive(false);
                setLiveDetections([]);
              }}
            />

            {/* Capture Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-well p-3">
              <div className="text-xs text-accent-ink">
                {liveDetections.length > 1 ? (
                  <span className="font-bold text-crit-ink">
                    Multiple faces detected — keep only {selectedEmployee?.name} in view.
                  </span>
                ) : primaryLiveDet ? (
                  <span>
                    Lighting: <strong>{primaryLiveDet.quality.brightness}</strong> · Sharpness:{' '}
                    <strong>{primaryLiveDet.quality.sharpness}</strong> ({primaryLiveDet.quality.reason})
                  </span>
                ) : (
                  <span>Start camera and align employee&apos;s face inside the frame.</span>
                )}
              </div>

              <button
                type="button"
                onClick={handleCaptureSample}
                disabled={
                  capturing ||
                  !cameraLive ||
                  modelsStatus !== 'ready' ||
                  samples.length >= 5 ||
                  (Boolean(existingRegistration) && !allowUpdateWorkflow)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent shadow-sm hover:bg-accent disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-accent-ink" />
                {capturing
                  ? 'Extracting 128-D Embedding...'
                  : `Capture Sample #${samples.length + 1}`}
              </button>
            </div>

            {/* Captured Samples Strip */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-ink">
                  Captured Biometric Templates ({samples.length}/5 · min 3 recommended)
                </span>
                {samples.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSamples([])}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-crit-ink hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Samples
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                {samples.length === 0 ? (
                  <div className="w-full rounded-xl border border-dashed border-line p-4 text-center text-xs text-accent-ink">
                    No samples captured yet. Start the laptop webcam and capture 3–5 facial angles.
                  </div>
                ) : (
                  samples.map((s, idx) => (
                    <div
                      key={idx}
                      className="relative h-24 w-24 overflow-hidden rounded-xl border-2 border-accent shadow-sm"
                    >
                      <img
                        src={s.preview}
                        alt={`Face sample ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-white flex justify-between">
                        <span>{s.angleLabel}</span>
                        <span>{Math.round(s.qualityScore)}%</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Biometric Consent Confirmation */}
            <label className="flex items-start gap-3 rounded-xl border border-line bg-well p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#14313A]"
              />
              <span className="text-xs leading-relaxed text-accent-ink">
                <strong className="text-ink">Explicit Biometric Consent Confirmed:</strong>{' '}
                Employee consents to AES-256-GCM encrypted facial embedding storage solely for hospital shift attendance verification. Enrolled by{' '}
                <strong>{user?.name || 'Administrator'}</strong>.
              </span>
            </label>

            <button
              type="button"
              onClick={handleSubmitEnrollment}
              disabled={
                saving ||
                samples.length < 3 ||
                !consent ||
                (Boolean(existingRegistration) && !allowUpdateWorkflow)
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-bold text-on-accent shadow-sm hover:bg-accent disabled:opacity-50 transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Encrypting & Saving to SQLite Biometric Vault...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-accent-ink" />
                  {allowUpdateWorkflow
                    ? 'Authorize & Update Biometric Registration'
                    : 'Save Biometric Registration'}
                </>
              )}
            </button>
          </section>
        </div>
      ) : (
        /* Registered Employees Biometric Directory */
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Enrolled Employee Biometric Records
              </h2>
              <p className="text-xs text-ink-2">
                Encrypted 128-D embeddings stored securely in SQLite (raw vectors never exposed via API)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('enroll')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent hover:bg-accent cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-accent-ink" />
              Enroll New Face
            </button>
          </div>

          {registeredList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-10 text-center space-y-2">
              <AlertCircle className="mx-auto h-8 w-8 text-accent-ink" />
              <p className="text-sm font-bold text-ink">No Employee Faces Enrolled Yet</p>
              <p className="text-xs text-ink-2">
                Switch to &quot;Enroll / Update Employee Face&quot;, start your laptop camera, and capture 3–5 samples to begin live FRS attendance.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {registeredList.map((reg) => (
                <div
                  key={reg.employee_id}
                  className="rounded-2xl border border-line bg-well p-4 space-y-3 hover:border-accent transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={reg.employee_photo_url || '/images/user/user-01.jpg'}
                        alt={reg.employee_name}
                        className="h-12 w-12 rounded-full object-cover border-2 border-accent shrink-0"
                        onError={(e) => {
                          e.currentTarget.src = '/images/user/user-01.jpg';
                        }}
                      />
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-ink truncate">
                          {reg.employee_name}
                        </h4>
                        <p className="font-mono text-[10px] text-ink-2">
                          {reg.employee_id} · {reg.department}
                        </p>
                        <p className="text-[11px] text-accent-ink truncate">{reg.designation}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${
                        reg.registration_status === 'Active'
                          ? 'bg-ok-soft text-ok-ink border border-ok/35'
                          : 'bg-crit-soft text-crit-ink border border-crit/35'
                      }`}
                    >
                      {reg.registration_status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-2.5 border border-line text-[11px]">
                    <div>
                      <span className="text-ink-2">Registered:</span>{' '}
                      <strong className="text-ink">{reg.registered_at?.slice(0, 10)}</strong>
                    </div>
                    <div>
                      <span className="text-ink-2">Updated:</span>{' '}
                      <strong className="text-ink">{reg.updated_at?.slice(0, 10)}</strong>
                    </div>
                    <div>
                      <span className="text-ink-2">By:</span>{' '}
                      <strong className="text-ink">{reg.registered_by}</strong>
                    </div>
                    <div>
                      <span className="text-ink-2">Quality / Samples:</span>{' '}
                      <strong className="text-accent-ink">
                        {reg.quality_score}% ({reg.samples_count})
                      </strong>
                    </div>
                  </div>

                  {canManageBiometrics && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => startReEnroll(reg)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-accent-ink hover:bg-well cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Re-Enroll
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(reg)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                            reg.registration_status === 'Active'
                              ? 'bg-warn-soft text-warn-ink border border-warn/35 hover:bg-warn-soft'
                              : 'bg-ok-soft text-ok-ink border border-ok/35 hover:bg-ok-soft'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          {reg.registration_status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBiometrics(reg)}
                          className="rounded-lg border border-crit/35 bg-crit-soft p-1.5 text-crit-ink hover:bg-crit-soft cursor-pointer"
                          title="Delete biometric record per retention policy"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
