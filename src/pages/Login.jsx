import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Search } from 'lucide-react';
import { useAuth, DEMO_MODE } from '../context/AuthContext';
import ThemeToggleButton from '../components/common/ThemeToggleButton';
import { Avatar, EmptyState } from '../components/ui';

const GROUPS = [
  ['Leadership and administration', ['admin', 'management', 'hr', 'payroll', 'attendance']],
  ['Clinical care', ['doctor', 'hod', 'nurse', 'icu']],
  ['Clinics and diagnostics', ['reception', 'opd', 'lab', 'ot', 'physio']],
  ['Operations and support', ['housekeeping', 'aayah', 'sweeper', 'scavenger', 'dhobi', 'security', 'guard', 'employee']],
];

export default function Login() {
  const { user, login, loginAsDemo, DEMO_USERS } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const form = useRef(null);
  const target = location.state?.from || '/dashboard';

  if (user) return <Navigate to={target} replace />;

  const submit = (e) => {
    e.preventDefault();
    if (login(identifier, password)) return;
    setError('That ID and password don’t match. Check both and try again.');
    form.current?.classList.remove('shake');
    requestAnimationFrame(() => form.current?.classList.add('shake'));
    form.current?.querySelector('#password')?.focus();
  };

  const enterAs = (account) => { loginAsDemo(account); navigate('/dashboard', { replace: true }); };

  const q = query.trim().toLowerCase();
  const groups = GROUPS.map(([title, names]) => [title, names
    .map((n) => DEMO_USERS.find((u) => u.username === n))
    .filter((u) => u && `${u.role} ${u.name} ${u.title} ${u.dept}`.toLowerCase().includes(q))]).filter(([, list]) => list.length);

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip">
      <div className="backdrop-sky" aria-hidden />
      <div className="login-film" aria-hidden><img src="/images/landing/corridor.jpg" alt="" /></div>

      <div className="mx-auto flex min-h-dvh max-w-[82rem] flex-col px-4 py-4 sm:px-8 sm:py-6">
        <header className="flex items-center justify-between">
          <Link to="/" className="btn-ghost glass"><ArrowLeft className="h-4 w-4" aria-hidden />Home</Link>
          <ThemeToggleButton className="glass" />
        </header>

        <main className="grid flex-1 items-center gap-5 py-6 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-8">
          <section className="glass-strong rounded-[2rem] p-6 sm:p-9">
            <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-white shadow-theme-sm"><img src="/images/logo/kanakadurga-hospital.jpg" alt="Kanakadurga Hospital" width="64" height="64" className="h-full w-full object-cover object-top" /></span>
            <h1 className="mt-6 text-[2.1rem] font-semibold leading-tight tracking-tight">Welcome back</h1>
            <p className="mt-1.5 text-ink-2">Sign in to see your shift and today’s work.</p>

            <form ref={form} onSubmit={submit} className="mt-7 space-y-5" noValidate={false}>
              <div>
                <label htmlFor="identifier" className="input-label">Hospital ID or email</label>
                <input id="identifier" value={identifier} onChange={(e) => { setIdentifier(e.target.value); setError(''); }} autoComplete="username" autoCapitalize="none" spellCheck={false} required aria-invalid={Boolean(error)} className="input-field min-h-12" />
              </div>
              <div>
                <label htmlFor="password" className="input-label">Password</label>
                <div className="relative">
                  <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} autoComplete="current-password" required aria-invalid={Boolean(error)} aria-describedby="login-error" className="input-field min-h-12 pr-12" />
                  <button type="button" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="icon-btn absolute right-0.5 top-0.5">
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <p id="login-error" role="alert" className="text-sm font-medium text-crit-ink empty:hidden">{error}</p>
              <button type="submit" className="btn-primary min-h-13 w-full text-base">Sign in<ArrowRight className="h-4.5 w-4.5" aria-hidden /></button>
            </form>
            <p className="mt-6 text-sm text-ink-2">Trouble signing in? Ask your HR desk to check your account.</p>
          </section>

          {DEMO_MODE && (
            <section aria-labelledby="demo-title" className="glass-strong flex min-h-0 flex-col rounded-[2rem] p-5 sm:p-7 lg:max-h-[44rem]">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="demo-title" className="text-xl font-semibold">Explore the demo</h2>
                  <p className="text-sm text-ink-2">Open any of the {DEMO_USERS.length} roles without a password. All records are demonstration data.</p>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find a role" placeholder="Find a role" className="input-field pl-10" />
                </div>
              </div>
              <div className="custom-scrollbar -mr-3 mt-4 min-h-0 flex-1 overflow-y-auto pr-3">
                {groups.map(([title, people]) => (
                  <div key={title} className="mb-5 last:mb-0">
                    <h3 className="mb-1.5 text-sm font-medium tracking-normal text-ink-2">{title}</h3>
                    <ul className="grid gap-1.5 sm:grid-cols-2">
                      {people.map((u) => (
                        <li key={u.id}>
                          <button type="button" onClick={() => enterAs(u)} className="group flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-2 text-left transition-colors hover:border-accent">
                            <Avatar initials={u.avatar} size="sm" />
                            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug">{u.role}</span><span className="block truncate text-xs text-ink-2">{u.name}</span></span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {!groups.length && <EmptyState icon={Search} title="No role matches that">Try “nurse”, “payroll” or a department.</EmptyState>}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
