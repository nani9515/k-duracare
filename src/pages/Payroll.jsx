import { useState } from 'react';
import { Check, CircleDashed, Lock, Printer, Wallet } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ThinkingOrb } from 'thinking-orbs';
import { employees } from '../data/employees';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, Card, DataTable, EmptyState, Meter, Modal, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox, usePager, useRouteTab } from '../components/ui/extras';
import { axis, ChartTip, Fades, grid, Legend } from '../components/charts';
import { cn } from '@/utils';

const GRADES = [
  { grade: 'Senior Doctor', basic: 85000, hra: 25500, da: 8500, allowances: 12000, gross: 131000, pf: 10200, esi: 0, staff: 6 },
  { grade: 'Junior Doctor / MO', basic: 55000, hra: 16500, da: 5500, allowances: 8000, gross: 85000, pf: 6600, esi: 0, staff: 8 },
  { grade: 'Senior Nurse / Matron', basic: 32000, hra: 9600, da: 3200, allowances: 5000, gross: 49800, pf: 3840, esi: 0, staff: 14 },
  { grade: 'Staff Nurse', basic: 22000, hra: 6600, da: 2200, allowances: 3500, gross: 34300, pf: 2640, esi: 693, staff: 32 },
  { grade: 'Lab Technician', basic: 18000, hra: 5400, da: 1800, allowances: 2500, gross: 27700, pf: 2160, esi: 567, staff: 8 },
  { grade: 'Receptionist / Admin', basic: 15000, hra: 4500, da: 1500, allowances: 2000, gross: 23000, pf: 1800, esi: 473, staff: 12 },
  { grade: 'Security Staff', basic: 12000, hra: 3600, da: 1200, allowances: 1500, gross: 18300, pf: 1440, esi: 378, staff: 10 },
  { grade: 'Housekeeping Services', basic: 9500, hra: 2850, da: 950, allowances: 1000, gross: 14300, pf: 1140, esi: 297, staff: 20 },
].map((g) => ({ ...g, net: g.gross - g.pf - g.esi }));
const PT = 200;
const MONTHS = ['Sep 2026', 'Aug 2026', 'Jul 2026', 'Jun 2026', 'May 2026', 'Apr 2026'];
const TREND = [['Apr', 38.2, 34.1], ['May', 38.8, 34.5], ['Jun', 39.1, 34.9], ['Jul', 39.4, 35.1], ['Aug', 39.8, 35.5], ['Sep', 40.2, 35.9]].map(([month, gross, net]) => ({ month, gross, net }));
const FLAGS = [
  { type: 'Overtime spike', who: 'Nurse Kavitha Nair, ICU', detail: 'Overtime is 340% above the usual this month.', state: 'Requires review', tone: 'crit' },
  { type: 'Paid twice', who: 'KD-EMP-0034, Admin', detail: 'Two salary requests were found for the same period.', state: 'Payment blocked', tone: 'crit' },
  { type: 'Grade mismatch', who: 'Kumar Swamy, ICU', detail: 'The salary grade does not match the verified designation.', state: 'Check', tone: 'warn' },
];
const PATHS = { structure: '/payroll/structure', process: '/payroll/process', payslips: '/payroll/payslips', trends: '/payroll/reports' };
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
const lakh = (n) => `₹${(n / 1e5).toFixed(1)}L`;
const sum = (key) => GRADES.reduce((n, g) => n + g[key] * g.staff, 0);
const TOTAL = GRADES.reduce((n, g) => n + g.staff, 0);
const money = (key, label, className) => ({ key, label, className: 'text-right', render: (g) => <span className={cn('tabular-nums', className)}>{g[key] ? rupees(g[key]) : '—'}</span> });

/** The salary grade that matches someone's job, so the payslip always agrees with the table. */
function gradeFor({ designation = '', department = '' }) {
  const text = `${designation} ${department}`.toLowerCase();
  const rules = [[/senior (doctor|consultant)|chief|surgeon/, 0], [/doctor|medical officer|resident/, 1], [/(senior|head|charge).*nurse|matron|in-?charge/, 2], [/nurse/, 3], [/lab|technician|physio/, 4], [/security|guard/, 6], [/housekeep|aayah|sweep|scaveng|dhobi|laundry|clean/, 7]];
  return GRADES[rules.find(([test]) => test.test(text))?.[1] ?? 5];
}
const SLIPS = employees.map((e) => { const g = gradeFor(e); return { ...e, g, cut: g.pf + g.esi + PT, take: g.gross - g.pf - g.esi - PT }; });

