import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { AnimatedNumber, TONES } from '../ui';
import { cn } from '@/utils';

export function useNow(interval = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}

export const greeting = (hour) => (hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening');

export function firstName(name = '') {
  const doctor = /^Dr\.?\s/i.test(name);
  const words = name.replace(/^(Mr|Mrs|Ms|Dr|Sri)\.?\s+/i, '').split(/\s+/).filter((w) => !/^[A-Z]\.$/.test(w));
  return doctor ? `Dr ${words.at(-1)}` : words[0];
}

const to12 = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;

/** 24 hours on one line: the shift, and where "now" falls in it. */
function ShiftLine({ shift, now }) {
  const hour = now.getHours() + now.getMinutes() / 60;
  const { from, to, name } = shift;
  const wraps = to <= from;
  const inside = wraps ? hour >= from || hour < to : hour >= from && hour < to;
  const remaining = inside ? (to - hour + 24) % 24 : 0;
  const status = inside
    ? `${Math.floor(remaining) ? `${Math.floor(remaining)}h ` : ''}${Math.round((remaining % 1) * 60)}m left`
    : `Starts at ${to12(from)}`;
  const spans = wraps ? [[from, 24], [0, to]] : [[from, to]];

  return (
    <div className="w-full shrink-0 lg:w-[23rem]">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{name}</span>
        <span className="tabular-nums text-ink-2">{status}</span>
      </div>
      <div className="relative mt-3 h-3 rounded-full bg-well-2" role="img" aria-label={`${name}, ${to12(from)} to ${to12(to)}. ${status}.`}>
        {spans.map(([a, b]) => <span key={a} className="absolute inset-y-0 rounded-full bg-accent" style={{ left: `${(a / 24) * 100}%`, width: `${((b - a) / 24) * 100}%` }} />)}
        <span className="absolute top-1/2 h-7 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-white/50 backdrop-blur-[2px]" style={{ left: `${(hour / 24) * 100}%`, boxShadow: '0 0 0 1px var(--line-2), 0 4px 12px -2px oklch(0.2 0.05 192 / .4)' }} />
      </div>
      <div className="relative mt-3 h-4 text-xs text-ink-2 tabular-nums" aria-hidden>
        {[from, to].map((h) => <span key={h} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${(h / 24) * 100}%` }}>{to12(h)}</span>)}
      </div>
    </div>
  );
}

export const SHIFT = {
  A: { name: 'Morning shift', from: 7, to: 14 },
  B: { name: 'Evening shift', from: 13, to: 20 },
  C: { name: 'Night shift', from: 19, to: 8 },
  G: { name: 'General shift', from: 9, to: 17 },
};

/** Opening panel of every dashboard: who, when, the day's figures, and the main action. */
export default function DashboardHero({ title, detail, stats = [], action, shift, children }) {
  const { user } = useAuth();
  const now = useNow();
  return (
    <section className="hero-sky surface overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 px-5 pb-6 pt-6 sm:px-8 sm:pt-8">
        <div className="min-w-0 max-w-2xl flex-1 basis-80">
          <p className="text-sm text-ink-2">{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-1 text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.028em]">
            {greeting(now.getHours())}, {firstName(user?.name)}
          </h1>
          <p className="mt-2 text-ink-2"><span className="font-semibold text-ink">{title}</span>{detail && <>. {detail}</>}</p>
          {action && <div className="mt-5 flex flex-wrap gap-2">{action}</div>}
        </div>
        {shift && <ShiftLine shift={shift} now={now} />}
        {children}
      </div>
      {stats.length > 0 && (
        <dl className={cn('grid grid-cols-2 overflow-hidden border-t border-line bg-well', { 3: 'md:grid-cols-3', 5: 'md:grid-cols-5' }[stats.length] || 'md:grid-cols-4')}>
          {stats.map(({ label, value, unit, note, tone = 'neutral' }) => (
            <div key={label} className="-mb-px -mr-px flex flex-col border-b border-r border-line px-5 py-4 sm:px-8 sm:py-5">
              <dt className="text-sm text-ink-2">{label}</dt>
              <dd className={cn('mt-1 text-[1.6rem] font-semibold leading-tight tracking-tight tabular-nums', TONES[tone].ink)}>
                <AnimatedNumber value={value} />{unit && <span className="ml-1.5 text-sm font-medium tracking-normal text-ink-2">{unit}</span>}
              </dd>
              {note && <dd className="mt-1 text-xs text-ink-2">{note}</dd>}
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** List row used by every dashboard work list. */
export function WorkRow({ lead, title, detail, meta, trailing, done }) {
  return (
    <li className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors sm:px-6', done && 'bg-ok-soft')}>
      {lead}
      <div className="min-w-0 flex-1 basis-60">
        <p className={cn('font-semibold leading-snug', done && 'text-ink-2 line-through decoration-ink-3')}>{title}</p>
        {detail && <p className="mt-0.5 text-sm text-ink-2">{detail}</p>}
        {meta && <p className="mt-0.5 text-xs text-ink-2">{meta}</p>}
      </div>
      {trailing && <div className="flex flex-wrap items-center gap-3">{trailing}</div>}
    </li>
  );
}
