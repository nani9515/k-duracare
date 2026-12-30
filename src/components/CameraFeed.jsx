import { useEffect, useRef } from 'react';
import { Pause, WifiOff } from 'lucide-react';
import { cn } from '@/utils';

/** Camera footage that only plays while it is on screen. Text over it is always light on dark. */
export default function CameraFeed({ src, label, offline, startAt = 0, flip, weak, children, className }) {
  const video = useRef(null);
  const still = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    const el = video.current;
    if (!el || still) return undefined;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, [src, still]);
  return (
    <div className={cn('dark relative aspect-video overflow-hidden bg-[oklch(0.2_0.02_262)] text-white', className)}>
      {src ? <video ref={video} key={src} src={src} loop muted playsInline preload="metadata" aria-label={label} onLoadedMetadata={(e) => { if (startAt) e.currentTarget.currentTime = startAt * e.currentTarget.duration; }} className={cn('absolute inset-0 h-full w-full object-cover', flip && '-scale-x-100', weak && 'blur-[1.5px] contrast-75')} />
        : <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-sm font-medium">{offline ? <WifiOff className="h-7 w-7" aria-hidden /> : <Pause className="h-7 w-7" aria-hidden />}{offline ? 'Camera offline' : 'No footage in this demo'}</div>}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-black/35" aria-hidden />
      {children}
    </div>
  );
}
