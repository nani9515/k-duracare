import { useEffect, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { createStore } from '../utils/store';
import { useTick } from '../data/live';
import CameraFeed from './CameraFeed';
import { cn } from '@/utils';

/** Cameras this computer feeds from its own webcam. Kept here only: another screen has a different webcam. */
export const ownCameras = createStore('kd_own_cameras', {});

const isVideo = (url) => /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(url);

function Webcam({ label }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stream; let gone = false;
    const el = video.current;
    (navigator.mediaDevices?.getUserMedia({ video: { width: 1280 }, audio: false }) ?? Promise.reject(new Error('none')))
      .then((s) => { if (gone) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; el.srcObject = s; el.play().catch(() => {}); })
      .catch((e) => { if (!gone) setError(e.name === 'NotAllowedError' ? 'Allow the camera in your browser' : 'No camera found on this computer'); });
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return error ? <Problem>{error}</Problem> : <video ref={video} muted playsInline aria-label={label} className="absolute inset-0 h-full w-full object-cover" />;
}

const Problem = ({ children }) => <span className="absolute inset-0 grid place-content-center justify-items-center gap-2 px-4 text-center text-sm font-medium"><TriangleAlert className="h-7 w-7" aria-hidden />{children}</span>;

function Stream({ url, label }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Problem>No picture from this address</Problem>;
  return isVideo(url) ? <video src={url} autoPlay muted loop playsInline aria-label={label} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
    : <img src={url} alt={label} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />;
}

const Clock = () => { useTick(1000); return new Date().toLocaleTimeString('en-IN', { hour12: false }); };

/** One camera's picture from wherever it is set to come from: the sample clip, a network stream or this computer's webcam. */
export default function LiveFeed({ cam, children, className, clock = true }) {
  const own = ownCameras.use()[cam.id];
  const off = cam.status === 'Offline';
  const stream = !own && cam.source === 'stream' && cam.url;
  const live = !off && (own || stream);
  const inner = <>{clock && !off && <span className="absolute right-3 top-3 text-xs tabular-nums"><Clock /></span>}{children}</>;
  if (!live) return <CameraFeed src={off ? null : cam.videoUrl} startAt={cam.startAt} flip={cam.flip} weak={cam.status === 'Degraded'} offline={off} label={`${cam.name} sample footage`} className={className}>{inner}</CameraFeed>;
  return (
    <div className={cn('dark relative aspect-video overflow-hidden bg-[oklch(0.2_0.02_262)] text-white', className)}>
      {own ? <Webcam label={cam.name} /> : <Stream key={cam.url} url={cam.url} label={cam.name} />}
      <span className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-black/35" aria-hidden />
      {inner}
    </div>
  );
}
