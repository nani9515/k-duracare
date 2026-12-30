import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, BedDouble, Building2, Contact, Dumbbell, FlaskConical, HeartPulse, Phone, Pill as PillIcon, Plus, ScanLine, Shield, Shirt, Siren, SlidersHorizontal, Stethoscope, Syringe, UserCog, Users, Video, WashingMachine } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { extraDepartments, put, useCameras, useHospital, useToday } from '../data/live';
import { getAllEmployees } from '../services/employeeService';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, EmptyState, Field, Meter, Modal, Ring, StatStrip } from '../components/ui';
import { AiNote, SearchBox } from '../components/ui/extras';

// How each department appears in the staff list, the bed register and the camera list.
const LINKS = {
  ICU: { icon: HeartPulse, dept: 'ICU', cams: /ICU/, beds: /ICU|intensive/i }, OPD: { icon: Stethoscope, dept: 'OPD', cams: /OPD/ }, OT: { icon: Activity, dept: 'OT', cams: /OT/, beds: /theatre|\bOT\b/i },
  NUR: { icon: Syringe, dept: 'Nursing', cams: /NURSE|WRD|WRB|PRV/, beds: /ward|private|room/i }, EMG: { icon: Siren, cams: /EMERGENCY/, beds: /emergency|casualty/i }, LAB: { icon: FlaskConical, dept: 'Laboratory', cams: /LAB/ },
  RAD: { icon: ScanLine, cams: /RAD/ }, PHR: { icon: PillIcon, cams: /PHA/ }, PHY: { icon: Dumbbell, dept: 'Physiotherapy' }, REC: { icon: Contact, dept: 'Reception', cams: /RECEPTION|BIL/ }, HKP: { icon: WashingMachine, dept: 'Housekeeping', cams: /STR/ },
  SEC: { icon: Shield, dept: 'Security', cams: /SECURITY|PARK|PRK|PER|STAFF_ENTRANCE|STW/ }, DHB: { icon: Shirt, dept: 'Dhobi', cams: /LDY/ }, ADM: { icon: UserCog, dept: 'HR & Administration' }, DOC: { icon: Stethoscope, dept: 'Doctors' },
};
const DOCTORS = { id: 'DEPT-DOC', code: 'DOC', name: 'Doctors', category: 'Clinical', headOfDepartment: 'Dr. K. B. Chowdary', description: 'Specialist medical board and senior consultant physicians.', floor: 'All floors', status: 'Active' };
const toneOf = (c) => (c >= 90 ? 'ok' : c >= 80 ? 'warn' : 'crit');

function useDepartments() {
  const { config } = useHospitalConfig();
  const extra = extraDepartments.use();
  const today = useToday();
  const cams = useCameras(15000);
  const { beds } = useHospital();
  return useMemo(() => {
    const staff = getAllEmployees();
    return [...(config?.departments || []), DOCTORS, ...extra].filter((d, i, all) => d.status !== 'Inactive' && all.findIndex((x) => x.id === d.id) === i).map((d) => {
      const link = LINKS[d.code] || {};
      const name = link.dept || d.name;
      const people = staff.filter((e) => e.department === name);
      const live = today?.byDept[name];
      const own = link.cams ? cams.filter((c) => link.cams.test(c.zone)) : [];
      const bedList = link.beds ? beds.filter((b) => link.beds.test(`${b.ward} ${b.bedCategory}`) && (d.code !== 'NUR' || !/ICU|theatre|emergency/i.test(`${b.ward} ${b.bedCategory}`))) : [];
      const due = live ? live.present + live.absent : 0;
      return { ...d, icon: link.icon || Building2, people, live, here: new Set((today?.rows || []).filter((r) => !r.check_out).map((r) => r.employee_id)), cover: due ? Math.round((live.present / due) * 100) : null, cams: own, camCount: own.length || (link.cams ? 0 : d.camerasCount || 0), beds: bedList.length || d.bedCapacity || 0, free: bedList.length ? bedList.filter((b) => /available|vacant/i.test(b.status)).length : null };
    });
  }, [config?.departments, extra, today, cams, beds]);
}

function AddDepartment({ onClose, names }) {
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const name = f.name.trim();
    if (names.includes(name.toLowerCase())) { setError('There is already a department with this name.'); return; }
    put(extraDepartments, { id: `DEPT-${Date.now()}`, code: name.slice(0, 3).toUpperCase() + Date.now().toString().slice(-3), name, category: f.category, headOfDepartment: f.head.trim(), description: f.desc.trim() || 'New department', floor: f.floor.trim(), bedCapacity: Number(f.beds) || 0, camerasCount: Number(f.cameras) || 0, status: 'Active' });
    toast.success(`${name} added.`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} icon={Building2} title="Add a department" footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="department-form" className="btn-primary">Add department</button></>}>
      <form id="department-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" error={error}><input name="name" required autoFocus onChange={() => setError('')} className="input-field" placeholder="Cardiology" /></Field>
        <Field label="Head of department"><input name="head" required list="department-heads" className="input-field" placeholder="Dr. Srinivas Rao" /></Field>
        <datalist id="department-heads">{getAllEmployees().filter((e) => /^Dr/.test(e.name)).slice(0, 60).map((e) => <option key={e.id} value={e.name} />)}</datalist>
        <Field label="Type"><select name="category" className="input-field"><option>Clinical</option><option>Critical Care</option><option>Diagnostic</option><option>Operations Support</option><option>Administrative</option></select></Field>
        <Field label="Floor"><input name="floor" className="input-field" placeholder="2nd Floor, Wing A" /></Field>
        <Field label="Beds"><input name="beds" type="number" min="0" className="input-field" /></Field>
        <Field label="Cameras"><input name="cameras" type="number" min="0" className="input-field" /></Field>
        <div className="sm:col-span-2"><Field label="What it does"><textarea name="desc" rows={2} className="input-field" /></Field></div>
      </form>
    </Modal>
  );
}

