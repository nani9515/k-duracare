/* Shared look for every Recharts chart. */
export const axis = { stroke: 'var(--ink-3)', tick: { fill: 'var(--ink-2)', fontSize: 12 }, axisLine: false, tickLine: false };
export const grid = { stroke: 'var(--line)', strokeDasharray: '3 5', vertical: false };
export const cursor = { fill: 'var(--well-2)', stroke: 'var(--line-2)' };
export const tooltipStyle = { background: 'var(--raised)', border: '1px solid var(--line-2)', borderRadius: 12, color: 'var(--ink)', fontSize: 13, boxShadow: 'var(--lift-2)' };
export const SERIES = ['var(--accent)', 'var(--info)', 'var(--warn)', 'var(--plum)', 'var(--crit)', 'var(--ok)'];

export function ChartTip({ active, payload, label, format = (v) => (typeof v === 'number' ? v.toLocaleString('en-IN') : v) }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line-2 bg-raised px-3 py-2 text-xs" style={{ boxShadow: 'var(--lift-2)' }}>
      {label !== undefined && <p className="mb-1 font-semibold">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-ink-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.payload?.fill && !p.stroke ? p.payload.fill : p.color }} aria-hidden />
          {p.name}<span className="ml-auto pl-3 font-semibold tabular-nums text-ink">{format(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
      {items.map(({ label, color }) => (
        <li key={label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden />{label}</li>
      ))}
    </ul>
  );
}

const TONES = ['accent', 'info', 'warn', 'plum', 'ok', 'crit'];

/** Fills shared by every chart: `url(#fade-accent)` under a line, `url(#hatch-accent)` for a bar.
 *  The hatched bar follows the pattern fills in Evil Charts (MIT). */
export function Fades() {
  return (
    <defs>
      {TONES.map((t) => (
        <linearGradient key={t} id={`fade-${t}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={`var(--${t})`} stopOpacity={0.42} /><stop offset="100%" stopColor={`var(--${t})`} stopOpacity={0} /></linearGradient>
      ))}
      {TONES.map((t) => (
        <pattern key={t} id={`hatch-${t}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill={`var(--${t})`} opacity="0.32" /><rect width="3" height="7" fill={`var(--${t})`} opacity="0.75" /></pattern>
      ))}
    </defs>
  );
}
