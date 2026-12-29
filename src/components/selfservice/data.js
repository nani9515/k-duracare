// Sample month for the self-service screens (24 September 2026 is "today").
const DUTY = '07:00 AM – 02:00 PM';
const present = (day, inn, out, total, extra) => ({ day, type: 'present', shift: DUTY, in: inn, out, total, ...extra });
const none = (day, type, shift = DUTY, total = '—') => ({ day, type, shift, in: '—', out: '—', total });

export const SEPTEMBER = [
  present(1, '06:55 AM', '02:05 PM', '7h 10m'), present(2, '06:58 AM', '02:02 PM', '7h 04m'), present(3, '07:02 AM', '02:15 PM', '7h 13m'),
  none(4, 'absent', DUTY, '0h 00m'), present(5, '06:54 AM', '02:00 PM', '7h 06m'), none(6, 'off', 'Weekly Off'), none(7, 'off', 'Weekly Off'),
  present(8, '06:52 AM', '02:10 PM', '7h 18m'), present(9, '06:59 AM', '02:04 PM', '7h 05m'), present(10, '06:50 AM', '02:00 PM', '7h 10m'),
  present(11, '07:05 AM', '02:20 PM', '7h 15m'), present(12, '06:56 AM', '02:08 PM', '7h 12m'), none(13, 'off', 'Weekly Off'), none(14, 'off', 'Weekly Off'),
  none(15, 'holiday', 'Hospital Holiday (Milad-un-Nabi)'), present(16, '06:58 AM', '02:00 PM', '7h 02m'), none(17, 'absent', DUTY, '0h 00m'),
  present(18, '06:50 AM', '02:12 PM', '7h 22m'), present(19, '06:55 AM', '02:01 PM', '7h 06m'), none(20, 'off', 'Weekly Off'), none(21, 'off', 'Weekly Off'),
  present(22, '07:00 AM', '02:00 PM', '7h 00m'), present(23, '07:04 AM', '02:02 PM', '6h 58m'),
  present(24, '06:57 AM', '02:08 PM', '7h 11m', { overtime: '8 minutes', isToday: true }),
  none(25, 'leave', 'Casual Leave (Approved)'), none(26, 'future'), none(27, 'off', 'Weekly Off'), none(28, 'off', 'Weekly Off'), none(29, 'future'), none(30, 'future'),
];

/** Blank cells before the 1st when weeks start on Monday (1 Sep 2026 is a Tuesday). */
export const LEADING_BLANKS = (new Date(2026, 8, 1).getDay() + 6) % 7;

export const DAY_TYPES = {
  present: { label: 'Present', tone: 'ok' },
  absent: { label: 'Absent', tone: 'crit' },
  leave: { label: 'Leave', tone: 'info' },
  off: { label: 'Weekly off', tone: 'neutral' },
  holiday: { label: 'Holiday', tone: 'plum' },
  future: { label: 'Upcoming', tone: 'neutral' },
};

export const BALANCES = [
  { name: 'Casual Leave', code: 'CL', available: 7, allocated: 12, used: 4, pending: 1, tone: 'info' },
  { name: 'Sick Leave', code: 'SL', available: 10, allocated: 12, used: 2, pending: 0, tone: 'ok' },
  { name: 'Earned Leave', code: 'EL', available: 12, allocated: 15, used: 3, pending: 0, tone: 'plum' },
];

export const MY_SHIFTS = [
  { day: 'Today', weekday: 'Thursday', time: '07:00 AM – 02:00 PM', name: 'Shift A (Morning)', note: 'In progress', tone: 'ok' },
  { day: 'Tomorrow', weekday: 'Friday', time: '01:00 PM – 08:00 PM', name: 'Shift B (Evening)', note: 'Scheduled', tone: 'info' },
  { day: 'Saturday', weekday: '', time: '07:00 PM – 08:00 AM', name: 'Shift C (Night OT Support)', note: 'Night allowance', tone: 'plum' },
  { day: 'Sunday', weekday: '', time: 'Weekly off', name: 'Rest day', note: 'Authorised off', tone: 'neutral' },
];

export const HOLIDAYS = [
  { date: '15 Sep 2026', title: 'Milad-un-Nabi', type: 'Hospital Holiday', note: 'Emergency services & Inpatient Wards operational.' },
  { date: '02 Oct 2026', title: 'Gandhi Jayanti', type: 'National Holiday', note: 'Essential staff rostered on Shift A/C.' },
  { date: '20 Oct 2026', title: 'Dussehra / Vijayadashami', type: 'Hospital Holiday', note: 'Holiday pay rates apply for working staff.' },
  { date: '14 Nov 2026', title: 'Diwali (Deepavali)', type: 'Festival Holiday', note: 'Emergency Triage & ICU staffed 24/7.' },
];
