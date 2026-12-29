import { lightAt } from '@/context/ThemeContext';
import useLiquidLens from './useLiquidLens';
import { cn } from '@/utils';

// Same shift patterns the app uses (src/data/employees.js).
const SHIFTS = [
  { name: 'Morning', spans: [[7, 14]], color: 'bg-warn' },
  { name: 'General', spans: [[9, 17.5]], color: 'bg-ok' },
  { name: 'Evening', spans: [[13, 20]], color: 'bg-info' },
  { name: 'Night', spans: [[19, 24], [0, 8]], color: 'bg-plum' },
];

const MOMENTS = [
  [0, 'The night team can open their ward tasks in a dark theme that is easy on the eyes.'],
  [5, 'Before sunrise, the night team finishes its last checks and gets ready to hand over.'],
  [7, 'Morning staff punch in while the night team is still here to hand over.'],
  [9, 'Outpatients begin arriving. The front desk registers each person and gives them a token.'],
  [11, 'Nurses see which medication is due next, and mark it once it has been given.'],
  [13, 'Evening staff arrive before the morning team leaves, so no ward is left short.'],
  [16, 'A leave request comes in. The approver sees how it affects cover before deciding.'],
  [19, 'Night staff take over. Security logs visitors at the gate and starts evening rounds.'],
  [22, 'The hospital is quiet. If a camera or a ward needs attention, the right person is told.'],
];

export const momentAt = (hour) => MOMENTS.filter(([h]) => hour >= h).at(-1)[1];
export const onDuty = (hour) => SHIFTS.filter((s) => s.spans.some(([a, b]) => hour >= a && hour < b));
export const clock = (hour) => {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour % 1) * 60);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
export { lightAt };

const LENS = { width: 60, height: 112, radius: 26 };

/** A day of shifts under a glass lens. The control is a native range input. */
export default function ShiftBand({ hour, onChange }) {
  const { filter, style } = useLiquidLens(LENS);
  const active = onDuty(hour);

  return (
    <div className="relative">
      {filter}
      <div className="relative" style={{ '--p': hour / 24 }}>
        <div className="relative grid gap-2 py-3" aria-hidden>
          {SHIFTS.map((shift) => {
            const on = active.includes(shift);
            return (
              <div key={shift.name} className="relative h-[1.05rem] overflow-hidden rounded-full bg-well-2">
                {shift.spans.map(([from, to]) => (
                  <span key={from} className={cn('absolute inset-y-0 rounded-full transition-opacity duration-300', shift.color, on ? 'opacity-100' : 'opacity-40')}
                    style={{ left: `${(from / 24) * 100}%`, width: `${((to - from) / 24) * 100}%` }} />
                ))}
              </div>
            );
          })}
        </div>
        <div aria-hidden className="pointer-events-none absolute top-1/2 rounded-[1.65rem] border border-glass-edge"
          style={{
            width: LENS.width, height: LENS.height, left: 'calc(var(--p) * 100%)', transform: 'translate(-50%, -50%)',
            backdropFilter: 'blur(1.5px) saturate(1.4)', background: 'oklch(1 0 0 / 0.1)', borderColor: 'oklch(1 0 0 / 0.8)',
            boxShadow: 'inset 0 1px 1px oklch(1 0 0 / .9), inset 0 -10px 18px -10px oklch(1 0 0 / .5), inset 0 0 0 1px oklch(0.4 0.05 192 / .12), 0 10px 24px -8px oklch(0.2 0.05 192 / .45)',
            ...style,
          }}>
          <span className="absolute left-1/2 top-1/2 h-9 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-theme-sm" />
        </div>
        <input type="range" min="0" max="23.75" step="0.25" value={hour} onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Time of day" aria-valuetext={`${clock(hour)}. On duty: ${active.map((s) => s.name).join(' and ')}`}
          className="shift-range absolute inset-0 h-full w-full cursor-grab opacity-0 active:cursor-grabbing" />
      </div>
      <div className="mt-1 flex justify-between text-xs text-ink-2" aria-hidden>
        {['12 am', '6 am', '12 pm', '6 pm', '12 am'].map((t, i) => <span key={i}>{t}</span>)}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {SHIFTS.map((s) => (
          <li key={s.name} className={cn('flex items-center gap-2 transition-colors', active.includes(s) ? 'font-semibold text-ink' : 'text-ink-2')}>
            <span className={cn('h-2.5 w-2.5 rounded-full', s.color, !active.includes(s) && 'opacity-40')} aria-hidden />{s.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
