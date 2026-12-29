import { useId } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/utils';

/** A glass bead on a small sky: the sun folds its rays and becomes the moon. */
export default function ThemeToggleButton({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const mask = `moon-${useId().replace(/\W/g, '')}`;
  return (
    <button type="button" role="switch" aria-checked={isDark} aria-label="Dark theme" onClick={toggleTheme} className={cn('theme-switch', className)}>
      <span className="ts-night" />
      <span className="ts-bead">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <mask id={mask}><rect width="24" height="24" fill="#fff" /><circle className="ts-bite" cx="17" cy="8" r="7.5" fill="#000" /></mask>
          <g className="ts-rays" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M12 1.6v2" transform={`rotate(${a} 12 12)`} />)}</g>
          <g mask={`url(#${mask})`}><circle className="ts-core" cx="12" cy="12" r="5.2" /></g>
        </svg>
      </span>
    </button>
  );
}
