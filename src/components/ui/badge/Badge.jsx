import { cn } from '@/utils';

const TONE = { primary: 'accent', success: 'ok', error: 'crit', warning: 'warn', info: 'info', purple: 'plum' };
const LIGHT = {
  accent: 'bg-accent-soft text-accent-ink', ok: 'bg-ok-soft text-ok-ink', crit: 'bg-crit-soft text-crit-ink',
  warn: 'bg-warn-soft text-warn-ink', info: 'bg-info-soft text-info-ink', plum: 'bg-plum-soft text-plum-ink',
};
const SOLID = {
  accent: 'bg-accent text-on-accent', ok: 'bg-ok text-on-accent', crit: 'bg-crit text-on-accent',
  warn: 'bg-warn text-on-accent', info: 'bg-info text-on-accent', plum: 'bg-plum text-on-accent',
};
const SIZES = { sm: 'px-2 py-0.5 text-2xs', md: 'px-2.5 py-0.5 text-2xs', lg: 'px-3 py-1 text-xs' };

export default function Badge({ variant = 'light', color = 'primary', size = 'md', startIcon, endIcon, children, className = '' }) {
  const tone = TONE[color];
  const look = tone ? (variant === 'solid' ? SOLID : LIGHT)[tone] : 'bg-well-2 text-ink-2';
  return (
    <span className={cn('inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full font-semibold', SIZES[size] || SIZES.md, look, className)}>
      {startIcon && <span className="inline-flex shrink-0">{startIcon}</span>}
      {children}
      {endIcon && <span className="inline-flex shrink-0">{endIcon}</span>}
    </span>
  );
}
