import { useState } from 'react';
import { Activity, BedDouble, Building2, Dumbbell, FlaskConical, HeartPulse, Search, Shield, Shirt, Sparkles, Stethoscope, Syringe, Users, Video, WashingMachine, Contact, UserCog } from 'lucide-react';
import { departments } from '../data/employees';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { EmptyState, Meter, Modal, Ring, StatStrip } from '../components/ui';

const META = {
  ICU: { icon: HeartPulse, desc: 'Intensive Care Unit — 24/7 critical patient monitoring', cameras: 8, beds: 12, coverage: 96 },
  Nursing: { icon: Syringe, desc: 'General & post-op patient wards', cameras: 10, beds: 60, coverage: 84 },
  OPD: { icon: Stethoscope, desc: 'Outpatient Department — consultations & follow-ups', cameras: 6, beds: 0, coverage: 88 },
  OT: { icon: Activity, desc: 'Sterile surgical environment — elective & emergency OT', cameras: 4, beds: 4, coverage: 92 },
  Laboratory: { icon: FlaskConical, desc: 'Clinical lab — pathology, biochemistry & microbiology', cameras: 4, beds: 0, coverage: 85 },
  Reception: { icon: Contact, desc: 'Front desk, admissions & patient registration', cameras: 5, beds: 0, coverage: 90 },
  Housekeeping: { icon: WashingMachine, desc: 'Sanitation, infection control & facility maintenance', cameras: 3, beds: 0, coverage: 78 },
  Security: { icon: Shield, desc: 'Perimeter & access control — 24/7 surveillance support', cameras: 8, beds: 0, coverage: 100 },
  Physiotherapy: { icon: Dumbbell, desc: 'Rehabilitation & physiotherapy services', cameras: 2, beds: 6, coverage: 88 },
  'HR & Administration': { icon: UserCog, desc: 'People, payroll and hospital administration' },
  Dhobi: { icon: Shirt, desc: 'Linen processing and sterile laundry' },
  Doctors: { icon: Stethoscope, desc: 'Consultants and resident medical officers' },
};
const toneOf = (c) => (c >= 90 ? 'ok' : c >= 85 ? 'warn' : 'crit');
const LIST = departments.map((d) => ({ icon: Building2, ...d, ...META[d.name] }));
const measured = LIST.filter((d) => d.coverage);

export default function Departments() {
  const [picked, setPicked] = useState(null);
  const [query, setQuery] = useState('');
  const shown = LIST.filter((d) => `${d.name} ${d.head} ${d.category}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Departments" items={[{ label: 'Workforce' }, { label: 'Departments' }]}
        action={<div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search departments" placeholder="Department or head" className="input-field pl-11" /></div>} />
      <StatStrip items={[
        { label: 'Departments', value: LIST.length, icon: Building2 }, { label: 'Well staffed', value: measured.filter((d) => d.coverage >= 90).length, note: '90% cover or more', tone: 'ok', icon: Users },
        { label: 'Need attention', value: measured.filter((d) => d.coverage < 85).length, note: 'Under 85% cover', tone: 'crit', icon: Users }, { label: 'Cameras', value: measured.reduce((n, d) => n + d.cameras, 0), icon: Video },
      ]} />
      {!shown.length && <div className="surface"><EmptyState icon={Building2} title="No department matches" /></div>}
      {['Medical', 'Administrative', 'Support'].map((category) => {
        const group = shown.filter((d) => d.category === category);
        return group.length > 0 && (
          <section key={category}>
            <h2 className="mb-3 mt-7 text-xl font-semibold tracking-tight">{category}</h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {group.map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => setPicked(d)} className="surface surface-link flex h-full w-full items-center gap-5 p-5 text-left">
                    {d.coverage ? <Ring size={84} stroke={8} value={d.coverage} tone={toneOf(d.coverage)} label={`${d.coverage}% coverage`}><d.icon className="h-6 w-6 text-ink-2" aria-hidden /></Ring> : <span className="grid h-[84px] w-[84px] shrink-0 place-items-center rounded-full bg-well"><d.icon className="h-6 w-6 text-ink-2" aria-hidden /></span>}
                    <span className="min-w-0"><span className="block text-lg font-semibold leading-tight">{d.name}</span><span className="block text-sm text-ink-2">{d.head}</span><span className="mt-2 block text-sm tabular-nums"><strong className="font-semibold">{d.staff}</strong> staff{d.beds > 0 && <>, <strong className="font-semibold">{d.beds}</strong> beds</>}{d.coverage && <>, <strong className="font-semibold">{d.coverage}%</strong> cover</>}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {picked && (
        <Modal onClose={() => setPicked(null)} icon={picked.icon} title={picked.name} description={picked.desc}>
          <dl className="grid grid-cols-2 gap-y-5 sm:grid-cols-4">{[['Staff', picked.staff, Users], ['Beds', picked.beds ?? '—', BedDouble], ['Cameras', picked.cameras ?? '—', Video], ['Cover', picked.coverage ? `${picked.coverage}%` : '—', Activity]].map(([k, v, Icon]) => <div key={k}><dt className="flex items-center gap-1.5 text-sm text-ink-2"><Icon className="h-4 w-4" aria-hidden />{k}</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{v}</dd></div>)}</dl>
          <p className="mt-5 text-sm text-ink-2">Led by <span className="font-semibold text-ink">{picked.head}</span></p>
          {picked.coverage ? (
            <>
              <Meter value={picked.coverage} tone={toneOf(picked.coverage)} label="Staff coverage" className="mt-5 h-3" />
              <div className="mt-6 rounded-2xl bg-accent-soft p-5"><h3 className="flex items-center gap-2 font-semibold text-accent-ink"><Sparkles className="h-4 w-4" aria-hidden />AI summary</h3>
                <ul className="mt-2 space-y-2 text-sm"><li>{picked.name} averaged {picked.coverage}% cover across its shifts this week.</li><li>{picked.cameras} cameras cover {picked.cameras > 4 ? 'the department, with motion analysis on.' : 'its entry and exit points.'}</li><li>{picked.coverage < 85 ? 'Cover is under the 85% safety baseline. Rebalance the roster.' : 'Cover is within the safety baseline.'}</li></ul>
              </div>
            </>
          ) : <p className="mt-5 rounded-2xl bg-well p-4 text-sm text-ink-2">Coverage is not measured for this department yet.</p>}
        </Modal>
      )}
    </div>
  );
}
