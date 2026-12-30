import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Building2, Check, ChevronRight, Lock, Save, SlidersHorizontal, Sparkles, User, Video } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { savePrefs, usePrefs } from '../data/prefs';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, Card, Field, Pill, Switch, TabPanel, Tabs } from '../components/ui';

const TABS = [['profile', 'My profile', User], ['security', 'Security', Lock], ['notifications', 'Notifications', Bell], ['hospital', 'Hospital info', Building2], ['ai', 'AI automation', Sparkles], ['cameras', 'Camera config', Video]].map(([id, label, icon]) => ({ id, label, icon }));
const HOSPITAL = [['name', 'Hospital name'], ['unitOf', 'Parent group'], ['regNo', 'Medical council registration number'], ['nabh', 'NABH accreditation ID'], ['beds', 'Licensed beds'], ['icu', 'ICU beds'], ['email', 'Email'], ['phone', 'Main phone'], ['address', 'Address', 'sm:col-span-2']];
const CAMERA = [['resolution', 'Picture quality', ['1080p Full HD', '4K Ultra HD', '720p HD']], ['fps', 'Frames per second', ['30, standard', '25', '15, saves bandwidth']], ['mode', 'When to record', ['All day and night', 'Only on movement or events', 'During set hours']], ['keep', 'Keep recordings for', ['30 days', '60 days', '90 days']]];
// `mine` works at once for this account. Everything else is hospital policy, saved for everyone who opens this page.
const TOGGLES = {
  security: [['Your session', [['autoLogout', 'Sign out after 30 minutes without use', '', 'mine']]], ['Hospital policy', [['mfa', 'Two-step sign-in for administrators', 'Needs an SMS or authenticator service', true], ['ipAllow', 'Allow critical wards only from hospital networks', 'Needs the hospital network’s address list', true]]]],
  notifications: [['What to tell you about', [['cameraAlerts', 'Falls, emergencies and camera events', '', 'mine'], ['attendanceAlerts', 'Attendance corrections and shift changes', '', 'mine'], ['leaveNotifs', 'Leave requests and decisions', '', 'mine'], ['payrollNotifs', 'Payroll progress', '', 'mine']]], ['Other ways to reach people', [['emailAlerts', 'Email', 'Needs a mail service', true], ['smsAlerts', 'SMS', 'Needs an SMS service', true], ['dailyDigest', 'Morning staffing summary', 'Sent by email at 07:00', true]]]],
  ai: [['Staffing and pay', [['staffing', 'Warn when a department may be short', '', true], ['leaveImpact', 'Show how a leave request affects cover', '', true], ['payrollScan', 'Look for unusual payments', '', true], ['weeklyReport', 'Weekly summary by Google Gemini', 'Needs a Gemini key', true]]], ['Cameras', [['presence', 'Count people in each zone', '', true], ['posture', 'Record posture and sitting time', 'Observes position, not performance', false]]]],
  cameras: [['What to watch for', [['crowd', 'Crowding in corridors', '', true], ['sterile', 'Entry to sterile zones', '', true], ['ramp', 'Blocked emergency ramp', '', true]]]],
};
const POLICY = Object.fromEntries(Object.values(TOGGLES).flat().flatMap(([, rows]) => rows.filter((r) => r[3] !== 'mine').map(([key, , , on]) => [key, on])));

