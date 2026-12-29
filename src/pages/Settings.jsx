import { useState } from 'react';
import { Bell, Building2, Check, Eye, EyeOff, Lock, Save, SlidersHorizontal, Sparkles, User, Video } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import DisplayOptions from '../components/shell/DisplayOptions';
import { Avatar, Card, Field, Switch, TabPanel, Tabs } from '../components/ui';

const TABS = [['display', 'Display', SlidersHorizontal], ['profile', 'Profile', User], ['security', 'Security', Lock], ['notifications', 'Notifications', Bell], ['hospital', 'Hospital', Building2], ['ai', 'AI', Sparkles], ['cameras', 'Cameras', Video]].map(([id, label, icon]) => ({ id, label, icon }));
const HOSPITAL = [['name', 'Hospital name', 'sm:col-span-2'], ['regNo', 'Medical council registration number'], ['nabh', 'NABH accreditation ID'], ['beds', 'Beds in use'], ['icu', 'ICU beds'], ['email', 'Email'], ['phone', 'Main phone'], ['address', 'Address', 'sm:col-span-2']];
const CAMERA = [['resolution', 'Picture quality', ['1080p Full HD', '4K Ultra HD', '720p HD']], ['fps', 'Frames per second', ['30, standard', '25', '15, saves bandwidth']], ['mode', 'When to record', ['All day and night', 'Only on movement or events', 'During set hours']], ['keep', 'Keep recordings for', ['30 days', '60 days', '90 days']]];
const TOGGLES = {
  security: [['Sign-in', [['autoLogout', 'Sign out after 30 minutes without use', '', true], ['mfa', 'Ask for a code by SMS when signing in', '', false], ['signActions', 'Record administrator actions in the audit trail', '', true]]]],
  notifications: [['How to reach you', [['emailAlerts', 'Email', 'Critical notices only', true], ['smsAlerts', 'SMS', 'Emergencies, to the duty doctor’s phone', true]]], ['What to tell you about', [['cameraAlerts', 'Camera and zone events', '', true], ['attendanceAlerts', 'Attendance punches that do not match', '', true], ['leaveNotifs', 'Leave requests and shift swaps', '', true], ['payrollNotifs', 'Payroll progress', '', true], ['aiInsightsSummary', 'AI suggestions', '', false], ['dailyDigest', 'Morning staffing summary', 'Every day at 07:00', true]]]],
  ai: [['Staffing and pay', [['staffingInsights', 'Warn when a department may be short', '', true], ['leaveImpactAnalysis', 'Show how a leave request affects cover', '', true], ['payrollAnomalyScan', 'Look for unusual payments', '', true], ['anomalyDetection', 'Look for unusual attendance', '', true], ['weeklyAIReport', 'Weekly summary by Google Gemini', '', true]]], ['Cameras', [['cctvAIMonitoring', 'Count people in each zone', '', true], ['activityClassification', 'Record posture and sitting time', 'Observes position, not performance.', false], ['autoAlertResolution', 'Close low-priority sensor events automatically', '', false]]]],
  cameras: [['What to watch for', [['crowd', 'Crowding in corridors', '', true], ['sterile', 'Entry to sterile zones', '', true], ['ramp', 'Blocked emergency ramp', '', true]]]],
};
const DEFAULTS = Object.fromEntries(Object.values(TOGGLES).flat().flatMap(([, rows]) => rows.map(([key, , , on]) => [key, on])));

