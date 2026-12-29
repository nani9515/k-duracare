import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/utils';

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-ink-2">{label}</legend>
      <div className="flex gap-1 rounded-xl bg-well-2 p-1">
        {options.map(([id, text, style]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} style={style}
            className={cn('min-h-9 flex-1 rounded-lg px-2 text-sm font-medium transition-colors', value === id ? 'bg-raised text-ink shadow-theme-xs' : 'text-ink-2 hover:text-ink')}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Reading comfort: theme, text size and glass strength. */
export default function DisplayOptions({ className }) {
  const { theme, setTheme, textSize, setTextSize, glass, setGlass } = useTheme();
  return (
    <div className={cn('space-y-3', className)}>
      <Choice label="Theme" value={theme} onChange={setTheme} options={[['light', 'Light'], ['dark', 'Dark']]} />
      <Choice label="Text size" value={textSize} onChange={setTextSize} options={[['default', 'Aa', { fontSize: 14 }], ['large', 'Aa', { fontSize: 17 }], ['larger', 'Aa', { fontSize: 20 }]]} />
      <Choice label="Surfaces" value={glass} onChange={setGlass} options={[['glass', 'Glass'], ['solid', 'Solid']]} />
    </div>
  );
}
