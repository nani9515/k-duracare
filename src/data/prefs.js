import { useEffect } from 'react';
import { createStore } from '../utils/store';

// Each account's own choices, kept in this browser.
export const PREF_DEFAULTS = { cameraAlerts: true, attendanceAlerts: true, leaveNotifs: true, payrollNotifs: true, staffingInsights: true, autoLogout: true, phone: '', bio: '' };
const prefs = createStore('kd_preferences', {});

export const usePrefs = (userId) => ({ ...PREF_DEFAULTS, ...prefs.use()[userId] });
export const savePrefs = (userId, patch) => prefs.set((all) => ({ ...all, [userId]: { ...all[userId], ...patch } }));

const TOPICS = [['cameraAlerts', /^\/monitor|^\/activity/], ['attendanceAlerts', /^\/attendance|^\/shifts/], ['leaveNotifs', /^\/leave/], ['payrollNotifs', /^\/payroll/]];
/** Whether someone wants to hear about a notification, by the page it opens. */
export const wants = (choices, note) => { const topic = TOPICS.find(([, at]) => at.test(note.link || '')); return !topic || choices[topic[0]] !== false; };

/** Signs out after 30 minutes without a click, key or scroll. */
export function useIdleSignOut(on, signOut) {
  useEffect(() => {
    if (!on) return undefined;
    let last = Date.now();
    const seen = () => { last = Date.now(); };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, seen, { passive: true }));
    const t = setInterval(() => { if (Date.now() - last > 30 * 60e3) signOut(); }, 30000);
    return () => { clearInterval(t); events.forEach((e) => window.removeEventListener(e, seen)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
}
