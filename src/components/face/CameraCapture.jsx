import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, RefreshCw } from 'lucide-react';

export default function CameraCapture({ onCapture, captureLabel = 'Capture sample', disabled = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraState, setCameraState] = useState('idle');
  const [error, setError] = useState('');
  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState('idle');
  };
  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) { setError('Camera access requires HTTPS or localhost and a supported browser.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setCameraState('live');
    } catch (cameraError) {
      setError(cameraError.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in browser settings.' : 'Unable to open camera. Check connection and other applications.');
      setCameraState('error');
    }
  };
  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => { if (blob) onCapture?.(blob); }, 'image/jpeg', 0.92);
  };
  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), []);
  return <div className="space-y-3"><div className="relative aspect-video overflow-hidden rounded-xl border border-gray-200 bg-gray-950 dark:border-gray-700"><video ref={videoRef} muted playsInline className="h-full w-full object-cover" />{cameraState !== 'live' && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400"><CameraOff className="h-9 w-9" /><span className="text-xs">Camera is not running</span></div>}{cameraState === 'live' && <span className="absolute left-3 top-3 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">Live preview</span>}</div>{error && <p role="alert" className="text-xs text-rose-600">{error}</p>}<div className="flex flex-wrap gap-2">{cameraState === 'live' ? <><button type="button" disabled={disabled} onClick={capture} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Camera className="h-4 w-4" />{captureLabel}</button><button type="button" onClick={stopCamera} className="rounded-lg border border-gray-200 px-4 py-2.5 text-xs font-semibold text-gray-700 dark:border-gray-700 dark:text-gray-200">Stop camera</button></> : <button type="button" onClick={startCamera} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white"><RefreshCw className="h-4 w-4" />Start camera</button>}</div></div>;
}
