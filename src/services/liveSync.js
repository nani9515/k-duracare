// Keeps this browser and the hospital server on the same records.
//
// Screens read and write their lists locally, so they stay instant. Each local
// change is sent as "these rows changed", and changes made by other people
// arrive every few seconds. If the server refuses a change, the server's copy
// comes back and the person is told why.
import { useSyncExternalStore } from 'react';
import { toast } from 'react-hot-toast';
import { api } from './session';

const EVERY = 4000;
const server = new Map(); // key -> the server's last known value
const waiting = new Map(); // key -> { base } for changes not sent yet
const readers = new Map(); // key -> function that takes a new value
let epoch = '';
let version = -1;
let timer = null;
let running = false;
let sending = false;
let run = 0;

let state = { online: null, notifications: [], syncedAt: null };
const watchers = new Set();
const setState = (patch) => { state = { ...state, ...patch }; watchers.forEach((w) => w()); };
export const useLive = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => state);

/** `take(value)` puts a server copy on screen; `take(undefined)` goes back to the starting data. */
export const onRemote = (key, take) => { readers.set(key, take); };

const text = JSON.stringify;
const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);
const local = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? undefined; } catch { return undefined; } };

function show(key, value) {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, text(value));
  } catch { /* storage full or private window */ }
  if (readers.has(key)) readers.get(key)(value);
  else {
    window.dispatchEvent(new CustomEvent(`kduracare:${key}_updated`, { detail: value }));
    window.dispatchEvent(new CustomEvent('kduracare:billing_data_updated', { detail: { key, data: value } }));
  }
}

function diff(base, next, known) {
  if (Array.isArray(next)) {
    const was = new Map((Array.isArray(base) ? base : []).map((r) => [r.id, text(r)]));
    const ids = new Set(next.map((r) => r.id));
    const rows = next.filter((r) => was.get(r.id) !== text(r));
    const remove = [...was.keys()].filter((id) => !ids.has(id));
    if (!rows.length && !remove.length) return null;
    const last = next.at(-1);
    return { rows, remove, atEnd: Boolean(last && was.size && !was.has(last.id)), ...(known ? {} : { base: base || [] }) };
  }
  if (!isMap(next)) return null;
  const from = isMap(base) ? base : {};
  const set = Object.fromEntries(Object.entries(next).filter(([k, v]) => text(from[k]) !== text(v)));
  const unset = Object.keys(from).filter((k) => !(k in next));
  return Object.keys(set).length || unset.length ? { set, unset } : null;
}

/** Call after a local save, with the value from before it. */
export function changed(key, before) {
  if (!running) return;
  if (!waiting.has(key)) waiting.set(key, { base: server.has(key) ? server.get(key) : before });
  clearTimeout(changed.soon);
  changed.soon = setTimeout(send, 120);
}

async function send() {
  if (sending || !running) return;
  sending = true;
  const mine = run;
  for (const [key, { base }] of [...waiting]) {
    const value = local(key);
    const patch = diff(base, value, server.has(key));
    waiting.delete(key);
    if (!patch) continue;
    try {
      const saved = await api(`/live/${key}`, { method: 'POST', body: patch });
      if (mine !== run) break;
      server.set(key, saved.value);
      if (!waiting.has(key) && text(local(key)) !== text(saved.value)) show(key, saved.value);
      setState({ online: true });
    } catch (err) {
      if (mine !== run) break;
      if (err.offline) { waiting.set(key, { base }); setState({ online: false }); break; }
      if (err.status === 401) break;
      show(key, server.has(key) ? server.get(key) : base);
      toast.error(err.message, { id: `refused-${key}` });
    }
  }
  sending = false;
}

export async function refresh() {
  if (!running) return;
  const mine = run;
  if (waiting.size) await send();
  const whole = version === -1;
  try {
    const data = await api(`/live?since=${version}&epoch=${epoch}`);
    if (mine !== run) return;
    for (const [key, value] of Object.entries(data.docs)) {
      server.set(key, value);
      if (!waiting.has(key) && text(local(key)) !== text(value)) show(key, value);
    }
    // A full answer holds everything this account may read, so anything else goes.
    if (whole) for (const key of [...server.keys()]) if (!(key in data.docs)) { server.delete(key); show(key, undefined); }
    ({ epoch, version } = data);
    setState({ online: true, notifications: data.notifications, syncedAt: Date.now() });
  } catch (err) {
    if (mine === run && err.offline) setState({ online: false });
  }
}

/** Fetches everything again, for when an account's access has changed. */
export function resync() { version = -1; return refresh(); }

export async function markNotifications(ids, action) {
  const hit = (n) => ids === 'all' || ids.includes(n.id);
  setState({ notifications: action.dismiss ? state.notifications.filter((n) => !hit(n)) : state.notifications.map((n) => (hit(n) ? { ...n, read: true } : n)) });
  try { setState(await api('/live/notifications', { method: 'POST', body: { ids, ...action } })); } catch { /* the next refresh puts it right */ }
}

const whenVisible = () => { if (!document.hidden) refresh(); };

export function startSync() {
  stopSync(false);
  running = true;
  refresh();
  timer = setInterval(whenVisible, EVERY);
  document.addEventListener('visibilitychange', whenVisible);
}

/** On sign-out the records leave with the person, so the next one starts from their own access. */
export function stopSync(forget = true) {
  run += 1;
  running = false;
  clearInterval(timer);
  document.removeEventListener('visibilitychange', whenVisible);
  if (forget) for (const key of server.keys()) show(key, undefined);
  server.clear(); waiting.clear();
  epoch = ''; version = -1;
  setState({ online: null, notifications: [], syncedAt: null });
}
