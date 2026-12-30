import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bed, ChevronRight, Download, HeartPulse, LayoutGrid, List, Sparkles, Stethoscope, UserPlus, Users } from 'lucide-react';
import { STAFF_CATEGORIES } from '../data/employees';
import { useHospital, useToday } from '../data/live';
import { useAuth } from '../context/AuthContext';
import { useHospitalConfig } from '../context/HospitalConfigContext';
import { exportStaffRosterCSV, getAllEmployees } from '../services/employeeService';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import StaffCard from '../components/employee/StaffCard';
import AddEditEmployeeModal from '../components/employee/AddEditEmployeeModal';
import { Avatar, DataTable, EmptyState, Pill, Segmented, Tabs } from '../components/ui';
import { Pick, SearchBox, usePager } from '../components/ui/extras';
import { cn } from '@/utils';

const SHIFT_TONE = { Morning: 'warn', Evening: 'info', Night: 'plum', General: 'ok' };
export const STATUS_TONE = { 'On duty': 'ok', 'On leave': 'info', 'Finished today': 'neutral', 'Not in': 'neutral', Inactive: 'crit' };
const SUPPORT = /Housekeeping|Security|Dhobi/;
// The config centre words its groups differently ("Security Personnel"), so match on the start.
const stem = (v) => String(v || '-').split(' ')[0].slice(0, 6);
const inGroup = (e, group) => group === 'All' || (group === 'Doctors' ? e.category === 'Doctors' || e.department === 'Doctors' : group === 'Nurses' ? e.category === 'Nurses' || e.department === 'Nursing' : [e.category, e.department].some((v) => stem(v) === stem(group)));
const years = (e) => parseInt(e.experience, 10) || 0;
const SORT = { 'name-asc': (a, b) => a.name.localeCompare(b.name), 'name-desc': (a, b) => b.name.localeCompare(a.name), experience: (a, b) => years(b) - years(a), department: (a, b) => a.department.localeCompare(b.department), designation: (a, b) => a.designation.localeCompare(b.designation) };
const doctorOf = (a) => a.attendingDoctor;

