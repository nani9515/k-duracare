import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggleButton from '../components/common/ThemeToggleButton';
import DisplayOptions from '../components/shell/DisplayOptions';
import ShiftBand, { clock, lightAt, momentAt } from '../components/landing/ShiftBand';
import RolePreview from '../components/landing/RolePreview';
import { Pill } from '../components/ui';

const COVERS = [
  ['Attendance', 'Punch in and out, see your own month at a glance, and ask for a correction when a punch is missed.'],
  ['Shifts and cover', 'Rosters by ward and by week, with gaps shown early enough to do something about them.'],
  ['Leave', 'Apply in under a minute. Approvers see the effect on cover next to the request.'],
  ['Wards and clinics', 'Assigned patients, tasks, samples, theatre lists and the outpatient queue, each for the team that needs it.'],
  ['Payroll', 'Salary structure, monthly runs and payslips, open only to the people who process them.'],
  ['Safety', 'Camera health, zones and safety events, always reviewed by a person before anything is decided.'],
];

function HeroFilm() {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
    if (!calm) ref.current?.play().then(() => setPlaying(true)).catch(() => {});
  }, []);

  const toggle = () => {
    if (playing) ref.current.pause(); else ref.current.play();
    setPlaying(!playing);
  };

  return (
    <>
      <div className="hero-film absolute inset-0" aria-hidden>
        <video ref={ref} muted loop playsInline preload="none" poster="/images/landing/corridor.jpg" className="h-full w-full object-cover">
          <source src="/videos/cam-icu-01.mp4" type="video/mp4" />
        </video>
      </div>
      <button type="button" onClick={toggle} className="glass icon-btn absolute bottom-6 right-5 z-10 hidden rounded-full lg:inline-grid" aria-label={playing ? 'Pause background film' : 'Play background film'}>
        {playing ? <Pause className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5" />}
      </button>
    </>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [hour, setHour] = useState(() => { const d = new Date(); return d.getHours() + Math.floor(d.getMinutes() / 15) / 4; });
  const cta = user ? { to: '/dashboard', label: 'Open my workspace' } : { to: '/login', label: 'Sign in' };
  const light = lightAt(hour);

  return (
    <div className="landing" data-hour={light}>
      <div className="backdrop-sky" aria-hidden />

      <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6">
        <div className="glass mx-auto flex h-16 max-w-[80rem] items-center gap-3 rounded-[1.4rem] px-3">
          <a href="#top" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
            <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white"><img src="/images/logo/kanakadurga-hospital.jpg" alt="" width="44" height="44" className="h-full w-full object-cover object-top" /></span>
            <span className="truncate font-semibold">Kanakadurga Hospital</span>
          </a>
          <nav aria-label="Page" className="hidden items-center gap-1 md:flex">
            <a href="#roles" className="btn-ghost">For each role</a>
            <a href="#comfort" className="btn-ghost">Comfort</a>
            <a href="#covers" className="btn-ghost">What it covers</a>
          </nav>
          <ThemeToggleButton />
          <Link to={cta.to} className="btn-primary">{cta.label}</Link>
        </div>
      </header>

      <main id="top">
        <section className="relative isolate overflow-hidden">
          <HeroFilm />
          <div className="relative mx-auto grid min-h-[min(100dvh,60rem)] max-w-[80rem] items-center gap-10 px-5 pb-14 pt-28 sm:px-8 lg:grid-cols-[1.02fr_1fr] lg:gap-14">
            <div>
              <h1 className="max-w-[13ch] text-[clamp(2.75rem,6vw,4.9rem)] font-semibold leading-[1.02] tracking-[-0.035em]">Care never clocks out</h1>
              <p className="mt-6 max-w-[34rem] text-lg text-ink sm:text-xl">
                K-DuraCare helps the people of Kanakadurga Hospital know who is on shift, what needs doing, and who to turn to, at any hour.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to={cta.to} className="btn-primary min-h-13 px-7 text-base">{cta.label}<ArrowRight className="h-4.5 w-4.5" aria-hidden /></Link>
                <a href="#roles" className="btn-secondary min-h-13 px-6 text-base">See your role</a>
              </div>
            </div>

            <section aria-label="A day of shifts" className="glass hero-panel rounded-[2rem] p-5 sm:p-8">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-lg font-semibold">A day at the hospital</h2>
                <output className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">{clock(hour)}</output>
              </div>
              <div className="mt-4"><ShiftBand hour={hour} onChange={setHour} /></div>
              <p className="mt-5 min-h-[4.6rem] border-t border-line pt-4 text-ink">{momentAt(hour)}</p>
              <p className="text-sm text-ink-2">Drag the glass to move through the day.</p>
            </section>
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
                The typeface is Atkinson Hyperlegible, drawn so that similar letters and numbers are hard to confuse. Text can grow, the glass can turn solid, and the dark theme is there for nights. Try it: this whole page follows.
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
          <div className="mx-auto flex max-w-[80rem] flex-wrap items-center justify-between gap-8 rounded-[2rem] bg-brand-800 px-6 py-14 text-white sm:px-14 sm:py-20">
            <h2 className="max-w-[17ch] text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.03em]">Your shift is waiting for you</h2>
            <Link to={cta.to} className="btn min-h-13 bg-white px-8 text-base text-brand-800 hover:bg-brand-50">{cta.label}<ArrowRight className="h-4.5 w-4.5" aria-hidden /></Link>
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
