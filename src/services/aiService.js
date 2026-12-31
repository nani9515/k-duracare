// The assistant. It answers from the hospital's live records and only from what the
// person asking may already open. With VITE_GEMINI_API_KEY set, Gemini writes the
// answer from the same facts; without it, the answer is written here.
import { roleCan } from '../config/access';
import { alerts, cameraConfig, leaves, OFF, summariseToday } from '../data/live';
import { cameras } from '../data/cameras';
import { cameraState } from '../data/cameraLife';
import { monthId, monthName, payFlags, rupees, slipsFor } from '../data/pay';
import { faceAttendanceApi } from './faceAttendanceApi';
import { getAllBeds, getAllIpdAdmissions } from './billingAndClinicalService';
import { getAllEmployees } from './employeeService';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const RULES = `You are the K-DuraCare assistant for a hospital's staff. Answer only from the facts given. If they do not cover the question, say so. Do not invent names, salaries or decisions. Be brief and professional, use ₹, and ask for a supervisor's check on any safety event.`;

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const list = (rows) => rows.map((r) => `• ${r}`).join('\n');
const cover = (d) => (d.present + d.absent ? Math.round((d.present / (d.present + d.absent)) * 100) : 100);
const no = (what, who) => `**You cannot see ${what} with this account.**\n\n${who}`;

// What each topic needs. `words` decides which topic a question is about; the first match wins.
const TOPICS = [
  { words: /diagnos|medication|prescription|clinical note|vitals/, needs: 'clinical', refuse: () => no('clinical records', 'They are open to doctors, nurses and ICU staff.'), say: patients },
  { words: /payroll|salary|gross|net pay|payslip/, needs: 'payroll', refuse: () => no('payroll', 'Your own payslip is under My pay on your dashboard. Payroll officers and administrators see the rest.'), say: payroll },
  { words: /overtime|extra hours/, needs: 'attendance_team', refuse: team, say: overtime },
  { words: /break|canteen|pantry|interaction|group|stationary|idle|inactive|sitting|activity/, needs: 'activity', refuse: () => no('workforce activity', 'It is open to security supervisors and administrators.'), say: activity },
  { words: /timeline|kd-emp-\d+/, needs: 'attendance_team', refuse: team, say: person },
  { words: /camera|cctv|offline/, needs: 'monitor', refuse: () => no('cameras', 'They are open to security supervisors and administrators.'), say: cameraStatus },
  { words: /alert|fall|safety|incident/, needs: 'monitor', refuse: () => no('safety events', 'They are open to security supervisors and administrators.'), say: safety },
  { words: /patient|bed|admission|admitted|occupancy/, needs: 'patients', refuse: () => no('patient records', 'They are open to clinical and front desk staff.'), say: patients },
  { words: /leave|holiday/, say: leave },
  { words: /night|morning|evening|shift|roster/, needs: 'attendance_team', refuse: team, say: shifts },
  { words: /staff|short|cover|present|absent|late|how many|employee|headcount|nurs|icu|opd|lab|housekeeping|security|dhobi|reception|physio|attendance/, needs: 'attendance_team', refuse: team, say: staffing },
];
function team() { return no('other people’s attendance', 'Your own punches, roster and leave are on your dashboard.'); }

async function todayFor(user) { return summariseToday((await faceAttendanceApi.getDashboard()).liveAttendance, user.deptScope || undefined); }

