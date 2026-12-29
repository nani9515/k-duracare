import { useEffect, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { ArrowRight, Clock3, Pause, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggleButton from '../components/common/ThemeToggleButton';
import DisplayOptions from '../components/shell/DisplayOptions';
import HospitalDay from '../components/landing/HospitalDay';
import ShiftBand, { clock, lightAt, momentAt } from '../components/landing/ShiftBand';
import RolePreview from '../components/landing/RolePreview';
import { useTheme } from '../context/ThemeContext';
import { Pill } from '../components/ui';
import Liquid from '../components/ui/Liquid';
import { cn } from '@/utils';
import { MorphLink } from '@/utils/morph';

const COVERS = [
  ['Attendance', 'Punch in and out, see your own month at a glance, and ask for a correction when a punch is missed.'],
  ['Shifts and cover', 'Rosters by ward and by week, with gaps shown early enough to do something about them.'],
  ['Leave', 'Apply in under a minute. Approvers see the effect on cover next to the request.'],
  ['Wards and clinics', 'Assigned patients, tasks, samples, theatre lists and the outpatient queue, each for the team that needs it.'],
  ['Payroll', 'Salary structure, monthly runs and payslips, open only to the people who process them.'],
  ['Safety', 'Camera health, zones and safety events, always reviewed by a person before anything is decided.'],
];

const hourNow = () => { const d = new Date(); return d.getHours() + Math.floor(d.getMinutes() / 15) / 4; };

export default function Landing() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const [hour, setHour] = useState(hourNow);
  const [touring, setTouring] = useState(false);
  const [moving, setMoving] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [overHero, setOverHero] = useState(true);
  const hero = useRef(null);
  const firstTheme = useRef(theme);

  // Switching theme takes the hospital with it: night for dark, mid-morning for light.
  useEffect(() => {
    if (firstTheme.current === theme) return;
    firstTheme.current = theme;
    setTouring(false);
    setHour(theme === 'dark' ? 21.5 : 10);
  }, [theme]);

  useEffect(() => {
    if (!touring) return undefined;
    const timer = setInterval(() => setHour((h) => (h + 0.25) % 24), 260);
    return () => clearInterval(timer);
  }, [touring]);

  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setOverHero(entry.isIntersecting), { rootMargin: '-60px 0px -90% 0px' });
    seen.observe(hero.current);
    return () => seen.disconnect();
  }, []);

  const choose = (h) => { setTouring(false); setHour(h); };
  const minutes = Math.round((hour % 1) * 60);
  const cta = user ? { to: '/dashboard', label: 'Open my workspace' } : { to: '/login', label: 'Sign in' };
  const light = lightAt(hour);

  return (
    <div className="landing" data-page="home" data-hour={light}>
      <div className="backdrop-sky" aria-hidden />

      <header className="morph-head fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6">
        <Liquid className={cn('glass mx-auto flex h-16 max-w-[84rem] items-center gap-3 rounded-[1.4rem] px-3 transition-colors duration-500', overHero && 'dark hero-live')}>
          <a href="#top" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
            <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white"><img src="/images/logo/kanakadurga-hospital.jpg" alt="" width="44" height="44" className="h-full w-full object-cover object-top" /></span>
            <span className="max-w-28 text-sm font-semibold leading-tight lg:max-w-none lg:text-base">Kanakadurga Hospital</span>
          </a>
          <nav aria-label="Page" className="hidden items-center gap-1 md:flex">
            <a href="#roles" className="btn-ghost">For each role</a>
            <a href="#comfort" className="btn-ghost">Comfort</a>
            <a href="#covers" className="btn-ghost">What it covers</a>
          </nav>
          <ThemeToggleButton />
          <MorphLink to={cta.to} state={{ night: hour < 6 || hour >= 18 }} className="btn-primary">{cta.label}</MorphLink>
        </Liquid>
      </header>

      <main id="top">
        <section ref={hero} className="p-1.5 sm:p-2.5">
          <div className="dark hero-live relative isolate flex min-h-[calc(100dvh-0.75rem)] flex-col overflow-hidden rounded-[1.75rem] sm:min-h-[max(44rem,calc(100dvh-1.25rem))] sm:rounded-[2.25rem]">
            <div className="morph-art absolute inset-0" aria-hidden>
              <HospitalDay hour={hour} running={moving} />
              <div className="hero-shade" />
            </div>

            <div className="morph-copy relative mx-auto w-full max-w-[84rem] flex-1 px-5 pt-28 sm:px-8 lg:pt-[clamp(7rem,17vh,11rem)]">
              <h1 aria-label="Care never clocks out" className="rise text-[clamp(3.4rem,6.8vw,7rem)] font-semibold leading-[0.92] tracking-[-0.05em]">
                <span aria-hidden style={{ '--i': 0 }}>Care</span> <span aria-hidden style={{ '--i': 1 }}>never</span><br aria-hidden />
                <span aria-hidden style={{ '--i': 2 }}>clocks</span> <span aria-hidden style={{ '--i': 3 }}>out</span>
              </h1>
              <div className="rise mt-6 max-w-[25.5rem] sm:mt-8">
                <span style={{ '--i': 4 }}>
                  <p className="text-lg text-white sm:text-xl">Know who is on shift, what needs doing, and who to turn to, at any hour of the day or night.</p>
                  <span className="mt-7 flex flex-wrap gap-3">
                    <MorphLink to={cta.to} state={{ night: hour < 6 || hour >= 18 }} className="btn min-h-14 bg-white px-7 text-base text-[#12213f] hover:bg-white/90">{cta.label}<ArrowRight className="h-4.5 w-4.5" aria-hidden /></MorphLink>
                    <a href="#roles" className="btn glass min-h-14 px-6 text-base text-white">See your role</a>
                  </span>
                </span>
              </div>
            </div>
            <div className="h-56 sm:h-64 lg:h-10" aria-hidden />

            <section aria-label="A day at the hospital" className="morph-panel glass relative m-2 grid items-center gap-x-10 gap-y-3 rounded-[1.4rem] p-4 sm:m-4 sm:rounded-[1.75rem] sm:p-6 lg:grid-cols-[13rem_minmax(0,1fr)_17rem]">
              <div>
                <output className="flex items-baseline gap-1.5 text-[2.75rem] font-semibold leading-none tracking-[-0.04em] tabular-nums sm:text-5xl" aria-label={clock(hour)}>
                  <span aria-hidden><NumberFlow value={Math.floor(hour) % 12 || 12} /><span>:</span><NumberFlow value={minutes} format={{ minimumIntegerDigits: 2 }} /></span>
                  <span aria-hidden className="text-lg font-medium tracking-normal">{hour < 12 ? 'am' : 'pm'}</span>
                </output>
                <div className="mt-3 flex items-center gap-1">
                  <button type="button" onClick={() => setTouring((t) => !t)} className="btn-ghost btn-sm -ml-2 text-white">{touring ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}{touring ? 'Pause' : 'Play the day'}</button>
                  <button type="button" onClick={() => choose(hourNow())} className="btn-ghost btn-sm text-white"><Clock3 className="h-4 w-4" aria-hidden />Now</button>
                </div>
              </div>
              <ShiftBand hour={hour} onChange={choose} />
              <p key={momentAt(hour)} className="min-h-[4.5rem] animate-fade-in text-white lg:min-h-0">{momentAt(hour)}</p>
            </section>
            <button type="button" aria-pressed={!moving} aria-label="Pause background motion" onClick={() => setMoving((m) => !m)} className="glass icon-btn absolute right-4 top-24 rounded-full text-white">{moving ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>
          </div>
        </section>

        <section id="roles" className="mx-auto max-w-[80rem] scroll-mt-24 px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-[20ch] text-[clamp(2rem,4vw,3.1rem)] font-semibold leading-[1.08] tracking-[-0.028em]">Everyone opens to their own work</h2>
          <p className="mb-10 mt-4 max-w-[38rem] text-lg text-ink-2">People see what their job needs and nothing more. Pick a role to see what it opens to.</p>
          <RolePreview />
        </section>

        <section id="comfort" className="scroll-mt-24 border-y border-line bg-surface">
          <div className="mx-auto grid max-w-[80rem] items-center gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2 lg:gap-20">
            <div>
              <h2 className="max-w-[16ch] text-[clamp(2rem,4vw,3.1rem)] font-semibold leading-[1.08] tracking-[-0.028em]">Made for the end of a long shift</h2>
              <p className="mt-4 max-w-[34rem] text-lg text-ink-2">
                The typeface is Atkinson Hyperlegible, drawn so that similar letters and numbers are hard to confuse. Pick a size, a colour and how clear the glass is, and use the dark theme at night. Try it: this whole page follows.
              </p>
              <DisplayOptions className="mt-8 max-w-sm" />
            </div>
            <div className="rounded-[1.75rem] border border-line bg-raised p-6 sm:p-8" style={{ boxShadow: 'var(--lift-2)' }}>
              <p className="text-sm text-ink-2">Ward B, Bed 04</p>
              <p className="mt-1 text-2xl font-semibold">IV Ceftriaxone 1g</p>
              <div className="mt-3 flex flex-wrap items-center gap-3"><Pill tone="warn" dot>Due 10:00 am</Pill><span className="text-sm text-ink-2">Twice a day</span></div>
              <p className="mt-8 font-mono text-[clamp(1.75rem,4vw,2.75rem)] leading-tight" aria-label="Characters that are easy to confuse">B8 0O 1Il 5S</p>
              <p className="mt-2 text-sm text-ink-2">Each pair stays distinct, even at a glance across the bed.</p>
            </div>
          </div>
        </section>

        <section id="covers" className="mx-auto max-w-[80rem] scroll-mt-24 px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-[18ch] text-[clamp(2rem,4vw,3.1rem)] font-semibold leading-[1.08] tracking-[-0.028em]">One place for the working day</h2>
          <dl className="mt-12 grid gap-x-16 md:grid-cols-2">
            {COVERS.map(([term, text]) => (
              <div key={term} className="border-t border-line-2 py-6">
                <dt className="text-xl font-semibold">{term}</dt>
                <dd className="mt-1.5 max-w-[32rem] text-ink-2">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="px-3 pb-3 sm:px-6 sm:pb-6">
          <div className="mx-auto flex max-w-[80rem] flex-wrap items-center justify-between gap-8 cta-panel rounded-[2rem] px-6 py-14 sm:px-14 sm:py-20">
            <h2 className="max-w-[17ch] text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.03em]">Your shift is waiting for you</h2>
            <MorphLink to={cta.to} state={{ night: hour < 6 || hour >= 18 }} className="btn min-h-13 bg-white px-8 text-base text-[#12213f] hover:bg-white/90">{cta.label}<ArrowRight className="h-4.5 w-4.5" aria-hidden /></MorphLink>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[80rem] flex-wrap justify-between gap-x-10 gap-y-2 px-5 py-8 text-sm text-ink-2 sm:px-8">
        <p>Kanakadurga Hospital, a unit of Dr K B Chowdary Healthcare Providers</p>
        <p>This prototype uses demonstration data and sample footage.</p>
      </footer>
    </div>
  );
}
