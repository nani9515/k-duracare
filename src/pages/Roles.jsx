import { useState } from 'react';
import { Check, KeyRound, Minus, Search, Sparkles, Users } from 'lucide-react';
import { PERMISSION_INFO, ROLE_DESCRIPTIONS, ROLES, permissionsFor, roleCan, rolesWith } from '../config/access';
import { JOB_FAMILIES } from '../data/jobFamilies';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Card, EmptyState, Meter, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { cn } from '@/utils';

const GROUPS = [...new Set(Object.values(PERMISSION_INFO).map((p) => p.group))].map((group) => ({ group, items: Object.entries(PERMISSION_INFO).filter(([, p]) => p.group === group) }));
const ALL_ROLES = Object.values(ROLES);
const TOTAL = Object.keys(PERMISSION_INFO).length;
const countFor = (role) => Object.keys(PERMISSION_INFO).filter((p) => roleCan(role, p)).length;

function Mark({ allowed }) {
  return allowed ? <span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check className="h-4 w-4" strokeWidth={3} aria-label="Allowed" /></span> : <Minus className="mx-auto h-4 w-4 text-ink-3 opacity-50" aria-label="No access" />;
}

function AccessByRole() {
  const [role, setRole] = useState(ROLES.HR_ADMIN);
  const [query, setQuery] = useState('');
  const shown = ALL_ROLES.filter((r) => r.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[21rem_1fr]">
      <div className="surface p-3">
        <div className="relative mb-2"><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find a role" placeholder="Find a role" className="input-field pl-11" /></div>
        <ul className="custom-scrollbar flex gap-1 overflow-x-auto lg:max-h-[38rem] lg:flex-col lg:overflow-y-auto">
          {shown.map((r) => <li key={r} className="shrink-0"><button type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={cn('flex min-h-11 w-full items-center justify-between gap-4 rounded-xl px-3.5 py-2 text-left text-sm transition-colors', role === r ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-well')}>{r}<span className="tabular-nums opacity-80">{countFor(r)}</span></button></li>)}
        </ul>
      </div>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-6"><div className="max-w-xl"><h2 className="text-2xl font-semibold tracking-tight">{role}</h2><p className="mt-1.5 text-ink-2">{ROLE_DESCRIPTIONS[role]}</p></div><p className="text-ink-2"><strong className="text-4xl font-semibold tabular-nums text-ink">{countFor(role)}</strong> of {TOTAL}</p></div>
        <Meter value={(countFor(role) / TOTAL) * 100} label="Share of permissions" className="mb-7 mt-5 h-2" />
        <div className="gap-x-10 sm:columns-2 xl:columns-3">
          {GROUPS.map(({ group, items }) => (
            <section key={group} className="mb-7 break-inside-avoid"><h3 className="mb-2 font-semibold">{group}</h3>
              <ul className="space-y-0.5">{items.map(([key, p]) => { const ok = roleCan(role, key); return <li key={key} className={cn('flex min-h-9 items-center gap-3 text-sm', !ok && 'text-ink-3')}>{ok ? <Check className="h-4 w-4 shrink-0 text-ok" strokeWidth={3} aria-label="Allowed:" /> : <Minus className="h-4 w-4 shrink-0" aria-label="No access:" />}{p.label}</li>; })}</ul>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Matrix() {
  return (
    <Card title="Every role and every permission" description="Scroll sideways to see all roles" flush>
      <div className="custom-scrollbar max-h-[44rem] overflow-auto" tabIndex={0} role="region" aria-label="Permission matrix">
        <table className="border-separate border-spacing-0 text-sm">
          <thead><tr><th scope="col" className="sticky left-0 top-0 z-20 min-w-52 border-b border-line bg-raised px-5 text-left align-bottom">Permission</th>{ALL_ROLES.map((r) => <th key={r} scope="col" className="sticky top-0 z-10 h-44 min-w-12 border-b border-line bg-raised px-1 pb-3 align-bottom font-medium"><span className="mx-auto block rotate-180 whitespace-nowrap text-left [writing-mode:vertical-rl]">{r.replace(/ \/ .*/, '')}</span></th>)}</tr></thead>
          {GROUPS.map(({ group, items }) => (
            <tbody key={group}><tr><th colSpan={ALL_ROLES.length + 1} scope="colgroup" className="bg-well px-5 py-2 text-left"><span className="sticky left-5">{group}</span></th></tr>
              {items.map(([key, p]) => <tr key={key} className="group"><th scope="row" className="sticky left-0 z-10 whitespace-nowrap border-b border-line bg-raised px-5 py-2 text-left font-medium">{p.label}</th>{ALL_ROLES.map((r) => <td key={r} className="border-b border-line text-center group-hover:bg-well"><Mark allowed={roleCan(r, key)} /></td>)}</tr>)}
            </tbody>
          ))}
        </table>
      </div>
    </Card>
  );
}

function Families() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(JOB_FAMILIES[0]);
  const shown = JOB_FAMILIES.filter((f) => (category === 'All' || f.category === category) && `${f.title} ${f.designations.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const access = [...new Set(picked.accessRoles.flatMap(permissionsFor))].filter((p) => PERMISSION_INFO[p]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs id="cat" label="Category" value={category} onChange={setCategory} tabs={['All', 'Medical', 'Administrative', 'Support'].map((c) => ({ id: c, label: c }))} />
        <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search job groups" placeholder="Job group or designation" className="input-field pl-11" /></div>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="surface overflow-hidden">
          {shown.length ? <ul className="divide-y divide-line">{shown.map((f) => <li key={f.id}><button type="button" aria-pressed={picked.id === f.id} onClick={() => setPicked(f)} className={cn('flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 text-left transition-colors sm:px-6', picked.id === f.id ? 'bg-accent-soft' : 'hover:bg-well')}>
            <span className="min-w-0 flex-1 basis-60"><span className="block font-semibold">{f.title}</span><span className="block text-sm text-ink-2">{f.designations.slice(0, 3).join(', ')}{f.designations.length > 3 && ` and ${f.designations.length - 3} more`}</span></span>
            <span className="w-32"><span className="mb-1.5 block text-sm tabular-nums"><strong className="font-semibold">{f.onDuty}</strong> of {f.headcount} on duty</span><Meter value={(f.onDuty / f.headcount) * 100} label={`${f.title} on duty`} /></span>
          </button></li>)}</ul> : <EmptyState icon={Users} title="No job group matches" />}
        </div>
        <Card className="xl:sticky xl:top-24">
          <Pill tone="neutral">{picked.category}</Pill><h2 className="mt-2 text-2xl font-semibold tracking-tight">{picked.title}</h2><p className="mt-1 text-ink-2">{picked.description}</p>
          <dl className="mt-5 space-y-3 text-sm">{[['Salary band', picked.salaryBand.replace(' / mo', ' a month')], ['Shifts', picked.shifts.join(', ')], ['On duty', `${picked.onDuty} of ${picked.headcount}`]].map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-24 shrink-0 text-ink-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
          <h3 className="mb-2 mt-6 font-semibold">Designations, most senior first</h3><ol className="list-inside list-decimal space-y-1 text-sm">{picked.designations.map((d) => <li key={d}>{d}</li>)}</ol>
          <h3 className="mb-2 mt-6 font-semibold">What their accounts can open</h3><div className="flex flex-wrap gap-1.5">{access.map((p) => <Pill key={p} tone="neutral">{PERMISSION_INFO[p].label}</Pill>)}</div>
          <p className="mt-6 flex gap-3 rounded-2xl bg-accent-soft p-4 text-sm"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />{picked.aiRecommendation}</p>
        </Card>
      </div>
    </div>
  );
}

export default function Roles() {
  const [tab, setTab] = useState('role');
  const head = JOB_FAMILIES.reduce((n, f) => n + f.headcount, 0);
  const duty = JOB_FAMILIES.reduce((n, f) => n + f.onDuty, 0);
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Roles and access" description="What each role can open, read from the live access rules" items={[{ label: 'Workforce' }, { label: 'Roles and access' }]} />
      <StatStrip items={[{ label: 'Account roles', value: ALL_ROLES.length, icon: KeyRound }, { label: 'Can see payroll', value: rolesWith('payroll').length, suffix: ' roles', note: rolesWith('payroll').join(', ') }, { label: 'Staff enrolled', value: head, icon: Users }, { label: 'On duty now', value: duty, note: `${Math.round((duty / head) * 100)}% of enrolled staff`, tone: 'ok' }]} />
      <Tabs value={tab} onChange={setTab} label="Roles views" tabs={[{ id: 'role', label: 'By role' }, { id: 'matrix', label: 'Full matrix' }, { id: 'families', label: 'Job groups' }]} />
      <TabPanel value={tab}>{tab === 'role' ? <AccessByRole /> : tab === 'matrix' ? <Matrix /> : <Families />}</TabPanel>
    </div>
  );
}
