import { Check } from 'lucide-react';
import { ACCENTS, useTheme } from '@/context/ThemeContext';
import { Segmented } from '../ui';
import { cn } from '@/utils';

function Choice({ label, options, value, onChange }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-ink-2">{label}</p>
      <Segmented label={label} value={value} onChange={onChange} className="w-full [&>button]:flex-1 [&>button]:px-1.5" options={options.map(([id, text]) => ({ id, label: text }))} />
    </div>
  );
}

/** Theme, colour, size and glass. Saved on this device. */
export default function DisplayOptions({ className }) {
  const { theme, setTheme, textSize, setTextSize, glass, setGlass, accent, setAccent } = useTheme();
  return (
    <div className={cn('space-y-3', className)}>
      <Choice label="Theme" value={theme} onChange={setTheme} options={[['light', 'Light'], ['dark', 'Dark']]} />
      <div>
        <p className="mb-1.5 text-xs font-medium text-ink-2">Colour, {ACCENTS.find(([id]) => id === accent)[1].toLowerCase()}</p>
        <div role="group" aria-label="Colour" className="flex gap-2">
          {ACCENTS.map(([id, name, colour]) => (
            <button key={id} type="button" aria-pressed={accent === id} aria-label={name} title={name} onClick={() => setAccent(id)} className="swatch" style={{ '--swatch': colour }}>{accent === id && <Check className="h-4 w-4 animate-scale-in" strokeWidth={3} aria-hidden />}</button>
          ))}
        </div>
      </div>
      <Choice label="Size" value={textSize} onChange={setTextSize} options={[['default', 'Normal'], ['roomy', 'Roomy'], ['large', 'Large'], ['larger', 'Largest']]} />
      <Choice label="Glass" value={glass} onChange={setGlass} options={[['liquid', 'Liquid'], ['frosted', 'Frosted'], ['solid', 'Solid']]} />
    </div>
  );
}
