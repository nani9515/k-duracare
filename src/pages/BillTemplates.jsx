import { useState } from 'react';
import { Printer, RotateCcw, Save } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { createStore } from '../utils/store';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Card, Field, Segmented, Switch } from '../components/ui';
import { cn } from '@/utils';

const HEADER = {
  hospital: 'KANAKA DURGA HOSPITAL',
  unit: 'A Unit of Dr K B Chowdary Healthcare Providers',
  address: 'Door No. 12-34/5, Hospital Road, Near Clock Tower, Guntur - 522001, AP',
  gstin: '37AAAAK9988D1Z5',
  cin: 'U85110AP2014PTC093412',
  bank: 'RTGS / NEFT: add the account number and IFSC here. UPI: add the UPI ID here.',
};
const ON = { logo: true, nabh: true, gst: true, department: false, gstSlab: false, bank: false, signatures: false };

const TEMPLATES = {
  ipd: {
    label: 'Inpatient tax invoice',
    title: 'TAX INVOICE / INPATIENT FINAL BILL',
    terms: 'Computer generated final bill. Room and bed charges are counted on a 24-hour admission cycle. Medicines and consumables once dispensed are not returnable. Dues must be cleared before the discharge gate pass is issued.',
    patient: 'Sample patient', uhid: 'KD-PAT-2026-1001', number: 'INV-2026-0042', advance: 10000,
    items: [['ICU bed charge (day 1 to 3)', 'Critical care', 4500, 3, 0], ['Critical care doctor rounds', 'Critical care', 1500, 3, 0]],
  },
  opd: {
    label: 'OPD receipt and token',
    title: 'OPD CONSULTATION RECEIPT AND TOKEN SLIP',
    terms: 'Show this slip at the consultation room. The token is valid on the day of issue only.',
    patient: 'Sample patient', uhid: 'KD-PAT-2026-1002', number: 'OPD-2026-0118', token: 'T-02', advance: 0,
    items: [['Consultation fee', 'General Medicine', 300, 1, 0], ['Registration fee', 'Front desk', 100, 1, 0]],
  },
};

const DEFAULTS = Object.fromEntries(Object.entries(TEMPLATES).map(([id, t]) => [id, { ...HEADER, title: t.title, terms: t.terms, show: ON }]));
const store = createStore('kd_bill_templates', DEFAULTS);

const rupees = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

/** The printed sheet. Always black on white, in either theme, because it is paper. */
function Sheet({ config, sample }) {
  const { show } = config;
  const gross = sample.items.reduce((n, [, , rate, qty, gst]) => n + rate * qty * (1 + gst / 100), 0);
  const due = Math.max(0, gross - sample.advance);
  return (
    <article className="bill-sheet rounded-2xl bg-white p-6 text-[0.8125rem] leading-relaxed text-slate-900 sm:p-8">
      <header className="border-b-2 border-slate-800 pb-4 text-center">
        {show.logo && <><img src="/images/logo/kanakadurga-hospital.jpg" alt="" className="mx-auto mb-2 h-14 w-14 rounded-xl object-cover" /><h3 className="text-xl font-bold">{config.hospital}</h3><p className="font-semibold italic">{config.unit}</p></>}
        {show.nabh && <p className="mt-1 inline-block rounded border border-slate-800 px-2 text-xs font-bold">NABH</p>}
        <p>{config.address}</p>
        {show.gst && <p className="font-mono text-xs">GSTIN: {config.gstin} · CIN: {config.cin}</p>}
        <p className="mt-2 inline-block rounded-md bg-slate-900 px-3 py-1 text-xs font-bold text-white">{config.title}</p>
      </header>
      <div className="mt-4 flex justify-between gap-4 rounded-lg border border-slate-300 p-3">
        <p>Patient<strong className="block">{sample.patient}</strong><span className="font-mono text-xs">UHID: {sample.uhid}</span></p>
        <p className="text-right">{sample.token ? 'Receipt no.' : 'Invoice no.'}<strong className="block font-mono">{sample.number}</strong><span className="text-xs">Date: {new Date().toLocaleDateString('en-IN')}</span></p>
      </div>
      {sample.token && <p className="mt-3 rounded-lg border-2 border-dashed border-slate-800 py-2 text-center">Your token<strong className="block text-4xl font-bold">{sample.token}</strong></p>}
      <table className="mt-4 w-full">
        <thead><tr className="border-b border-slate-800 text-left"><th className="py-1.5">Description</th>{show.department && <th>Department</th>}<th className="text-right">Rate</th><th className="text-right">Qty</th>{show.gstSlab && <th className="text-right">GST</th>}<th className="text-right">Total</th></tr></thead>
        <tbody>{sample.items.map(([name, dept, rate, qty, gst]) => <tr key={name} className="border-b border-slate-200"><td className="py-1.5">{name}</td>{show.department && <td>{dept}</td>}<td className="text-right">₹{rate.toLocaleString('en-IN')}</td><td className="text-right">{qty}</td>{show.gstSlab && <td className="text-right">{gst}%</td>}<td className="text-right font-semibold">₹{(rate * qty).toLocaleString('en-IN')}</td></tr>)}</tbody>
      </table>
      <dl className="ml-auto mt-4 max-w-72 space-y-1">
        <div className="flex justify-between"><dt>Gross total</dt><dd>{rupees(gross)}</dd></div>
        {sample.advance > 0 && <div className="flex justify-between"><dt>Advance paid</dt><dd>- {rupees(sample.advance)}</dd></div>}
        <div className="flex justify-between border-t border-slate-800 pt-1 text-base font-bold"><dt>{sample.token ? 'Paid' : 'Net balance due'}</dt><dd>{rupees(sample.token ? gross : due)}</dd></div>
      </dl>
      {show.bank && <p className="mt-4 rounded-lg border border-slate-300 p-3">{config.bank}</p>}
      {show.signatures && <div className="mt-12 grid grid-cols-3 gap-4 text-center text-xs">{['Billing executive', 'Accounts officer', 'Medical superintendent'].map((r) => <p key={r} className="border-t border-slate-800 pt-1">{r}</p>)}</div>}
      <p className="mt-6 border-t border-slate-300 pt-2 text-center text-[0.6875rem] text-slate-600">{config.terms}</p>
    </article>
  );
}