function Detail({ d, onClose }) {
  const { hasPermission } = useAuth();
  const { here } = d;
  const facts = [['Staff', d.people.length || 'None yet', Users], ['On duty now', d.live?.onDuty ?? 0, Activity], ['Beds', d.beds ? (d.free === null ? d.beds : `${d.free} free of ${d.beds}`) : 'None', BedDouble], ['Cameras', d.cams.length ? `${d.cams.filter((c) => c.status !== 'Offline').length} of ${d.cams.length} on` : d.camCount || 'None', Video]];
  return (
    <Modal open size="lg" onClose={onClose} icon={d.icon} title={d.name} description={d.description} footer={<><button type="button" className="btn-secondary" onClick={onClose}>Close</button>{hasPermission('attendance_team') && d.people.length > 0 && <Link to="/shifts/roster" className="btn-primary">Open the roster</Link>}</>}>
      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">{facts.map(([k, v, Icon]) => <div key={k}><dt className="flex items-center gap-1.5 text-sm text-ink-2"><Icon className="h-4 w-4" aria-hidden />{k}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd></div>)}</dl>
      <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-2"><span>Led by <strong className="font-semibold text-ink">{d.headOfDepartment}</strong></span>{d.floor && <span>{d.floor}</span>}{d.contactExt && <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" aria-hidden />Extension {d.contactExt}</span>}</p>
      {d.cover !== null ? <><Meter value={d.cover} tone={toneOf(d.cover)} label="Cover today" className="mt-5 h-3" /><AiNote className="mt-5">{d.live.present} of the {d.live.present + d.live.absent} people due so far have checked in, which is {d.cover}% cover. {d.cover < 85 ? `That is under the 85% safety line, so look for ${Math.max(1, Math.ceil((d.live.present + d.live.absent) * 0.85) - d.live.present)} more.` : 'That is above the 85% safety line.'}</AiNote></> : <p className="mt-5 rounded-2xl bg-well p-4 text-sm text-ink-2">{d.people.length ? 'No one was due here yet today.' : 'No one on the staff list belongs to this department yet, so cover is not measured.'}</p>}
      {d.people.length > 0 && <section className="mt-6"><h3 className="font-semibold">Team</h3><ul className="mt-2 grid gap-x-8 sm:grid-cols-2">{d.people.slice(0, 8).map((e) => <li key={e.id} className="flex items-center gap-3 border-b border-line py-2.5"><Avatar name={e.name} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{e.name}</span><span className="block truncate text-xs text-ink-2">{e.designation}</span></span>{here.has(e.id) && <span className="h-2 w-2 rounded-full bg-ok" role="img" aria-label="On duty now" />}</li>)}</ul>{d.people.length > 8 && <p className="mt-2 text-sm text-ink-2">And {d.people.length - 8} more.</p>}</section>}
    </Modal>
  );
}

export default function Departments() {
  const { canManageDepartments, hasPermission } = useAuth();
  const list = useDepartments();
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const shown = list.filter((d) => `${d.name} ${d.headOfDepartment} ${d.category}`.toLowerCase().includes(q.toLowerCase()));
  const measured = list.filter((d) => d.cover !== null);
  const open = list.find((d) => d.id === openId);
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Departments" description="Who is here, and what each department has" items={[{ label: 'Workforce' }, { label: 'Departments' }]}
        action={<div className="flex flex-wrap items-center gap-2.5">{hasPermission('hospital_config') && <Link to="/hospital-config" className="btn-secondary"><SlidersHorizontal className="h-4 w-4" aria-hidden />Config centre</Link>}{canManageDepartments() && <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden />Add department</button>}</div>} />
      <StatStrip items={[{ label: 'Departments', value: list.length }, { label: 'Well staffed', value: measured.filter((d) => d.cover >= 90).length, note: '90% cover or more', tone: 'ok' }, { label: 'Need attention', value: measured.filter((d) => d.cover < 85).length, note: 'Under 85% cover', tone: 'crit' }, { label: 'Cameras', value: list.reduce((n, d) => n + d.camCount, 0) }]} />
      <SearchBox label="Search departments" placeholder="Department, head or type" value={q} onChange={setQ} className="max-w-md" />
      {shown.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => setOpenId(d.id)} className="surface surface-link flex h-full w-full items-center gap-5 p-5 text-left">
                {d.cover !== null ? <Ring size={84} stroke={8} value={d.cover} tone={toneOf(d.cover)} label={`${d.cover}% cover today`}><d.icon className="h-6 w-6 text-ink-2" aria-hidden /></Ring> : <span className="grid h-[84px] w-[84px] shrink-0 place-items-center rounded-full bg-well"><d.icon className="h-6 w-6 text-ink-2" aria-hidden /></span>}
                <span className="min-w-0"><span className="block text-lg font-semibold leading-tight">{d.name}</span><span className="mt-0.5 block text-sm text-ink-2">{d.headOfDepartment}</span><span className="mt-2 block text-sm tabular-nums">{[d.people.length > 0 && `${d.people.length} staff`, d.beds > 0 && `${d.beds} beds`, d.camCount > 0 && `${d.camCount} cameras`, d.cover !== null && `${d.cover}% cover`].filter(Boolean).join(', ')}</span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <div className="surface"><EmptyState icon={Building2} title="No department matches" /></div>}
      {open && <Detail d={open} onClose={() => setOpenId(null)} />}
      {adding && <AddDepartment onClose={() => setAdding(false)} names={list.map((d) => d.name.toLowerCase())} />}
    </div>
  );
}
