import { useSyncExternalStore } from 'react';

/**
 * A small shared list that survives a reload. It stands in for the server until
 * there is one: replace load and save with API calls and the screens stay the same.
 */
export function createStore(key, initial) {
  const listeners = new Set();
  let value = initial;
  try { value = JSON.parse(localStorage.getItem(key)) ?? initial; } catch { /* keep the defaults */ }

  const get = () => value;
  const set = (next) => {
    value = typeof next === 'function' ? next(value) : next;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ }
    listeners.forEach((l) => l());
  };
  const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}
