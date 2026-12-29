import { useState } from 'react';
import { Check, EyeOff } from 'lucide-react';
import { ROLES, ROLE_DESCRIPTIONS, PERMISSION_INFO, navFor, roleCan } from '@/config/access';
import { NURSING_TASKS, OPD_QUEUE, HOUSEKEEPING_ZONES, SECURITY_POSTS, PATIENTS } from '@/data/clinicalData';
import { leaveRequests } from '@/data/leaves';
import { Pill } from '../ui';
import { cn } from '@/utils';

const PERSONAS = [
  { role: ROLES.NURSE, name: 'Nurse', heading: 'Due on this ward', rows: NURSING_TASKS.filter((t) => t.bed.startsWith('Ward B')).slice(0, 3).map((t) => [t.task, `${t.bed}, ${t.due}`, t.status]) },
  { role: ROLES.DOCTOR, name: 'Doctor', heading: 'My patients', rows: PATIENTS.filter((p) => p.assignedDoctorId === 'KD-DOC-001').map((p) => [`${p.ward}, ${p.bed}`, p.department, p.condition]) },
  { role: ROLES.RECEPTIONIST, name: 'Front desk', heading: 'Token queue', rows: OPD_QUEUE.slice(0, 3).map((q) => [`${q.token} for ${q.doctor}`, `${q.room}, ${q.time}`, q.status]) },
  { role: ROLES.HOUSEKEEPING_SUPERVISOR, name: 'Housekeeping', heading: 'Cleaning rounds', rows: HOUSEKEEPING_ZONES.slice(0, 3).map((z) => [z.zone, `Next due ${z.nextDue}`, z.status]) },
  { role: ROLES.SECURITY_SUPERVISOR, name: 'Security', heading: 'Posts tonight', rows: SECURITY_POSTS.slice(0, 3).map((p) => [p.post, p.shift, p.status]) },
  { role: ROLES.HR_ADMIN, name: 'HR', heading: 'Leave to decide', rows: leaveRequests.filter((l) => l.status === 'Pending').slice(0, 3).map((l) => [`${l.leaveType}, ${l.days} ${l.days === 1 ? 'day' : 'days'}`, l.department, l.status]) },
];

const SENSITIVE = ['clinical', 'payroll', 'monitor', 'employees', 'audit'];

/** Uses the real access rules and the app's sample data, so it cannot drift from the product. */
export default function RolePreview() {
  const [index, setIndex] = useState(0);
  const persona = PERSONAS[index];
  const nav = navFor((p) => roleCan(persona.role, p)).flatMap((s) => s.items).slice(0, 6);
  const hidden = SENSITIVE.filter((p) => !roleCan(persona.role, p)).slice(0, 4);

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-10">
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 no-scrollbar lg:mx-0 lg:flex-col lg:px-0" role="group" aria-label="Choose a role">
        {PERSONAS.map((p, i) => (
          <button key={p.name} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}
            className={cn('min-h-12 shrink-0 rounded-2xl px-4 text-left text-lg transition-colors', i === index ? 'bg-accent text-on-accent font-semibold' : 'text-ink-2 hover:bg-well-2 hover:text-ink')}>
            {p.name}
          </button>
        ))}
      </div>

      <div key={persona.name} className="glass animate-fade-in overflow-hidden rounded-[1.75rem]" aria-live="polite">
        <div className="grid md:grid-cols-[13.5rem_1fr]">
          <ul className="hidden border-r border-line p-4 md:block" aria-label={`${persona.name} menu`}>
            {nav.map(({ label, icon: Icon }, i) => (
              <li key={label} className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm', i === 0 ? 'bg-accent-soft font-semibold text-accent-ink' : 'text-ink-2')}>
                <Icon className="h-4.5 w-4.5" aria-hidden />{label}
              </li>
            ))}
          </ul>
          <div className="p-5 sm:p-7">
            <h3 className="text-xl font-semibold">{persona.heading}</h3>
            <p className="mt-1 text-sm text-ink-2">{ROLE_DESCRIPTIONS[persona.role]}</p>
            <ul className="mt-5 divide-y divide-line rounded-2xl bg-raised px-4">
              {persona.rows.map(([title, detail, status]) => (
                <li key={title} className="flex items-center gap-4 py-3.5">
                  <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-ink-2">{detail}</span></span>
                  <Pill>{status}</Pill>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-start gap-3 text-sm text-ink-2">
              {hidden.length ? <EyeOff className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden /> : <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden />}
              <p><span className="font-semibold text-ink">Not shown to this role: </span>{hidden.map((h) => PERMISSION_INFO[h].label.toLowerCase()).join(', ')}.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
