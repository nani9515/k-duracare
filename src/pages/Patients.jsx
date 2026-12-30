import { useState } from 'react';
import { Printer, UserPlus, Users } from 'lucide-react';
import { DOCTORS, usePatients } from '../data/patients';
import { printTable } from '../utils/download';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import PatientForm from '../components/PatientForm';
import { Avatar, Card, DataTable, EmptyState, Modal, Pill, StatStrip } from '../components/ui';
import { Pick, SearchBox, usePager } from '../components/ui/extras';

const TONE = { OPD: 'info', IPD: 'plum', Emergency: 'crit' };

const details = (p) => [
  ['UHID', p.uhid], ['Token', p.token], ['Aadhaar', p.aadhaarLast4 ? `XXXX XXXX ${p.aadhaarLast4}` : 'Not given'], ['Gender and age', `${p.gender}, ${p.age} years`], ['Date of birth', p.dob],
  ['Blood group', p.bloodGroup], ['Marital status', p.marital], ['Phone', p.phone], ['Email', p.email], ['Address', [p.address, p.city, p.pin].filter(Boolean).join(', ')],
  ['Guardian', p.guardian], ['Emergency phone', p.emergencyPhone], ['Visit type', p.visitType], ['Doctor', p.doctor], ['Referred by', p.referredBy], ['Allergies', p.allergies],
  ['Reason for visit', p.complaint], ['Paying by', p.payment], ['Insurer or scheme', p.insurer], ['Policy number', p.policyNo], ['Registered', p.registeredAt],
].filter(([, v]) => v);

export default function Patients() {
  const patients = usePatients();
  const [q, setQ] = useState('');
  const [type, setType] = useState('All');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null);
  const found = patients.filter((p) => (type === 'All' || p.visitType === type) && `${p.name} ${p.uhid} ${p.phone} ${p.token}`.toLowerCase().includes(q.toLowerCase()));
  const { rows, pager } = usePager(found, 12);
  const count = (t) => patients.filter((p) => p.visitType === t).length;

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Patient registration" description="Register patients and find them by name, UHID or phone" items={[{ label: 'Front office' }, { label: 'Patients' }]}
        action={<button type="button" className="btn-primary" onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" aria-hidden />Register a patient</button>} />
      <StatStrip items={[{ label: 'Registered', value: patients.length, icon: Users }, { label: 'Outpatient', value: count('OPD'), tone: 'info' }, { label: 'Inpatient', value: count('IPD'), tone: 'plum' }, { label: 'Emergency', value: count('Emergency'), tone: 'crit' }]} />
      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
          <SearchBox label="Search patients" placeholder="Name, UHID, phone or token" value={q} onChange={setQ} />
          <Pick label="Visit type" value={type} onChange={setType} options={[['All', 'All visits'], 'OPD', 'IPD', 'Emergency']} />
        </div>
        <DataTable caption="Patients" rows={rows} rowKey={(p) => p.uhid} onRowClick={setOpen} empty={<EmptyState title="No patient matches" />} columns={[
          { key: 'name', label: 'Patient', render: (p) => <span className="flex items-center gap-3"><Avatar name={p.name} size="sm" /><span><button type="button" className="block whitespace-nowrap font-semibold" onClick={(e) => { e.stopPropagation(); setOpen(p); }}>{p.name}</button><span className="text-xs text-ink-2">{p.gender}, {p.age} years</span></span></span> },
          { key: 'uhid', label: 'UHID', render: (p) => <span className="whitespace-nowrap font-mono text-sm">{p.uhid}</span> },
          { key: 'phone', label: 'Phone', className: 'whitespace-nowrap' },
          { key: 'visitType', label: 'Visit', render: (p) => <Pill tone={TONE[p.visitType]}>{p.visitType}</Pill> },
          { key: 'doctor', label: 'Doctor', className: 'whitespace-nowrap' },
          { key: 'registeredAt', label: 'Registered', className: 'whitespace-nowrap' },
        ]} />
        {pager}
      </div>
      {!open && <Card title="Doctors and rooms" description="Where to send people">
        <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">{DOCTORS.map((d) => <li key={d.name} className="flex items-center gap-4 border-t border-line py-3.5"><Avatar name={d.name} /><span><span className="block font-semibold">{d.name}</span><span className="text-sm text-ink-2">{d.dept}, {d.room}. Fee ₹{d.fee}</span></span></li>)}</ul>
      </Card>}
      {adding && <PatientForm onClose={() => setAdding(false)} />}
      {open && (
        <Modal open size="lg" onClose={() => setOpen(null)} title={open.name} description={`${open.uhid}, token ${open.token}`}
          footer={<><button type="button" className="btn-secondary" onClick={() => setOpen(null)}>Close</button><button type="button" className="btn-primary" onClick={() => printTable(`Registration slip: ${open.name}`, ['Detail', 'Value'], details(open))}><Printer className="h-4 w-4" aria-hidden />Print slip</button></>}>
          <dl className="grid gap-x-8 sm:grid-cols-2">{details(open).map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5 text-sm"><dt className="text-ink-2">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
        </Modal>
      )}
    </div>
  );
}
