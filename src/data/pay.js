import { chance } from './cameraLife.js';

// Monthly pay worked out from each person's salary, overtime and absence.
// PF is 12% of basic up to the 15,000 ceiling, ESI 0.75% for gross pay up to 21,000.
export function payFor(e) {
  const basic = Number(e.basic) || 0;
  const hra = Number(e.hra) || 0;
  const allowance = Number(e.allowance) || 0;
  const salary = basic + hra + allowance;
  const overtime = Math.round((Number(e.overtimeHours) || 0) * (basic / 208) * 2);
  const lop = Math.round((Number(e.absent) || 0) * (salary / 30));
  const pf = Math.round(Math.min(basic, 15000) * 0.12);
  const esi = salary <= 21000 ? Math.round(salary * 0.0075) : 0;
  const pt = salary > 20000 ? 200 : salary > 15000 ? 150 : 0;
  const gross = salary + overtime;
  const deductions = pf + esi + pt + lop;
  return { basic, hra, allowance, overtime, gross, pf, esi, pt, lop, deductions, net: gross - deductions };
}

export function payTotals(staff) {
  return staff.reduce((sum, e) => { const p = payFor(e); for (const k of Object.keys(sum)) sum[k] += p[k]; return sum; }, { gross: 0, overtime: 0, deductions: 0, lop: 0, net: 0 });
}

export const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const monthId = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const monthName = (id, options = { month: 'long', year: 'numeric' }) => new Date(`${id}-01T00:00`).toLocaleDateString('en-IN', options);

/** Months the payroll pages offer: this one and the five before it. */
export const payMonths = (count = 6) => Array.from({ length: count }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return monthId(d); });

/** Someone's figures for a month. Earlier months are sample data: the same salary with that month's own overtime and absence. */
export function monthRecord(e, month) {
  if (month === monthId()) return e;
  const roll = (k) => chance(`${k}:${e.id}:${month}`);
  return { ...e, overtimeHours: Math.round((Number(e.overtimeHours) || 0) * (0.5 + roll('ot') * 0.8)), absent: roll('away') < 0.12 ? 1 + Math.floor(roll('days') * 2) : 0 };
}
export const slipsFor = (staff, month) => staff.map((e) => { const r = monthRecord(e, month); return { ...r, pay: payFor(r) }; });

/** Things worth a second look before pay goes out. */
export function payFlags(slips) {
  const usual = slips.reduce((n, s) => n + (Number(s.overtimeHours) || 0), 0) / (slips.length || 1);
  const accounts = new Map();
  slips.forEach((s) => { const key = s.bankAccount; if (key) accounts.set(key, [...(accounts.get(key) || []), s]); });
  return [
    ...slips.filter((s) => s.overtimeHours > Math.max(24, usual * 3)).map((s) => ({ id: `ot-${s.id}`, type: 'High overtime', who: s, detail: `${s.overtimeHours} hours against an average of ${Math.round(usual)}. Check the shift records.`, tone: 'warn' })),
    ...slips.filter((s) => s.absent >= 3).map((s) => ({ id: `lop-${s.id}`, type: 'Loss of pay', who: s, detail: `${s.absent} unpaid days take off ${rupees(s.pay.lop)}. Check the attendance.`, tone: 'crit' })),
    ...slips.filter((s) => !Number(s.basic)).map((s) => ({ id: `none-${s.id}`, type: 'No salary set', who: s, detail: 'This profile has no basic pay, so the payslip is empty.', tone: 'crit' })),
    ...[...accounts.values()].filter((l) => l.length > 1).map((l) => ({ id: `acc-${l[0].id}`, type: 'Shared bank account', who: l[0], detail: `Also used by ${l.slice(1).map((s) => s.name).join(', ')}.`, tone: 'crit' })),
  ];
}
