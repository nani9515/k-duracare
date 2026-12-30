import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Search } from 'lucide-react';
import { useAuth, DEMO_MODE } from '../context/AuthContext';
import ThemeToggleButton from '../components/common/ThemeToggleButton';
import { MorphLink, morph } from '../utils/morph';
import { useTheme } from '../context/ThemeContext';
import { Avatar, EmptyState, Modal } from '../components/ui';
import { SearchBox } from '../components/ui/extras';

const GROUPS = [
  ['Leadership and administration', ['admin', 'management', 'hr', 'payroll', 'attendance']],
  ['Clinical care', ['doctor', 'hod', 'nurse', 'icu']],
  ['Clinics and diagnostics', ['reception', 'opd', 'lab', 'ot', 'physio']],
  ['Operations and support', ['housekeeping', 'aayah', 'sweeper', 'scavenger', 'dhobi', 'security', 'guard', 'employee']],
];

const QUICK = ['admin', 'doctor', 'nurse', 'hr', 'reception', 'security'];
const SHORT = { admin: 'Administrator', hr: 'HR', reception: 'Front desk', security: 'Security' };

export default function Login() {
  const { user, login, loginAsDemo, DEMO_USERS } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { isDark } = useTheme();
  // Arriving from the home page keeps its hour, until someone changes the theme here.
  const [arrival] = useState({ isDark, night: location.state?.night });
  const night = arrival.night !== undefined && arrival.isDark === isDark ? arrival.night : isDark;
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const form = useRef(null);
  const target = location.state?.from || '/dashboard';

  if (user) return <Navigate to={target} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const answer = await login(identifier, password);
    setBusy(false);
    if (answer.success) return;
    setError(answer.message);
    form.current?.classList.remove('shake');
    requestAnimationFrame(() => form.current?.classList.add('shake'));
    form.current?.querySelector('#password')?.focus();
  };

  const enterAs = (account) => morph(async () => { if (!(await loginAsDemo(account))) { setAll(false); setError('Demo sign-in is not available right now.'); return; } navigate('/dashboard', { replace: true }); }, () => Boolean(document.querySelector('main h1')) && !document.querySelector('[data-page]'), 'page-fade');

  const q = query.trim().toLowerCase();
  const groups = GROUPS.map(([title, names]) => [title, names
    .map((n) => DEMO_USERS.find((u) => u.username === n))
    .filter((u) => u && `${u.role} ${u.name} ${u.title} ${u.dept}`.toLowerCase().includes(q))]).filter(([, list]) => list.length);

  const quick = QUICK.map((n) => DEMO_USERS.find((u) => u.username === n));

  return (
    <div className="relative isolate min-h-dvh" data-page="login">
      <div className="backdrop-sky" aria-hidden />
      <main className="grid min-h-dvh gap-3 p-3 lg:grid-cols-[minmax(26rem,1fr)_1.3fr]">
        <section className="flex flex-col px-4 py-3 sm:px-8">
          <header className="flex items-center justify-between gap-4">
            <MorphLink to="/" className="flex items-center gap-3 rounded-xl">
              <span className="h-10 w-10 overflow-hidden rounded-xl bg-white shadow-theme-sm"><img src="/images/logo/kanakadurga-hospital.jpg" alt="" width="40" height="40" className="h-full w-full object-cover object-top" /></span>
              <span className="font-semibold leading-tight">Kanakadurga Hospital<span className="block text-xs font-normal text-ink-2">K-DuraCare</span></span>
            </MorphLink>
            <ThemeToggleButton />
          </header>

          <div className="mx-auto my-auto w-full max-w-[24rem] py-12">
            <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">Sign in</h1>
            <p className="mt-1.5 text-ink-2">Use your hospital account to continue.</p>
            <form ref={form} onSubmit={submit} className="mt-8 space-y-4">
              <div>
                <label htmlFor="identifier" className="input-label">Hospital ID or email</label>
                <input id="identifier" value={identifier} onChange={(e) => { setIdentifier(e.target.value); setError(''); }} autoComplete="username" autoCapitalize="none" spellCheck={false} required aria-invalid={Boolean(error)} className="input-field min-h-12" />
              </div>
              <div>
                <label htmlFor="password" className="input-label">Password</label>
                <div className="relative">
                  <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} autoComplete="current-password" required aria-invalid={Boolean(error)} aria-describedby="login-error" className="input-field min-h-12 pr-12" />
                  <button type="button" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="icon-btn absolute right-0.5 top-1/2 -translate-y-1/2">
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <p id="login-error" role="alert" className="text-sm font-medium text-crit-ink empty:hidden">{error}</p>
              <button type="submit" disabled={busy} className="btn-primary min-h-12 w-full text-base">{busy ? 'Signing in…' : 'Sign in'}</button>
            </form>
            <p className="mt-6 text-sm text-ink-2">Trouble signing in? Ask your HR desk to check your account.</p>
          </div>
          <MorphLink to="/" className="btn-ghost btn-sm -ml-3 self-start"><ArrowLeft className="h-4 w-4" aria-hidden />Back to home</MorphLink>
        </section>

        <aside className="login-art dark hero-live relative isolate flex min-h-[34rem] flex-col justify-end overflow-hidden rounded-[2rem] p-4 sm:p-6">
          <div className="morph-art absolute inset-0 -z-10 overflow-hidden" aria-hidden>
            <img src="/images/landing/hospital-day.webp" alt="" style={{ opacity: night ? 0 : 1 }} />
            <img src="/images/landing/hospital-night.webp" alt="" style={{ opacity: night ? 1 : 0 }} />
          </div>
          {DEMO_MODE && (
            <section aria-labelledby="demo-title" className="morph-panel glass rounded-[1.6rem] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 id="demo-title" className="text-lg font-semibold">Explore the demo</h2><p className="text-sm text-ink-2">No password needed. All records are sample data.</p></div>
                <button type="button" onClick={() => setAll(true)} className="btn min-h-10 bg-white/15 text-white hover:bg-white/25">All {DEMO_USERS.length} roles</button>
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-3">
                {quick.map((u) => (
                  <li key={u.id}><button type="button" onClick={() => enterAs(u)} className="group flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl bg-white/12 px-4 py-2 text-left text-sm font-semibold transition-colors hover:bg-white/22">{SHORT[u.username] || u.role}<ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden /></button></li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </main>

      {all && (
        <Modal open size="lg" onClose={() => setAll(false)} title="Choose a role" description="Each one opens to its own work.">
          <SearchBox label="Find a role" value={query} onChange={setQuery} />
          {groups.map(([title, people]) => (
            <div key={title} className="mt-5">
              <h3 className="mb-1.5 text-sm font-medium tracking-normal text-ink-2">{title}</h3>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {people.map((u) => (
                  <li key={u.id}>
                    <button type="button" onClick={() => enterAs(u)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl bg-well px-3 py-2 text-left transition-colors hover:bg-accent-soft">
                      <Avatar initials={u.avatar} size="sm" />
                      <span className="min-w-0"><span className="block text-sm font-semibold leading-snug">{u.role}</span><span className="block truncate text-xs text-ink-2">{u.name}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {!groups.length && <EmptyState icon={Search} title="No role matches that">Try “nurse”, “payroll” or a department.</EmptyState>}
        </Modal>
      )}
    </div>
  );
}
