import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/utils';

/** Segmented tabs. Arrow keys move, Home/End jump. Pair with <TabPanel>. */
export default function Tabs({ tabs, value, onChange, label = 'Sections', id = 'tabs', className }) {
  const bar = useRef(null);
  const [thumb, setThumb] = useState(null);
  const signature = tabs.map((t) => `${t.id}${t.count ?? ''}`).join('|');

  useLayoutEffect(() => {
    const el = bar.current;
    const measure = () => {
      const active = el?.querySelector('[aria-selected="true"]');
      if (!active) return;
      setThumb((was) => ({
        left: active.offsetLeft,
        right: Math.max(el.scrollWidth, el.clientWidth) - active.offsetLeft - active.offsetWidth,
        dir: was && was.left !== active.offsetLeft ? (active.offsetLeft > was.left ? 'right' : 'left') : was?.dir,
      }));
      if (active.offsetLeft < el.scrollLeft || active.offsetLeft + active.offsetWidth > el.scrollLeft + el.clientWidth) {
        el.scrollTo({ left: active.offsetLeft - 24, behavior: 'smooth' });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [value, signature]);

  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === value);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    onChange(tab.id);
    requestAnimationFrame(() => bar.current?.querySelector(`#${id}-${tab.id}`)?.focus());
  };

  return (
    <div ref={bar} role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn('tab-bar no-print', className)}>
      {thumb && <span aria-hidden data-dir={thumb.dir} className="tab-thumb" style={{ left: thumb.left, right: thumb.right }} />}
      {tabs.map(({ id: tabId, label: text, icon: Icon, count }) => {
        const selected = tabId === value;
        return (
          <button
            key={tabId}
            id={`${id}-${tabId}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${id}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tabId)}
            className="tab-item"
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
            {text}
            {count > 0 && <span className="rounded-full bg-accent-soft px-1.5 text-2xs font-semibold text-accent-ink tabular-nums">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ id = 'tabs', value, className, children }) {
  return (
    <div key={value} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${value}`} className={cn('animate-fade-in', className)}>
      {children}
    </div>
  );
}
