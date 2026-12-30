import { shifts } from './employees';
import { createStore } from '../utils/store';

const TONE = { Morning: 'warn', Evening: 'info', Night: 'plum', General: 'ok' };
const STAFF = { Morning: 128, Evening: 96, Night: 64, General: 42 };
const ID = { Morning: 'A', Evening: 'B', Night: 'C', General: 'G' };

/**
 * The shifts the hospital runs, with the short code used on rosters. `base` is the
 * sample headcount, `members` are people added in the app, `needed` is the target.
 */
const DEFAULTS = shifts.map((s) => ({ id: ID[s.name], name: s.name, start: s.start, end: s.end, tone: TONE[s.name], base: STAFF[s.name], needed: STAFF[s.name], members: [] }));
const store = createStore('kd_shifts', DEFAULTS);

export const SHIFT_TONE = TONE;
export const headcount = (s) => (s.base || 0) + s.members.length;
export const getShifts = store.get;
export const useShifts = store.use;

export function saveShift(shift) {
  store.set((list) => {
    if (shift.id) return list.map((s) => (s.id === shift.id ? { ...s, ...shift } : s));
    let n = 1;
    while (list.some((s) => s.id === `S${n}`)) n += 1;
    return [...list, { tone: 'accent', base: 0, ...shift, id: `S${n}` }];
  });
}

export const deleteShift = (id) => store.set((list) => list.filter((s) => s.id !== id));
export const restoreShifts = () => store.set(DEFAULTS);
