import { createContext, useState, useContext, useEffect, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);

const read = (key, allowed, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* storage is optional */ }
};

/** The hospital day, used to tint the backdrop. */
export function lightAt(hour) {
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

export function ThemeProvider({ children }) {
  const [theme, applyTheme] = useState(() => read('theme', ['light', 'dark'], 'light'));
  const [textSize, setTextSize] = useState(() => read('kd_text', ['default', 'large', 'larger'], 'default'));
  const [glass, setGlass] = useState(() => read('kd_glass', ['glass', 'solid'], 'glass'));

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-color-scheme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0c1617' : '#e8f3f3');
    save('theme', theme);
  }, [theme]);

  useEffect(() => { document.documentElement.dataset.text = textSize; save('kd_text', textSize); }, [textSize]);
  useEffect(() => { document.documentElement.dataset.glass = glass; save('kd_glass', glass); }, [glass]);

  useEffect(() => {
    const apply = () => { document.documentElement.dataset.light = lightAt(new Date().getHours()); };
    apply();
    const timer = setInterval(apply, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // The new theme spreads from the control that was pressed.
  const setTheme = (next, from) => {
    if (next === theme) return;
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { applyTheme(next); return; }
    const root = document.documentElement;
    const box = from?.getBoundingClientRect?.();
    const x = box ? box.left + box.width / 2 : innerWidth;
    const y = box ? box.top + box.height / 2 : 0;
    root.style.setProperty('--from-x', `${x}px`);
    root.style.setProperty('--from-y', `${y}px`);
    root.style.setProperty('--reach', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 260}px`);
    root.classList.add('theme-changing');
    const change = document.startViewTransition(() => flushSync(() => applyTheme(next)));
    change.finished.finally(() => root.classList.remove('theme-changing'));
  };
  const toggleTheme = (e) => setTheme(theme === 'light' ? 'dark' : 'light', e?.currentTarget);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: theme === 'dark', textSize, setTextSize, glass, setGlass }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};

export default ThemeContext;
