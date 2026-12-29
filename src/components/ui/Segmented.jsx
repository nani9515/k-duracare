import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/utils';

/** A small choice with a glass thumb that stretches from one option to the next. */
export default function Segmented({ options, value, onChange, label, className }) {
  const bar = useRef(null);
  const [thumb, setThumb] = useState(null);

  useLayoutEffect(() => {
    const el = bar.current;
    const measure = () => {
      const on = el.querySelector('[aria-pressed="true"]');
      if (on) setThumb((was) => ({ left: on.offsetLeft, right: el.clientWidth - on.offsetLeft - on.offsetWidth, dir: was && was.left !== on.offsetLeft ? (on.offsetLeft > was.left ? 'right' : 'left') : was?.dir }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value, options.length]);

  return (
    <div ref={bar} role="group" aria-label={label} className={cn('tab-bar', className)}>
      {thumb && <span aria-hidden data-dir={thumb.dir} className="tab-thumb" style={{ left: thumb.left, right: thumb.right }} />}
      {options.map(({ id, label: text, icon: Icon, style, iconOnly }) => (
        <button key={id} type="button" aria-pressed={value === id} aria-label={iconOnly ? text : undefined} onClick={(e) => onChange(id, e.currentTarget)} style={style} className={cn('tab-item justify-center', value === id && 'text-ink', iconOnly && 'px-3')}>
          {Icon && <Icon className="h-4.5 w-4.5" aria-hidden />}{!iconOnly && text}
        </button>
      ))}
    </div>
  );
}
