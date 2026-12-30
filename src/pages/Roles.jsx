import { useMemo, useState } from 'react';
import { Check, KeyRound, Minus, Users } from 'lucide-react';
import { roleAccess } from '../context/AuthContext';
import { PERMISSION_INFO, permissionsFor, roleCan, rolesWith } from '../config/access';
import { JOB_FAMILIES, familyOf } from '../data/jobFamilies';
import { useToday } from '../data/live';
import { rupees } from '../data/pay';
import { getAllEmployees } from '../services/employeeService';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import RoleAccess, { ALL_ROLES, GROUPS } from '../components/RoleAccess';
import { Card, EmptyState, Meter, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { AiNote, SearchBox } from '../components/ui/extras';
import { cn } from '@/utils';

function Mark({ allowed }) {
  return allowed ? <span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check className="h-4 w-4" strokeWidth={3} aria-label="Allowed" /></span> : <Minus className="mx-auto h-4 w-4 text-ink-3" aria-label="No access" />;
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

function Families({ families }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [id, setId] = useState(families[0].id);
  const picked = families.find((f) => f.id === id);
  const shown = families.filter((f) => (category === 'All' || f.category === category) && `${f.title} ${f.jobs.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const access = [...new Set(picked.accessRoles.flatMap(permissionsFor))].filter((p) => PERMISSION_INFO[p]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs id="cat" label="Category" value={category} onChange={setCategory} tabs={['All', 'Medical', 'Administrative', 'Support'].map((c) => ({ id: c, label: c }))} />
        <SearchBox label="Search job groups" placeholder="Job group or designation" value={query} onChange={setQuery} className="max-w-xs" />
      </div>
      <div id="cat-panel" className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="surface overflow-hidden">
          {shown.length ? <ul className="divide-y divide-line">{shown.map((f) => <li key={f.id}><button type="button" aria-pressed={id === f.id} onClick={() => setId(f.id)} className={cn('flex w-full flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 text-left transition-colors sm:px-6', id === f.id ? 'bg-accent-soft' : 'hover:bg-well')}>
            <span className="min-w-0 flex-1 basis-60"><span className="block font-semibold">{f.title}</span><span className="block text-sm text-ink-2">{f.jobs.slice(0, 3).join(', ')}{f.jobs.length > 3 && ` and ${f.jobs.length - 3} more`}</span></span>
            <span className="w-32"><span className="mb-1.5 block text-sm tabular-nums"><strong className="font-semibold">{f.here}</strong> of {f.staff.length} here</span><Meter value={(f.here / (f.staff.length || 1)) * 100} label={`${f.title} on duty`} /></span>
          </button></li>)}</ul> : <EmptyState icon={Users} title="No job group matches" />}
        </div>
        <Card className="xl:sticky xl:top-24">
          <Pill tone="neutral">{picked.category}</Pill><h2 className="mt-2 text-2xl font-semibold tracking-tight">{picked.title}</h2><p className="mt-1 text-ink-2">{picked.description}</p>
          <dl className="mt-5 space-y-3 text-sm">{[['Salary band', picked.band], ['Shifts', picked.usual.join(', ')], ['On duty now', `${picked.here} of ${picked.staff.length}`]].map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-28 shrink-0 text-ink-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
          <h3 className="mb-2 mt-6 font-semibold">Designations</h3><div className="flex flex-wrap gap-1.5">{picked.jobs.map((d) => <Pill key={d} tone="accent">{d}</Pill>)}</div>
          <h3 className="mb-2 mt-6 font-semibold">What their accounts can open</h3><div className="flex flex-wrap gap-1.5">{access.map((p) => <Pill key={p} tone="neutral">{PERMISSION_INFO[p].label}</Pill>)}</div>
          <AiNote className="mt-6">{picked.short ? `${picked.short} ${picked.short === 1 ? 'person is' : 'people are'} planned today and ${picked.short === 1 ? 'has' : 'have'} not come in. Check the roster for cover.` : 'Everyone due so far today has come in.'}</AiNote>
        </Card>
      </div>
    </div>
  );
}

export default function Roles() {
  const [tab, setTab] = useState('role');
  roleAccess.use();
  const today = useToday();
  const families = useMemo(() => {
    const all = getAllEmployees();
    const rows = new Map((today?.rows || []).map((r) => [r.employee_id, r]));
    return JOB_FAMILIES.map((f) => {
      const staff = all.filter((e) => familyOf(e) === f.id);
      const pay = staff.map((e) => (Number(e.basic) || 0) + (Number(e.hra) || 0) + (Number(e.allowance) || 0)).filter(Boolean);
      return { ...f, staff, here: staff.filter((e) => rows.has(e.id) && !rows.get(e.id).check_out).length, short: staff.filter((e) => today?.missing.has(e.id)).length, jobs: [...new Set(staff.map((e) => e.designation))], usual: [...new Set(staff.map((e) => e.shift))], band: pay.length ? `${rupees(Math.min(...pay))} to ${rupees(Math.max(...pay))} a month` : 'Not set' };
    });
  }, [today]);
  const pay = rolesWith('payroll');
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Roles and access" description="What each role can open. The server enforces the same rules." items={[{ label: 'Workforce' }, { label: 'Roles and access' }]} />
      <StatStrip items={[{ label: 'Account roles', value: ALL_ROLES.length, icon: KeyRound }, { label: 'Can see payroll', value: pay.length, suffix: ' roles', note: pay.join(', ') }, { label: 'Staff', value: today?.total ?? getAllEmployees().length, icon: Users }, { label: 'On duty now', value: today?.onDuty ?? 0, note: today && `${Math.round((today.onDuty / today.total) * 100)}% of all staff`, tone: 'ok' }]} />
      <Tabs value={tab} onChange={setTab} label="Roles views" tabs={[{ id: 'role', label: 'By role' }, { id: 'matrix', label: 'Full matrix' }, { id: 'families', label: 'Job groups' }]} />
      <TabPanel value={tab}>{tab === 'role' ? <RoleAccess /> : tab === 'matrix' ? <Matrix /> : <Families families={families} />}</TabPanel>
    </div>
  );
}
