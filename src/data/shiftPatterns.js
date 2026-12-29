import { shifts } from './employees';

const TONE = { Morning: 'warn', Evening: 'info', Night: 'plum', General: 'ok' };
const STAFF = { Morning: 128, Evening: 96, Night: 64, General: 42 };
const ID = { Morning: 'A', Evening: 'B', Night: 'C', General: 'G' };

/** The four shift patterns, with the short code used on rosters. */
export const SHIFT_PATTERNS = shifts.map((s) => ({ id: ID[s.name], name: s.name, start: s.start, end: s.end, tone: TONE[s.name], staff: STAFF[s.name] }));
export const SHIFT_TONE = TONE;
export const shiftById = (id) => SHIFT_PATTERNS.find((s) => s.id === id);
