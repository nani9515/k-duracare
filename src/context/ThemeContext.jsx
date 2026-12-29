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

/** Colour choices: id, name, and the swatch shown in Display. */
export const ACCENTS = [['blue', 'Blue', '#2468d8'], ['indigo', 'Indigo', '#6a55d6'], ['teal', 'Teal', '#0b7c84'], ['rose', 'Rose', '#c2355f'], ['graphite', 'Graphite', '#5f6673']];

/** The hospital day, used by the landing page. */
export function lightAt(hour) {
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

export function ThemeProvider({ children }) {
  const [theme, applyTheme] = useState(() => read('theme', ['light', 'dark'], 'light'));
  const [textSize, setTextSize] = useState(() => read('kd_text', ['default', 'roomy', 'large', 'larger'], 'default'));
  const [glass, setGlass] = useState(() => read('kd_glass', ['liquid', 'frosted', 'solid'], 'liquid'));

  const [accent, setAccent] = useState(() => read('kd_accent', ACCENTS.map(([id]) => id), 'blue'));

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-color-scheme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e1016' : '#f2f4f9');
    save('theme', theme);
  }, [theme]);

  useEffect(() => { document.documentElement.dataset.text = textSize; save('kd_text', textSize); }, [textSize]);
  useEffect(() => { document.documentElement.dataset.glass = glass; save('kd_glass', glass); }, [glass]);

  useEffect(() => { document.documentElement.dataset.accent = accent; save('kd_accent', accent); }, [accent]);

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
    root.style.setProperty('--reach', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20}px`);
    root.classList.add('theme-changing');
    const change = document.startViewTransition(() => flushSync(() => applyTheme(next)));
    change.finished.finally(() => root.classList.remove('theme-changing'));
  };
  const toggleTheme = (e) => setTheme(theme === 'light' ? 'dark' : 'light', e?.currentTarget);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: theme === 'dark', textSize, setTextSize, glass, setGlass, accent, setAccent }}>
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
