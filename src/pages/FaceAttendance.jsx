import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Fingerprint,
  LayoutDashboard,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Scan,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import LiveCameraStage from '../components/face/LiveCameraStage';
import { analyzeVideoFrame, initFaceAiModels } from '../services/faceAiEngine';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { useAuth } from '../context/AuthContext';
import { getAllEmployees } from '../services/employeeService';

export default function FaceAttendance() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, hasPermission } = useAuth();
  const canOperateTerminal =
    hasPermission('attendance') &&
    (hasPermission('settings') ||
      hasPermission('attendance_corrections') ||
      hasPermission('monitor') ||
      hasPermission('workforce') ||
      hasPermission('patients') ||
      String(user?.role || '').toLowerCase().includes('reception') ||
      String(user?.role || '').toLowerCase().includes('security') ||
      String(user?.role || '').toLowerCase().includes('hod'));

  const videoRef = useRef(null);
  const trackStateRef = useRef(new Map());
  const livenessTrackerRef = useRef(new Map());
  const nextTrackRef = useRef(1);
  const processingRef = useRef(false);
  const sessionRef = useRef(null);
  const lastIndividualNotifyRef = useRef(new Map());

  const urlMode = searchParams.get('mode');
  const [activeTab, setActiveTab] = useState(() =>
    ['individual', 'group', 'dashboard'].includes(urlMode) ? urlMode : 'individual'
  ); // individual | group | dashboard

  useEffect(() => {
    if (['individual', 'group', 'dashboard'].includes(urlMode)) {
      setActiveTab(urlMode);
    }
  }, [urlMode]);
  const [sessionType, setSessionType] = useState('CHECK_IN'); // EXPLICIT: CHECK_IN | CHECK_OUT (No Auto-Toggle)
  const [backendError, setBackendError] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [modelsReady, setModelsReady] = useState(false);
  const [modelMsg, setModelMsg] = useState('Loading AI Face Recognition Engine...');

  const [cameraLive, setCameraLive] = useState(false);
  const [activeCameraMeta, setActiveCameraMeta] = useState({
    cameraId: 'LAPTOP-CAM-01',
    label: 'Laptop Built-in Webcam',
  });
  const [settings, setSettings] = useState({
    recognitionThreshold: 76,
    livenessMode: 'balanced',
    frameIntervalMs: 800,
    maxFacesPerFrame: 10,
  });

  // Session & Scanning state
  const [session, setSession] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [autoIndividualScan, setAutoIndividualScan] = useState(true);
  const [busy, setBusy] = useState(false);
  const [overlayDetections, setOverlayDetections] = useState([]);

  // Results state
  const [individualResult, setIndividualResult] = useState(null);
  const [groupRecognized, setGroupRecognized] = useState([]);
  const [groupUnrecognized, setGroupUnrecognized] = useState([]);
  const [liveFrameCount, setLiveFrameCount] = useState(0);
  const [dashboard, setDashboard] = useState(null);
  const [offlineQueued, setOfflineQueued] = useState(0);

  // Manual attendance fallback drawer state
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualEmpId, setManualEmpId] = useState('');
  const [staffList, setStaffList] = useState([]);

  const loadSettingsAndDashboard = useCallback(async () => {
    try {
      const [cfg, dash] = await Promise.all([
        faceAttendanceApi.getSettings(),
        faceAttendanceApi.getDashboard(),
      ]);
      if (cfg) setSettings((prev) => ({ ...prev, ...cfg }));
      if (dash) setDashboard(dash);
      setOfflineQueued(faceAttendanceApi.getOfflineQueueCount());
      setBackendError('');
    } catch (err) {
      setBackendError(err?.message || 'Attendance backend is unavailable.');
    }
  }, []);

  useEffect(() => {
    setStaffList(getAllEmployees());
    loadSettingsAndDashboard();
    initFaceAiModels((msg) => setModelMsg(msg))
      .then(() => setModelsReady(true))
      .catch((err) => setModelMsg(err.message));
  }, [loadSettingsAndDashboard]);

  // Voice announcement helper
  const speakGreeting = useCallback(
    (name, outcome) => {
      if (!soundEnabled || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const prefix =
          outcome === 'CHECK_OUT'
            ? 'Check out recorded for'
            : outcome === 'CHECK_IN'
            ? 'Welcome,'
            : '';
        if (!prefix) return;
        const utter = new SpeechSynthesisUtterance(`${prefix} ${name}`);
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore speech errors
      }
    },
    [soundEnabled]
  );

  const handleDeviceChange = useCallback((meta) => {
    setActiveCameraMeta((prev) => {
      const nextId = meta.isExternalUsb ? 'USB-WEBCAM-01' : 'LAPTOP-CAM-01';
      if (prev.cameraId === nextId && prev.label === meta.label) return prev;
      return { cameraId: nextId, label: meta.label };
    });
  }, []);

  const handleStreamReady = useCallback(async (_stream, meta) => {
    setCameraLive(true);
    const camId = meta?.isExternalUsb ? 'USB-WEBCAM-01' : 'LAPTOP-CAM-01';
    const label = meta?.label || 'Laptop Camera';
    setActiveCameraMeta({ cameraId: camId, label });

    try {
      const res = await faceAttendanceApi.startSession(
        camId,
        label,
        activeTab === 'group' ? 'GROUP' : 'INDIVIDUAL',
        sessionType
      );
      if (res?.session) {
        sessionRef.current = res.session;
        setSession(res.session);
      }
      setBackendError('');
      await loadSettingsAndDashboard();
    } catch (err) {
      setBackendError(err?.message || 'Backend unavailable — session could not be registered.');
    }
  }, [activeTab, sessionType, loadSettingsAndDashboard]);

  const handleSwitchSessionType = async (nextType) => {
    if (nextType === sessionType) return;
    setSessionType(nextType);
    setIndividualResult(null);
    lastIndividualNotifyRef.current.clear();
    if (cameraLive) {
      try {
        if (sessionRef.current?.session_id) {
          await faceAttendanceApi.updateSession(sessionRef.current.session_id, 'end');
        }
        const res = await faceAttendanceApi.startSession(
          activeCameraMeta.cameraId,
          activeCameraMeta.label,
          activeTab === 'group' ? 'GROUP' : 'INDIVIDUAL',
          nextType
        );
        if (res?.session) {
          sessionRef.current = res.session;
          setSession(res.session);
        }
        setBackendError('');
      } catch (err) {
        setBackendError(err?.message || 'Failed to switch session mode.');
      }
    }
    toast.success(`Switched to ${nextType === 'CHECK_IN' ? 'CHECK-IN SESSION' : 'CHECK-OUT SESSION'}`);
  };

  const handleStreamStopped = useCallback(async () => {
    setCameraLive(false);
    setOverlayDetections([]);
    setIsPaused(false);
    const activeSid = sessionRef.current?.session_id;
    sessionRef.current = null;
    setSession(null);
    if (activeSid) {
      try {
        await faceAttendanceApi.updateSession(activeSid, 'end');
      } catch {
        // ignore
      }
    }
    loadSettingsAndDashboard();
  }, [loadSettingsAndDashboard]);

  const handleTogglePause = async () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    if (session?.session_id) {
      try {
        await faceAttendanceApi.updateSession(
          session.session_id,
          nextPaused ? 'pause' : 'resume'
        );
      } catch {
        // ignore
      }
    }
    toast(nextPaused ? 'Recognition paused.' : 'Recognition resumed.');
  };

  // Single-Face Recognition Execution
  const runIndividualScan = useCallback(async () => {
    if (!cameraLive || !videoRef.current || !modelsReady || processingRef.current || isPaused) {
      return;
    }
    processingRef.current = true;
    setBusy(true);
    try {
      const detections = await analyzeVideoFrame(videoRef.current, {
        detector: 'ssd',
        scoreThreshold: 0.5,
        trackState: trackStateRef.current,
        livenessTracker: livenessTrackerRef.current,
        livenessMode: settings.livenessMode || 'balanced',
        nextTrackCounterRef: nextTrackRef,
      });

      if (detections.length === 0) {
        setOverlayDetections([]);
        if (!autoIndividualScan) {
          toast.error('No face detected. Stand directly in front of the laptop camera.');
        }
        return;
      }

      if (detections.length > 1) {
        setOverlayDetections(
          detections.map((d) => ({
            ...d,
            outcome: 'UNCERTAIN_MANUAL_REVIEW',
            label: `${d.trackId} · Use Group Mode`,
          }))
        );
        toast('Multiple faces detected! Switching to Group Mode is recommended.', { icon: '👥' });
      }

      // Take largest / closest face for individual verification
      const primary = [...detections].sort(
        (a, b) => b.box.width * b.box.height - a.box.width * a.box.height
      )[0];

      const res = await faceAttendanceApi.recognizeIndividual({
        cameraId: activeCameraMeta.cameraId,
        sessionType,
        sessionId: session?.session_id || null,
        descriptor: primary.descriptor,
        liveness: primary.liveness,
        quality: primary.quality,
      });

      setBackendError('');
      setIndividualResult({ ...res, probeDescriptor: primary.descriptor, liveness: primary.liveness, quality: primary.quality });

      const boxLabel = res.recognized
        ? `${res.employee?.employee_name} (${res.confidence}%) · ${res.statusMessage}`
        : res.uncertainMatch
        ? `Verify: ${res.candidate?.employee_name} (${res.candidate?.confidence}%)`
        : 'Face Not Recognized';

      setOverlayDetections([
        {
          box: primary.box,
          trackId: primary.trackId,
          outcome: res.outcome,
          label: boxLabel,
        },
      ]);

      if (res.outcome === 'CHECK_IN' || res.outcome === 'CHECK_OUT') {
        const key = `${res.employee?.employee_id}:${res.outcome}`;
        const lastToastAt = lastIndividualNotifyRef.current.get(key) || 0;
        if (Date.now() - lastToastAt > 8000) {
          lastIndividualNotifyRef.current.set(key, Date.now());
          speakGreeting(res.employee?.employee_name, res.outcome);
          toast.success(`${res.statusMessage}: ${res.employee?.employee_name}`);
        }
      } else if (
        res.outcome === 'ALREADY_CHECKED_IN' ||
        res.outcome === 'ALREADY_COMPLETED' ||
        res.outcome === 'CHECKOUT_REJECTED_NO_CHECKIN'
      ) {
        const key = `${res.employee?.employee_id}:${res.outcome}`;
        const lastToastAt = lastIndividualNotifyRef.current.get(key) || 0;
        if (Date.now() - lastToastAt > 8000) {
          lastIndividualNotifyRef.current.set(key, Date.now());
          toast(res.statusMessage, { icon: 'ℹ️' });
        }
      } else if (res.outcome === 'UNRECOGNIZED') {
        if (!autoIndividualScan) toast.error(res.statusMessage);
      } else if (res.outcome === 'SPOOF_REJECTED') {
        if (!autoIndividualScan) toast.error(res.detail || 'Liveness verification failed.');
      }

      await loadSettingsAndDashboard();
    } catch (err) {
      setBackendError(err?.message || 'Recognition request failed.');
      if (!autoIndividualScan) toast.error(err.message || 'Recognition failed — attendance NOT recorded.');
    } finally {
      processingRef.current = false;
      setBusy(false);
    }
  }, [
    cameraLive,
    modelsReady,
    isPaused,
    settings.livenessMode,
    activeCameraMeta.cameraId,
    sessionType,
    session?.session_id,
    autoIndividualScan,
    speakGreeting,
    loadSettingsAndDashboard,
  ]);

  // Continuous Individual Kiosk Loop (when enabled)
  useEffect(() => {
    if (!cameraLive || !modelsReady || activeTab !== 'individual' || !autoIndividualScan || isPaused) {
      return;
    }
    const timer = setInterval(() => {
      runIndividualScan();
    }, Number(settings.frameIntervalMs || 800));
    return () => clearInterval(timer);
  }, [
    cameraLive,
    modelsReady,
    activeTab,
    autoIndividualScan,
    isPaused,
    settings.frameIntervalMs,
    runIndividualScan,
  ]);

  // Live lightweight preview bounding box in Individual Mode when idle (not auto-punching)
  useEffect(() => {
    if (!cameraLive || !modelsReady || activeTab !== 'individual' || autoIndividualScan || isPaused) {
      return;
    }
    let cancelled = false;
    const timer = setInterval(async () => {
      if (cancelled || processingRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const dets = await analyzeVideoFrame(videoRef.current, {
          detector: 'tiny',
          scoreThreshold: 0.48,
          trackState: trackStateRef.current,
          livenessTracker: livenessTrackerRef.current,
          livenessMode: settings.livenessMode || 'balanced',
          nextTrackCounterRef: nextTrackRef,
        });
        if (!cancelled) {
          setOverlayDetections(
            dets.map((d) => ({
              box: d.box,
              trackId: d.trackId,
              outcome: d.liveness.passed ? undefined : 'SPOOF_REJECTED',
              label: `${d.trackId} · Quality ${Math.round(d.quality.score)}%${
                d.liveness.blinkDetected ? ' · Blink OK' : ''
              }`,
            }))
          );
        }
      } catch {
        // ignore
      }
    }, 600);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cameraLive, modelsReady, activeTab, autoIndividualScan, isPaused, settings.livenessMode]);

  // MODE B: Continuous Multi-Face Group Recognition Loop
  useEffect(() => {
    if (!cameraLive || !modelsReady || activeTab !== 'group' || isPaused) {
      return;
    }
    let cancelled = false;

    const timer = setInterval(async () => {
      if (cancelled || processingRef.current || !videoRef.current || videoRef.current.readyState < 2) {
        return;
      }
      processingRef.current = true;
      try {
        const dets = await analyzeVideoFrame(videoRef.current, {
          detector: 'ssd', // Same SSD detector used during Face Registration for accurate 128-D matching
          scoreThreshold: 0.48,
          trackState: trackStateRef.current,
          livenessTracker: livenessTrackerRef.current,
          livenessMode: settings.livenessMode || 'balanced',
          nextTrackCounterRef: nextTrackRef,
        });

        if (cancelled) return;
        setLiveFrameCount(dets.length);

        if (dets.length === 0) {
          setOverlayDetections([]);
          return;
        }

        const groupRes = await faceAttendanceApi.recognizeGroup({
          cameraId: activeCameraMeta.cameraId,
          sessionType,
          sessionId: session?.session_id || null,
          detections: dets.slice(0, Number(settings.maxFacesPerFrame || 10)).map((d) => ({
            trackId: d.trackId,
            box: d.box,
            descriptor: d.descriptor,
            quality: d.quality,
            liveness: d.liveness,
          })),
        });

        setBackendError('');
        if (cancelled) return;
        const results = groupRes.results || [];

        setOverlayDetections(
          results.map((r) => ({
            box: r.box,
            trackId: r.trackId,
            outcome: r.outcome,
            label: r.recognized
              ? `${r.trackId}: ${r.employee?.employee_name} (${r.statusMessage})`
              : r.uncertainMatch
              ? `${r.trackId}: Verify ${r.candidate?.employee_name}?`
              : `${r.trackId}: ${r.statusMessage || 'Unrecognized'}`,
          }))
        );

        const newRecs = results.filter((r) => r.recognized);
        const newUnrecs = results.filter((r) => !r.recognized);

        if (newRecs.length > 0) {
          setGroupRecognized((prev) => {
            const map = new Map(prev.map((p) => [p.employee.employee_id, p]));
            for (const item of newRecs) {
              const prevItem = map.get(item.employee.employee_id);
              if (!prevItem || item.outcome === 'CHECK_IN' || item.outcome === 'CHECK_OUT') {
                map.set(item.employee.employee_id, {
                  ...item,
                  updatedAt: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }),
                });
              }
              if (item.outcome === 'CHECK_IN' || item.outcome === 'CHECK_OUT') {
                toast.success(
                  `[Group] ${item.employee.employee_name}: ${item.statusMessage}`
                );
              }
            }
            return Array.from(map.values());
          });
        }

        setGroupUnrecognized(
          newUnrecs.map((u) => ({
            ...u,
            seenAt: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }),
          }))
        );

        await loadSettingsAndDashboard();
      } catch (err) {
        setBackendError(err?.message || 'Backend unavailable during group scan.');
      } finally {
        processingRef.current = false;
      }
    }, Number(settings.frameIntervalMs || 800));

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    cameraLive,
    modelsReady,
    activeTab,
    isPaused,
    settings.livenessMode,
    settings.maxFacesPerFrame,
    settings.frameIntervalMs,
    activeCameraMeta.cameraId,
    sessionType,
    session?.session_id,
    loadSettingsAndDashboard,
  ]);

  // Manual Confirmation Handler (for Uncertain Match or Leave Override)
  const handleConfirmAction = async (empObj, dirOverride = sessionType) => {
    try {
      const res = await faceAttendanceApi.manualConfirm({
        employeeId: empObj.employee_id,
        employeeName: empObj.employee_name,
        department: empObj.department,
        designation: empObj.designation,
        employeePhotoUrl: empObj.employee_photo_url,
        cameraId: activeCameraMeta.cameraId,
        sessionType: dirOverride === 'OUT' ? 'CHECK_OUT' : dirOverride === 'IN' ? 'CHECK_IN' : dirOverride,
        confidence: empObj.confidence || 100,
      });
      setIndividualResult(res);
      speakGreeting(empObj.employee_name, res.outcome);
      toast.success(`${res.statusMessage} (${empObj.employee_name})`);
      await loadSettingsAndDashboard();
    } catch (err) {
      toast.error(err.message || 'Manual confirmation failed.');
    }
  };

  const handleManualFallbackSubmit = async () => {
    const emp = staffList.find((s) => s.id === manualEmpId);
    if (!emp) return toast.error('Select an employee.');
    await handleConfirmAction(
      {
        employee_id: emp.id,
        employee_name: emp.name,
        department: emp.department,
        designation: emp.designation,
        shiftId: emp.shift,
        employee_photo_url: emp.photo,
      },
      sessionType
    );
    setShowManualModal(false);
  };

  if (!canOperateTerminal) {
    return (
      <div className="rounded-2xl border border-warn/35 bg-warn-soft p-8 text-center space-y-3">
        <ShieldAlert className="mx-auto h-10 w-10 text-warn-ink" />
        <h2 className="text-lg font-bold text-warn-ink">Restricted FRS Terminal Access</h2>
        <p className="text-xs text-warn-ink max-w-md mx-auto">
          Your role ({user?.role}) can view personal attendance and submit corrections from your Employee Dashboard. Reception & HR operators manage camera terminals.
        </p>
        <button
          type="button"
          onClick={() => navigate('/attendance')}
          className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent"
        >
          View Attendance Muster
        </button>
      </div>
    );
  }

  const kpis = dashboard?.kpis || {
    totalRegistered: 0,
    presentToday: 0,
    absentToday: 0,
    lateArrivals: 0,
    checkedOut: 0,
    currentlyOnDuty: 0,
    unrecognizedToday: 0,
    activeCameraSessions: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header & Top Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageBreadcrumb
          pageTitle="K-DuraCare Face Recognition Attendance (FRS)"
          breadcrumbs={[
            { label: 'Attendance', path: '/attendance' },
            { label: 'FRS Attendance Terminal' },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          {offlineQueued > 0 && (
            <button
              type="button"
              onClick={async () => {
                const n = await faceAttendanceApi.flushOfflineQueue();
                setOfflineQueued(faceAttendanceApi.getOfflineQueueCount());
                toast.success(`Synced ${n} queued punch(es) to database.`);
                loadSettingsAndDashboard();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-warn/35 bg-warn-soft px-3 py-1.5 text-xs font-bold text-warn-ink cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync {offlineQueued} Queued
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              soundEnabled
                ? 'border-line bg-well text-accent-ink'
                : 'border-line bg-surface text-ink-2'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Voice {soundEnabled ? 'ON' : 'Muted'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!manualEmpId && staffList.length) setManualEmpId(staffList[0].id);
              setShowManualModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-well cursor-pointer"
          >
            <UserCheck className="h-3.5 w-3.5 text-accent-ink" />
            Manual Fallback
          </button>

          <button
            type="button"
            onClick={() => navigate('/attendance/face-enrollment')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-bold text-on-accent hover:bg-accent cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5 text-accent-ink" />
            Enroll Staff Face
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-surface p-1.5 shadow-xs">
          {[
            { id: 'individual', label: 'Mode A: Individual Recognition', icon: Scan },
            { id: 'group', label: 'Mode B: Group / Multi-Face Recognition', icon: Users },
            { id: 'dashboard', label: 'FRS Admin Dashboard & Logs', icon: LayoutDashboard },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSearchParams({ mode: tab.id });
                  if (tab.id === 'dashboard') loadSettingsAndDashboard();
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-accent text-on-accent shadow-sm'
                    : 'text-ink-2 hover:text-ink hover:bg-well'
                }`}
              >
                <Icon className={`h-4 w-4 ${activeTab === tab.id ? 'text-accent-ink' : ''}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* AI Engine & Enrolled Count Pills */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
              modelsReady
                ? 'bg-ok-soft text-ok-ink border-ok/35'
                : 'bg-info-soft text-info-ink border-info/35'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {modelsReady ? `AI Neural Ready · ${kpis.totalRegistered} Enrolled` : modelMsg}
          </span>
        </div>
      </div>

      {/* Backend Error Alert Banner (never silently swallows failures) */}
      {backendError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-crit/35 bg-crit-soft p-4 text-xs text-crit-ink">
          <div className="flex items-center gap-2.5 font-semibold">
            <XCircle className="h-5 w-5 text-crit-ink shrink-0" />
            <span>{backendError}</span>
          </div>
          <button
            type="button"
            onClick={loadSettingsAndDashboard}
            className="rounded-lg bg-crit px-3 py-1.5 text-[11px] font-bold text-white hover:bg-crit cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Zero-Enrollment Helpful Banner */}
      {kpis.totalRegistered === 0 && activeTab !== 'dashboard' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/35 bg-warn-soft p-4 text-xs text-warn-ink">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 text-warn-ink shrink-0" />
            <div>
              <p className="font-bold">No Employee Faces Registered Yet in Biometric Vault</p>
              <p className="text-[11px] text-warn-ink">
                To verify live laptop camera recognition, register at least one employee face first using your webcam. Unregistered faces will accurately return &quot;Face Not Recognized&quot;.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/attendance/face-enrollment')}
            className="rounded-xl bg-warn px-3.5 py-2 text-xs font-bold text-white hover:bg-warn cursor-pointer"
          >
            Go to Face Registration
          </button>
        </div>
      )}

      {/* =====================================================================
          GROUP MODE LIVE COUNTER BAR (Shown above shared camera grid in Group Mode)
          ===================================================================== */}
      {activeTab === 'group' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-ink-2">Faces In Current Frame</p>
            <p className="mt-1 text-2xl font-extrabold font-mono text-accent-ink">
              {liveFrameCount}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-ink-2">
              Recognized Employees (Session)
            </p>
            <p className="mt-1 text-2xl font-extrabold font-mono text-ok-ink">
              {groupRecognized.length}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-ink-2">
              Unrecognized / Review Faces
            </p>
            <p className="mt-1 text-2xl font-extrabold font-mono text-crit-ink">
              {groupUnrecognized.length}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-ink-2">Processing Cadence</p>
            <p className="mt-1 text-lg font-extrabold font-mono text-ink">
              {settings.frameIntervalMs} ms
            </p>
            <p className="text-[10px] text-ink-2">
              Max {settings.maxFacesPerFrame} faces/frame
            </p>
          </div>
        </div>
      )}

      {/* =====================================================================
          PERSISTENT CAMERA WORKSPACE (Shared across Individual & Group Modes so camera NEVER stops on mode switch!)
          ===================================================================== */}
      <div
        className={
          activeTab === 'dashboard'
            ? 'hidden'
            : 'grid grid-cols-1 gap-6 xl:grid-cols-[1.15fr_0.85fr]'
        }
      >
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-well p-2 text-accent-ink">
                {activeTab === 'group' ? <Users className="h-5 w-5" /> : <Scan className="h-5 w-5" />}
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">
                  {activeTab === 'group'
                    ? 'Multi-Face Group Recognition Stream'
                    : 'Individual Biometric Recognition Terminal'}
                </h2>
                <p className="text-xs text-ink-2">
                  {activeTab === 'group'
                    ? 'Simultaneous bounding boxes, unique Track IDs & distinct 1:N identity matching'
                    : 'Camera auto-recognizes approaching staff in real time without turning off'}
                </p>
              </div>
            </div>

            {/* Explicit Session Selector: CHECK-IN vs CHECK-OUT (No Auto-Toggle) */}
            <div className="flex items-center gap-1 rounded-xl border border-line bg-well p-1">
              {[
                { id: 'CHECK_IN', label: 'CHECK-IN SESSION', activeBg: 'bg-ok text-white' },
                { id: 'CHECK_OUT', label: 'CHECK-OUT SESSION', activeBg: 'bg-accent text-on-accent' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSwitchSessionType(s.id)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                    sessionType === s.id
                      ? s.activeBg
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <LiveCameraStage
            videoRef={videoRef}
            overlayDetections={overlayDetections}
            onStreamReady={handleStreamReady}
            onStreamStopped={handleStreamStopped}
            onDeviceChange={handleDeviceChange}
            showPauseControl={true}
            isPaused={isPaused}
            onTogglePause={handleTogglePause}
          />

          {activeTab === 'individual' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-well p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={runIndividualScan}
                  disabled={!cameraLive || !modelsReady || busy || isPaused}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-on-accent shadow-sm hover:bg-accent disabled:opacity-50 cursor-pointer"
                >
                  <Fingerprint className="h-4 w-4 text-accent-ink" />
                  {busy ? 'Matching 128-D Biometrics...' : 'Scan Now'}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoIndividualScan((v) => !v)}
                  disabled={!cameraLive || !modelsReady}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    autoIndividualScan
                      ? 'bg-ok text-white hover:bg-ok'
                      : 'border border-accent bg-surface text-accent-ink hover:bg-well'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {autoIndividualScan ? 'Auto-Scan ON (Continuous)' : 'Auto-Scan OFF (Manual)'}
                </button>
              </div>

              <span className="text-[11px] font-semibold text-accent-ink">
                Threshold: {settings.recognitionThreshold}% · Liveness:{' '}
                {settings.livenessMode === 'strict_active' ? 'Blink Required' : 'Active'}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-well px-4 py-2.5 text-xs text-accent-ink">
              <span className="font-semibold">
                {cameraLive
                  ? isPaused
                    ? 'Group recognition paused — click Resume Recognition to continue.'
                    : 'Multi-face AI active — distinct employees automatically marked without duplicates.'
                  : 'Click Start Camera to begin multi-face group attendance.'}
              </span>
              {groupRecognized.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setGroupRecognized([]);
                    setGroupUnrecognized([]);
                  }}
                  className="font-bold text-crit-ink hover:underline cursor-pointer"
                >
                  Reset Session List
                </button>
              )}
            </div>
          )}
        </section>

        {/* Right Column: Individual Verification Results OR Group Results */}
        {activeTab === 'individual' && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="text-sm font-bold text-ink">
                  Verification &amp; Shift Result
                </h3>
                <span className="font-mono text-[10px] text-ink-2">
                  {activeCameraMeta.cameraId}
                </span>
              </div>

              {!individualResult ? (
                <div className="py-10 text-center text-accent-ink space-y-2">
                  <Scan className="mx-auto h-9 w-9" />
                  <p className="text-xs font-semibold text-ink-2">
                    Start the camera and click &quot;Scan &amp; Verify Attendance&quot;.
                  </p>
                </div>
              ) : individualResult.recognized ? (
                <div className="space-y-4">
                  <div
                    className={`rounded-xl border p-3.5 text-xs font-bold flex items-center justify-between ${
                      individualResult.outcome === 'CHECK_IN' ||
                      individualResult.outcome === 'CHECK_OUT'
                        ? 'border-ok/35 bg-ok-soft text-ok-ink'
                        : 'border-warn/35 bg-warn-soft text-warn-ink'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {individualResult.statusMessage}
                    </span>
                    <span className="font-mono">
                      {individualResult.confidence}% Match
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <img
                      src={
                        individualResult.employee?.employee_photo_url ||
                        '/images/user/user-01.jpg'
                      }
                      alt={individualResult.employee?.employee_name}
                      className="h-20 w-20 rounded-2xl object-cover border-2 border-accent shadow-sm shrink-0"
                      onError={(e) => {
                        e.currentTarget.src = '/images/user/user-01.jpg';
                      }}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-extrabold text-ink">
                          {individualResult.employee?.employee_name}
                        </h4>
                        <span className="rounded-md bg-well px-2 py-0.5 font-mono text-[10px] font-bold text-accent-ink">
                          {individualResult.employee?.employee_id}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-accent-ink">
                        {individualResult.employee?.designation} ·{' '}
                        {individualResult.employee?.department}
                      </p>
                      <p className="text-[11px] text-ink-2">
                        {individualResult.detail}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-line bg-well p-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase text-ink-2 block">Shift</span>
                      <strong className="text-ink">
                        {individualResult.shift?.name || individualResult.record?.shift_name}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-ink-2 block">
                        Attendance Date
                      </span>
                      <strong className="font-mono text-ink">
                        {individualResult.attendanceDate ||
                          individualResult.record?.attendance_date}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-ink-2 block">
                        Check-In Time (IST)
                      </span>
                      <strong className="font-mono text-ok-ink">
                        {individualResult.record?.check_in_ist_time || '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-ink-2 block">
                        Check-Out Time (IST)
                      </span>
                      <strong className="font-mono text-accent-ink">
                        {individualResult.record?.check_out_ist_time || '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-ink-2 block">
                        Working Duration
                      </span>
                      <strong className="text-ink">
                        {individualResult.record?.total_working_duration || 'Active Shift'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-ink-2 block">
                        Controlled State
                      </span>
                      <strong className="font-mono text-accent-ink">
                        {individualResult.state || individualResult.record?.attendance_state || individualResult.outcome}
                      </strong>
                    </div>
                  </div>

                  {/* Confirmation action if ambiguous check-out or leave override */}
                  {individualResult.requiresConfirmation && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-warn/35 bg-warn-soft p-3">
                      <span className="text-xs font-semibold text-warn-ink">
                        {individualResult.confirmationType === 'LEAVE_OVERRIDE'
                          ? 'Employee is on approved leave/holiday. Mark On-Duty?'
                          : 'Confirm Check-Out for this employee?'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleConfirmAction(
                            individualResult.employee,
                            individualResult.confirmationType === 'LEAVE_OVERRIDE' ? 'IN' : 'OUT'
                          )
                        }
                        className="rounded-lg bg-warn px-3 py-1.5 text-xs font-bold text-white hover:bg-warn cursor-pointer shrink-0"
                      >
                        Confirm Action
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Unrecognized / Verification Required / Spoof Rejected */
                <div className="space-y-3">
                  <div
                    className={`rounded-xl border p-4 space-y-2 ${
                      individualResult.uncertainMatch
                        ? 'border-warn/35 bg-warn-soft text-warn-ink'
                        : 'border-crit/35 bg-crit-soft text-crit-ink'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm">
                      {individualResult.uncertainMatch ? (
                        <ShieldAlert className="h-5 w-5 text-warn-ink" />
                      ) : (
                        <XCircle className="h-5 w-5 text-crit-ink" />
                      )}
                      {individualResult.statusMessage}
                    </div>
                    <p className="text-xs leading-relaxed">{individualResult.detail}</p>
                  </div>

                  {individualResult.uncertainMatch && individualResult.candidate && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-well p-3">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={
                            individualResult.candidate.employee_photo_url ||
                            '/images/user/user-01.jpg'
                          }
                          alt={individualResult.candidate.employee_name}
                          className="h-10 w-10 rounded-full object-cover"
                        />
                        <div>
                          <p className="text-xs font-bold text-ink">
                            Closest Match: {individualResult.candidate.employee_name}
                          </p>
                          <p className="text-[11px] text-ink-2">
                            {individualResult.candidate.employee_id} ·{' '}
                            {individualResult.candidate.confidence}% Similarity
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConfirmAction(individualResult.candidate)}
                        className="rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-on-accent hover:bg-accent cursor-pointer"
                      >
                        Confirm &amp; Mark
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Recent Today's Punches Compact Feed */}
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-2">
                  Today&apos;s Verified Punches ({dashboard?.liveAttendance?.length || 0})
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/attendance')}
                  className="text-xs font-bold text-accent-ink hover:underline cursor-pointer"
                >
                  Full Muster &rarr;
                </button>
              </div>
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {(dashboard?.liveAttendance || []).length === 0 ? (
                  <p className="text-xs text-accent-ink py-4 text-center">
                    No attendance records recorded today yet.
                  </p>
                ) : (
                  dashboard.liveAttendance.slice(0, 10).map((rec) => (
                    <div
                      key={rec.attendance_id}
                      className="flex items-center justify-between rounded-xl border border-line bg-well px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-ink">{rec.employee_name}</p>
                        <p className="text-[10px] font-mono text-ink-2">
                          {rec.employee_id} · {rec.department} · {rec.shift_name}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-bold text-ok-ink">
                          {rec.check_in_ist_time || rec.check_in?.slice(11, 16) || '—'}
                        </span>
                        {(rec.check_out_ist_time || rec.check_out) && (
                          <span className="text-accent-ink"> &rarr; {rec.check_out_ist_time || rec.check_out?.slice(11, 16)}</span>
                        )}
                        <p className="text-[10px] text-ink-2">{rec.attendance_state || rec.attendance_status}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'group' && (
          <section className="space-y-4">
              {/* Recognized Employees Card */}
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h3 className="text-sm font-bold text-ok-ink flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    Recognized Employees ({groupRecognized.length})
                  </h3>
                  <span className="text-[10px] font-mono text-ink-2">
                    1:1 Distinct Track Lock
                  </span>
                </div>

                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {groupRecognized.length === 0 ? (
                    <p className="py-6 text-center text-xs text-accent-ink">
                      Enrolled staff appearing in frame will be tracked and marked here.
                    </p>
                  ) : (
                    groupRecognized.map((item) => (
                      <div
                        key={item.employee.employee_id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-ok/35 bg-ok-soft p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={item.employee.employee_photo_url || '/images/user/user-01.jpg'}
                            alt={item.employee.employee_name}
                            className="h-10 w-10 rounded-full object-cover border border-ok/35 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-ink truncate">
                              {item.employee.employee_name}{' '}
                              <span className="font-mono text-[10px] text-ink-2">
                                ({item.trackId})
                              </span>
                            </p>
                            <p className="text-[11px] text-accent-ink truncate">
                              {item.employee.employee_id} · {item.employee.department}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="rounded-full bg-ok px-2 py-0.5 text-[10px] font-bold text-white">
                            {item.outcome}
                          </span>
                          <p className="mt-0.5 font-mono text-[10px] text-ink-2">
                            {item.confidence}% · {item.updatedAt}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Unrecognized / Verification Required Faces */}
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h3 className="text-sm font-bold text-crit-ink flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4" />
                    Unrecognized / Verification Queue ({groupUnrecognized.length})
                  </h3>
                </div>
                <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                  {groupUnrecognized.length === 0 ? (
                    <p className="py-5 text-center text-xs text-accent-ink">
                      No unrecognized faces in the current camera view.
                    </p>
                  ) : (
                    groupUnrecognized.map((u, i) => (
                      <div
                        key={`${u.trackId}-${i}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-crit/35 bg-crit-soft p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-crit-ink">
                            {u.trackId}: {u.statusMessage}
                          </p>
                          <p className="text-[11px] text-crit-ink">
                            {u.uncertainMatch && u.candidate
                              ? `Possible match: ${u.candidate.employee_name} (${u.candidate.confidence}%)`
                              : u.detail || 'Not registered in biometric database'}
                          </p>
                        </div>
                        {u.uncertainMatch && u.candidate && (
                          <button
                            type="button"
                            onClick={() => handleConfirmAction(u.candidate)}
                            className="rounded-lg bg-accent px-2.5 py-1 text-[11px] font-bold text-on-accent shrink-0 cursor-pointer"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
          </section>
        )}
      </div>

      {/* =====================================================================
          MODE C: FRS ADMIN DASHBOARD & LIVE MONITORING
          ===================================================================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-ink-2">
              Real-time biometric telemetry for {dashboard?.date || new Date().toISOString().slice(0, 10)}
            </p>
            <button
              type="button"
              onClick={loadSettingsAndDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Telemetry
            </button>
          </div>

          {/* 8 Required FRS KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total Registered Employees', val: kpis.totalRegistered, color: 'text-accent-ink' },
              { label: 'Total Present Today', val: kpis.presentToday, color: 'text-ok-ink' },
              { label: 'Total Absent Today', val: kpis.absentToday, color: 'text-crit-ink' },
              { label: 'Late Arrivals', val: kpis.lateArrivals, color: 'text-warn-ink' },
              { label: 'Employees Checked Out', val: kpis.checkedOut, color: 'text-info-ink' },
              { label: 'Currently On Duty', val: kpis.currentlyOnDuty, color: 'text-ok-ink' },
              { label: 'Not Recognized Events', val: kpis.unrecognizedToday, color: 'text-crit-ink' },
              { label: 'Active Camera Sessions', val: kpis.activeCameraSessions, color: 'text-accent-ink' },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl border border-line bg-surface p-4 shadow-sm"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">
                  {k.label}
                </p>
                <p className={`mt-1.5 font-mono text-2xl font-extrabold ${k.color}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_0.7fr]">
            {/* Live Attendance Monitoring Table */}
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-ink">
                Live FRS Attendance Monitoring
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-well text-[10px] font-bold uppercase text-ink-2">
                      <th className="px-3 py-2.5">Employee</th>
                      <th className="px-3 py-2.5">Dept</th>
                      <th className="px-3 py-2.5">Shift</th>
                      <th className="px-3 py-2.5">In</th>
                      <th className="px-3 py-2.5">Out</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(dashboard?.liveAttendance || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-accent-ink">
                          No biometric attendance punches logged for today yet.
                        </td>
                      </tr>
                    ) : (
                      dashboard.liveAttendance.map((r) => (
                        <tr key={r.attendance_id} className="hover:bg-well">
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-ink">{r.employee_name}</p>
                            <p className="font-mono text-[10px] text-ink-2">{r.employee_id}</p>
                          </td>
                          <td className="px-3 py-2.5 text-accent-ink">{r.department}</td>
                          <td className="px-3 py-2.5 font-mono text-[11px]">{r.shift_name}</td>
                          <td className="px-3 py-2.5 font-mono font-bold text-ok-ink">
                            {r.check_in_ist_time || r.check_in?.slice(11, 16) || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-bold text-accent-ink">
                            {r.check_out_ist_time || r.check_out?.slice(11, 16) || '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-full bg-well px-2 py-0.5 text-[10px] font-bold text-accent-ink">
                              {r.attendance_state || r.attendance_status} ({r.confidence}%)
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Camera Monitoring & Recent Recognition Logs */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-ink">Active Camera Sessions</h3>
                {(dashboard?.activeSessions || []).length === 0 ? (
                  <p className="text-xs text-accent-ink">No camera streams currently active.</p>
                ) : (
                  dashboard.activeSessions.map((s) => (
                    <div
                      key={s.session_id}
                      className="rounded-xl border border-line bg-well p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-ink">
                        <span>{s.camera_label || s.camera_id}</span>
                        <span className="rounded-full bg-ok-soft px-2 py-0.5 text-[10px] text-ok-ink">
                          {s.status} · {s.mode}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-2">
                        Detected: {s.faces_detected} · Recognized: {s.faces_recognized} · Unrecognized: {s.unrecognized_count}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-ink">Recognition Event Stream</h3>
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {(dashboard?.recentLogs || []).map((log) => (
                    <div
                      key={log.log_id}
                      className="rounded-xl border border-line bg-well p-2.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-ink">
                          {log.matched_employee_name || log.outcome}
                        </span>
                        <span className="font-mono text-[10px] text-ink-2">
                          {log.created_at?.slice(11, 19)}
                        </span>
                      </div>
                      <p className="text-accent-ink mt-0.5">{log.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Attendance Fallback Modal */}
      {showManualModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowManualModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-ink">
              Authorized Manual Attendance Fallback
            </h3>
            <p className="text-xs text-ink-2">
              Record verified attendance when camera hardware is obstructed, poorly lit, or during medical emergencies. All manual entries are audit-logged.
            </p>
            <select
              value={manualEmpId}
              onChange={(e) => setManualEmpId(e.target.value)}
              className="w-full rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
            >
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id}) · {s.department}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink-2 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleManualFallbackSubmit}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent cursor-pointer"
              >
                Confirm Attendance
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
