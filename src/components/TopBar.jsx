import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search, ChevronDown, Check, Menu, LogOut, Users, SlidersHorizontal, PanelLeft } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth, DEMO_MODE } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useNotifications } from '../context/NotificationsContext';
import ThemeToggleButton from './common/ThemeToggleButton';
import CommandPalette from './shell/CommandPalette';
import Liquid from './ui/Liquid';
import DisplayOptions from './shell/DisplayOptions';
import { Avatar, EmptyState } from './ui';
import { cn } from '@/utils';

const DOT = { critical: 'bg-crit', high: 'bg-crit', medium: 'bg-warn', info: 'bg-info' };

/** Button plus glass panel. Closes on Esc, outside press, or when focus leaves. */
function Popover({ label, button, buttonClassName, className, children }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  if (open && !shown) setShown(true);
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div className="relative" ref={root}>
      <button ref={trigger} type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)} className={buttonClassName}>{button}</button>
      {shown && (
        <div data-closing={open ? undefined : ''} inert={!open} onAnimationEnd={(e) => { if (e.target === e.currentTarget && !open) setShown(false); }} className={cn('popover glass-strong fixed inset-x-3 top-20 z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-3xl p-3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3', className)}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function Personas({ close }) {
  const { user, switchRole, DEMO_USERS } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const matches = DEMO_USERS.filter((u) => `${u.role} ${u.name} ${u.dept}`.toLowerCase().includes(query.toLowerCase()));

  const choose = async (demo) => {
    if (!(await switchRole(demo.role))) { toast.error('Could not switch role. Please try again.'); return; }
    close();
    navigate('/dashboard');
    toast.success(`Now viewing as ${demo.role}`);
  };

  return (
    <div className="mt-1 rounded-2xl bg-well p-2">
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search demo personas" placeholder={`Search ${DEMO_USERS.length} roles`} className="input-field mb-2" />
      <ul className="custom-scrollbar max-h-56 overflow-y-auto">
        {matches.map((demo) => {
          const current = demo.id === user.id;
          return (
            <li key={demo.id}>
              <button type="button" onClick={() => choose(demo)} aria-current={current || undefined}
                className={cn('flex min-h-11 w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors', current ? 'bg-accent-soft text-accent-ink' : 'hover:bg-well-2')}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{demo.role}</span>
                  <span className="block truncate text-xs text-ink-2">{demo.name}</span>
                </span>
                {current && <Check className="h-4 w-4" aria-hidden />}
              </button>
            </li>
          );
        })}
        {!matches.length && <li className="px-3 py-6 text-center text-sm text-ink-2">No role matches that.</li>}
      </ul>
    </div>
  );
}

export default function TopBar() {
  const { user, logout } = useAuth();
  const { toggleSidebar, toggleMobileSidebar, isExpanded } = useSidebar();
  const { items, unread, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [palette, setPalette] = useState(false);
  const [personas, setPersonas] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 px-3 pt-3 sm:px-5 xl:pl-0">
      <div className="relative isolate flex h-14 items-center gap-1.5 rounded-[1.4rem] px-2 sm:gap-2 sm:px-3">
        {/* Its own layer, so menus opened from the bar can blur the page too */}
        <Liquid blur={9} className="glass absolute inset-0 -z-10 rounded-[1.4rem]" />
        <button type="button" onClick={toggleMobileSidebar} className="icon-btn xl:hidden" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
        <button type="button" onClick={toggleSidebar} className="icon-btn hidden xl:grid" aria-label={isExpanded ? 'Collapse navigation' : 'Expand navigation'} aria-expanded={isExpanded}><PanelLeft className="h-5 w-5" /></button>

        <button type="button" onClick={() => setPalette(true)} aria-label="Search" aria-keyshortcuts="Control+K Meta+K"
          className="flex h-11 w-11 items-center justify-center gap-2.5 rounded-xl text-sm text-ink-2 transition-colors hover:bg-well-2 sm:w-full sm:max-w-sm sm:justify-start sm:bg-well-2 sm:px-3.5">
          <Search className="h-4.5 w-4.5" aria-hidden />
          <span className="hidden flex-1 text-left sm:block">Search</span>
          <kbd className="hidden rounded-md border border-line-2 px-1.5 font-sans text-2xs sm:block">Ctrl K</kbd>
        </button>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <Popover
            label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
            buttonClassName="icon-btn relative"
            className="sm:w-[25rem]"
            button={<><Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-crit px-1 text-[0.6875rem] font-bold leading-none text-on-accent tabular-nums">{unread}</span>}</>}
          >
            {(close) => (
              <>
                <div className="flex items-center justify-between px-2 pb-2">
                  <p className="font-semibold">Notifications</p>
                  {unread > 0 && <button type="button" onClick={markAllRead} className="btn-ghost btn-sm">Mark all read</button>}
                </div>
                {items.length ? (
                  <ul className="space-y-0.5">
                    {items.slice(0, 5).map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => { markRead(n.id); close(); navigate(n.link); }} className="flex w-full gap-3 rounded-2xl p-2.5 text-left transition-colors hover:bg-well-2">
                          <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-line-2' : DOT[n.type])} aria-hidden />
                          <span className="min-w-0">
                            <span className={cn('block text-sm', !n.read && 'font-semibold')}>{n.title}</span>
                            <span className="line-clamp-2 text-xs text-ink-2">{n.message}</span>
                            <span className="mt-0.5 block text-xs text-ink-3">{n.time}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState icon={Bell} title="You're all caught up" />}
                <button type="button" onClick={() => { close(); navigate('/notifications'); }} className="btn-secondary mt-2 w-full">See all notifications</button>
              </>
            )}
          </Popover>

          <Popover label="Customize" buttonClassName="icon-btn sm:flex sm:w-auto sm:items-center sm:gap-2 sm:px-3 sm:text-sm sm:font-semibold" className="sm:w-80"
            button={<><SlidersHorizontal className="h-4.5 w-4.5" aria-hidden /><span className="hidden lg:inline">Customize</span></>}>
            {() => (
              <div className="p-2">
                <p className="font-semibold">Customize</p>
                <p className="mb-4 text-sm text-ink-2">Changes apply straight away and stay on this device.</p>
                <DisplayOptions className="space-y-4" />
              </div>
            )}
          </Popover>

          <ThemeToggleButton className="hidden sm:inline-grid" />

          <Popover
            label="Account"
            buttonClassName="flex min-h-11 items-center gap-2.5 rounded-xl p-1 text-left transition-colors hover:bg-well-2 sm:pr-2"
            className="sm:w-80"
            button={(
              <>
                <Avatar initials={user.avatar} size="sm" className="h-9 w-9" />
                <span className="hidden max-w-40 md:block">
                  <span className="block truncate text-sm font-semibold leading-tight">{user.name}</span>
                  <span className="block truncate text-xs text-ink-2">{user.role}</span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-ink-3 sm:block" aria-hidden />
              </>
            )}
          >
            {(close) => (
              <>
                <div className="px-2 pb-3">
                  <p className="font-semibold">{user.name}</p>
                  <p className="text-sm text-ink-2">{user.title}</p>
                  <p className="text-xs text-ink-2">{user.dept}, {user.empId}</p>
                </div>
                <div className="border-t border-line pt-2">
                  {DEMO_MODE && (
                    <>
                      <button type="button" onClick={() => setPersonas((p) => !p)} aria-expanded={personas} className="menu-item">
                        <Users className="h-4.5 w-4.5" aria-hidden /><span className="flex-1 text-left">Try another role (demo)</span>
                        <ChevronDown className={cn('h-4 w-4 transition-transform', personas && 'rotate-180')} aria-hidden />
                      </button>
                      {personas && <Personas close={close} />}
                    </>
                  )}
                  <button type="button" onClick={logout} className="menu-item text-crit-ink"><LogOut className="h-4.5 w-4.5" aria-hidden />Sign out</button>
                </div>
              </>
            )}
          </Popover>
        </div>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </header>
  );
}
