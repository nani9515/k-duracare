import { createStore } from '../utils/store';

/** Today's face check-ins. Only the time is kept: no picture ever leaves the screen. */
const store = createStore('kd_punches', { day: '', list: [] });
const today = () => new Date().toLocaleDateString('en-CA');
const time = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const EMPTY = [];

export function usePunches() {
  const value = store.use();
  return value.day === today() ? value.list : EMPTY;
}

/** The first check of the day punches in, the next one punches out. */
export function punch(person) {
  const day = today();
  const list = store.get().day === day ? store.get().list : [];
  const found = list.find((p) => p.empId === person.empId);
  const at = time();
  store.set({ day, list: found ? list.map((p) => (p === found ? { ...p, out: at } : p)) : [{ ...person, in: at }, ...list] });
  return { at, kind: found ? 'out' : 'in' };
}
