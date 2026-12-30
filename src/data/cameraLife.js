// How the demo cameras behave through the day. There is no recorder behind this
// build, so status, frame rate and head counts are worked out from the clock.
// The server and every browser run the same sums, so everyone sees the same
// camera drop at the same minute. Connect a real stream in "Configure" and the
// camera reports its own state instead.

/** A steady number from 0 to 1 for any text. */
export function chance(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const SLOT = 20 * 60e3;
// How busy the building is, by hour.
const BUSY = [2, 2, 1, 1, 1, 2, 4, 6, 8, 10, 10, 9, 8, 7, 7, 7, 8, 9, 8, 6, 5, 4, 3, 2];
const PUBLIC_AREA = /OPD|REC|ER|EMERG|BIL|PHA|STW|WAIT/i;
const QUIET_AREA = /PARK|PRK|PER|STR|LDY|SEC/i;

export function cameraState(camera, now = Date.now(), config = {}) {
  if (config.enabled === false) return { status: 'Offline', fps: 0, persons: 0, reason: 'Switched off' };
  const luck = config.source && config.source !== 'demo' ? 1 : chance(`${camera.id}:${Math.floor(now / SLOT)}`);
  const status = luck < 0.004 ? 'Offline' : luck < 0.02 || camera.status === 'Degraded' ? 'Degraded' : 'Online';
  if (status === 'Offline') return { status, fps: 0, persons: 0, reason: 'No signal' };
  const full = config.fps || (camera.fps > 12 ? camera.fps : 25);
  const wobble = chance(`${camera.id}:fps:${Math.floor(now / 3000)}`);
  const hour = new Date(now + 5.5 * 36e5).getUTCHours();
  const crowd = BUSY[hour] * (PUBLIC_AREA.test(camera.id) ? 0.9 : QUIET_AREA.test(camera.id) ? 0.2 : 0.5);
  return {
    status,
    fps: status === 'Degraded' ? 6 + Math.round(wobble * 5) : full - Math.round(wobble * 2),
    persons: Math.max(0, Math.round(crowd * (0.55 + 0.9 * chance(`${camera.id}:n:${Math.floor(now / 15000)}`)))),
    reason: status === 'Degraded' ? 'Weak signal' : '',
  };
}

// Cameras without their own sample clip borrow one from a similar place.
const CLIPS = [[/WRD|WRB|PRV|NK/, 'nk-01'], [/OTC/, 'ot-01'], [/PHA|STR|LDY|STW|STAFF/, 'staff-01'], [/BIL/, 'opd-02'], [/RAD/, 'lab-01'], [/PRK/, 'park-01'], [/PER/, 'sec-01']];
export function clipFor(camera) {
  const borrowed = !camera.videoUrl && CLIPS.find(([at]) => at.test(camera.id))?.[1];
  return { videoUrl: camera.videoUrl || (borrowed ? `/videos/cam-${borrowed}.mp4` : null), startAt: borrowed ? chance(`start:${camera.id}`) : 0, flip: Boolean(borrowed) && chance(`flip:${camera.id}`) > 0.5 };
}

const EVENTS = [
  { at: /OPD|REC|ER|BIL|PHA/, type: 'Crowding', severity: 'Medium', say: (c) => `More people than usual waiting at ${c.name}` },
  { at: /ICU|OT|LAB|RAD|STR/, type: 'Restricted Zone', severity: 'High', say: (c) => `Someone without a badge near ${c.name}` },
  { at: /ICU|WRD|WRB|PRV|NK/, type: 'Safety Event', severity: 'Critical', say: (c) => `Possible fall at ${c.name}` },
  { at: /PARK|PRK|PER|SEC|STW/, type: 'Loitering', severity: 'Low', say: (c) => `Someone has been standing at ${c.name} for a while` },
];
export const EVENT_SLOT = 12 * 60e3;

/** What the demo cameras noticed in one 12-minute slot: nothing, or one event. */
export function eventIn(slot, cameras) {
  const roll = chance(`event:${slot}`);
  const start = slot * EVENT_SLOT;
  // Cameras change state on the 20-minute mark, so a drop is reported once, in the slot that holds the mark.
  const mark = Math.ceil(start / SLOT) * SLOT;
  const down = mark < start + EVENT_SLOT && cameras.find((c) => cameraState(c, mark).status === 'Offline' && cameraState(c, mark - SLOT).status !== 'Offline');
  const at = down ? mark : start + Math.floor(chance(`at:${slot}`) * EVENT_SLOT);
  const camera = down || cameras[Math.floor(chance(`cam:${slot}`) * cameras.length)];
  if (!down && roll > 0.4) return null;
  const fits = EVENTS.filter((e) => e.at.test(camera.id));
  const event = down
    ? { type: 'Camera Offline', severity: 'High', say: (c) => `${c.name} stopped sending pictures` }
    : fits[Math.floor(chance(`kind:${slot}`) * fits.length)];
  if (!event || (event.severity === 'Critical' && roll > 0.12)) return null;
  return {
    id: `CA-${slot}`, severity: event.severity, type: event.type, message: event.say(camera), camera: camera.id,
    at: new Date(at).toISOString(), time: new Date(at + 5.5 * 36e5).toISOString().slice(11, 19), status: 'Unresolved',
    confidence: Number((0.78 + chance(`conf:${slot}`) * 0.2).toFixed(2)), sample: true,
  };
}

/** Everyone gets some days off. The roster and the sample punches must agree on which. */
export const weeklyOff = (empId, day) => chance(`off:${empId}:${day}`) < 0.12;
