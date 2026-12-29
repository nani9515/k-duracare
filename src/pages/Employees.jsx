import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LayoutGrid, List, Search, UserPlus, Users } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { departments, employees as initialEmployees } from '../data/employees';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, DataTable, EmptyState, Field, Meter, Modal, Pill } from '../components/ui';
import { cn } from '@/utils';

const SHIFT_TONE = { Morning: 'warn', Evening: 'info', Night: 'plum', General: 'ok' };
const STATUS_TONE = { Active: 'ok', 'On Leave': 'info', Inactive: 'crit', Probation: 'warn' };
const SHIFTS = ['Morning', 'Evening', 'Night', 'General'];
const PER_PAGE = 12;

function AddEmployeeModal({ open, onClose, onAdd, nextId }) {
  const submit = (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    onAdd({ ...form, id: nextId, status: 'Active', attendancePercent: null, joiningDate: new Date().toISOString().split('T')[0], isNew: true });
    toast.success(`${form.name} added as ${nextId}.`);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} icon={UserPlus} title="Add a staff member" description={`Staff ID ${nextId} will be assigned`}
      footer={<><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" form="add-staff" className="btn-primary">Add to staff</button></>}>
      <form id="add-staff" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Full name" required><input name="name" required autoComplete="off" className="input-field" /></Field></div>
        <Field label="Designation" required><input name="designation" required autoComplete="off" placeholder="Senior Consultant" className="input-field" /></Field>
        <Field label="Department"><select name="department" className="input-field">{departments.map((d) => <option key={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Shift"><select name="shift" defaultValue="General" className="input-field">{SHIFTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Phone" required><input name="phone" type="tel" required pattern="[0-9+ ]{10,16}" title="A phone number with at least 10 digits" autoComplete="off" className="input-field" /></Field>
      </form>
    </Modal>
  );
}

const Attendance = ({ value }) => (value == null
  ? <span className="text-sm text-ink-2">Not started</span>
  : <span className="flex items-center gap-3"><Meter value={value} tone={value >= 90 ? 'ok' : 'warn'} label="Attendance" className="w-20" /><span className="text-sm font-semibold tabular-nums">{value}%</span></span>);

export default function Employees() {
  const navigate = useNavigate();
  const { canAddEmployee } = useAuth();
  const [staff, setStaff] = useState(initialEmployees);
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('ALL');
  const [shift, setShift] = useState('ALL');
  const [view, setView] = useState('list');
  const [adding, setAdding] = useState(false);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => staff.filter((e) => (
    `${e.name} ${e.id} ${e.designation}`.toLowerCase().includes(search.trim().toLowerCase())
    && (dept === 'ALL' || e.department === dept) && (shift === 'ALL' || e.shift === shift)
  )), [staff, search, dept, shift]);
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const rows = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const filter = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const reset = () => { setSearch(''); setDept('ALL'); setShift('ALL'); setPage(1); };
  const open = (e) => (e.isNew ? toast(`${e.name}’s full profile opens once their record is saved to the server.`) : navigate(`/employees/${e.id}`));

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Staff directory" description={`${staff.length} people across ${departments.length} departments`}
        items={[{ label: 'Workforce', path: '/employees' }, { label: 'Staff directory' }]}
        action={canAddEmployee() && <button type="button" onClick={() => setAdding(true)} className="btn-primary"><UserPlus className="h-4 w-4" aria-hidden />Add staff</button>} />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-ink-3" aria-hidden />
          <input type="search" value={search} onChange={filter(setSearch)} aria-label="Search staff" placeholder="Search by name, ID or designation" className="input-field min-h-12 pl-11" />
        </div>
        <select aria-label="Department" value={dept} onChange={filter(setDept)} className="input-field min-h-12 w-auto"><option value="ALL">All departments</option>{departments.map((d) => <option key={d.id}>{d.name}</option>)}</select>
        <select aria-label="Shift" value={shift} onChange={filter(setShift)} className="input-field min-h-12 w-auto"><option value="ALL">All shifts</option>{SHIFTS.map((s) => <option key={s}>{s}</option>)}</select>
        <div className="tab-bar" role="group" aria-label="View">
          {[['list', List, 'List'], ['grid', LayoutGrid, 'Cards']].map(([id, Icon, label]) => <button key={id} type="button" aria-pressed={view === id} aria-label={label} onClick={() => setView(id)} className={cn('grid h-10 w-11 place-items-center rounded-xl transition-colors', view === id ? 'bg-raised text-accent-ink' : 'text-ink-2 hover:text-ink')}><Icon className="h-4.5 w-4.5" aria-hidden /></button>)}
        </div>
      </div>

      {!filtered.length && <div className="surface"><EmptyState icon={Users} title="No one matches" action={<button type="button" onClick={reset} className="btn-secondary">Clear filters</button>}>Try a shorter name or another department.</EmptyState></div>}

      {filtered.length > 0 && view === 'list' && (
        <div className="surface overflow-hidden">
          <DataTable caption="Staff directory" rows={rows} onRowClick={open} columns={[
            { key: 'name', label: 'Name', render: (e) => <span className="flex items-center gap-3.5"><Avatar name={e.name} tone={SHIFT_TONE[e.shift]} /><span className="min-w-0">{e.isNew ? <span className="font-semibold">{e.name}</span> : <Link to={`/employees/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="font-semibold hover:text-accent-ink">{e.name}</Link>}<span className="block whitespace-nowrap text-xs text-ink-2">{e.designation}, {e.id}</span></span></span> },
            { key: 'department', label: 'Department' },
            { key: 'shift', label: 'Shift', render: (e) => <Pill tone={SHIFT_TONE[e.shift]}>{e.shift}</Pill> },
            { key: 'status', label: 'Status', render: (e) => <Pill tone={STATUS_TONE[e.status]} dot>{e.status}</Pill> },
            { key: 'attendancePercent', label: 'Attendance', render: (e) => <Attendance value={e.attendancePercent} /> },
          ]} />
        </div>
      )}
      {filtered.length > 0 && view === 'grid' && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {rows.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => open(e)} className="surface surface-link flex h-full w-full flex-col p-5 text-left">
                <span className="flex w-full items-center gap-4"><Avatar name={e.name} size="lg" tone={SHIFT_TONE[e.shift]} /><span className="min-w-0"><span className="block truncate text-lg font-semibold">{e.name}</span><span className="block truncate text-sm text-ink-2">{e.designation}</span></span></span>
                <span className="mb-4 mt-4 flex flex-wrap gap-2"><Pill tone={STATUS_TONE[e.status]} dot>{e.status}</Pill><Pill tone={SHIFT_TONE[e.shift]}>{e.shift}</Pill></span>
                <span className="mt-auto flex w-full items-center justify-between gap-2 text-sm"><span className="text-ink-2">{e.department}</span><Attendance value={e.attendancePercent} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > 0 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className="text-sm tabular-nums text-ink-2" aria-live="polite">{(page - 1) * PER_PAGE + 1} to {Math.min(page * PER_PAGE, filtered.length)} of {filtered.length}</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="btn-secondary btn-sm"><ChevronLeft className="h-4 w-4" aria-hidden />Previous</button>
            <span className="px-2 text-sm font-medium tabular-nums">{page} of {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-secondary btn-sm">Next<ChevronRight className="h-4 w-4" aria-hidden /></button>
          </div>
        </nav>
      )}
      <AddEmployeeModal open={adding} onClose={() => setAdding(false)} nextId={`KD-EMP-${String(staff.length + 1).padStart(4, '0')}`} onAdd={(e) => { setStaff((prev) => [e, ...prev]); reset(); }} />
    </div>
  );
}
