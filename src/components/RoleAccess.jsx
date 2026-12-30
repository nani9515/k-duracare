import { useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { roleAccess, useAuth } from '../context/AuthContext';
import { PERMISSION_INFO, ROLE_DESCRIPTIONS, ROLE_PERMISSIONS, ROLES, permissionsFor, roleCan, roleChangeProblem } from '../config/access';
import { Card, Meter, Pill } from './ui';
import { SearchBox } from './ui/extras';
import { cn } from '@/utils';

export const GROUPS = [...new Set(Object.values(PERMISSION_INFO).map((p) => p.group))].map((group) => ({ group, items: Object.entries(PERMISSION_INFO).filter(([, p]) => p.group === group) }));
export const ALL_ROLES = Object.values(ROLES);
const TOTAL = Object.keys(PERMISSION_INFO).length;
const countFor = (role) => Object.keys(PERMISSION_INFO).filter((p) => roleCan(role, p)).length;

/** Pick a role, see what it can open, and change it. The server checks and applies every change. */
export default function RoleAccess() {
  const { user } = useAuth();
  const changed = roleAccess.use();
  const [role, setRole] = useState(ROLES.HR_ADMIN);
  const [query, setQuery] = useState('');
  const now = permissionsFor(role);
  const flip = (key) => (now.includes(key) ? now.filter((p) => p !== key) : [...now, key]);
  const blocked = roleChangeProblem(user.role, role, now);
  const save = (key, label) => {
    const next = flip(key);
    roleAccess.set((all) => ({ ...all, [role]: next }));
    toast.success(next.includes(key) ? `${role} can now use ${label.toLowerCase()}.` : `${label} taken away from ${role}.`, { id: 'role-access' });
  };
  const reset = () => { roleAccess.set((all) => { const next = { ...all }; delete next[role]; return next; }); toast.success(`${role} is back to its usual access.`); };
  const canReset = changed[role] && !blocked && !roleChangeProblem(user.role, role, ROLE_PERMISSIONS[role]);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[21rem_1fr]">
      <div className="surface p-3">
        <SearchBox label="Find a role" value={query} onChange={setQuery} className="mb-2" />
        <ul className="custom-scrollbar flex gap-1 overflow-x-auto lg:max-h-[40rem] lg:flex-col lg:overflow-y-auto">
          {ALL_ROLES.filter((r) => r.toLowerCase().includes(query.toLowerCase())).map((r) => <li key={r} className="shrink-0"><button type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={cn('flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm transition-colors', role === r ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-well')}><span className="flex-1">{r}</span>{changed[r] && <span className={cn('h-2 w-2 rounded-full', role === r ? 'bg-on-accent' : 'bg-warn')}><span className="sr-only">Changed</span></span>}<span className="tabular-nums">{countFor(r)}</span></button></li>)}
        </ul>
      </div>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-6"><div className="max-w-xl"><h2 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">{role}{changed[role] && <Pill tone="warn">Changed</Pill>}</h2><p className="mt-1.5 text-ink-2">{ROLE_DESCRIPTIONS[role]}</p></div><p className="text-ink-2"><strong className="text-4xl font-semibold tabular-nums text-ink">{countFor(role)}</strong> of {TOTAL}</p></div>
        <Meter value={(countFor(role) / TOTAL) * 100} label="Share of permissions" className="mb-5 mt-5 h-2" />
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <p className="flex flex-1 items-center gap-2 text-sm text-ink-2">{blocked ? <><Lock className="h-4 w-4 shrink-0" aria-hidden />{blocked}</> : 'Changes apply at once, on every screen and on the server, and are written to the audit trail.'}</p>
          {canReset && <button type="button" className="btn-secondary btn-sm" onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden />Back to usual</button>}
        </div>
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
          {GROUPS.map(({ group, items }) => (
            <section key={group}><h3 className="mb-1 font-semibold">{group}</h3>
              <ul>{items.map(([key, p]) => {
                const locked = roleChangeProblem(user.role, role, flip(key));
                const on = roleCan(role, key);
                return <li key={key} title={locked || undefined} className="flex min-h-11 items-center gap-3 text-sm"><span className={cn('flex-1', !on && 'text-ink-2')}>{p.label}</span><button type="button" role="switch" aria-checked={on} aria-label={`${p.label} for ${role}`} disabled={Boolean(locked)} onClick={() => save(key, p.label)} className="switch disabled:opacity-60"><span /></button></li>;
              })}</ul>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
}