export default function Settings() {
  const { user } = useAuth();
  const [tab, setTab] = useState('display');
  const [saved, setSaved] = useState(false);
  const [show, setShow] = useState(false);
  const [on, setOn] = useState(DEFAULTS);
  const [pass, setPass] = useState({ current: '', next: '', again: '' });
  const [profile, setProfile] = useState({ name: user.name, email: user.email, phone: '98765 43210', bio: 'Hospital administration and workforce governance.' });
  const [hospital, setHospital] = useState({ name: 'Kanakadurga Hospital', regNo: 'APMC-KNH-2003-1284', nabh: 'NABH-2019-0458', address: 'Vijayawada, Andhra Pradesh — 520010', beds: '120', icu: '12', email: 'info@kanakadurganursinghome.in', phone: '0866-234567' });
  const [camera, setCamera] = useState(Object.fromEntries(CAMERA.map(([k, , o]) => [k, o[0]])));

  const changing = pass.current || pass.next || pass.again;
  const short = pass.next && pass.next.length < 8;
  const differs = pass.again && pass.again !== pass.next;
  const save = (e) => {
    e.preventDefault();
    if (changing && (!pass.current || !pass.next || short || pass.again !== pass.next)) { setTab('security'); toast.error('Check the password fields first.'); return; }
    setPass({ current: '', next: '', again: '' });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
    toast.success('Settings saved.');
  };
  const input = (state, set, key, props) => <input value={state[key]} onChange={(e) => set((s) => ({ ...s, [key]: e.target.value }))} className="input-field" {...props} />;
  const toggles = (id) => TOGGLES[id].map(([title, rows]) => <Card key={title} title={title}><div className="divide-y divide-line">{rows.map(([key, label, description]) => <Switch key={key} checked={on[key]} onChange={(v) => setOn((s) => ({ ...s, [key]: v }))} label={label} description={description} />)}</div></Card>);

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-5xl space-y-5">
      <PageBreadcrumb pageTitle="Settings" description="Changes apply after you save" items={[{ label: 'System' }, { label: 'Settings' }]} action={<button type="submit" className={saved ? 'btn-success' : 'btn-primary'}>{saved ? <Check key="y" className="h-4 w-4 animate-scale-in" aria-hidden /> : <Save key="n" className="h-4 w-4" aria-hidden />}{saved ? 'Saved' : 'Save changes'}</button>} />
      <Tabs label="Settings" value={tab} onChange={setTab} tabs={TABS} />
      <TabPanel value={tab} className="space-y-5">
        {tab === 'display' && <Card title="Display" description="These change straight away and stay on this device. Everyone can also find them under their name, top right."><DisplayOptions className="max-w-md space-y-5" /></Card>}
        {tab === 'profile' && (
          <Card title="Your profile"><div className="flex items-center gap-5 pb-6"><Avatar name={profile.name} size="xl" /><div><p className="text-2xl font-semibold tracking-tight">{profile.name}</p><p className="text-ink-2">{user.role}</p></div></div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Full name">{input(profile, setProfile, 'name', { autoComplete: 'name' })}</Field><Field label="Email">{input(profile, setProfile, 'email', { type: 'email', autoComplete: 'email' })}</Field><Field label="Phone">{input(profile, setProfile, 'phone', { type: 'tel', autoComplete: 'tel' })}</Field><Field label="Role" hint="Only an administrator can change this, under Roles and access."><input value={user.role} readOnly className="input-field" /></Field><div className="sm:col-span-2"><Field label="About"><textarea rows={3} value={profile.bio} onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} className="input-field" /></Field></div></div>
          </Card>
        )}
        {tab === 'security' && <><Card title="Change your password" action={<button type="button" className="btn-ghost btn-sm" aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}{show ? 'Hide' : 'Show'}</button>}><div className="grid gap-4 sm:grid-cols-3"><Field label="Current password">{input(pass, setPass, 'current', { type: show ? 'text' : 'password', autoComplete: 'current-password' })}</Field><Field label="New password" hint="At least 8 characters" error={short && 'Use at least 8 characters.'}>{input(pass, setPass, 'next', { type: show ? 'text' : 'password', autoComplete: 'new-password' })}</Field><Field label="New password again" error={differs && 'The two passwords are different.'}>{input(pass, setPass, 'again', { type: show ? 'text' : 'password', autoComplete: 'new-password' })}</Field></div></Card>{toggles('security')}</>}
        {tab === 'notifications' && toggles('notifications')}
        {tab === 'hospital' && <Card title="Hospital details"><div className="grid gap-4 sm:grid-cols-2">{HOSPITAL.map(([key, label, className]) => <div key={key} className={className}><Field label={label}>{input(hospital, setHospital, key)}</Field></div>)}</div></Card>}
        {tab === 'ai' && toggles('ai')}
        {tab === 'cameras' && <><Card title="Recording"><div className="grid gap-4 sm:grid-cols-2">{CAMERA.map(([key, label, options]) => <Field key={key} label={label}><select className="input-field" value={camera[key]} onChange={(e) => setCamera((c) => ({ ...c, [key]: e.target.value }))}>{options.map((o) => <option key={o}>{o}</option>)}</select></Field>)}</div></Card>{toggles('cameras')}</>}
      </TabPanel>
    </form>
  );
}
