import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleDashed, Cpu, Download, Lock, Printer, ShieldCheck, Wallet } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ThinkingOrb } from 'thinking-orbs';
import { getAllEmployees } from '../services/employeeService';
import { payrollRuns, put, useCorrections } from '../data/live';
import { monthId, monthName, payFlags, payMonths, rupees, slipsFor } from '../data/pay';
import { useAuth } from '../context/AuthContext';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import { Avatar, Card, DataTable, EmptyState, Meter, Modal, Pill, StatStrip, TabPanel, Tabs } from '../components/ui';
import { Pick, SearchBox, usePager, useRouteTab } from '../components/ui/extras';
import { axis, ChartTip, Fades, grid, Legend } from '../components/charts';
import { downloadFile, toXlsx } from '../utils/download';
import { ago } from '../utils/time';
import { cn } from '@/utils';

const PATHS = { structure: '/payroll/structure', process: '/payroll/process', payslips: '/payroll/payslips', trends: '/payroll/reports' };
const MONTHS = payMonths();
const lakh = (n) => `₹${(n / 1e5).toFixed(1)}L`;
const sum = (slips, key) => slips.reduce((n, s) => n + s.pay[key], 0);
const GRADES = [[/chief|director|head|hod/i, 'Heads and chiefs'], [/consultant|surgeon|senior.*(doctor|physician)|specialist/i, 'Senior doctor or consultant'], [/doctor|medical officer|resident|physician|gist\b/i, 'Doctor or medical officer'], [/(senior|charge|matron|superintendent|in-?charge).*nurs|nurs.*(in-?charge|superintendent)|matron/i, 'Senior nurse or matron'], [/nurs/i, 'Staff nurse'], [/lab|techn|physio|pharma|biochem|therap/i, 'Technician or therapist'], [/recep|admin|officer|executive|hr|account|coordinator|clerk/i, 'Reception and administration'], [/secur|guard/i, 'Security'], [/./, 'Housekeeping and support']];
const gradeOf = (s) => GRADES.find(([test]) => test.test(`${s.designation} ${s.category}`))[1];
const money = (key, label, className) => ({ key, label, className: 'text-right', render: (g) => <span className={cn('tabular-nums', className)}>{g[key] ? rupees(g[key]) : 'Nil'}</span> });

function gradesFrom(slips) {
  const groups = new Map();
  slips.forEach((s) => { const g = gradeOf(s); groups.set(g, [...(groups.get(g) || []), s]); });
  const mean = (list, key) => Math.round(sum(list, key) / list.length);
  return [...groups].map(([grade, list]) => ({ grade, staff: list.length, ...Object.fromEntries(['basic', 'hra', 'allowance', 'overtime', 'gross', 'pf', 'esi', 'net'].map((k) => [k, mean(list, k)])) })).sort((a, b) => b.net - a.net);
}

function Payslip({ slip, month, onClose }) {
  const p = slip.pay;
  const Lines = ({ title, rows, total }) => (
    <section><h3 className="font-semibold">{title}</h3><dl className="mt-1 divide-y divide-line text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between py-2.5"><dt className="text-ink-2">{k}</dt><dd className="font-medium tabular-nums">{v ? rupees(v) : 'Nil'}</dd></div>)}<div className="flex justify-between py-2.5 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{rupees(total)}</dd></div></dl></section>
  );
  const print = () => { document.body.classList.add('print-bill'); window.print(); document.body.classList.remove('print-bill'); };
  return (
    <Modal open size="lg" onClose={onClose} icon={Wallet} title={slip.name} description={`${slip.designation}, ${slip.department}. ${slip.id}. ${monthName(month)}`}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Close</button><button type="button" className="btn-primary" onClick={print}><Printer className="h-4 w-4" aria-hidden />Print or save as PDF</button></>}>
      <div className="bill-sheet">
        <p className="mb-4 hidden text-lg font-semibold print:block">Kanakadurga Hospital. Payslip for {slip.name}, {slip.id}, {monthName(month)}</p>
        <div className="rounded-2xl bg-accent px-6 py-5 text-on-accent"><p className="text-sm">Net pay</p><p className="mt-0.5 text-4xl font-semibold tracking-tight tabular-nums">{rupees(p.net)}</p></div>
        <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          <Lines title="Earnings" total={p.gross} rows={[['Basic', p.basic], ['House rent allowance', p.hra], ['Special medical allowance', p.allowance], [`Overtime, ${slip.overtimeHours || 0} hours`, p.overtime]]} />
          <Lines title="Deductions" total={p.deductions} rows={[['Provident fund', p.pf], ['ESI', p.esi], ['Professional tax', p.pt], [`Loss of pay, ${slip.absent || 0} days`, p.lop]]} />
        </div>
      </div>
    </Modal>
  );
}

