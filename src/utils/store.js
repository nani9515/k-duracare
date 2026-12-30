import { useSyncExternalStore } from 'react';
import { changed, onRemote } from '../services/liveSync';

/**
 * A small list that survives a reload. With `shared` it is also kept the same for
 * everyone through the hospital server (services/liveSync.js).
 */
export function createStore(key, initial, { shared = false } = {}) {
  const listeners = new Set();
  let value = initial;
  try { value = JSON.parse(localStorage.getItem(key)) ?? initial; } catch { /* keep the defaults */ }

  const get = () => value;
  const set = (next) => {
    const before = value;
    value = typeof next === 'function' ? next(value) : next;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ }
    listeners.forEach((l) => l());
    if (shared) changed(key, before);
  };
  if (shared) onRemote(key, (next) => { value = next ?? initial; listeners.forEach((l) => l()); });
  const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}
