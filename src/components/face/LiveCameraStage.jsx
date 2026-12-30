import { useEffect, useRef, useState, useCallback } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  FlipHorizontal2,
  Laptop,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Usb,
  Video,
  WifiOff,
} from 'lucide-react';
import {
  listVideoInputDevices,
  openCameraStream,
  stopMediaStream,
} from '../../services/cameraService';

/**
 * Reusable Live Webcam Stage (Laptop Built-in + External USB Webcams)
 * Uses stable callback refs so parent state updates (detections, dashboard refreshes)
 * NEVER interrupt, re-trigger, or drop the live webcam stream.
 */
export default function LiveCameraStage({
  videoRef: externalVideoRef,
  overlayDetections = [],
  onStreamReady,
  onStreamStopped,
  onCameraError,
  onDeviceChange,
  isPaused = false,
  onTogglePause,
  showPauseControl = false,
  autoStart = false,
  preferredCameraType = '', // 'Built-in Webcam' | 'External USB Webcam' | ''
  mirrored = true,
  heightClass = 'aspect-video',
  children,
}) {
  const internalVideoRef = useRef(null);
  const videoRef = externalVideoRef || internalVideoRef;
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const mountedRef = useRef(true);

  // Keep latest callbacks in refs so useEffect / useCallback never tear down the camera on re-renders
  const callbacksRef = useRef({
    onStreamReady,
    onStreamStopped,
    onCameraError,
    onDeviceChange,
  });
  useEffect(() => {
    callbacksRef.current = {
      onStreamReady,
      onStreamStopped,
      onCameraError,
      onDeviceChange,
    };
  }, [onStreamReady, onStreamStopped, onCameraError, onDeviceChange]);

  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const selectedDeviceIdRef = useRef('');
  const [cameraState, setCameraState] = useState('idle'); // idle | connecting | live | error | disconnected
  const [errorInfo, setErrorInfo] = useState(null);
  const [isMirrored, setIsMirrored] = useState(mirrored);
  const [resolutionText, setResolutionText] = useState('');

  const refreshDevices = useCallback(async () => {
    try {
      const list = await listVideoInputDevices();
      if (!mountedRef.current) return list;
      setDevices(list);
      if (list.length > 0 && !selectedDeviceIdRef.current) {
        const matchPref = preferredCameraType
          ? list.find((d) => d.cameraType === preferredCameraType)
          : null;
        const chosen = matchPref || list[0];
        selectedDeviceIdRef.current = chosen.deviceId;
        setSelectedDeviceId(chosen.deviceId);
        callbacksRef.current.onDeviceChange?.(chosen);
      }
      return list;
    } catch {
      return [];
    }
  }, [preferredCameraType]);

  const stopCamera = useCallback(() => {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('idle');
    setResolutionText('');
    callbacksRef.current.onStreamStopped?.();
  }, [videoRef]);

  const startCamera = useCallback(
    async (overrideDeviceId = null) => {
      const targetId =
        overrideDeviceId !== null ? overrideDeviceId : selectedDeviceIdRef.current;
      setErrorInfo(null);
      setCameraState('connecting');

      if (streamRef.current) {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
        // Brief pause for Windows UVC drivers to release previous track cleanly
        await new Promise((r) => setTimeout(r, 120));
      }

      try {
        const stream = await openCameraStream({ deviceId: targetId || '' });
        if (!mountedRef.current) {
          stopMediaStream(stream);
          return;
        }
        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          const settings = videoTrack.getSettings?.() || {};
          if (settings.width && settings.height) {
            setResolutionText(`${settings.width}×${settings.height}`);
          }
          if (settings.deviceId) {
            selectedDeviceIdRef.current = settings.deviceId;
            setSelectedDeviceId(settings.deviceId);
          }

          videoTrack.onended = () => {
            if (!mountedRef.current) return;
            streamRef.current = null;
            setCameraState('disconnected');
            setErrorInfo({
              code: 'CAMERA_DISCONNECTED',
              title: 'Camera Hardware Disconnected',
              message:
                'The active webcam stream ended unexpectedly (USB unplugged, closed lid, or locked by another app). Click Retry Camera Access.',
            });
            callbacksRef.current.onStreamStopped?.();
          };
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch (playErr) {
            // Ignore benign AbortError if element re-played during render
            if (playErr?.name !== 'AbortError') throw playErr;
          }
          if (videoRef.current.videoWidth) {
            setResolutionText(
              `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
            );
          }
        }

        const updatedList = await listVideoInputDevices();
        if (!mountedRef.current) return;
        setDevices(updatedList);
        const activeMeta =
          updatedList.find(
            (d) => d.deviceId === (videoTrack?.getSettings?.()?.deviceId || targetId)
          ) ||
          updatedList[0] || {
            deviceId: targetId || 'default',
            label: videoTrack?.label || 'Laptop Webcam',
            cameraType: 'Built-in Webcam',
          };

        callbacksRef.current.onDeviceChange?.(activeMeta);
        setCameraState('live');
        callbacksRef.current.onStreamReady?.(stream, activeMeta);
      } catch (errObj) {
        if (!mountedRef.current) return;
        const mapped = errObj?.title
          ? errObj
          : {
              code: 'CAMERA_ERROR',
              title: 'Camera Error',
              message: errObj?.message || 'Unable to start webcam.',
            };
        setErrorInfo(mapped);
        setCameraState('error');
        callbacksRef.current.onCameraError?.(mapped);
      }
    },
    [videoRef]
  );

  // Switch camera on dropdown change (if currently live, hot-swap immediately)
  const handleSelectDevice = async (newDeviceId) => {
    selectedDeviceIdRef.current = newDeviceId;
    setSelectedDeviceId(newDeviceId);
    const meta = devices.find((d) => d.deviceId === newDeviceId);
    if (meta) callbacksRef.current.onDeviceChange?.(meta);
    if (cameraState === 'live') {
      await startCamera(newDeviceId);
    }
  };

  // Monitor USB camera plug/unplug events
  useEffect(() => {
    mountedRef.current = true;
    refreshDevices();
    const handleHardwareChange = () => {
      refreshDevices();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handleHardwareChange);
    return () => {
      mountedRef.current = false;
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleHardwareChange);
    };
  }, [refreshDevices]);

  // Auto-start if configured & clean up tracks on unmount / tab close
  useEffect(() => {
    if (autoStart) {
      startCamera();
    }
    const handleUnload = () => stopMediaStream(streamRef.current);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      if (streamRef.current) {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
        callbacksRef.current.onStreamStopped?.();
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Draw live AI bounding boxes onto overlaid canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext('2d');
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw;
      canvas.height = vh;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (cameraState !== 'live' || !overlayDetections?.length) return;

    for (const det of overlayDetections) {
      if (!det.box) continue;
      const { width, height } = det.box;
      const drawX = isMirrored ? vw - (det.box.x + width) : det.box.x;
      const drawY = det.box.y;

      let stroke = '#10b981';
      let bg = 'rgba(16, 185, 129, 0.9)';
      if (det.outcome === 'UNRECOGNIZED' || det.outcome === 'SPOOF_REJECTED' || det.outcome === 'CHECKOUT_REJECTED_NO_CHECKIN') {
        stroke = '#ef4444';
        bg = 'rgba(239, 68, 68, 0.92)';
      } else if (
        det.outcome === 'UNCERTAIN_MANUAL_REVIEW' ||
        det.outcome === 'PENDING_REVIEW' ||
        det.outcome === 'LEAVE_BLOCKED' ||
        det.outcome === 'ALREADY_CHECKED_IN' ||
        det.outcome === 'ALREADY_COMPLETED'
      ) {
        stroke = '#f59e0b';
        bg = 'rgba(245, 158, 11, 0.92)';
      } else if (!det.outcome) {
        stroke = '#38bdf8';
        bg = 'rgba(14, 165, 233, 0.88)';
      }

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.strokeRect(drawX, drawY, width, height);

      const tick = Math.min(18, width * 0.22);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(drawX, drawY + tick);
      ctx.lineTo(drawX, drawY);
      ctx.lineTo(drawX + tick, drawY);
      ctx.moveTo(drawX + width - tick, drawY);
      ctx.lineTo(drawX + width, drawY);
      ctx.lineTo(drawX + width, drawY + tick);
      ctx.moveTo(drawX, drawY + height - tick);
      ctx.lineTo(drawX, drawY + height);
      ctx.lineTo(drawX + tick, drawY + height);
      ctx.moveTo(drawX + width - tick, drawY + height);
      ctx.lineTo(drawX + width, drawY + height);
      ctx.lineTo(drawX + width, drawY + height - tick);
      ctx.stroke();

      const labelText = det.label || det.trackId || 'Face Detected';
      ctx.font = 'bold 14px ui-sans-serif, system-ui, sans-serif';
      const textWidth = ctx.measureText(labelText).width;
      const boxY = Math.max(24, drawY - 8);
      ctx.fillStyle = bg;
      ctx.fillRect(drawX, boxY - 22, textWidth + 16, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(labelText, drawX + 8, boxY - 5);
    }
  }, [overlayDetections, cameraState, isMirrored, videoRef]);

  const activeDevice = devices.find((d) => d.deviceId === selectedDeviceId);

  return (
    <div className="space-y-3">
      {/* Camera Device Selector & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5EAF0] bg-[#F7F9FB] p-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5FAFA] text-[#14313A]">
            {activeDevice?.isExternalUsb ? (
              <Usb className="h-4 w-4" />
            ) : (
              <Laptop className="h-4 w-4" />
            )}
          </div>
          <select
            value={selectedDeviceId}
            onChange={(e) => handleSelectDevice(e.target.value)}
            aria-label="Select laptop or USB camera"
            className="w-full rounded-lg border border-[#E5EAF0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#101828] outline-none focus:border-[#14313A]"
          >
            {devices.length === 0 ? (
              <option value="">Default Laptop / USB Camera</option>
            ) : (
              devices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  [{d.cameraType}] {d.label}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={refreshDevices}
            title="Refresh connected cameras"
            className="rounded-lg border border-[#E5EAF0] bg-white p-1.5 text-[#2A2A33] hover:text-[#14313A] transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Status Pill */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border ${
              cameraState === 'live'
                ? isPaused
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : cameraState === 'connecting'
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : cameraState === 'error' || cameraState === 'disconnected'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-gray-100 text-gray-600 border-gray-200'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                cameraState === 'live'
                  ? isPaused
                    ? 'bg-amber-500'
                    : 'bg-emerald-500 animate-pulse'
                  : cameraState === 'connecting'
                  ? 'bg-sky-500 animate-ping'
                  : cameraState === 'error' || cameraState === 'disconnected'
                  ? 'bg-rose-500'
                  : 'bg-gray-400'
              }`}
            />
            {cameraState === 'live'
              ? isPaused
                ? `LIVE · PAUSED ${resolutionText ? `(${resolutionText})` : ''}`
                : `CAMERA LIVE ${resolutionText ? `(${resolutionText})` : ''}`
              : cameraState === 'connecting'
              ? 'Requesting Camera Access...'
              : cameraState === 'disconnected'
              ? 'Disconnected'
              : cameraState === 'error'
              ? errorInfo?.code || 'Error'
              : 'Camera Standby'}
          </span>
        </div>
      </div>

      {/* Live Video + Canvas Overlay Stage */}
      <div
        className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-[#E5EAF0] bg-[#0B1619] shadow-inner`}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          onLoadedMetadata={() => {
            if (videoRef.current?.videoWidth) {
              setResolutionText(
                `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
              );
            }
          }}
          className={`h-full w-full object-cover transition-transform ${
            isMirrored ? '-scale-x-100' : ''
          }`}
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />

        {/* Idle / Error / Disconnected Overlays */}
        {cameraState === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0B1619]/90 p-6 text-center text-white">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#14313A]/60 border border-[#E5EAF0]">
              <Camera className="h-7 w-7 text-[#B7DAD7]" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Laptop Webcam Ready</p>
              <p className="mt-1 max-w-md text-xs text-slate-300">
                Click <strong>Grant Access &amp; Start Camera</strong> below to turn on the webcam and automatically mark attendance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startCamera()}
              className="mt-1 inline-flex items-center gap-2 rounded-xl bg-[#14313A] px-5 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#3a626b] border border-[#E5EAF0] transition-all cursor-pointer"
            >
              <Video className="h-4 w-4 text-[#B7DAD7]" />
              Grant Access &amp; Start Camera
            </button>
          </div>
        )}

        {(cameraState === 'error' || cameraState === 'disconnected') && errorInfo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/95 p-6 text-center text-white">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400">
              {cameraState === 'disconnected' ? (
                <WifiOff className="h-6 w-6" />
              ) : errorInfo.code === 'PERMISSION_DENIED' ? (
                <ShieldAlert className="h-6 w-6" />
              ) : (
                <AlertTriangle className="h-6 w-6" />
              )}
            </div>
            <div className="max-w-md">
              <h4 className="text-sm font-bold text-rose-300">{errorInfo.title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{errorInfo.message}</p>
            </div>
            <button
              type="button"
              onClick={() => startCamera()}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-all cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Camera Access
            </button>
          </div>
        )}

        {children}
      </div>

      {/* Camera Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {cameraState === 'live' ? (
            <>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-all cursor-pointer"
              >
                <CameraOff className="h-3.5 w-3.5" />
                Stop Camera
              </button>
              {showPauseControl && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    isPaused
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  {isPaused ? 'Resume Recognition' : 'Pause Recognition'}
                </button>
              )}
              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const idx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
                    const next = devices[(idx + 1) % devices.length];
                    if (next) handleSelectDevice(next.deviceId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5EAF0] bg-[#F5FAFA] px-3.5 py-2 text-xs font-bold text-[#14313A] hover:bg-[#d8ebea] transition-all cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Switch Camera
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => startCamera()}
              disabled={cameraState === 'connecting'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14313A] px-4 py-2 text-xs font-bold text-white hover:bg-[#233d43] transition-all disabled:opacity-50 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-[#B7DAD7]" />
              {cameraState === 'connecting' ? 'Starting Camera...' : 'Start Camera'}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsMirrored((m) => !m)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
            isMirrored
              ? 'border-[#E5EAF0] bg-[#F5FAFA] text-[#14313A]'
              : 'border-[#E5EAF0] bg-white text-[#2A2A33]'
          }`}
          title="Mirror camera preview"
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" />
          Mirror: {isMirrored ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