function Process({ month, slips, allowed, onOpen }) {
  const runs = payrollRuns.use();
  const { rows: corrections } = useCorrections();
  const [running, setRunning] = useState(false);
  const [asking, setAsking] = useState(false);
  const [seen, setSeen] = useState([]);
  const run = runs.find((r) => r.id === month);
  const past = month !== monthId();
  const done = Boolean(run) || past;
  const flags = payFlags(slips).slice(0, 8);
  const waiting = corrections.filter((c) => /pending/i.test(c.status)).length;
  const go = async () => {
    setAsking(false); setRunning(true);
    await new Promise((r) => setTimeout(r, 1600));
    put(payrollRuns, { id: month, status: 'Processed', staff: slips.length, gross: sum(slips, 'gross'), net: sum(slips, 'net'), at: new Date().toISOString() });
    setRunning(false); toast.success(`${monthName(month)} payroll is ready for ${slips.length} people.`);
  };
  const steps = [
    ['Attendance checked', waiting && !done ? `${waiting} corrections are still waiting` : 'No corrections waiting', done || !waiting], ['Loss of pay worked out', `${rupees(sum(slips, 'lop'))} from ${slips.filter((s) => s.absent).length} people`, true], ['Overtime added', `${rupees(sum(slips, 'overtime'))} at twice the hourly rate`, true],
    ['Provident fund and ESI worked out', `${rupees(sum(slips, 'pf') + sum(slips, 'esi'))} against the salary limits`, true], ['Unusual payments reviewed', done ? 'Reviewed before processing' : flags.length ? `${flags.filter((f) => !seen.includes(f.id)).length} left to look at` : 'None found', done || flags.every((f) => seen.includes(f.id))],
    ['Payslips and bank list ready', run ? `By ${run.by || 'the payroll team'}, ${ago(run.at)}` : past ? 'Processed before this system' : 'Made when you process payroll', done],
  ];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
      <Card title={`Process ${monthName(month)}`} description={`${slips.length} people, ${lakh(sum(slips, 'net'))} net`}>
        <ol>{steps.map(([title, detail, ok], i) => <li key={title} className="relative flex gap-4 pb-5 last:pb-0">{i < steps.length - 1 && <span className={cn('absolute bottom-0 left-[0.95rem] top-9 w-0.5 rounded', ok ? 'bg-ok' : 'bg-line-2')} aria-hidden />}<span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors duration-500', ok ? 'bg-ok text-on-accent' : 'bg-well-2 text-ink-2')}>{ok ? <Check className="h-4 w-4 animate-scale-in" strokeWidth={3} aria-label="Done" /> : <CircleDashed className="h-4 w-4" aria-label="Waiting" />}</span><span className="pt-0.5"><span className="block font-semibold">{title}</span><span className="text-sm text-ink-2">{detail}</span></span></li>)}</ol>
        <div className="mt-6">
          {!allowed ? <p className="flex items-center gap-3 rounded-2xl bg-well p-4 text-sm text-ink-2"><Lock className="h-4 w-4 shrink-0" aria-hidden />Only the payroll team can process payroll.</p>
            : running ? <p className="flex items-center gap-4 rounded-2xl bg-accent-soft p-4 font-medium text-accent-ink" role="status"><ThinkingOrb state="working" size={20} />Working out {monthName(month)} pay…</p>
              : done ? <p className="flex items-center gap-3 rounded-2xl bg-ok-soft p-4 font-semibold text-ok-ink"><Check className="h-5 w-5" aria-hidden />{monthName(month)} is done</p>
                : <button type="button" onClick={() => setAsking(true)} className="btn-primary min-h-13 w-full text-base"><Wallet className="h-5 w-5" aria-hidden />Process {monthName(month)} payroll</button>}
        </div>
      </Card>
      <Card title="Look at these first" description="Found in this month’s figures. Nothing changes until you decide." flush>
        {flags.length ? <ul className="divide-y divide-line">{flags.map((f) => { const ok = done || seen.includes(f.id); return <li key={f.id} className="flex items-center gap-4 px-5 py-4 sm:px-6"><button type="button" onClick={() => onOpen(f.who)} className="min-w-0 flex-1 text-left"><span className="flex flex-wrap items-center gap-2.5"><span className="font-semibold">{f.type}</span>{!ok && <Pill tone={f.tone} dot>Check</Pill>}</span><span className="mt-1 block text-sm">{f.who.name}, {f.who.department}</span><span className="block text-sm text-ink-2">{f.detail}</span></button>{ok ? <Check className="h-5 w-5 shrink-0 animate-scale-in text-ok-ink" aria-label="Reviewed" /> : allowed && <button type="button" className="btn-secondary btn-sm" onClick={() => setSeen((s) => [...s, f.id])}>Looks right</button>}</li>; })}</ul> : <EmptyState icon={ShieldCheck} title="Nothing unusual" />}
      </Card>
      {asking && <Modal open size="sm" onClose={() => setAsking(false)} icon={Wallet} title={`Process ${monthName(month)}?`} description={`${slips.length} payslips, ${rupees(sum(slips, 'net'))} in total. No money is moved.`} footer={<><button type="button" className="btn-secondary" onClick={() => setAsking(false)}>Go back</button><button type="button" className="btn-primary" onClick={go}>Process payroll</button></>} />}
    </div>
  );
}

function Payslips({ slips, onOpen }) {
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const { rows, pager } = usePager(slips.filter((s) => (!dept || s.department === dept) && `${s.name} ${s.id} ${s.designation}`.toLowerCase().includes(q.toLowerCase())), 12);
  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap gap-3 p-4 sm:px-6"><SearchBox label="Search payslips" placeholder="Name, staff ID or job" value={q} onChange={setQ} /><Pick label="Department" value={dept} onChange={setDept} options={[['', 'All departments'], ...new Set(slips.map((s) => s.department))]} /></div>
      <DataTable caption="Payslips" rows={rows} onRowClick={onOpen} empty={<EmptyState title="No one matches" />} columns={[
        { key: 'name', label: 'Name', render: (s) => <span className="flex items-center gap-3"><Avatar name={s.name} size="sm" /><span><span className="block whitespace-nowrap font-semibold">{s.name}</span><span className="block text-xs text-ink-2">{s.designation}</span></span></span> },
        { key: 'department', label: 'Department' },
        { key: 'gross', label: 'Gross', className: 'text-right', render: (s) => <span className="tabular-nums">{rupees(s.pay.gross)}</span> },
        { key: 'cut', label: 'Deductions', className: 'text-right', render: (s) => <span className="tabular-nums text-ink-2">{rupees(s.pay.deductions)}</span> },
        { key: 'net', label: 'Net pay', className: 'text-right', render: (s) => <span className="text-base font-semibold tabular-nums">{rupees(s.pay.net)}</span> },
        { key: 'open', label: '', render: (s) => <button type="button" className="btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); onOpen(s); }}>Payslip<span className="sr-only"> for {s.name}</span></button> },
      ]} />
      {pager}
    </div>
  );
}

export default function Payroll() {
  const { canProcessPayroll, hasPermission } = useAuth();
  const [tab, setTab] = useRouteTab(PATHS);
  const [month, setMonth] = useState(MONTHS[0]);
  const [open, setOpen] = useState(null);
  const slips = useMemo(() => slipsFor(getAllEmployees(), month), [month]);
  const trend = useMemo(() => { const staff = getAllEmployees(); return [...MONTHS].reverse().map((m) => { const s = slipsFor(staff, m); return { month: monthName(m, { month: 'short' }), gross: +(sum(s, 'gross') / 1e5).toFixed(1), net: +(sum(s, 'net') / 1e5).toFixed(1) }; }); }, []);
  const grades = useMemo(() => gradesFrom(slips), [slips]);
  const gross = sum(slips, 'gross'); const net = sum(slips, 'net');
  const save = () => { downloadFile(toXlsx(['Staff ID', 'Name', 'Department', 'Job', 'Basic', 'HRA', 'Allowance', 'Overtime', 'Gross', 'PF', 'ESI', 'Professional tax', 'Loss of pay', 'Net'], slips.map((s) => [s.id, s.name, s.department, s.designation, s.pay.basic, s.pay.hra, s.pay.allowance, s.pay.overtime, s.pay.gross, s.pay.pf, s.pay.esi, s.pay.pt, s.pay.lop, s.pay.net])), `payroll-${month}.xlsx`); toast.success(`${monthName(month)} payroll downloaded.`); };
  return (
    <div className="space-y-5">
      <PageBreadcrumb pageTitle="Payroll" description="Seen only by people who handle pay" items={[{ label: 'Planning' }, { label: 'Payroll' }]} action={<div className="flex flex-wrap items-center gap-2.5"><Pick label="Month" value={month} onChange={setMonth} options={MONTHS.map((m) => [m, monthName(m)])} />{hasPermission('frs_device_attendance') && <Link to="/attendance/frs-device" className="btn-secondary"><Cpu className="h-4 w-4" aria-hidden />Device attendance</Link>}<button type="button" className="btn-secondary" onClick={save}><Download className="h-4 w-4" aria-hidden />Export</button></div>} />
      <StatStrip items={[{ label: 'Gross pay', value: lakh(gross) }, { label: 'Net pay', value: lakh(net), tone: 'ok', meter: (net / gross) * 100 }, { label: 'Deductions', value: lakh(gross - net), note: 'PF, ESI, tax and loss of pay' }, { label: 'People paid', value: slips.length }]} />
      <Tabs label="Payroll views" value={tab} onChange={setTab} tabs={[{ id: 'structure', label: 'Salary structure' }, { id: 'process', label: 'Batch processing' }, { id: 'payslips', label: 'Employee payslips' }, { id: 'trends', label: 'Trends' }]} />
      <TabPanel value={tab}>
        {tab === 'structure' && (
          <Card title="Average monthly salary by grade" flush>
            <DataTable caption="Salary structure" rows={grades} rowKey={(g) => g.grade} columns={[
              { key: 'grade', label: 'Grade', render: (g) => <span><span className="block whitespace-nowrap font-semibold">{g.grade}</span><Meter value={(g.net / grades[0].net) * 100} label={`${g.grade} net pay compared with the highest grade`} className="mt-2 w-40" /></span> },
              { key: 'staff', label: 'Staff', className: 'text-right', render: (g) => <span className="tabular-nums">{g.staff}</span> },
              money('basic', 'Basic', 'text-ink-2'), money('hra', 'HRA', 'text-ink-2'), money('allowance', 'Allowances', 'text-ink-2'), money('overtime', 'Overtime', 'text-ink-2'), money('gross', 'Gross', 'font-semibold'), money('pf', 'PF', 'text-ink-2'), money('esi', 'ESI', 'text-ink-2'), money('net', 'Net', 'text-base font-semibold'),
            ]} />
            <p className="flex flex-wrap justify-between gap-3 border-t border-line px-5 py-4 font-semibold tabular-nums sm:px-6"><span>Whole hospital, {slips.length} people</span><span>{rupees(gross)} gross, {rupees(net)} net</span></p>
          </Card>
        )}
        {tab === 'process' && <Process key={month} month={month} slips={slips} allowed={canProcessPayroll()} onOpen={setOpen} />}
        {tab === 'payslips' && <Payslips slips={slips} onOpen={setOpen} />}
        {tab === 'trends' && (
          <Card title="Six months of pay" description="₹ lakh. Months before this one are sample figures." action={<Legend items={[{ label: 'Gross', color: 'var(--accent)' }, { label: 'Net', color: 'var(--info)' }]} />}>
            <div className="h-80" role="img" aria-label={`Gross pay went from ${trend[0].gross} to ${trend.at(-1).gross} lakh over six months`}><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ left: -8, right: 8, top: 10 }}><Fades /><CartesianGrid {...grid} /><XAxis {...axis} dataKey="month" /><YAxis {...axis} domain={[(min) => Math.floor(min - 4), (max) => Math.ceil(max + 2)]} /><Tooltip content={<ChartTip format={(v) => `₹${v}L`} />} /><Area type="monotone" dataKey="gross" name="Gross" stroke="var(--accent)" strokeWidth={3} fill="url(#fade-accent)" activeDot={{ r: 6 }} /><Area type="monotone" dataKey="net" name="Net" stroke="var(--info)" strokeWidth={3} fill="url(#fade-info)" activeDot={{ r: 6 }} /></AreaChart></ResponsiveContainer></div>
          </Card>
        )}
      </TabPanel>
      {open && <Payslip slip={open} month={month} onClose={() => setOpen(null)} />}
    </div>
  );
}
