import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The living 3D hospital behind the headline. Falls back to a painted sky. */
export default function HospitalDay({ hour, running, className }) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const latest = useRef({ hour, running });
  const [ready, setReady] = useState(false);
  latest.current = { hour, running };

  useEffect(() => {
    let gone = false;
    let cleanup = () => {};
    import('./hospitalScene').then(({ createHospital }) => {
      if (gone) return;
      const el = canvas.current;
      const still = calm();
      const s = createHospital(el);
      scene.current = s;
      if (still) s.skipIntro();
      const now = latest.current.hour;
      s.setHour(still ? now : now - 3.5, true);
      const measure = () => { const r = el.parentElement.getBoundingClientRect(); if (r.width) s.resize(r.width, r.height); };
      measure();
      s.setHour(now);
      s.setRunning(latest.current.running);
      const size = new ResizeObserver(measure);
      size.observe(el.parentElement);
      const view = new IntersectionObserver(([entry]) => s.setVisible(entry.isIntersecting));
      view.observe(el);
      const move = (e) => { if (e.pointerType === 'mouse' && !still) s.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
      addEventListener('pointermove', move, { passive: true });
      cleanup = () => { size.disconnect(); view.disconnect(); removeEventListener('pointermove', move); s.dispose(); scene.current = null; };
      setReady(true);
    }).catch(() => { /* No WebGL: the painted sky stays. */ });
    return () => { gone = true; cleanup(); };
  }, []);

  useEffect(() => { scene.current?.setHour(hour); }, [hour]);
  useEffect(() => { scene.current?.setRunning(running); }, [running]);

  return (
    <div className={cn('hero-sky-paint', className)} aria-hidden>
      <canvas ref={canvas} className={cn('absolute inset-0 h-full w-full transition-opacity duration-1000', ready ? 'opacity-100' : 'opacity-0')} />
    </div>
  );
}
