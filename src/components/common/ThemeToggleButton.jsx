import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/utils';

/** A small sky: the sun rolls over and becomes the moon. */
export default function ThemeToggleButton({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button type="button" role="switch" aria-checked={isDark} aria-label="Dark theme" onClick={toggleTheme} className={cn('theme-switch', className)}>
      <span className="ts-night" /><span className="ts-cloud" /><span className="ts-orb" />
    </button>
  );
}