export default function Employees() {
  const navigate = useNavigate();
  const { user, canAddEmployee, canEditEmployee, hasPermission } = useAuth();
  const { config } = useHospitalConfig();
  const [staff, setStaff] = useState(getAllEmployees);
  const [group, setGroup] = useState('All');
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('ALL');
  const [shift, setShift] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sort, setSort] = useState('name-asc');
  const [view, setView] = useState('grid');
  const [form, setForm] = useState(null);
  const today = useToday();
  const { inpatients, occupancy } = useHospital();
  const seesPatients = hasPermission('patients');
  const care = group === 'Patients' && seesPatients;
  useEffect(() => { const again = () => setStaff(getAllEmployees()); window.addEventListener('kduracare:staff_updated', again); return () => window.removeEventListener('kduracare:staff_updated', again); }, []);

  const people = useMemo(() => {
    const rows = new Map((today?.rows || []).map((r) => [r.employee_id, r]));
    return staff.filter((e) => !user.deptScope || String(e.department).includes(user.deptScope)).map((e) => { const r = rows.get(e.id); return { ...e, now: e.status === 'Inactive' ? 'Inactive' : r ? (r.check_out ? 'Finished today' : 'On duty') : e.status === 'On Leave' ? 'On leave' : 'Not in' }; });
  }, [staff, today, user.deptScope]);
  const q = search.trim().toLowerCase();
  const found = useMemo(() => people.filter((e) => inGroup(e, group) && `${e.name} ${e.id} ${e.designation} ${e.specialization || ''}`.toLowerCase().includes(q) && (dept === 'ALL' || e.department === dept) && (shift === 'ALL' || e.shift === shift) && (status === 'ALL' || e.now === status)).sort(SORT[sort]), [people, group, q, dept, shift, status, sort]);
  const patients = useMemo(() => (seesPatients ? inpatients.filter((p) => `${p.patientName} ${p.id} ${doctorOf(p)} ${p.provisionalDiagnosis}`.toLowerCase().includes(q)) : []), [inpatients, seesPatients, q]);
  const { rows, pager } = usePager(care ? patients : found, view === 'grid' ? 12 : 10);

  const categories = (config?.employeeCategories?.filter((c) => c.active).map((c) => c.name) || STAFF_CATEGORIES.slice(1)).map((name) => ({ id: name, label: name, count: people.filter((e) => inGroup(e, name)).length }));
  const depts = [...new Set(people.map((e) => e.department))].sort();
  const here = (list) => `${list.filter((e) => e.now === 'On duty').length} on duty`;
  const doctors = people.filter((e) => inGroup(e, 'Doctors'));
  const nurses = people.filter((e) => inGroup(e, 'Nurses'));
  const support = people.filter((e) => SUPPORT.test(e.department));
  const tiles = [['All', 'All staff', people, Users], ['Doctors', 'Doctors', doctors, Stethoscope], ['Nurses', 'Nurses', nurses, HeartPulse], ['Housekeeping', 'Support and security', support, Sparkles]].map(([id, label, list, Icon]) => ({ id, label, value: list.length, note: here(list), Icon }));
  if (seesPatients) tiles.push({ id: 'Patients', label: 'Inpatients', value: inpatients.length, note: `${occupancy}% of beds taken`, Icon: Bed });
  const filtered = q || dept !== 'ALL' || shift !== 'ALL' || status !== 'ALL';
  const reset = () => { setSearch(''); setDept('ALL'); setShift('ALL'); setStatus('ALL'); };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Staff directory" description={user.deptScope ? `The ${user.deptScope} team` : `${people.length} people across ${depts.length} departments`} items={[{ label: 'Workforce' }, { label: 'Staff directory' }]}
        action={<div className="flex flex-wrap gap-2.5"><button type="button" className="btn-secondary" onClick={() => exportStaffRosterCSV(people)}><Download className="h-4 w-4" aria-hidden />Export</button>{care ? <Link to="/ipd" className="btn-primary"><Bed className="h-4 w-4" aria-hidden />Admit a patient</Link> : canAddEmployee() && <button type="button" className="btn-primary" onClick={() => setForm({})}><UserPlus className="h-4 w-4" aria-hidden />{group === 'Doctors' ? 'Add a doctor' : 'Add staff'}</button>}</div>} />
      <div className={cn('grid grid-cols-2 gap-3 sm:gap-4', seesPatients ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
        {tiles.map((t) => <button key={t.id} type="button" aria-pressed={group === t.id} onClick={() => setGroup(t.id)} className={cn('surface surface-link p-4 text-left sm:p-5', group === t.id && 'ring-2 ring-accent')}><span className="flex items-center justify-between gap-2 text-sm text-ink-2">{t.label}<t.Icon className="h-5 w-5 text-accent-ink" aria-hidden /></span><span className="mt-1 block text-3xl font-semibold tracking-tight tabular-nums">{t.value}</span><span className="text-sm text-ink-2">{t.note}</span></button>)}
      </div>
      <Tabs label="Staff groups" id="staff" value={group} onChange={setGroup} tabs={[{ id: 'All', label: 'All staff', count: people.length }, ...categories, ...(seesPatients ? [{ id: 'Patients', label: 'Inpatients', count: inpatients.length }] : [])]} />
      <div id="staff-panel" className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox label={care ? 'Search inpatients' : 'Search staff'} placeholder={care ? 'Patient, ID or doctor' : 'Name, ID, job or speciality'} value={search} onChange={setSearch} />
          {!care && <>
            <Pick label="Department" value={dept} onChange={setDept} options={[['ALL', 'All departments'], ...depts]} />
            <Pick label="Shift" value={shift} onChange={setShift} options={[['ALL', 'All shifts'], ...new Set(people.map((e) => e.shift))]} />
            <Pick label="Status" value={status} onChange={setStatus} options={[['ALL', 'Any status'], ...Object.keys(STATUS_TONE)]} />
            <Pick label="Sort by" value={sort} onChange={setSort} options={[['name-asc', 'Name, A to Z'], ['name-desc', 'Name, Z to A'], ['experience', 'Most experience'], ['department', 'Department'], ['designation', 'Designation']]} />
          </>}
          <Segmented label="View" value={view} onChange={setView} options={[{ id: 'grid', label: 'Cards', icon: LayoutGrid, iconOnly: true }, { id: 'list', label: 'List', icon: List, iconOnly: true }]} />
        </div>
        {!rows.length ? <div className="surface"><EmptyState icon={Users} title="No one matches" action={filtered && <button type="button" onClick={reset} className="btn-secondary">Clear filters</button>}>Try a shorter name or another group.</EmptyState></div>
          : care ? (view === 'list' ? (
            <div className="surface overflow-hidden"><DataTable caption="Inpatients" rows={rows} onRowClick={() => navigate('/ipd')} columns={[
              { key: 'name', label: 'Patient', render: (p) => <span className="flex items-center gap-3"><Avatar name={p.patientName} /><span><span className="block whitespace-nowrap font-semibold">{p.patientName}</span><span className="text-xs text-ink-2">{p.id}</span></span></span> },
              { key: 'bed', label: 'Ward and bed', render: (p) => `${p.ward || ''}, ${p.bedNumber}` }, { key: 'doctor', label: 'Doctor', render: doctorOf }, { key: 'provisionalDiagnosis', label: 'Diagnosis' },
              { key: 'in', label: 'Admitted', render: (p) => new Date(p.admissionDateTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }, { key: 'status', label: 'Status', render: (p) => <Pill tone="info" dot>{p.status}</Pill> },
            ]} />{pager}</div>
          ) : (
            <><ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.map((p) => <li key={p.id}><Link to="/ipd" className="surface surface-link flex h-full flex-col p-5"><span className="flex items-center gap-4"><Avatar name={p.patientName} size="lg" /><span className="min-w-0"><span className="block truncate text-lg font-semibold">{p.patientName}</span><span className="block text-sm text-ink-2">{p.ward}, {p.bedNumber}</span></span></span><span className="mt-4 text-sm">{p.provisionalDiagnosis}</span><span className="mt-auto flex items-center justify-between gap-3 pt-4 text-sm"><span className="text-ink-2">{doctorOf(p)}</span><Pill tone="info" dot>{p.status}</Pill></span></Link></li>)}</ul>{pager}</>
          )) : view === 'list' ? (
            <div className="surface overflow-hidden"><DataTable caption="Staff directory" rows={rows} onRowClick={(e) => navigate(`/employees/${e.id}`)} columns={[
              { key: 'name', label: 'Name', render: (e) => <span className="flex items-center gap-3.5"><Avatar name={e.name} tone={SHIFT_TONE[e.shift]} /><span><Link to={`/employees/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="block whitespace-nowrap font-semibold hover:text-accent-ink">{e.name}</Link><span className="text-xs text-ink-2">{e.designation}, {e.id}</span></span></span> },
              { key: 'department', label: 'Department', render: (e) => <span>{e.department}<span className="block text-xs text-ink-2">{e.specialization}</span></span> },
              { key: 'shift', label: 'Shift', render: (e) => <Pill tone={SHIFT_TONE[e.shift]}>{e.shift}</Pill> }, { key: 'now', label: 'Today', render: (e) => <Pill tone={STATUS_TONE[e.now]} dot>{e.now}</Pill> },
              { key: 'experience', label: 'Experience', render: (e) => e.experience || 'Not recorded' }, { key: 'phone', label: 'Phone', render: (e) => <a className="whitespace-nowrap tabular-nums hover:text-accent-ink" href={`tel:${e.phone}`} onClick={(ev) => ev.stopPropagation()}>{e.phone}</a> },
              { key: 'go', label: '', className: 'text-right', render: () => <ChevronRight className="ml-auto h-4 w-4 text-ink-3" aria-hidden /> },
            ]} />{pager}</div>
          ) : (
            <><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{rows.map((e) => <StaffCard key={e.id} employee={e} onEdit={canEditEmployee() ? setForm : undefined} />)}</div><div className="surface overflow-hidden">{pager}</div></>
          )}
      </div>
      <AddEditEmployeeModal isOpen={Boolean(form)} onClose={() => setForm(null)} employeeToEdit={form?.id ? form : null} defaultCategory={group === 'Nurses' ? 'Nurses' : 'Doctors'} onSaved={(_, all) => setStaff(all)} />
    </div>
  );
}