function Payslip({ slip, month, onClose }) {
  const { g } = slip;
  const Lines = ({ title, rows, total }) => (
    <section><h3 className="font-semibold">{title}</h3><dl className="mt-1 divide-y divide-line text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-2.5"><dt className="text-ink-2">{k}</dt><dd className="font-medium tabular-nums">{v ? rupees(v) : 'Nil'}</dd></div>)}<div className="flex justify-between py-2.5 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{rupees(total)}</dd></div></dl></section>
  );
  return (
    <Modal open size="lg" onClose={onClose} icon={Wallet} title={slip.name} description={`${slip.designation}, ${slip.department}. ${slip.id}. ${month}`}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Close</button><button type="button" className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden />Print or save as PDF</button></>}>
      <div className="rounded-2xl bg-accent px-6 py-5 text-on-accent"><p className="text-sm">Net pay, by bank transfer</p><p className="mt-0.5 text-4xl font-semibold tracking-tight tabular-nums">{rupees(slip.take)}</p></div>
      <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <Lines title="Earnings" total={g.gross} rows={[['Basic', g.basic], ['House rent allowance', g.hra], ['Dearness allowance', g.da], ['Special medical allowance', g.allowances]]} />
        <Lines title="Deductions" total={slip.cut} rows={[['Provident fund', g.pf], ['ESI', g.esi], ['Professional tax', PT], ['Income tax', 0]]} />
      </div>
    </Modal>
  );
}

