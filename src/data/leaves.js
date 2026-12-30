// Mock leave data
export const leaveTypes = [
  { id: 1, name: 'Casual Leave', code: 'CL', allocated: 12, color: '#0EA5E9' },
  { id: 2, name: 'Sick Leave', code: 'SL', allocated: 12, color: '#10B981' },
  { id: 3, name: 'Earned Leave', code: 'EL', allocated: 15, color: '#F59E0B' },
  { id: 4, name: 'Maternity Leave', code: 'ML', allocated: 180, color: '#EC4899' },
  { id: 5, name: 'Emergency Leave', code: 'EmL', allocated: 3, color: '#EF4444' },
  { id: 6, name: 'Loss of Pay', code: 'LOP', allocated: 0, color: '#6B7280' },
  { id: 7, name: 'Compensatory Leave', code: 'CompL', allocated: 0, color: '#8B5CF6' },
];

// Sample requests are written around 20 September 2026 and moved so they always sit near today.
const moved = (day) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + Math.round((Date.now() - Date.parse('2026-09-20T12:00:00Z')) / 864e5)); return d.toISOString().slice(0, 10); };

export const leaveRequests = [
  { id: 'LR-001', employeeId: 'KD-ICU-009', employeeName: 'Ramesh Reddy', department: 'ICU', leaveType: 'Casual Leave', from: '2026-09-22', to: '2026-09-24', days: 3, reason: 'Family function', status: 'Pending', appliedOn: '2026-09-19', approvedBy: null },
  { id: 'LR-002', employeeId: 'KD-EMP-0002', employeeName: 'Mrs. Lakshmi Devi', department: 'Nursing', leaveType: 'Sick Leave', from: '2026-09-20', to: '2026-09-21', days: 2, reason: 'Fever and cold', status: 'Approved', appliedOn: '2026-09-19', approvedBy: 'Mrs. Sunitha Reddy' },
  { id: 'LR-003', employeeId: 'KD-EMP-0005', employeeName: 'Dr. Anand Sharma', department: 'Doctors', leaveType: 'Earned Leave', from: '2026-09-25', to: '2026-09-28', days: 4, reason: 'Annual vacation', status: 'Pending', appliedOn: '2026-09-18', approvedBy: null },
  { id: 'LR-004', employeeId: 'KD-EMP-0008', employeeName: 'Mrs. Sunitha Reddy', department: 'HR & Administration', leaveType: 'Casual Leave', from: '2026-09-21', to: '2026-09-21', days: 1, reason: 'Personal work', status: 'Approved', appliedOn: '2026-09-19', approvedBy: 'Mrs. Sunitha Reddy' },
  { id: 'LR-005', employeeId: 'KD-EMP-0012', employeeName: 'Dr. K. B. Chowdary', department: 'Doctors', leaveType: 'Emergency Leave', from: '2026-09-20', to: '2026-09-20', days: 1, reason: 'Medical emergency', status: 'Approved', appliedOn: '2026-09-20', approvedBy: 'Mrs. Lakshmi Devi' },
  { id: 'LR-006', employeeId: 'KD-EMP-0015', employeeName: 'Sister Sunita Verma', department: 'Nursing', leaveType: 'Casual Leave', from: '2026-09-26', to: '2026-09-27', days: 2, reason: 'Sister marriage', status: 'Rejected', appliedOn: '2026-09-17', approvedBy: 'Mrs. Sunitha Reddy', rejectionReason: 'Insufficient staff coverage during requested period.' },
  { id: 'LR-007', employeeId: 'KD-EMP-0020', employeeName: 'Mr. Subba Rao', department: 'Security', leaveType: 'Sick Leave', from: '2026-09-22', to: '2026-09-23', days: 2, reason: 'Medical treatment', status: 'Pending', appliedOn: '2026-09-19', approvedBy: null },
  { id: 'LR-008', employeeId: 'KD-EMP-0025', employeeName: 'Sudha Prasad', department: 'ICU', leaveType: 'Casual Leave', from: '2026-09-23', to: '2026-09-23', days: 1, reason: 'Personal', status: 'Pending', appliedOn: '2026-09-20', approvedBy: null },
].map((r) => ({ ...r, from: moved(r.from), to: moved(r.to), appliedOn: moved(r.appliedOn) }));

export const myLeaveBalance = [
  { type: 'Casual Leave', code: 'CL', allocated: 12, used: 4, pending: 1, available: 7, color: '#0EA5E9' },
  { type: 'Sick Leave', code: 'SL', allocated: 12, used: 2, pending: 0, available: 10, color: '#10B981' },
  { type: 'Earned Leave', code: 'EL', allocated: 15, used: 5, pending: 0, available: 10, color: '#F59E0B' },
  { type: 'Emergency Leave', code: 'EmL', allocated: 3, used: 0, pending: 0, available: 3, color: '#EF4444' },
  { type: 'Compensatory Leave', code: 'CompL', allocated: 2, used: 1, pending: 0, available: 1, color: '#8B5CF6' },
];

export const leaveBalances = myLeaveBalance;

// Hospital and public holidays. Emergency, ICU and wards stay open on all of them.
export const HOLIDAYS = [
  { date: '2026-08-15', title: 'Independence Day', type: 'National holiday', note: 'Flag hoisting at 8 am. Essential staff on duty.' },
  { date: '2026-09-15', title: 'Milad-un-Nabi', type: 'Hospital holiday', note: 'Emergency and wards open as usual.' },
  { date: '2026-10-02', title: 'Gandhi Jayanti', type: 'National holiday', note: 'Essential staff on the morning and night shifts.' },
  { date: '2026-10-20', title: 'Dussehra', type: 'Hospital holiday', note: 'Holiday pay applies to anyone working.' },
  { date: '2026-11-08', title: 'Diwali', type: 'Festival holiday', note: 'Emergency and ICU staffed all day and night.' },
  { date: '2026-12-25', title: 'Christmas', type: 'Public holiday', note: 'OPD closed. Emergency and wards open.' },
  { date: '2027-01-01', title: 'New Year’s Day', type: 'Hospital holiday', note: 'OPD opens at 11 am.' },
  { date: '2027-01-14', title: 'Sankranti', type: 'Festival holiday', note: 'OPD closed. Emergency and wards open.' },
  { date: '2027-01-26', title: 'Republic Day', type: 'National holiday', note: 'Essential staff on duty.' },
  { date: '2027-03-22', title: 'Holi', type: 'Festival holiday', note: 'Emergency and ICU staffed all day and night.' },
  { date: '2027-04-07', title: 'Ugadi', type: 'Festival holiday', note: 'Holiday pay applies to anyone working.' },
  { date: '2027-05-01', title: 'May Day', type: 'Public holiday', note: 'OPD closed. Emergency and wards open.' },
  { date: '2027-08-15', title: 'Independence Day', type: 'National holiday', note: 'Flag hoisting at 8 am. Essential staff on duty.' },
];
export const holidayOn = (day) => HOLIDAYS.find((h) => h.date === day);
