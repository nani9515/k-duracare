import { useState } from 'react';
import { Activity, BookOpen, Check, ExternalLink, Key, Layers, Server, Shield } from 'lucide-react';
import { ROLES, PERMISSION_INFO, permissionsFor, rolesWith } from '../config/access';
import { DEMO_USERS } from '../data/demoUsers';
import { cameras } from '../data/cameras';
import { todayStats } from '../data/employees';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Card, StatStrip, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox } from '../components/ui/extras';

const DEMO = import.meta.env.VITE_DEMO_MODE !== 'false';
const TABS = [['overview', 'Overview', BookOpen], ['architecture', 'How it is built', Layers], ['rbac', 'Who can do what', Shield], ['ai', 'Cameras and AI', Activity], DEMO && ['credentials', 'Demo sign-ins', Key], ['deployment', 'Running it', Server]].filter(Boolean).map(([id, label, icon]) => ({ id, label, icon }));
const List = ({ items }) => <ul className="space-y-2.5">{items.map((t) => <li key={t} className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-accent" aria-hidden />{t}</li>)}</ul>;

function Access() {
  const [permission, setPermission] = useState('all');
  const roles = permission === 'all' ? Object.values(ROLES) : rolesWith(permission);
  return (
    <Card title={`${roles.length} roles`} description="Read from the same file that controls the app. The server must enforce these rules too." action={<Pick label="Permission" value={permission} onChange={setPermission} options={[['all', 'Any permission'], ...Object.entries(PERMISSION_INFO).map(([k, v]) => [k, v.label])]} />} flush>
      <ul className="divide-y divide-line">{roles.map((r) => <li key={r} className="grid gap-2 px-5 py-4 sm:px-6 lg:grid-cols-[18rem_1fr]"><p className="font-semibold">{r}</p><p className="text-sm leading-relaxed text-ink-2">{permissionsFor(r).map((p) => PERMISSION_INFO[p]?.label || p).join(', ')}</p></li>)}</ul>
    </Card>
  );
}

function SignIns() {
  const [q, setQ] = useState('');
  return (
    <Card title="Demo sign-ins" description="For the prototype only" action={<SearchBox label="Search roles" value={q} onChange={setQ} />} flush>
      <ul className="grid sm:grid-cols-2 xl:grid-cols-3">{DEMO_USERS.filter((u) => `${u.role} ${u.name} ${u.username}`.toLowerCase().includes(q.toLowerCase())).map((u) => <li key={u.id} className="border-t border-line px-5 py-4 sm:px-6"><p className="font-semibold">{u.role}</p><p className="mt-1 text-sm text-ink-2">Username <code className="select-all font-mono font-semibold text-ink">{u.username}</code></p><p className="text-sm text-ink-2">Password <code className="select-all font-mono font-semibold text-ink">{u.password}</code></p></li>)}</ul>
    </Card>
  );
}

export default function Documentation() {
  const [tab, setTab] = useState('overview');
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Guide" description="What K-DuraCare does and how it works" items={[{ label: 'System' }, { label: 'Guide' }]} action={<a href="/docs.html" target="_blank" rel="noopener noreferrer" className="btn-secondary">Open the full guide<ExternalLink className="h-4 w-4" aria-hidden /><span className="sr-only"> in a new tab</span></a>} />
      <Tabs label="Guide sections" value={tab} onChange={setTab} tabs={TABS} />
      <TabPanel value={tab}>
        {tab === 'overview' && <div className="space-y-5"><section className="surface flex flex-wrap items-center gap-6 p-6 sm:p-8"><img src="/images/logo/kanakadurga-hospital.jpg" alt="Kanakadurga Hospital" className="h-20 w-20 rounded-3xl object-cover" /><p className="max-w-[62ch] flex-1 text-lg leading-relaxed">K-DuraCare brings attendance, shifts, leave, pay and building safety into one place for Kanakadurga Nursing Home, a unit of Dr K B Chowdary Healthcare Providers. Each person sees only what their job needs.</p></section><StatStrip items={[{ label: 'Staff', value: todayStats.total }, { label: 'Roles', value: Object.keys(ROLES).length }, { label: 'Permissions', value: Object.keys(PERMISSION_INFO).length }, { label: 'Cameras', value: cameras.length }]} /></div>}
        {tab === 'architecture' && <div className="grid gap-5 lg:grid-cols-2"><Card title="The app"><List items={['React 19 and Vite 8, as a single-page app', 'React Router 7, with every signed-in page guarded', 'Tailwind CSS 4, with one set of colour and motion tokens', 'Recharts for charts, Lucide for icons, three.js for the landing page hospital']} /></Card><Card title="Access and AI"><List items={['22 roles, set in one file: src/config/access.js', 'Patient records only for clinical roles', 'Google Gemini for the assistant', 'Built-in sample answers when Gemini is not connected']} /></Card></div>}
        {tab === 'rbac' && <Access />}
        {tab === 'ai' && <div className="grid gap-5 lg:grid-cols-2"><Card title="What cameras look for"><List items={['Possible falls', 'People in restricted zones', 'Crowding and blocked exits', 'How long someone has stood still or been on a break']} /></Card><Card title="What people decide"><List items={['AI flags an event and says how sure it is', 'A supervisor checks the footage and records the reason', 'No sound is recorded', 'It describes position and movement, never how well someone works']} /></Card></div>}
        {tab === 'credentials' && DEMO && <SignIns />}
        {tab === 'deployment' && <Card title="Commands"><dl className="space-y-4">{[['Install', 'npm install'], ['Start the app while you work', 'npm run dev'], ['Make a production build', 'npm run build']].map(([k, v]) => <div key={v} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-well px-5 py-4"><dt>{k}</dt><dd><code className="select-all font-mono font-semibold">{v}</code></dd></div>)}</dl></Card>}
      </TabPanel>
    </div>
  );
}
