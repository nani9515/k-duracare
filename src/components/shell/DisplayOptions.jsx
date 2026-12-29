import { useTheme } from '@/context/ThemeContext';
import { Segmented } from '../ui';
import { cn } from '@/utils';

function Choice({ label, options, value, onChange }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-ink-2">{label}</p>
      <Segmented label={label} value={value} onChange={onChange} className="w-full [&>button]:flex-1" options={options.map(([id, text, style, name]) => ({ id, label: text, style, name }))} />
    </div>
  );
}

/** Reading comfort: theme, text size and glass strength. */
export default function DisplayOptions({ className }) {
  const { theme, setTheme, textSize, setTextSize, glass, setGlass } = useTheme();
  return (
    <div className={cn('space-y-3', className)}>
      <Choice label="Theme" value={theme} onChange={setTheme} options={[['light', 'Light'], ['dark', 'Dark']]} />
      <Choice label="Text size" value={textSize} onChange={setTextSize} options={[['default', 'Normal'], ['large', 'Large', { fontSize: '1.05rem' }], ['larger', 'Larger', { fontSize: '1.15rem' }]]} />
      <Choice label="Surfaces" value={glass} onChange={setGlass} options={[['glass', 'Glass'], ['solid', 'Solid']]} />
    </div>
  );
}
