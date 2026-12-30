import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  FlipHorizontal2,
  Lock,
  RefreshCw,
  Scan,
  Search,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserPlus,
  Video,
  VideoOff,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { faceAttendanceApi } from '../services/faceAttendanceApi';
import { analyzeVideoFrame, initFaceAiModels } from '../services/faceAiEngine';

export default function MobileFrsTerminal() {
  const [searchParams] = useSearchParams();
  const initialKey =
    searchParams.get('key') ||
    localStorage.getItem('kduracare_mobile_device_key') ||
    'kdc-mobile-test-key';

  const [deviceKey, setDeviceKey] = useState(initialKey);
  const [terminalConfig, setTerminalConfig] = useState(null);
  const [lockedForProduction, setLockedForProduction] = useState(false);
  const [configError, setConfigError] = useState('');
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [modelsReady, setModelsReady] = useState(false);
  const [modelStatus, setModelStatus] = useState('Loading Biometric AI...');

  const [modeTab, setModeTab] = useState('attendance'); // 'attendance' | 'enroll'
  const [sessionType, setSessionType] = useState('CHECK_IN'); // 'CHECK_IN' | 'CHECK_OUT'

  // Camera state
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const nativeFileInputRef = useRef(null);
  const enrollFileInputRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [facingMode, setFacingMode] = useState('user'); // 'user' | 'environment'
  const [autoScan, setAutoScan] = useState(true);
  const [scanning, setScanning] = useState(false);

  // Punch results
  const [lastResult, setLastResult] = useState(null);
  const [recentPunches, setRecentPunches] = useState([]);
  const lastNotifyRef = useRef(new Map());

  // Employee Enrollment state
  const [empSearch, setEmpSearch] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [capturedSamples, setCapturedSamples] = useState([]);
  const [enrolling, setEnrolling] = useState(false);

  const loadConfig = async (keyToUse = deviceKey) => {
    setLoadingConfig(true);
    setConfigError('');
    setLockedForProduction(false);
    try {
      const cfg = await faceAttendanceApi.getMobileTerminalConfig(keyToUse);
      setTerminalConfig(cfg);
      localStorage.setItem('kduracare_mobile_device_key', keyToUse);
      if (cfg.employees?.length && !selectedEmpId) {
        const firstUnenrolled = cfg.employees.find((e) => !e.faceEnrolled) || cfg.employees[0];
        setSelectedEmpId(firstUnenrolled.employee_id);
      }
    } catch (err) {
      if (err.payload?.disabledForProduction) {
        setLockedForProduction(true);
      }
      setConfigError(err.message || 'Unable to connect to K-DuraCare FRS server.');
    } finally {
      setLoadingConfig(false);
    }
  };

  useEffect(() => {
    loadConfig(deviceKey);
    initFaceAiModels((msg) => setModelStatus(msg))
      .then(() => {
        setModelsReady(true);
        setModelStatus('AI Ready');
      })
      .catch(() => {
        setModelStatus('AI load error — refresh page');
      });

    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (nextFacing = facingMode) => {
    setCameraError('');
    stopCamera();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        window.isSecureContext
          ? 'Camera API unavailable on this browser. Use "Phone Camera Snap" button below.'
          : 'Browser requires HTTPS for live video. Use the HTTPS link (port 5443) or tap "Phone Camera Snap" below.'
      );
      return;
    }

    try {
      await new Promise((r) => setTimeout(r, 120));
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch((err) => {
          if (err?.name !== 'AbortError') throw err;
        });
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or tap "Phone Camera Snap" below.'
          : `${err?.message || 'Unable to open live camera'}. Use "Phone Camera Snap" below.`
      );
      setCameraActive(false);
    }
  };

  const flipCamera = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraActive) startCamera(next);
  };

  const processDescriptorAttendance = async (descriptor, qualityScore = 88) => {
    setScanning(true);
    try {
      const res = await faceAttendanceApi.punchMobileTerminal(deviceKey, {
        descriptor,
        sessionType,
        qualityScore,
        temperature: '98.4°F',
      });
      setLastResult(res);

      if (res.recognized) {
        const empId = res.employee?.employee_id || res.employee?.employeeName || 'emp';
        const nowMs = Date.now();
        const prevMs = lastNotifyRef.current.get(empId) || 0;
        if (nowMs - prevMs > 6000) {
          lastNotifyRef.current.set(empId, nowMs);
          if (res.ok) {
            toast.success(`${res.employee.employee_name}: ${res.statusMessage}`);
            setRecentPunches((prev) => [
              {
                id: `${Date.now()}`,
                name: res.employee.employee_name,
                empId: res.employee.employee_id,
                dept: res.employee.department,
                type: sessionType,
                status: res.statusMessage,
                time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
              },
              ...prev.slice(0, 7),
            ]);
          } else {
            toast(res.statusMessage || res.message, { icon: 'ℹ️' });
          }
        }
      }
    } catch (err) {
      if (err.payload?.disabledForProduction) {
        setLockedForProduction(true);
      }
      setLastResult({
        recognized: false,
        ok: false,
        statusMessage: err.message || 'Server error during attendance punch.',
      });
    } finally {
      setScanning(false);
    }
  };

  const scanCurrentVideoFrame = async () => {
    if (!videoRef.current || !cameraActive || !modelsReady || scanning) return;
    if (videoRef.current.readyState < 2) return;
    const analysis = await analyzeVideoFrame(videoRef.current, { detector: 'ssd', livenessMode: 'passive_only' });
    if (!analysis.faces?.length) {
      return;
    }
    const face = analysis.faces[0];
    await processDescriptorAttendance(face.descriptor, face.quality?.score || 85);
  };

  // Auto-scan loop in Attendance mode
  useEffect(() => {
    if (!cameraActive || !autoScan || modeTab !== 'attendance' || !modelsReady || lockedForProduction) {
      return;
    }
    const timer = setInterval(() => {
      scanCurrentVideoFrame();
    }, 1400);
    return () => clearInterval(timer);
  }, [cameraActive, autoScan, modeTab, modelsReady, sessionType, lockedForProduction]);

  // Native Phone Camera Snap Fallback (works even on HTTP without live WebRTC)
  const extractFaceFromImageFile = async (file) => {
    if (!file || !modelsReady) {
      toast.error('Biometric AI still loading — wait 2 seconds.');
      return null;
    }
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });
      const analysis = await analyzeVideoFrame(img, { detector: 'ssd', livenessMode: 'passive_only' });
      if (!analysis.faces?.length) {
        toast.error('No clear face detected in photo. Look directly at the camera.');
        return null;
      }
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 160, 160);
      return {
        descriptor: analysis.faces[0].descriptor,
        qualityScore: analysis.faces[0].quality?.score || 88,
        previewUrl: canvas.toDataURL('image/jpeg', 0.8),
      };
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  };

  const handleNativeAttendanceCapture = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const extracted = await extractFaceFromImageFile(file);
    if (extracted) {
      await processDescriptorAttendance(extracted.descriptor, extracted.qualityScore);
    }
  };

  const handleCaptureEnrollSample = async () => {
    if (!videoRef.current || !cameraActive || !modelsReady) {
      toast.error('Start live camera or use Phone Camera Snap.');
      return;
    }
    const analysis = await analyzeVideoFrame(videoRef.current, { detector: 'ssd', livenessMode: 'passive_only' });
    if (!analysis.faces?.length) {
      toast.error('No face visible in camera. Center face and try again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    canvas.getContext('2d').drawImage(videoRef.current, 0, 0, 160, 160);
    setCapturedSamples((prev) => [
      ...prev.slice(0, 4),
      {
        descriptor: analysis.faces[0].descriptor,
        qualityScore: analysis.faces[0].quality?.score || 90,
        angleLabel: `Mobile Sample ${prev.length + 1}`,
        previewUrl: canvas.toDataURL('image/jpeg', 0.8),
      },
    ]);
    toast.success(`Captured angle ${capturedSamples.length + 1}`);
  };

  const handleNativeEnrollCapture = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const extracted = await extractFaceFromImageFile(file);
    if (extracted) {
      setCapturedSamples((prev) => [
        ...prev.slice(0, 4),
        {
          ...extracted,
          angleLabel: `Phone Snap ${prev.length + 1}`,
        },
      ]);
      toast.success(`Captured photo sample ${capturedSamples.length + 1}`);
    }
  };

  const handleSaveEmployeeEnrollment = async (e) => {
    e.preventDefault();
    if (!selectedEmpId || capturedSamples.length === 0) {
      toast.error('Select an employee and capture at least 1 clear face photo.');
      return;
    }
    setEnrolling(true);
    try {
      const emp = terminalConfig?.employees?.find((x) => x.employee_id === selectedEmpId);
      const res = await faceAttendanceApi.enrollMobileTerminalEmployee(deviceKey, {
        employeeId: selectedEmpId,
        employeeName: emp?.employee_name,
        department: emp?.department,
        designation: emp?.designation,
        shiftId: emp?.shift_id,
        employeePhotoUrl: capturedSamples[0]?.previewUrl,
        samples: capturedSamples.map((s) => ({
          descriptor: s.descriptor,
          qualityScore: s.qualityScore,
          angleLabel: s.angleLabel,
        })),
      });
      toast.success(res.message);
      setCapturedSamples([]);
      await loadConfig(deviceKey);
    } catch (err) {
      toast.error(err.message || 'Enrollment failed.');
    } finally {
      setEnrolling(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    const list = terminalConfig?.employees || [];
    const q = empSearch.trim().toLowerCase();
    if (!q) return list.slice(0, 60);
    return list
      .filter(
        (e) =>
          e.employee_name?.toLowerCase().includes(q) ||
          e.employee_id?.toLowerCase().includes(q) ||
          e.department?.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [terminalConfig, empSearch]);

  if (lockedForProduction) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-xl border border-[#E5EAF0] bg-[#FFFFFF] p-7 text-center shadow-sm space-y-4">
          <div className="mx-auto h-14 w-14 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#1F2D3D]">Production Hardware Mode Active</h1>
          <p className="text-sm text-[#2A2A33]">
            This Mobile FRS Test Terminal is locked because hospital administrators switched K-DuraCare to{' '}
            <span className="font-semibold text-[#14313A]">Production Hardware Mode</span>. Attendance is now accepted strictly from physical FRS biometric devices.
          </p>
          <button
            type="button"
            onClick={() => loadConfig(deviceKey)}
            className="w-full rounded-lg bg-[#14313A] py-2.5 text-sm font-semibold text-white"
          >
            Check Mode Status
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-[#101828] pb-10">
      {/* Mobile-First Hospital Terminal Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAECF0] bg-[#FFFFFF] px-4 py-3 shadow-xs">
        <div className="mx-auto max-w-3xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/images/logo/kanakadurga-hospital.jpg"
              alt="Kanaka Durga Hospital"
              className="h-10 w-10 rounded-lg object-cover border border-[#E5EAF0] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-bold text-[#1F2D3D] truncate">
                  Kanaka Durga Hospital · Mobile FRS
                </h1>
                <span className="rounded-full bg-[#FFFBF5] border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800 shrink-0">
                  TEST DEVICE
                </span>
              </div>
              <p className="text-[11px] text-[#2A2A33] truncate">
                {modelsReady
                  ? `Biometric Ready · ${terminalConfig?.enrolledCount ?? 0} of ${terminalConfig?.totalEmployees ?? 0} Employees Enrolled`
                  : modelStatus}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadConfig(deviceKey)}
            className="h-9 px-3 rounded-lg border border-[#E5EAF0] bg-[#F5FAFA] text-xs font-semibold text-[#14313A] flex items-center gap-1 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingConfig ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl p-4 space-y-4">
        {configError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 space-y-2">
            <p className="font-semibold">{configError}</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={deviceKey}
                onChange={(e) => setDeviceKey(e.target.value)}
                placeholder="Enter Mobile Device Key"
                className="flex-1 h-9 rounded-lg border border-[#D0D5DD] bg-white px-3 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => loadConfig(deviceKey)}
                className="px-3 rounded-lg bg-[#14313A] text-white font-semibold"
              >
                Connect
              </button>
            </div>
          </div>
        )}

        {/* Two Mode Tabs: Attendance Punch vs Enroll Any Employee */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E5EAF0] bg-[#FFFFFF] p-1.5 shadow-xs">
          <button
            type="button"
            onClick={() => setModeTab('attendance')}
            className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
              modeTab === 'attendance'
                ? 'bg-[#14313A] text-white shadow-xs'
                : 'text-[#2A2A33] hover:bg-[#F5FAFA]'
            }`}
          >
            <Scan className="w-4 h-4" /> Employee Check-In / Out
          </button>
          <button
            type="button"
            onClick={() => setModeTab('enroll')}
            className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
              modeTab === 'enroll'
                ? 'bg-[#14313A] text-white shadow-xs'
                : 'text-[#2A2A33] hover:bg-[#F5FAFA]'
            }`}
          >
            <UserPlus className="w-4 h-4" /> Enroll Employee ({terminalConfig?.enrolledCount ?? 0})
          </button>
        </div>

        {/* Shared Phone Camera Card */}
        <div className="rounded-xl border border-[#E5EAF0] bg-[#FFFFFF] p-4 shadow-xs space-y-3">
          {modeTab === 'attendance' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSessionType('CHECK_IN')}
                className={`py-2.5 rounded-lg text-xs font-bold border transition-all ${
                  sessionType === 'CHECK_IN'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-[#F5FAFA] text-[#14313A] border-[#E5EAF0]'
                }`}
              >
                CHECK-IN MODE
              </button>
              <button
                type="button"
                onClick={() => setSessionType('CHECK_OUT')}
                className={`py-2.5 rounded-lg text-xs font-bold border transition-all ${
                  sessionType === 'CHECK_OUT'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                    : 'bg-[#F5FAFA] text-[#14313A] border-[#E5EAF0]'
                }`}
              >
                CHECK-OUT MODE
              </button>
            </div>
          )}

          {/* Video Viewport */}
          <div className="relative overflow-hidden rounded-xl bg-[#101828] aspect-[4/3] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''} ${
                cameraActive ? 'block' : 'hidden'
              }`}
            />
            {!cameraActive && (
              <div className="p-6 text-center text-white space-y-2.5">
                <Smartphone className="w-10 h-10 mx-auto text-[#B7DAD7]" />
                <p className="text-sm font-semibold">Mobile Biometric Camera Ready</p>
                <p className="text-xs text-slate-300 max-w-xs mx-auto">
                  Start Live Camera for automatic hands-free scanning, or tap Phone Camera Snap if using HTTP.
                </p>
              </div>
            )}
            {cameraActive && (
              <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {scanning ? 'Matching Face...' : modeTab === 'attendance' && autoScan ? 'Live Auto-Scan Active' : 'Camera Live'}
              </div>
            )}
          </div>

          {cameraError && (
            <div className="rounded-lg bg-[#FFFBF5] border border-amber-200 p-3 text-xs text-amber-900">
              {cameraError}
            </div>
          )}

          {/* Camera Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {!cameraActive ? (
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                className="flex-1 min-w-[140px] h-10 rounded-lg bg-[#14313A] hover:bg-[#0E232A] text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Video className="w-4 h-4" /> Start Live Camera
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="h-10 px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <VideoOff className="w-4 h-4" /> Stop
                </button>
                <button
                  type="button"
                  onClick={flipCamera}
                  className="h-10 px-3.5 rounded-lg border border-[#D0D5DD] bg-white text-xs font-semibold text-[#101828] flex items-center gap-1.5"
                >
                  <FlipHorizontal2 className="w-4 h-4" /> Flip
                </button>
                {modeTab === 'attendance' ? (
                  <button
                    type="button"
                    onClick={scanCurrentVideoFrame}
                    disabled={scanning || !modelsReady}
                    className="flex-1 h-10 rounded-lg bg-[#14313A] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Scan className="w-4 h-4" /> Scan Now
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCaptureEnrollSample}
                    disabled={!modelsReady}
                    className="flex-1 h-10 rounded-lg bg-[#14313A] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" /> Capture Angle ({capturedSamples.length}/5)
                  </button>
                )}
              </>
            )}

            {/* Native Phone Camera Fallback (always works on phone even without WebRTC) */}
            <input
              ref={nativeFileInputRef}
              type="file"
              accept="image/*"
              capture={facingMode === 'user' ? 'user' : 'environment'}
              className="hidden"
              onChange={handleNativeAttendanceCapture}
            />
            <input
              ref={enrollFileInputRef}
              type="file"
              accept="image/*"
              capture={facingMode === 'user' ? 'user' : 'environment'}
              className="hidden"
              onChange={handleNativeEnrollCapture}
            />
            <button
              type="button"
              onClick={() =>
                modeTab === 'attendance'
                  ? nativeFileInputRef.current?.click()
                  : enrollFileInputRef.current?.click()
              }
              disabled={!modelsReady}
              className="flex-1 min-w-[140px] h-10 rounded-lg border border-[#E5EAF0] bg-[#F5FAFA] hover:bg-[#E7F1F1] text-[#14313A] text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4" /> Phone Camera Snap
            </button>
          </div>
        </div>

        {/* Mode 1 Output: Attendance Recognition Status & Recent Punches */}
        {modeTab === 'attendance' && (
          <div className="space-y-4">
            {lastResult && (
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  lastResult.recognized && lastResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : lastResult.recognized
                    ? 'border-amber-200 bg-[#FFFBF5] text-amber-950'
                    : 'border-rose-200 bg-rose-50 text-rose-950'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {lastResult.recognized && lastResult.ok ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                    <span>{lastResult.statusMessage || lastResult.message}</span>
                  </div>
                  {lastResult.confidence ? (
                    <span className="font-mono text-xs font-bold">{lastResult.confidence}%</span>
                  ) : null}
                </div>
                {lastResult.employee && (
                  <p className="text-xs">
                    <span className="font-bold">{lastResult.employee.employee_name}</span> ({lastResult.employee.employee_id}) •{' '}
                    {lastResult.employee.department}
                  </p>
                )}
                {lastResult.detail && <p className="text-xs opacity-90">{lastResult.detail}</p>}
              </div>
            )}

            {recentPunches.length > 0 && (
              <div className="rounded-xl border border-[#E5EAF0] bg-[#FFFFFF] p-4 shadow-xs space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#14313A]">
                  Recent Mobile FRS Punches (Synced to Admin / HR / Payroll)
                </h2>
                <div className="divide-y divide-[#EAECF0]">
                  {recentPunches.map((p) => (
                    <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-[#101828]">{p.name}</span>{' '}
                        <span className="font-mono text-[#14313A]">({p.empId})</span>
                        <div className="text-[11px] text-[#2A2A33]">{p.dept} • {p.status}</div>
                      </div>
                      <span className="font-mono font-semibold text-[#14313A]">{p.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Enroll Any Employee from Mobile Device */}
        {modeTab === 'enroll' && (
          <form
            onSubmit={handleSaveEmployeeEnrollment}
            className="rounded-xl border border-[#E5EAF0] bg-[#FFFFFF] p-4 shadow-xs space-y-3"
          >
            <div>
              <h2 className="text-sm font-bold text-[#1F2D3D]">Enroll Any Hospital Employee on Mobile Device</h2>
              <p className="text-xs text-[#2A2A33]">
                Select any employee, capture 1–3 clear face angles above, and save so they can test Check-In / Check-Out.
              </p>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#475467] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search employee name, ID, or department..."
                className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white pl-8 pr-3 text-xs"
              />
            </div>

            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs font-medium text-[#101828]"
            >
              {filteredEmployees.map((emp) => (
                <option key={emp.employee_id} value={emp.employee_id}>
                  {emp.faceEnrolled ? '✓ [Enrolled] ' : '○ '}
                  {emp.employee_id} — {emp.employee_name} ({emp.department})
                </option>
              ))}
            </select>

            {capturedSamples.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {capturedSamples.map((s, idx) => (
                  <div key={idx} className="relative w-16 rounded-lg overflow-hidden border border-[#E5EAF0]">
                    <img src={s.previewUrl} alt={s.angleLabel} className="h-16 w-16 object-cover" />
                    <div className="bg-[#F5FAFA] text-[9px] text-center font-semibold py-0.5 text-[#14313A]">
                      {Math.round(s.qualityScore)}%
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={enrolling || capturedSamples.length === 0}
              className="w-full h-11 rounded-lg bg-[#14313A] hover:bg-[#0E232A] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              {enrolling
                ? 'Encrypting & Saving Face Profile...'
                : `Save Employee Face (${capturedSamples.length} sample${capturedSamples.length === 1 ? '' : 's'})`}
            </button>
          </form>
        )}

        <p className="text-center text-[11px] text-[#475467] flex items-center justify-center gap-1.5 pt-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#14313A]" />
          Synced punches are visible exclusively to Super Admin, HR, Payroll Officer &amp; Hospital Administrator
        </p>
      </main>
    </div>
  );
}
