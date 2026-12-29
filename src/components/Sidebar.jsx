import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { navFor } from '../config/access';
import { cn } from '@/utils';

/** The deepest nav path that contains the current URL is the active one. */
function activePath(sections, pathname) {
  const leaves = sections.flatMap((s) => s.items.flatMap((i) => i.children || [i]));
  if (leaves.some((l) => l.path === pathname)) return pathname;
  const alias = leaves.find((l) => l.also?.includes(pathname));
  if (alias) return alias.path;
  return leaves.filter((l) => pathname.startsWith(`${l.path}/`)).sort((a, b) => b.path.length - a.path.length)[0]?.path;
}

export default function Sidebar() {
  const { user, hasPermission } = useAuth();
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, setIsMobileOpen } = useSidebar();
  const { pathname } = useLocation();
  const panel = useRef(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sections = useMemo(() => navFor(hasPermission), [user]);
  const active = activePath(sections, pathname);
  const activeGroup = sections.flatMap((s) => s.items).find((i) => i.children?.some((c) => c.path === active))?.key;
  const [openGroups, setOpenGroups] = useState({});
  const wide = isExpanded || isHovered || isMobileOpen;

  useEffect(() => {
    if (activeGroup) setOpenGroups((g) => ({ ...g, [activeGroup]: true }));
    setIsMobileOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, activeGroup]);

  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const previous = document.activeElement;
    panel.current?.querySelector('a, button')?.focus();
    const key = (e) => { if (e.key === 'Escape') setIsMobileOpen(false); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); previous?.focus?.(); };
  }, [isMobileOpen, setIsMobileOpen]);

  return (
    <aside
      ref={panel}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'glass no-print fixed bottom-3 left-3 top-3 z-50 flex flex-col overflow-hidden rounded-[1.6rem] transition-[width,transform,visibility] duration-300 ease-out-soft',
        wide ? 'w-[17.5rem]' : 'w-[4.75rem]',
        isHovered && !isExpanded && 'glass-strong',
        isMobileOpen ? 'glass-strong visible translate-x-0' : 'invisible -translate-x-[110%] xl:visible xl:translate-x-0',
      )}
    >
      <div className="flex h-[4.75rem] shrink-0 items-center gap-3 px-3.5">
        <Link to="/dashboard" className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl">
          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-theme-sm">
            <img src="/images/logo/kanakadurga-hospital.jpg" alt="" width="48" height="48" className="h-full w-full object-cover object-top" />
          </span>
          {wide && (
            <span className="min-w-0 whitespace-nowrap">
              <span className="block truncate font-semibold leading-tight">Kanakadurga Hospital</span>
              <span className="block truncate text-xs text-ink-2">K-DuraCare</span>
            </span>
          )}
        </Link>
        {isMobileOpen && <button type="button" onClick={() => setIsMobileOpen(false)} className="icon-btn" aria-label="Close navigation"><X className="h-5 w-5" /></button>}
      </div>

      <nav aria-label="Main" className="nav-glide custom-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4">
        {sections.map((section, index) => (
          <div key={section.title || index} className={index ? 'mt-4' : ''}>
            {section.title && (wide
              ? <h2 className="px-3 pb-1 text-xs font-medium tracking-normal text-ink-3">{section.title}</h2>
              : <div className="mx-3 mb-2 border-t border-line-2" />)}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                if (!item.children) {
                  const current = item.path === active;
                  return (
                    <li key={item.label}>
                      <Link to={item.path} aria-current={current ? 'page' : undefined} aria-label={wide ? undefined : item.label} className={cn('menu-item', current && 'menu-item-active')}>
                        <Icon className="mx-0.5 h-5 w-5 shrink-0" aria-hidden />{wide && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                }
                const open = wide && openGroups[item.key];
                return (
                  <li key={item.key}>
                    <button type="button" aria-expanded={Boolean(open)} aria-label={wide ? undefined : item.label}
                      onClick={() => setOpenGroups((g) => ({ ...g, [item.key]: !g[item.key] }))}
                      className={cn('menu-item', activeGroup === item.key && (open ? 'text-accent-ink' : 'menu-item-active'))}>
                      <Icon className="mx-0.5 h-5 w-5 shrink-0" aria-hidden />
                      {wide && <><span className="flex-1 truncate text-left">{item.label}</span><ChevronDown className={cn('h-4 w-4 text-ink-3 transition-transform duration-200', open && 'rotate-180')} aria-hidden /></>}
                    </button>
                    <div className={cn('grid transition-[grid-template-rows] duration-250 ease-out-soft', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                      <ul className="overflow-hidden pl-[2.85rem]" inert={!open}>
                        {item.children.map((child) => {
                          const current = child.path === active;
                          return <li key={child.path} className="py-px"><Link to={child.path} aria-current={current ? 'page' : undefined} className={cn('menu-dropdown-item whitespace-nowrap', current && 'menu-dropdown-item-active')}>{child.label}</Link></li>;
                        })}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {wide && <p className="shrink-0 whitespace-nowrap border-t border-line px-6 py-3 text-xs text-ink-2">Demonstration data only</p>}
    </aside>
  );
}
