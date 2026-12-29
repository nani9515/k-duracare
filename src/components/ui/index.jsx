import NumberFlow from '@number-flow/react';
import { cn } from '@/utils';

export { default as Modal } from './Modal';
export { default as Tabs, TabPanel } from './Tabs';
export { default as Badge } from './badge/Badge';
export { default as Button } from './button/Button';

export const TONES = {
  neutral: { ink: 'text-ink', soft: 'bg-well-2 text-ink-2', solid: 'bg-ink-3' },
  accent: { ink: 'text-accent-ink', soft: 'bg-accent-soft text-accent-ink', solid: 'bg-accent' },
  ok: { ink: 'text-ok-ink', soft: 'bg-ok-soft text-ok-ink', solid: 'bg-ok' },
  warn: { ink: 'text-warn-ink', soft: 'bg-warn-soft text-warn-ink', solid: 'bg-warn' },
  crit: { ink: 'text-crit-ink', soft: 'bg-crit-soft text-crit-ink', solid: 'bg-crit' },
  info: { ink: 'text-info-ink', soft: 'bg-info-soft text-info-ink', solid: 'bg-info' },
  plum: { ink: 'text-plum-ink', soft: 'bg-plum-soft text-plum-ink', solid: 'bg-plum' },
};

/** Maps the many status words in the data to one tone, so colour means the same thing everywhere. */
export function toneFor(status = '') {
  const s = String(status).toLowerCase();
  if (/critical|absent|reject|offline|expired|stat\b|overdue|fail|ventilat/.test(s)) return 'crit';
  if (/pending|late|due|waiting|degraded|observation|review|half|prep|active wash|drying|next/.test(s)) return 'warn';
  if (/progress|processing|consult|scheduled|leave|received|registered|confirmed|arrived|monitoring|duty|inpatient/.test(s)) return 'info';
  if (/present|stable|complet|approved|clean|online|ready|on post|patrol|active|resolved|certified|sent|available|paid|processed|published/.test(s)) return 'ok';
  return 'neutral';
}

export function Pill({ tone, dot = false, children, className }) {
  const t = TONES[tone || (typeof children === 'string' ? toneFor(children) : 'neutral')];
  return (
    <span className={cn('pill', t.soft, className)}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', t.solid)} aria-hidden />}
      {children}
    </span>
  );
}

export function Card({ title, description, action, icon: Icon, children, className, bodyClassName, flush = false, as: Tag = 'section' }) {
  return (
    <Tag className={cn('surface min-w-0', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pb-1 pt-5 sm:px-6">
          {Icon && <Icon className="h-5 w-5 shrink-0 text-accent" aria-hidden />}
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.0625rem] font-semibold leading-snug">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-ink-2">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn(flush ? 'pt-3' : 'p-5 sm:p-6', title && !flush && 'pt-4 sm:pt-4', bodyClassName)}>{children}</div>
    </Tag>
  );
}

export function AnimatedNumber({ value, ...props }) {
  return typeof value === 'number' ? <NumberFlow value={value} locales="en-IN" {...props} /> : value;
}

/** A row of related figures on one surface, instead of a wall of identical cards. */
export function StatStrip({ items, className }) {
  return (
    <dl className={cn('surface grid grid-cols-2 overflow-hidden', items.length % 3 === 0 ? 'md:grid-cols-3' : 'md:grid-cols-4', className)}>
      {items.map(({ label, value, note, tone = 'neutral', icon: Icon, suffix, meter }) => (
        <div key={label} className="flex flex-col border-b border-r border-line px-5 py-4 -mb-px -mr-px sm:px-6 sm:py-5">
          <dt className="flex items-center gap-2 text-sm text-ink-2">
            {Icon && <Icon className={cn('h-4 w-4 shrink-0', TONES[tone].ink)} aria-hidden />}
            {label}
          </dt>
          <dd className={cn('mt-1 text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums', TONES[tone].ink)}>
            <AnimatedNumber value={value} />{suffix && <span className="text-base font-medium text-ink-3">{suffix}</span>}
          </dd>
          {typeof meter === 'number' && <Meter value={meter} tone={tone === 'neutral' ? 'accent' : tone} className="mt-2" label={label} />}
          {note && <dd className="mt-1 text-xs text-ink-2">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Meter({ value, tone = 'accent', label, className }) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className={cn('h-1.5 overflow-hidden rounded-full bg-well-2', className)}>
      <div className={cn('h-full origin-left rounded-full transition-transform duration-700 ease-out-soft', TONES[tone].solid)} style={{ transform: `scaleX(${Math.max(0, Math.min(100, value)) / 100})` }} />
    </div>
  );
}

/** Circular progress for one headline ratio. */
export function Ring({ value, size = 132, stroke = 11, tone = 'accent', children, label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--well-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(--${tone})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} style={{ transition: 'stroke-dashoffset 0.9s var(--ease-out-soft)' }} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  );
}

export function DataTable({ columns, rows, rowKey, empty, caption, onRowClick }) {
  if (!rows.length) return empty || <EmptyState title="Nothing here yet" />;
  return (
    <div className="custom-scrollbar overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map((c) => <th key={c.key} scope="col" className={c.className}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={rowKey ? rowKey(row, i) : row.id ?? i} onClick={onRowClick ? () => onRowClick(row) : undefined} className={onRowClick && 'cursor-pointer'}>
              {columns.map((c) => <td key={c.key} className={c.className}>{c.render ? c.render(row, i) : row[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-well-2 text-ink-3"><Icon className="h-6 w-6" aria-hidden /></span>}
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Avatar({ name = '', initials, size = 'md', tone = 'accent', className }) {
  const text = initials || name.replace(/^(Mr|Mrs|Ms|Dr|Sri)\.?\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
  const sizes = { sm: 'h-8 w-8 text-2xs', md: 'h-10 w-10 text-xs', lg: 'h-14 w-14 text-base', xl: 'h-20 w-20 text-2xl' };
  return <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full font-semibold', TONES[tone].soft, sizes[size], className)}>{text}</span>;
}

export function Switch({ checked, onChange, label, description, disabled }) {
  return (
    <label className={cn('flex min-h-11 items-center gap-4 py-2', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-ink-2">{description}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200', checked ? 'border-transparent bg-accent' : 'border-line-2 bg-well-2')}>
        <span className={cn('absolute left-[3px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white shadow-theme-sm transition-transform duration-200 ease-out-soft', checked && 'translate-x-5')} />
      </button>
    </label>
  );
}

export function Field({ label, hint, error, required, children }) {
  return (
    <label className="block">
      <span className="input-label">{label}{required && <span className="font-normal text-ink-2"> (required)</span>}</span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-xs text-ink-2">{hint}</span>}
      {error && <span className="mt-1.5 block text-xs font-medium text-crit-ink">{error}</span>}
    </label>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-9 w-56" />
      <div className="skeleton h-28" />
      <div className="grid gap-5 lg:grid-cols-3"><div className="skeleton h-72 lg:col-span-2" /><div className="skeleton h-72" /></div>
    </div>
  );
}
