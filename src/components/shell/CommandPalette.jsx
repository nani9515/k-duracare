import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import { Search, SunMoon, LogOut, UserRound, CornerDownLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { navFor } from '@/config/access';
import { employees } from '@/data/employees';
import Modal from '../ui/Modal';
import { Avatar } from '../ui';

const ITEM = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-ink';
const GROUP = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-ink-2';

export default function CommandPalette({ open, onClose }) {
  const { hasPermission, logout } = useAuth();
  const { toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const close = () => { setQuery(''); onClose(); };
  const go = (path) => { close(); navigate(path); };

  const pages = navFor(hasPermission).flatMap((s) => s.items.flatMap((item) => (
    item.children ? item.children.map((c) => ({ ...c, icon: item.icon, parent: item.label })) : [item]
  )));
  const q = query.trim().toLowerCase();
  const people = q.length > 1 && hasPermission('workforce')
    ? employees.filter((e) => `${e.name} ${e.id} ${e.department} ${e.designation}`.toLowerCase().includes(q)).slice(0, 6)
    : [];

  return (
    <Modal open={open} onClose={close} className="dialog-top" bodyClassName="p-0 sm:p-0">
      <Command label="Search pages and people" loop>
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search className="h-5 w-5 shrink-0 text-ink-3" aria-hidden />
          <Command.Input data-autofocus value={query} onValueChange={setQuery}
            placeholder={hasPermission('workforce') ? 'Search pages and people' : 'Search pages'}
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-3" />
        </div>
        <Command.List className="custom-scrollbar max-h-[55dvh] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-10 text-center text-sm text-ink-2">Nothing matches “{query}”. Try a page name such as Leave.</Command.Empty>
          {people.length > 0 && (
            <Command.Group heading="People" className={GROUP}>
              {people.map((e) => (
                <Command.Item key={e.id} value={`${e.name} ${e.id} ${e.department} ${e.designation}`} onSelect={() => go(`/employees/${e.id}`)} className={ITEM}>
                  <Avatar name={e.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{e.name} <span className="text-ink-2">{e.designation}, {e.department}</span></span>
                  <UserRound className="h-4 w-4 text-ink-3" aria-hidden />
                </Command.Item>
              ))}
            </Command.Group>
          )}
          <Command.Group heading="Pages" className={GROUP}>
            {pages.map(({ label, path, icon: Icon, parent }) => (
              <Command.Item key={path} value={`${parent || ''} ${label}`} onSelect={() => go(path)} className={ITEM}>
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
                <span className="flex-1">{label}{parent && <span className="ml-2 text-ink-2">{parent}</span>}</span>
                <CornerDownLeft className="h-4 w-4 opacity-50" aria-hidden />
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Actions" className={GROUP}>
            <Command.Item value="switch theme dark light" onSelect={() => { toggleTheme(); close(); }} className={ITEM}><SunMoon className="h-4.5 w-4.5" aria-hidden />Switch theme</Command.Item>
            <Command.Item value="sign out log out" onSelect={() => { close(); logout(); }} className={ITEM}><LogOut className="h-4.5 w-4.5" aria-hidden />Sign out</Command.Item>
          </Command.Group>
        </Command.List>
      </Command>
    </Modal>
  );
}
