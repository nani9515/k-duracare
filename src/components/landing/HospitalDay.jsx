import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/utils';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The scene is costly to build, so it waits a minute after leaving in case someone comes straight back.
let kept = null;
let farewell;
function borrow(createHospital) {
  clearTimeout(farewell);
  const fresh = !kept;
  if (fresh) {
    const el = document.createElement('canvas');
    el.className = 'absolute inset-0 h-full w-full';
    kept = { el, scene: createHospital(el) };
  }
  return { ...kept, fresh };
}
function giveBack() {
  kept.scene.setVisible(false);
  kept.el.remove();
  farewell = setTimeout(() => { kept.scene.dispose(); kept = null; }, 60_000);
}

/** The living 3D hospital behind the headline. Falls back to a painted sky. */
export default function HospitalDay({ hour, running, className }) {
  const frame = useRef(null);
  const scene = useRef(null);
  const latest = useRef({ hour, running });
  const [ready, setReady] = useState(Boolean(kept));
  latest.current = { hour, running };

  useLayoutEffect(() => {
    let gone = false;
    let cleanup = () => {};
    const show = (createHospital) => {
      if (gone) return;
      const still = calm();
      const { el, scene: s, fresh } = borrow(createHospital);
      const box = frame.current;
      box.append(el);
      scene.current = s;
      if (still) s.skipIntro();
      const now = latest.current.hour;
      if (fresh) s.setHour(still ? now : now - 3.5, true);
      const measure = () => { const r = box.getBoundingClientRect(); if (r.width) s.resize(r.width, r.height); };
      s.setVisible(true);
      measure();
      s.setHour(now, !fresh);
      s.setRunning(latest.current.running);
      const size = new ResizeObserver(measure);
      size.observe(box);
      const view = new IntersectionObserver(([entry]) => s.setVisible(entry.isIntersecting));
      view.observe(box);
      const move = (e) => { if (e.pointerType === 'mouse' && !still) s.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
      addEventListener('pointermove', move, { passive: true });
      cleanup = () => { size.disconnect(); view.disconnect(); removeEventListener('pointermove', move); giveBack(); scene.current = null; };
      setReady(true);
    };
    if (kept) show();
    else import('./hospitalScene').then(({ createHospital }) => show(createHospital)).catch(() => { /* No WebGL: the painted sky stays. */ });
    return () => { gone = true; cleanup(); };
  }, []);

  useEffect(() => { scene.current?.setHour(hour); }, [hour]);
  useEffect(() => { scene.current?.setRunning(running); }, [running]);

  return (
    <div className={cn('hero-sky-paint', className)} aria-hidden>
      <div ref={frame} className={cn('absolute inset-0 transition-opacity duration-1000', ready ? 'opacity-100' : 'opacity-0')} />
    </div>
  );
}