function Process({ month, allowed }) {
  const [state, setState] = useState('ready');
  const run = async () => { setState('running'); await new Promise((r) => setTimeout(r, 1800)); setState('done'); toast.success(`${month} payroll is ready for ${TOTAL} people.`); };
  const steps = [
    ['Attendance locked', 'Muster confirmed for the month', true], ['Leave and loss of pay worked out', 'From approved leave', true], ['Overtime checked by supervisors', 'Including emergency theatre calls', true],
    ['Provident fund and ESI checked', 'Against salary limits', true], ['AI looked for unusual payments', `${FLAGS.length} to review`, true], ['Bank file ready', 'Made when you process payroll', state === 'done'],
  ];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
      <Card title={`Process ${month}`} description={`${TOTAL} people, ${lakh(sum('net'))} net`}>
        <ol>{steps.map(([title, detail, done], i) => <li key={title} className="relative flex gap-4 pb-5 last:pb-0">{i < steps.length - 1 && <span className={cn('absolute bottom-0 left-[0.95rem] top-9 w-0.5 rounded', done ? 'bg-ok' : 'bg-line-2')} aria-hidden />}<span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors duration-500', done ? 'bg-ok text-on-accent' : 'bg-well-2 text-ink-3')}>{done ? <Check className="h-4 w-4 animate-scale-in" strokeWidth={3} aria-label="Done" /> : <CircleDashed className="h-4 w-4" aria-label="Waiting" />}</span><span className="pt-0.5"><span className="block font-semibold">{title}</span><span className="text-sm text-ink-2">{detail}</span></span></li>)}</ol>
        <div className="mt-6">
          {!allowed ? <p className="flex items-center gap-3 rounded-2xl bg-well p-4 text-sm text-ink-2"><Lock className="h-4 w-4 shrink-0" aria-hidden />Only the payroll team can process payroll.</p>
            : state === 'running' ? <p className="flex items-center gap-4 rounded-2xl bg-accent-soft p-4 font-medium text-accent-ink" role="status"><ThinkingOrb state="working" size={20} />Working out {month} pay…</p>
              : <button type="button" disabled={state === 'done'} onClick={run} className={cn('min-h-13 w-full text-base', state === 'done' ? 'btn-success' : 'btn-primary')}>{state === 'done' ? <><Check className="h-5 w-5" aria-hidden />{month} is done</> : <><Wallet className="h-5 w-5" aria-hidden />Process {month} payroll</>}</button>}
        </div>
      </Card>
      <Card title="Look at these first" description="Found by AI. Nothing changes until you decide." flush><ul className="divide-y divide-line">{FLAGS.map((f) => <li key={f.type} className="px-5 py-4 sm:px-6"><div className="flex items-center justify-between gap-3"><p className="font-semibold">{f.type}</p><Pill tone={f.tone} dot>{f.state}</Pill></div><p className="mt-1 text-sm">{f.who}</p><p className="text-sm text-ink-2">{f.detail}</p></li>)}</ul></Card>
    </div>
  );
}

function Payslips({ month }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const { rows, pager } = usePager(SLIPS.filter((s) => `${s.name} ${s.id} ${s.department}`.toLowerCase().includes(q.toLowerCase())), 12);
  return (
    <div className="surface overflow-hidden">
      <div className="p-4 sm:px-6"><SearchBox label="Search payslips" placeholder="Name, staff ID or department" value={q} onChange={setQ} className="max-w-md" /></div>
      <DataTable caption="Payslips" rows={rows} onRowClick={setOpen} empty={<EmptyState title="No one matches" />} columns={[
        { key: 'name', label: 'Name', render: (s) => <span className="flex items-center gap-3"><Avatar name={s.name} size="sm" /><span><span className="block whitespace-nowrap font-semibold">{s.name}</span><span className="block text-xs text-ink-2">{s.designation}</span></span></span> },
        { key: 'department', label: 'Department' },
        { key: 'gross', label: 'Gross', className: 'text-right', render: (s) => <span className="tabular-nums">{rupees(s.g.gross)}</span> },
        { key: 'cut', label: 'Deductions', className: 'text-right', render: (s) => <span className="tabular-nums text-ink-2">{rupees(s.cut)}</span> },
        { key: 'take', label: 'Net pay', className: 'text-right', render: (s) => <span className="text-base font-semibold tabular-nums">{rupees(s.take)}</span> },
        { key: 'open', label: '', render: (s) => <button type="button" className="btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setOpen(s); }}>Payslip<span className="sr-only"> for {s.name}</span></button> },
      ]} />
      {pager}
      {open && <Payslip slip={open} month={month} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function Payroll() {
  const { canProcessPayroll } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const [month, setMonth] = useState(MONTHS[0]);
  const gross = sum('gross');
  const net = sum('net');
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Payroll" description="Seen only by people who handle pay" items={[{ label: 'Planning' }, { label: 'Payroll' }]} action={<Pick label="Month" value={month} onChange={setMonth} options={MONTHS} />} />
      <StatStrip items={[{ label: 'Gross pay', value: lakh(gross) }, { label: 'Net pay', value: lakh(net), tone: 'ok', meter: (net / gross) * 100 }, { label: 'Deductions', value: lakh(gross - net), note: 'Provident fund and ESI' }, { label: 'People paid', value: TOTAL }]} />
      <Tabs label="Payroll views" value={tab} onChange={setTab} tabs={[{ id: 'structure', label: 'Salary structure' }, canProcessPayroll() && { id: 'process', label: 'Process' }, { id: 'payslips', label: 'Payslips' }, { id: 'trends', label: 'Trends' }].filter(Boolean)} />
      <TabPanel value={tab}>
        {tab === 'structure' && (
          <Card title="Monthly salary by grade" flush>
            <DataTable caption="Salary structure" rows={GRADES} rowKey={(g) => g.grade} columns={[
              { key: 'grade', label: 'Grade', render: (g) => <span><span className="block whitespace-nowrap font-semibold">{g.grade}</span><Meter value={(g.net / GRADES[0].net) * 100} label={`${g.grade} net pay compared with the highest grade`} className="mt-2 w-40" /></span> },
              { key: 'staff', label: 'Staff', className: 'text-right', render: (g) => <span className="tabular-nums">{g.staff}</span> },
              money('basic', 'Basic', 'text-ink-2'), money('hra', 'HRA', 'text-ink-2'), money('da', 'DA', 'text-ink-2'), money('allowances', 'Allowances', 'text-ink-2'), money('gross', 'Gross', 'font-semibold'), money('pf', 'PF', 'text-ink-2'), money('esi', 'ESI', 'text-ink-2'), money('net', 'Net', 'text-base font-semibold'),
            ]} />
          </Card>
        )}
        {tab === 'process' && <Process key={month} month={month} allowed={canProcessPayroll()} />}
        {tab === 'payslips' && <Payslips month={month} />}
        {tab === 'trends' && (
          <Card title="Six months of pay" description="₹ lakh" action={<Legend items={[{ label: 'Gross', color: 'var(--accent)' }, { label: 'Net', color: 'var(--info)' }]} />}>
            <div className="h-80" role="img" aria-label="Gross pay rose from 38.2 to 40.2 lakh and net pay from 34.1 to 35.9 lakh between April and September"><ResponsiveContainer width="100%" height="100%"><AreaChart data={TREND} margin={{ left: -14, right: 8, top: 10 }}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="month" /><YAxis {...axis} domain={[32, 42]} /><Tooltip content={<ChartTip format={(v) => `₹${v}L`} />} /><Area type="monotone" dataKey="gross" name="Gross" stroke="var(--accent)" strokeWidth={3} fill="url(#fade-accent)" activeDot={{ r: 6 }} /><Area type="monotone" dataKey="net" name="Net" stroke="var(--info)" strokeWidth={3} fill="url(#fade-info)" activeDot={{ r: 6 }} /></AreaChart></ResponsiveContainer></div>
          </Card>
        )}
      </TabPanel>
    </div>
  );
}
