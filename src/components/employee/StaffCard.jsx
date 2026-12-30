import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ChevronRight, Clock, Edit2, Mail, MapPin, Phone } from 'lucide-react';
import { Avatar, Pill } from '../ui';

const TONE = { 'On duty': 'ok', 'On leave': 'info', Inactive: 'crit' };

/** One person in the directory: photo, what they do, whether they are here, and quick ways to reach them. */
export default function StaffCard({ employee: e, onEdit }) {
  const [broken, setBroken] = useState(false);
  const now = e.now || e.status;
  return (
    <article className="surface surface-link group relative flex flex-col overflow-hidden p-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-well">
        {e.photo && !broken ? <img src={e.photo} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover object-[50%_22%] transition-transform duration-700 group-hover:scale-105" /> : <span className="grid h-full place-items-center"><Avatar name={e.name} size="xl" /></span>}
        <span className="absolute right-2.5 top-2.5 rounded-full bg-raised"><Pill tone={TONE[now] || 'neutral'} dot>{now}</Pill></span>
        <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex gap-2 transition-[opacity,transform] duration-300 lg:translate-y-2 lg:opacity-0 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100 lg:group-hover:translate-y-0 lg:group-hover:opacity-100">
          {e.phone && <a href={`tel:${e.phone}`} className="icon-btn bg-raised shadow-sm" aria-label={`Call ${e.name}`}><Phone className="h-4.5 w-4.5" /></a>}
          {e.email && <a href={`mailto:${e.email}`} className="icon-btn bg-raised shadow-sm" aria-label={`Email ${e.name}`}><Mail className="h-4.5 w-4.5" /></a>}
          {onEdit && <button type="button" onClick={() => onEdit(e)} className="icon-btn ml-auto bg-raised shadow-sm" aria-label={`Edit ${e.name}`}><Edit2 className="h-4.5 w-4.5" /></button>}
        </div>
      </div>
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
        <h3 className="truncate text-lg font-semibold"><Link to={`/employees/${e.id}`} className="after:absolute after:inset-0 hover:text-accent-ink">{e.name}</Link></h3>
        <p className="line-clamp-2 text-sm text-ink-2">{e.designation}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-ink-2">
          <div className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0 text-accent-ink" aria-hidden /><dt className="sr-only">Shift</dt><dd>{e.shift}</dd></div>
          <div className="flex items-center gap-2"><Award className="h-4 w-4 shrink-0 text-accent-ink" aria-hidden /><dt className="sr-only">Experience</dt><dd className="truncate">{e.experience || 'Not recorded'}</dd></div>
          {e.roomNumber && <div className="col-span-2 flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-accent-ink" aria-hidden /><dt className="sr-only">Room</dt><dd className="truncate">{e.roomNumber}</dd></div>}
        </dl>
        <p className="mt-auto flex items-center justify-between pt-4 text-sm"><span className="font-medium">{e.department}</span><span className="flex items-center gap-1 text-ink-2">{e.id}<ChevronRight className="h-4 w-4" aria-hidden /></span></p>
      </div>
    </article>
  );
}