export default function Settings() {
  const { user, hasPermission } = useAuth();
  const { config, updateHospitalInfo } = useHospitalConfig();
  const canPolicy = hasPermission('hospital_config');
  const info = config?.hospitalInfo || {};
  const saved = info.system || {};
  const a = info.address || {};
  const start = {
    mine: usePrefs(user.id),
    policy: { ...POLICY, ...saved.policy },
    camera: { ...Object.fromEntries(CAMERA.map(([k, , o]) => [k, o[0]])), ...saved.camera },
    hospital: { name: info.name || '', unitOf: info.unitOf || '', regNo: info.licenseNumber || '', nabh: saved.nabh || 'NABH-2019-0458', beds: saved.beds || '120', icu: saved.icu || '12', email: info.contact?.email || '', phone: info.contact?.phone || '', address: saved.address || [a.street, a.city, a.state, a.pincode].filter(Boolean).join(', ') },
  };
  const [tab, setTab] = useState('profile');
  const [draft, setDraft] = useState({});
  const [done, setDone] = useState(false);
  const value = (part, key) => draft[part]?.[key] ?? start[part][key];
  const set = (part, key, v) => setDraft((d) => ({ ...d, [part]: { ...d[part], [key]: v } }));
  const dirty = Object.keys(draft).length > 0;

  const save = (e) => {
    e.preventDefault();
    if (draft.mine) savePrefs(user.id, draft.mine);
    if (canPolicy && (draft.policy || draft.camera || draft.hospital)) {
      const h = { ...start.hospital, ...draft.hospital };
      updateHospitalInfo({ ...info, name: h.name, unitOf: h.unitOf, licenseNumber: h.regNo, contact: { ...info.contact, email: h.email, phone: h.phone }, system: { nabh: h.nabh, beds: h.beds, icu: h.icu, address: h.address, policy: { ...start.policy, ...draft.policy }, camera: { ...start.camera, ...draft.camera } } });
    } else toast.success('Settings saved.');
    setDraft({}); setDone(true); setTimeout(() => setDone(false), 1800);
  };
  const toggles = (id) => TOGGLES[id].map(([title, rows]) => (
    <Card key={title} title={title}><div className="divide-y divide-line">{rows.map(([key, label, description, on]) => {
      const part = on === 'mine' ? 'mine' : 'policy';
      return <Switch key={key} checked={Boolean(value(part, key))} disabled={part === 'policy' && !canPolicy} onChange={(v) => set(part, key, v)} label={label} description={description} />;
    })}</div></Card>
  ));

  return (
    <form onSubmit={save} className="mx-auto max-w-5xl space-y-5">
      <PageBreadcrumb pageTitle="Settings" description={dirty ? 'You have changes to save' : 'Everything here is saved'} items={[{ label: 'System' }, { label: 'Settings' }]} action={<button type="submit" disabled={!dirty && !done} className={done ? 'btn-success' : 'btn-primary'}>{done ? <Check key="y" className="h-4 w-4 animate-scale-in" aria-hidden /> : <Save key="n" className="h-4 w-4" aria-hidden />}{done ? 'Saved' : 'Save changes'}</button>} />
      {canPolicy && <Link to="/hospital-config" className="surface surface-link flex items-center gap-4 p-5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink"><SlidersHorizontal className="h-6 w-6" aria-hidden /></span><span className="flex-1"><span className="flex flex-wrap items-center gap-2.5 text-lg font-semibold">Hospital config centre<Pill tone="accent">14 modules</Pill></span><span className="block text-sm text-ink-2">Branding, departments, staff categories, profile fields, shifts, attendance rules and access.</span></span><ChevronRight className="h-5 w-5 text-ink-2" aria-hidden /></Link>}
      <Tabs label="Settings" value={tab} onChange={setTab} tabs={TABS} />
      <TabPanel value={tab} className="space-y-5">
        {tab === 'profile' && (
          <Card title="Your profile"><div className="flex items-center gap-5 pb-6"><Avatar name={user.name} size="xl" /><div><p className="text-2xl font-semibold tracking-tight">{user.name}</p><p className="text-ink-2">{user.title}, {user.dept}</p></div></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" hint="Comes from your staff record"><input value={user.name} readOnly className="input-field" /></Field><Field label="Role" hint="An administrator sets this under Roles and access"><input value={user.role} readOnly className="input-field" /></Field>
              <Field label="Work email"><input value={user.email} readOnly className="input-field" /></Field><Field label="Phone"><input type="tel" autoComplete="tel" value={value('mine', 'phone')} onChange={(e) => set('mine', 'phone', e.target.value)} className="input-field" placeholder="98480 12345" /></Field>
              <div className="sm:col-span-2"><Field label="About"><textarea rows={3} value={value('mine', 'bio')} onChange={(e) => set('mine', 'bio', e.target.value)} className="input-field" placeholder="What you look after" /></Field></div>
            </div>
          </Card>
        )}
        {tab === 'security' && <><Card title="Password" description="Demo accounts share their passwords, so they cannot be changed in this build."><div className="grid gap-4 sm:grid-cols-2"><Field label="Current password"><input type="password" disabled className="input-field" autoComplete="off" /></Field><Field label="New password"><input type="password" disabled className="input-field" autoComplete="off" /></Field></div></Card>{toggles('security')}</>}
        {tab === 'notifications' && toggles('notifications')}
        {tab === 'hospital' && <Card title="Hospital details" description="Shown on bills, payslips and the sign-in page"><fieldset disabled={!canPolicy} className="grid gap-4 sm:grid-cols-2">{HOSPITAL.map(([key, label, className]) => <div key={key} className={className}><Field label={label}><input required={key === 'name'} value={value('hospital', key)} onChange={(e) => set('hospital', key, e.target.value)} className="input-field" /></Field></div>)}</fieldset></Card>}
        {tab === 'ai' && toggles('ai')}
        {tab === 'cameras' && <><Card title="Recording" description="Used once a recorder is connected. To change one camera, open it in Facility monitoring."><div className="grid gap-4 sm:grid-cols-2">{CAMERA.map(([key, label, options]) => <Field key={key} label={label}><select className="input-field" disabled={!canPolicy} value={value('camera', key)} onChange={(e) => set('camera', key, e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select></Field>)}</div></Card>{toggles('cameras')}</>}
      </TabPanel>
    </form>
  );
}