async function staffing(q, user) {
  const t = await todayFor(user);
  const named = Object.keys(t.byDept).find((d) => q.includes(d.toLowerCase()) || (d === 'Nursing' && /nurs/.test(q)) || (d === 'Laboratory' && /\blab/.test(q)));
  if (named) { const d = t.byDept[named]; return `**${named} today**\n\n${list([`${d.onDuty} here now, ${d.present} came in`, `${many(d.absent, 'person', 'people')} due and not in`, `${cover(d)}% cover of the people due so far`, `${d.staff} on the staff list`])}`; }
  const short = Object.entries(t.byDept).filter(([, d]) => cover(d) < 90).sort((a, b) => cover(a[1]) - cover(b[1])).slice(0, 5);
  return `**${t.onDuty} people are here now**, out of ${t.total} staff.\n\n${list([`${t.present} came in today, ${t.late} of them late`, `${t.absent} due and not in`, `${t.onLeave} on leave, ${t.off} on a day off, ${t.notDue} not due yet`])}\n\n${short.length ? `**Below 90% cover**\n${list(short.map(([n, d]) => `${n}: ${cover(d)}%, ${d.absent} short`))}` : 'Every department is at 90% cover or better.'}`;
}
async function shifts(q, user) {
  const t = await todayFor(user);
  return `**Planned for today**\n\n${list(Object.entries(t.byShift).filter(([s]) => s !== OFF).map(([s, n]) => `${s}: ${n} people`))}\n• Day off: ${t.byShift[OFF] || 0} people`;
}
async function overtime(q, user) {
  const all = getAllEmployees().filter((e) => !user.deptScope || e.department.includes(user.deptScope));
  const top = [...all].sort((a, b) => b.overtimeHours - a.overtimeHours).slice(0, 3);
  return `**${all.reduce((n, e) => n + (e.overtimeHours || 0), 0).toLocaleString('en-IN')} hours of overtime this month.**\n\nMost hours:\n${list(top.map((e) => `${e.name}, ${e.department}: ${e.overtimeHours} hours`))}`;
}
async function leave(q, user) {
  const mine = leaves.get().filter((l) => l.employeeId === user.empId);
  if (!roleCan(user.role, 'leave_approvals') || /\bmy\b/.test(q)) return `**Your leave**\n\n${mine.length ? list(mine.slice(0, 5).map((l) => `${l.leaveType}, ${l.from} to ${l.to}: ${l.status.toLowerCase()}`)) : 'You have no requests yet.'}`;
  const all = leaves.get();
  const waiting = all.filter((l) => l.status === 'Pending');
  const day = new Date().toLocaleDateString('en-CA');
  return `**${many(waiting.length, 'request')} waiting for a decision**\n\n${list([...waiting.slice(0, 5).map((l) => `${l.employeeName}, ${l.department}: ${l.leaveType}, ${many(l.days, 'day')}`), `${all.filter((l) => l.status === 'Approved' && l.from <= day && l.to >= day).length} approved requests cover today`])}`;
}
async function payroll() {
  const slips = slipsFor(getAllEmployees(), monthId());
  const add = (k) => rupees(slips.reduce((n, s) => n + s.pay[k], 0));
  const flags = payFlags(slips);
  return `**${monthName(monthId())} payroll**\n\n${list([`Gross ${add('gross')}`, `Overtime ${add('overtime')}`, `Deductions ${add('deductions')}`, `Net ${add('net')}`, `${slips.length} staff`])}\n\n${flags.length ? `**${many(flags.length, 'thing')} to check first**\n${list(flags.slice(0, 3).map((f) => `${f.who.name}: ${f.detail}`))}` : 'Nothing unusual was found.'}`;
}
async function cameraStatus() {
  const now = cameras.map((c) => ({ ...c, ...cameraState(c, Date.now(), cameraConfig.get()[c.id]) }));
  const off = now.filter((c) => c.status !== 'Online');
  return `**${now.length - off.length} of ${now.length} cameras are online.**\n\n${off.length ? list(off.map((c) => `${c.id}, ${c.name || c.location}: ${c.status.toLowerCase()}`)) : 'None are down.'}`;
}
async function safety() {
  const open = alerts.get().filter((a) => a.status !== 'Resolved');
  return `**${many(open.length, 'open safety event')}**\n\n${list(open.slice(0, 6).map((a) => `${a.severity}: ${a.message} (${a.camera})`))}\n\n*A supervisor has to check each one.*`;
}
async function activity(q, user) { const t = await todayFor(user); return `**${t.onDuty} people are on duty.** Breaks, posture and group events are estimated from sample camera data, so read them under Workforce activity and check with a supervisor before acting.`; }
async function patients() {
  const beds = getAllBeds();
  const taken = beds.filter((b) => /occupied/i.test(b.status)).length;
  const inside = getAllIpdAdmissions().filter((a) => !/discharged/i.test(a.status || ''));
  return `**${many(inside.length, 'inpatient')}, ${taken} of ${beds.length} beds taken**\n\n${list(inside.slice(0, 6).map((a) => `${a.patientName}, ${a.ward || 'ward'}: ${a.attendingDoctor}`))}\n\nOpen a patient for their notes and medicines.`;
}
async function person(q, user) {
  const id = q.match(/kd-emp-\d+/)?.[0].toUpperCase();
  const who = getAllEmployees().find((e) => e.id === id && (!user.deptScope || e.department.includes(user.deptScope)));
  if (!who) return 'Give me a staff ID, such as KD-EMP-0041, and I will show their last few days.';
  const { items = [] } = await faceAttendanceApi.getEmployeeHistory(who.id);
  const t = (at) => (at ? new Date(at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'not yet');
  return `**${who.name}, ${who.designation}**\n\n${items.length ? list(items.slice(0, 6).map((r) => `${r.attendance_date}: in ${t(r.check_in)}, out ${t(r.check_out)}`)) : 'No punches yet.'}`;
}
const help = (user) => `I answer from today’s records, within what your account can open.\n\n${list(['Your leave and requests', roleCan(user.role, 'attendance_team') && 'Who is here, who is late and which departments are short', roleCan(user.role, 'patients') && 'Inpatients and free beds', roleCan(user.role, 'payroll') && 'This month’s payroll and what to check', roleCan(user.role, 'monitor') && 'Cameras and open safety events'].filter(Boolean))}`;

async function gemini(prompt, history = []) {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const model = new GoogleGenerativeAI(GEMINI_API_KEY).getGenerativeModel({ model: 'gemini-2.0-flash' });
  const chat = model.startChat({ history: history.map((m) => ({ role: m.role, parts: [{ text: m.content }] })), systemInstruction: { role: 'system', parts: [{ text: RULES }] } });
  return (await chat.sendMessage(prompt)).response.text();
}

export async function askAI(question, history = [], user = null) {
  if (!user) return 'Please sign in first.';
  if (typeof question !== 'string' || !question.trim()) {
    return 'Please enter a question about staffing, attendance, leave, payroll, or cameras.';
  }
  const cleanQuestion = question.trim().slice(0, 1000);
  const q = cleanQuestion.toLowerCase();
  const topic = TOPICS.find((t) => t.words.test(q));
  if (topic?.needs && !roleCan(user.role, topic.needs)) return topic.refuse();
  let facts;
  try { facts = topic ? await topic.say(q, user) : help(user); } catch (err) { return `The records could not be read. ${err?.message || ''}`; }
  if (!GEMINI_API_KEY || !topic) return facts;
  try { return await gemini(`Facts from the hospital's records:\n${facts}\n\nQuestion: ${cleanQuestion}`, history); } catch (err) { console.error('Gemini did not answer', err); return facts; }
}

/** A short factual summary of someone's month. `record` holds figures counted from their punches. */
export async function generateEmployeeSummary(employee, record) {
  if (!employee || !record) return 'Attendance summary is not available.';
  const text = `**${employee.name}** came in on **${many(record.present, 'day')}** in ${monthName(monthId())}${record.late ? `, late on ${record.late}` : ', never late'}. ${record.leave ? `${many(record.leave, 'day')} of leave ${record.leave === 1 ? 'was' : 'were'} approved. ` : ''}${record.missing ? `${many(record.missing, 'check-out')} ${record.missing === 1 ? 'is' : 'are'} missing and should be corrected. ` : ''}${record.overtime ? `Extra time adds up to ${(record.overtime / 60).toFixed(1)} hours.` : 'No extra time was recorded.'}`;
  if (!GEMINI_API_KEY) return text;
  try { return await gemini(`Write a neutral two sentence HR summary from these facts only:\n${text}`); } catch { return text; }
}
