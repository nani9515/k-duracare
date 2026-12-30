import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CheckCheck, Info, TriangleAlert, X } from 'lucide-react';
import { useNotifications } from '../context/NotificationsContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { EmptyState, Pill, StatStrip, Tabs, TONES } from '../components/ui';
import { cn } from '@/utils';

const KIND = { critical: ['crit', 'Critical', TriangleAlert], high: ['warn', 'High', TriangleAlert], medium: ['accent', 'Medium', Bell], info: ['info', 'Information', Info] };

export default function Notifications() {
  const { items, unread, markRead, markAllRead, dismiss } = useNotifications();
  const [filter, setFilter] = useState('all');
  const [leaving, setLeaving] = useState(null);
  const shown = items.filter((n) => filter === 'all' || (filter === 'unread' ? !n.read : n.type === filter));
  const count = (t) => items.filter((n) => n.type === t).length;
  const remove = (id) => { setLeaving(id); setTimeout(() => { dismiss(id); setLeaving(null); }, 220); };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageBreadcrumb pageTitle="Notifications" description={unread ? `${unread} you have not read` : 'You are up to date'} items={[{ label: 'Notifications' }]} action={<button type="button" className="btn-secondary" disabled={!unread} onClick={markAllRead}><CheckCheck className="h-4 w-4" aria-hidden />Mark all as read</button>} />
      <StatStrip items={[{ label: 'All notices', value: items.length }, { label: 'Unread', value: unread, tone: unread ? 'accent' : 'neutral' }, { label: 'Critical or high', value: count('critical') + count('high'), tone: count('critical') + count('high') ? 'crit' : 'neutral' }, { label: 'Informational', value: count('info') + count('medium') }]} />
      <Tabs label="Filter notifications" id="notes" value={filter} onChange={setFilter} tabs={[{ id: 'all', label: 'All', count: items.length }, { id: 'unread', label: 'Unread', count: unread }, ...Object.entries(KIND).filter(([t]) => count(t)).map(([id, [, label]]) => ({ id, label, count: count(id) }))]} />
      <div id="notes-panel" className="surface overflow-hidden">
        {shown.length === 0 ? <EmptyState icon={Bell} title="Nothing here">New notices for your role appear here.</EmptyState> : (
          <ul className="divide-y divide-line">
            {shown.map((n) => {
              const [tone, label, Icon] = KIND[n.type] || KIND.info;
              return (
                <li key={n.id} className={cn('flex gap-4 px-5 py-5 transition-[opacity,transform,background-color] duration-200 sm:px-6', !n.read && 'bg-accent-soft/40', leaving === n.id && 'translate-x-10 opacity-0')}>
                  <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', TONES[tone].soft)}><Icon className="h-5 w-5" aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2.5"><span className={cn('text-base', !n.read ? 'font-semibold' : 'font-medium')}>{n.title.replace(' — ', ', ')}</span><Pill tone={tone}>{label}</Pill>{!n.read && <span className="h-2.5 w-2.5 rounded-full bg-accent"><span className="sr-only">Unread</span></span>}</p>
                    <p className="mt-1 max-w-[70ch] text-sm text-ink-2">{n.message.replaceAll(' — ', ', ')}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><span className="text-ink-2">{n.time}{n.cam && `, ${n.cam}`}</span>{n.link && <Link to={n.link} onClick={() => markRead(n.id)} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent-ink hover:underline">Open<ArrowRight className="h-4 w-4" aria-hidden /></Link>}{!n.read && <button type="button" className="min-h-11 font-medium text-ink-2 hover:text-ink" onClick={() => markRead(n.id)}>Mark as read</button>}</div>
                  </div>
                  <button type="button" className="icon-btn shrink-0" aria-label={`Dismiss: ${n.title}`} onClick={() => remove(n.id)}><X className="h-5 w-5" /></button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