const SWITCHES = [
  ['Hospital header and branding', [['logo', 'Hospital logo and name'], ['nabh', 'NABH accredited badge'], ['gst', 'GSTIN and company number (CIN)']]],
  ['Item columns', [['department', 'Department or category column'], ['gstSlab', 'GST slab rate column']]],
  ['Payment and sign-off', [['bank', 'Bank RTGS / NEFT and UPI details'], ['signatures', 'Three signature blocks']]],
];
const TEXTS = [['hospital', 'Hospital name'], ['unit', 'Unit line'], ['address', 'Address'], ['gstin', 'GSTIN'], ['cin', 'CIN'], ['title', 'Bill heading'], ['bank', 'Bank and UPI details'], ['terms', 'Terms printed at the bottom']];

export default function BillTemplates() {
  const saved = store.use();
  const [id, setId] = useState('ipd');
  const [draft, setDraft] = useState(saved);
  const config = draft[id];
  const change = (patch) => setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const print = () => {
    const done = () => { document.documentElement.classList.remove('print-bill'); window.removeEventListener('afterprint', done); };
    document.documentElement.classList.add('print-bill');
    window.addEventListener('afterprint', done);
    window.print();
  };

  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Bill templates" description="Choose what each printed bill shows" items={[{ label: 'Front office' }, { label: 'Bill templates' }]}
        action={<span className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={() => change(DEFAULTS[id])}><RotateCcw className="h-4 w-4" aria-hidden />Reset</button>
          <button type="button" className="btn-secondary" onClick={print}><Printer className="h-4 w-4" aria-hidden />Print preview</button>
          <button type="button" className="btn-primary" onClick={() => { store.set(draft); toast.success('Templates saved.'); }}><Save className="h-4 w-4" aria-hidden />Save</button>
        </span>} />
      <Segmented label="Template" value={id} onChange={setId} options={Object.entries(TEMPLATES).map(([key, t]) => ({ id: key, label: t.label }))} />
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.1fr]">
        <div className="space-y-5">
          {SWITCHES.map(([title, rows]) => <Card key={title} title={title}><div className="divide-y divide-line">{rows.map(([key, label]) => <Switch key={key} label={label} checked={config.show[key]} onChange={(v) => change({ show: { ...config.show, [key]: v } })} />)}</div></Card>)}
          <Card title="Text on the bill">
            <div className="space-y-4">{TEXTS.map(([key, label]) => <Field key={key} label={label}>{key === 'terms' || key === 'bank' || key === 'address'
              ? <textarea rows={key === 'terms' ? 4 : 2} className="input-field" value={config[key]} onChange={(e) => change({ [key]: e.target.value })} />
              : <input className={cn('input-field', (key === 'gstin' || key === 'cin') && 'font-mono')} value={config[key]} onChange={(e) => change({ [key]: e.target.value })} />}</Field>)}</div>
          </Card>
        </div>
        <Card title="Live preview" description="Sample figures" className="xl:sticky xl:top-24"><Sheet config={config} sample={TEMPLATES[id]} /></Card>
      </div>
    </div>
  );
}
