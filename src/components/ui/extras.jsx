import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, Sparkles } from 'lucide-react';
import { cn } from '@/utils';

export function SearchBox({ value, onChange, label, placeholder = label, className }) {
  return (
    <div className={cn('relative min-w-52 flex-1', className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink-3" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} className="input-field pl-11" />
    </div>
  );
}

export function Pick({ label, value, onChange, options, className }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn('input-field w-auto', className)}>
      {options.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o[0]} value={o[0]}>{o[1]}</option>))}
    </select>
  );
}

/** Rows for the current page plus the pager that moves between them. */
export function usePager(rows, size) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages);
  return {
    rows: rows.slice((at - 1) * size, at * size),
    pager: rows.length > size && (
      <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 sm:px-6">
        <p className="text-sm tabular-nums text-ink-2" aria-live="polite">{(at - 1) * size + 1} to {Math.min(at * size, rows.length)} of {rows.length}</p>
        <div className="flex items-center gap-2">
          <button type="button" disabled={at === 1} onClick={() => setPage(at - 1)} className="btn-secondary btn-sm"><ChevronLeft className="h-4 w-4" aria-hidden />Previous</button>
          <button type="button" disabled={at === pages} onClick={() => setPage(at + 1)} className="btn-secondary btn-sm">Next<ChevronRight className="h-4 w-4" aria-hidden /></button>
        </div>
      </nav>
    ),
  };
}

/** Tabs that live in the address bar, so links and Back work. */
export function useRouteTab(paths) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const value = useMemo(() => Object.entries(paths).filter(([, p]) => pathname === p || pathname.startsWith(`${p}/`)).sort((a, b) => b[1].length - a[1].length)[0]?.[0] || Object.keys(paths)[0], [paths, pathname]);
  return [value, (id) => navigate(paths[id])];
}

/** A shift's own colour, mixed so it reads on light and dark. */
export const shiftSoft = (s) => ({ background: `color-mix(in oklch, ${s.color} 24%, var(--raised))`, color: `color-mix(in oklch, ${s.color} 34%, var(--ink))` });
export const shiftShort = (s) => (s.id.length <= 4 ? s.id : s.id.slice(0, 3));

export function ShiftChip({ shift, className }) {
  if (!shift) return <span className={cn('inline-grid h-9 w-12 place-items-center rounded-xl text-xs text-ink-2', className)}>Off</span>;
  return <span title={`${shift.name}, ${shift.start} to ${shift.end}`} style={shiftSoft(shift)} className={cn('inline-grid h-9 w-12 place-items-center rounded-xl text-xs font-semibold', className)}>{shiftShort(shift)}<span className="sr-only"> {shift.name}</span></span>;
}

/** Something the AI noticed. A person still decides. */
export function AiNote({ children, className }) {
  return <p className={cn('flex gap-2.5 rounded-2xl bg-accent-soft px-4 py-3 text-sm', className)}><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden /><span><span className="sr-only">AI note: </span>{children}</span></p>;
}
