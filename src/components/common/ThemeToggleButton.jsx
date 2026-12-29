import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon } from 'lucide-react';
import { cn } from '@/utils';

export default function ThemeToggleButton({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const Icon = isDark ? Sun : Moon;
  return (
    <button type="button" onClick={toggleTheme} aria-label={isDark ? 'Use light theme' : 'Use dark theme'} className={cn('icon-btn', className)}>
      <Icon key={isDark ? 'sun' : 'moon'} className="h-5 w-5 animate-scale-in" />
    </button>
  );
}
