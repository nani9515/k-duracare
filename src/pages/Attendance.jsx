import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Camera, Download, FileSpreadsheet, FileText, Search, Sparkles,
  Check, X, RefreshCw, ShieldCheck, Plus, Clock, AlertCircle, UserCheck,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { todayAttendance, attendanceHistory } from '../data/attendance';
import { departmentCoverage } from '../data/employees';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';
import { useAuth } from '../context/AuthContext';
import { exportAttendanceReport, faceAttendanceApi } from '../services/faceAttendanceApi';

const HOSPITAL_DEPARTMENTS = [
  'All',
  'Doctors',
  'Nursing',
  'ICU',
  'OPD',
  'Reception',
  'Laboratory',
  'OT',
  'Physiotherapy',
  'Housekeeping',
  'Security',
  'Dhobi',
  'HR & Administration',
];

function getStatusBadge(status) {
  switch (status) {
    case 'Present':
      return <Badge color="success" size="sm">Present</Badge>;
    case 'Checked Out':
      return <Badge color="info" size="sm">Checked Out</Badge>;
    case 'Late':
      return <Badge color="warning" size="sm">Late</Badge>;
    case 'Absent':
      return <Badge color="error" size="sm">Absent</Badge>;
    case 'Leave':
      return <Badge color="purple" size="sm">Leave</Badge>;
    case 'On Duty':
      return <Badge color="soft-teal" size="sm">On Duty</Badge>;
    case 'Half Day':
      return <Badge color="warning" size="sm">Half Day</Badge>;
    default:
      return <Badge color="light" size="sm">{status || 'Off'}</Badge>;
  }
}

export default function Attendance() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, canCorrectAttendance, hasPermission } = useAuth();
  const isHospitalOrDeptAdmin =
    hasPermission('settings') ||
    hasPermission('workforce') ||
    hasPermission('attendance_corrections') ||
    String(user?.role || '').toLowerCase().includes('hod');

  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.includes('/corrections')) return 'corrections';
    if (location.pathname.includes('/history')) return 'history';
    return 'today';
  }); // today | history | corrections | coverage

  useEffect(() => {
    if (location.pathname.includes('/corrections')) setActiveTab('corrections');
    else if (location.pathname.includes('/history')) setActiveTab('history');
  }, [location.pathname]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [shiftFilter, setShiftFilter] = useState('All');
  const [designationFilter, setDesignationFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState(() => new Date().toISOString().slice(0, 10));
  const [monthFilter, setMonthFilter] = useState(() => new Date().toISOString().slice(0, 7));

  const [frsRecords, setFrsRecords] = useState([]);
  const [allFrsRecords, setAllFrsRecords] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyEmpId, setBusyEmpId] = useState('');
  const [backendError, setBackendError] = useState('');

  // Correction Request Modal State
  const [showCorrModal, setShowCorrModal] = useState(false);
  const [corrForm, setCorrForm] = useState({
    requestType: 'Missing Check-Out',
    attendanceDate: new Date().toISOString().slice(0, 10),
    requestedValue: 'Out: 14:00',
    reason: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setBackendError('');
    try {
      const [todayRes, allRes, corrRes] = await Promise.all([
        faceAttendanceApi.getAttendanceRecords({ date: dateFilter }),
        faceAttendanceApi.getAttendanceRecords({}),
        faceAttendanceApi.getCorrections(isHospitalOrDeptAdmin ? '' : user?.empId || ''),
      ]);
      setFrsRecords(todayRes?.items || []);
      setAllFrsRecords(allRes?.items || []);
      setCorrections(Array.isArray(corrRes) ? corrRes : []);
    } catch (err) {
      setBackendError(err?.message || 'Unable to connect to attendance backend.');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, isHospitalOrDeptAdmin, user?.empId]);

  const handleStateCheckIn = async (rec) => {
    if (busyEmpId) return;
    setBusyEmpId(rec.employee_id);
    setBackendError('');
    try {
      const res = await faceAttendanceApi.checkInEmployee({
        employeeId: rec.employee_id,
        method: 'MUSTER_MANUAL',
        cameraId: 'DESK-MUSTER',
      });
      toast.success(`${res.statusMessage} (${rec.employee_name})`);
      await loadAll();
    } catch (err) {
      const msg = err.payload?.statusMessage || err.message || 'Check-In failed.';
      setBackendError(msg);
      toast.error(msg);
      await loadAll();
    } finally {
      setBusyEmpId('');
    }
  };

  const handleStateCheckOut = async (rec) => {
    if (busyEmpId) return;
    setBusyEmpId(rec.employee_id);
    setBackendError('');
    try {
      const res = await faceAttendanceApi.checkOutEmployee({
        employeeId: rec.employee_id,
        method: 'MUSTER_MANUAL',
      });
      toast.success(`${res.statusMessage} (${rec.employee_name})`);
      await loadAll();
    } catch (err) {
      const msg = err.payload?.statusMessage || err.message || 'Check-Out failed.';
      setBackendError(msg);
      toast.error(msg);
      await loadAll();
    } finally {
      setBusyEmpId('');
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Combine SQLite FRS records + baseline roster for full hospital floor visibility
  const combinedToday = useMemo(() => {
    const map = new Map();
    for (const base of todayAttendance) {
      map.set(base.employeeId, {
        employee_id: base.employeeId,
        employee_name: base.employeeName,
        department: base.department,
        designation: 'Hospital Staff',
        attendance_date: dateFilter,
        shift_name: base.shift || 'Morning',
        check_in: null,
        check_in_ist_time: null,
        check_out: null,
        check_out_ist_time: null,
        total_working_duration: null,
        attendance_state: 'NOT_CHECKED_IN',
        attendance_status: base.status === 'Leave' ? 'Leave' : 'Scheduled',
        check_in_method: 'Not Checked In',
        camera_id: '',
        confidence: null,
        late_minutes: 0,
        overtime_minutes: 0,
      });
    }
    for (const r of frsRecords) {
      map.set(r.employee_id, r);
    }
    let list = Array.from(map.values());
    if (!isHospitalOrDeptAdmin && user?.empId) {
      list = list.filter((e) => e.employee_id === user.empId);
    }
    return list;
  }, [frsRecords, dateFilter, isHospitalOrDeptAdmin, user?.empId]);

  const designations = useMemo(
    () => ['All', ...new Set(combinedToday.map((r) => r.designation).filter(Boolean))],
    [combinedToday]
  );

  const shiftsList = useMemo(
    () => ['All', ...new Set(combinedToday.map((r) => r.shift_name).filter(Boolean))],
    [combinedToday]
  );

  const filteredToday = useMemo(() => {
    return combinedToday.filter((e) => {
      const q = search.toLowerCase();
      const matchesQ =
        !q ||
        e.employee_name?.toLowerCase().includes(q) ||
        e.employee_id?.toLowerCase().includes(q);
      const matchesDept = deptFilter === 'All' || e.department === deptFilter;
      const matchesStatus = statusFilter === 'All' || e.attendance_status === statusFilter;
      const matchesShift = shiftFilter === 'All' || e.shift_name === shiftFilter;
      const matchesDesig = designationFilter === 'All' || e.designation === designationFilter;
      return matchesQ && matchesDept && matchesStatus && matchesShift && matchesDesig;
    });
  }, [combinedToday, search, deptFilter, statusFilter, shiftFilter, designationFilter]);

  const combinedHistory = useMemo(() => {
    const merged = [
      ...allFrsRecords,
      ...attendanceHistory.map((h) => ({
        attendance_id: h.id,
        employee_id: h.employeeId,
        employee_name: h.employeeName,
        department: h.department,
        designation: 'Hospital Staff',
        attendance_date: h.date,
        shift_name: h.shift,
        check_in: h.checkIn ? `${h.date} ${h.checkIn}:00` : null,
        check_out: h.checkOut ? `${h.date} ${h.checkOut}:00` : null,
        attendance_status: h.status,
        overtime_minutes: h.overtime || 0,
        late_minutes: h.status === 'Late' ? 18 : 0,
        check_in_method: 'Biometric Archive',
      })),
    ];
    return merged.filter((r) => {
      const q = search.toLowerCase();
      const matchesQ =
        !q ||
        r.employee_name?.toLowerCase().includes(q) ||
        r.employee_id?.toLowerCase().includes(q);
      const matchesDept = deptFilter === 'All' || r.department === deptFilter;
      const matchesMonth = !monthFilter || r.attendance_date?.startsWith(monthFilter);
      const matchesRole = isHospitalOrDeptAdmin || !user?.empId || r.employee_id === user.empId;
      return matchesQ && matchesDept && matchesMonth && matchesRole;
    });
  }, [allFrsRecords, search, deptFilter, monthFilter, isHospitalOrDeptAdmin, user?.empId]);

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (!corrForm.reason.trim()) return toast.error('Provide a reason for correction.');
    try {
      await faceAttendanceApi.submitCorrection({
        employeeId: user?.empId || 'KD-EMP-0001',
        employeeName: user?.name || 'Hospital Staff',
        department: user?.dept || 'Nursing',
        attendanceDate: corrForm.attendanceDate,
        requestType: corrForm.requestType,
        requestedValue: corrForm.requestedValue,
        reason: corrForm.reason,
      });
      toast.success('Attendance correction request submitted.');
      setShowCorrModal(false);
      setCorrForm((f) => ({ ...f, reason: '' }));
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not submit correction.');
    }
  };

  const handleReviewCorrection = async (corrId, action) => {
    try {
      await faceAttendanceApi.reviewCorrection(corrId, action);
      toast.success(`Correction ${action === 'approve' ? 'Approved' : 'Rejected'}`);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Action failed.');
    }
  };

  const handleExport = (fmt) => {
    const records = activeTab === 'history' ? combinedHistory : filteredToday;
    exportAttendanceReport({
      title: activeTab === 'history' ? `Monthly Attendance (${monthFilter})` : `Daily Attendance (${dateFilter})`,
      records,
      format: fmt,
    });
    toast.success(`Exported ${records.length} attendance records as ${fmt}.`);
  };

  const presentCount = filteredToday.filter((r) =>
    ['Present', 'Late', 'Checked Out', 'On Duty'].includes(r.attendance_status)
  ).length;
  const lateCount = filteredToday.filter((r) => r.attendance_status === 'Late' || r.late_minutes > 0).length;
  const checkedOutCount = filteredToday.filter((r) => Boolean(r.check_out)).length;
  const frsVerifiedCount = frsRecords.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageBreadcrumb
          pageTitle="Attendance Muster, Department Reports & Corrections"
          breadcrumbs={[
            { label: 'Workforce', path: '/employees' },
            { label: 'Attendance Records' },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('frs_device_attendance') && (
            <button
              type="button"
              onClick={() => navigate('/attendance/frs-device')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-on-accent hover:bg-accent cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-accent-ink" />
              FRS Device Attendance Hub
            </button>
          )}
          <Button
            variant="outline"
            size="sm"
            startIcon={<FileSpreadsheet className="w-4 h-4 text-ok-ink" />}
            onClick={() => handleExport('XLSX')}
          >
            Excel (.xlsx)
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<FileText className="w-4 h-4 text-crit-ink" />}
            onClick={() => handleExport('PDF')}
          >
            PDF Report
          </Button>
          <button
            type="button"
            onClick={() => setShowCorrModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-well px-3 py-2 text-xs font-bold text-accent-ink cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Request Correction
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-ink-2">FRS Live Check-Ins (SQLite)</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-accent-ink">{frsVerifiedCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-ink-2">Present in View</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-ok-ink">{presentCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-ink-2">Late Arrivals</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-warn-ink">{lateCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-ink-2">Checked Out</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-info-ink">{checkedOutCount}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {[
          { id: 'today', label: "Today's & Live FRS Muster" },
          { id: 'history', label: 'Attendance History (Monthly)' },
          { id: 'corrections', label: `Corrections (${corrections.filter((c) => c.status === 'Pending').length})` },
          { id: 'coverage', label: 'Department Coverage' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeTab === t.id ? 'bg-accent text-on-accent' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      {(activeTab === 'today' || activeTab === 'history') && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-surface p-4 shadow-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or ID..."
              className="w-full rounded-xl border border-line bg-well py-2 pl-9 pr-3 text-xs outline-none focus:border-accent"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
          >
            {HOSPITAL_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Departments (12 Wings)' : d}
              </option>
            ))}
          </select>

          {activeTab === 'today' ? (
            <>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
              />
              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
                className="rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
              >
                {shiftsList.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Shifts' : s}
                  </option>
                ))}
              </select>
              <select
                value={designationFilter}
                onChange={(e) => setDesignationFilter(e.target.value)}
                className="rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
              >
                {designations.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Designations' : d}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
              >
                <option value="All">All Statuses</option>
                {['Present', 'Late', 'Checked Out', 'Absent', 'Leave', 'On Duty', 'Half Day'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </>
          ) : (
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-xl border border-line bg-well px-3 py-2 text-xs font-semibold"
            />
          )}

          <button
            type="button"
            onClick={loadAll}
            className="rounded-xl border border-line p-2 text-accent-ink hover:bg-well cursor-pointer"
            title="Refresh records"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}

      {backendError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-crit/35 bg-crit-soft p-4 text-xs text-crit-ink">
          <span className="font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-crit-ink shrink-0" />
            {backendError}
          </span>
          <button
            type="button"
            onClick={loadAll}
            className="rounded-lg bg-crit px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Attendance Table */}
      {(activeTab === 'today' || activeTab === 'history') && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-well text-[10px] font-bold uppercase text-ink-2">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Assigned Shift</th>
                  <th className="px-4 py-3">Check-In (IST)</th>
                  <th className="px-4 py-3">Check-Out (IST)</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">State</th>
                  {activeTab === 'today' && <th className="px-4 py-3">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(activeTab === 'today' ? filteredToday : combinedHistory.slice(0, 80)).map((rec, idx) => {
                  const state = rec.attendance_state || (rec.check_out ? 'CHECKED_OUT' : rec.check_in ? 'CHECKED_IN' : 'NOT_CHECKED_IN');
                  const isBusy = busyEmpId === rec.employee_id;
                  return (
                    <tr key={rec.attendance_id || `${rec.employee_id}-${idx}`} className="hover:bg-well">
                      <td className="px-4 py-3 font-mono text-ink-2">{rec.attendance_date}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink">{rec.employee_name}</p>
                        <p className="font-mono text-[10px] text-ink-2">{rec.employee_id}</p>
                      </td>
                      <td className="px-4 py-3 text-accent-ink font-medium">{rec.department}</td>
                      <td className="px-4 py-3 font-mono">{rec.shift_name}</td>
                      <td className="px-4 py-3 font-mono font-bold text-ok-ink">
                        {rec.check_in_ist_time || (rec.check_in ? rec.check_in.slice(11, 16) : '—')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-accent-ink">
                        {rec.check_out_ist_time || (rec.check_out ? rec.check_out.slice(11, 16) : '—')}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink">
                        {rec.total_working_duration || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className={`inline-block w-fit rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            state === 'CHECKED_OUT'
                              ? 'bg-info-soft text-info-ink border border-info/35'
                              : state === 'CHECKED_IN'
                              ? 'bg-ok-soft text-ok-ink border border-ok/35'
                              : state === 'PENDING_REVIEW'
                              ? 'bg-warn-soft text-warn-ink border border-warn/35'
                              : 'bg-well-2 text-ink-2'
                          }`}>
                            {state}
                          </span>
                          {getStatusBadge(rec.attendance_status)}
                        </div>
                      </td>
                      {activeTab === 'today' && (
                        <td className="px-4 py-3">
                          {state === 'NOT_CHECKED_IN' && (
                            <button
                              type="button"
                              disabled={Boolean(busyEmpId)}
                              onClick={() => handleStateCheckIn(rec)}
                              className="inline-flex items-center gap-1 rounded-lg bg-ok px-3 py-1.5 text-[11px] font-bold text-white hover:bg-ok disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? <RefreshCw className="h-3 w-3 animate-spin" /> : null}
                              Check In
                            </button>
                          )}
                          {state === 'CHECKED_IN' && (
                            <button
                              type="button"
                              disabled={Boolean(busyEmpId)}
                              onClick={() => handleStateCheckOut(rec)}
                              className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-[11px] font-bold text-on-accent hover:bg-accent disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? <RefreshCw className="h-3 w-3 animate-spin" /> : null}
                              Check Out
                            </button>
                          )}
                          {state === 'CHECKED_OUT' && (
                            <span className="rounded-lg bg-well-2 px-2.5 py-1 text-[11px] font-bold text-ink-2">
                              Completed
                            </span>
                          )}
                          {state === 'PENDING_REVIEW' && (
                            <button
                              type="button"
                              onClick={() => setActiveTab('corrections')}
                              className="rounded-lg bg-warn-soft px-2.5 py-1 text-[11px] font-bold text-warn-ink cursor-pointer"
                            >
                              Review Required
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Corrections Tab */}
      {activeTab === 'corrections' && (
        <div className="space-y-3">
          {corrections.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-10 text-center text-xs text-ink-2">
              No attendance correction requests submitted yet. Click &quot;Request Correction&quot; above to submit one.
            </div>
          ) : (
            corrections.map((c) => (
              <div
                key={c.correction_id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge color="soft-teal" size="sm">{c.correction_id}</Badge>
                    <span className="font-bold text-sm text-ink">{c.employee_name}</span>
                    <span className="text-xs text-ink-2">({c.employee_id} · {c.department})</span>
                    <span className="font-mono text-xs text-ink-2">{c.attendance_date}</span>
                    <Badge color="warning" size="sm">{c.request_type}</Badge>
                  </div>
                  <p className="text-xs text-accent-ink font-semibold">
                    Requested: {c.requested_value} · <span className="text-accent-ink font-normal">{c.reason}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {c.status === 'Pending' && canCorrectAttendance() ? (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        startIcon={<Check className="w-3.5 h-3.5" />}
                        onClick={() => handleReviewCorrection(c.correction_id, 'approve')}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        startIcon={<X className="w-3.5 h-3.5" />}
                        onClick={() => handleReviewCorrection(c.correction_id, 'reject')}
                      >
                        Reject
                      </Button>
                    </>
                  ) : (
                    <Badge color={c.status === 'Approved' ? 'success' : c.status === 'Rejected' ? 'error' : 'warning'} size="sm">
                      {c.status}
                    </Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Department Coverage Tab */}
      {activeTab === 'coverage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(departmentCoverage || []).map((dept) => {
            const cov = dept.coverage || 85;
            return (
              <div key={dept.dept} className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-sm font-bold text-ink">{dept.dept}</h3>
                  <span className="font-mono text-sm font-bold text-accent-ink">{cov}% Coverage</span>
                </div>
                <div className="h-2 rounded-full bg-well-2 overflow-hidden">
                  <div className="h-full bg-accent" style={{ width: `${cov}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Correction Request Modal */}
      {showCorrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCorrModal(false)}
        >
          <form
            onSubmit={handleSubmitCorrection}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-ink">Submit Attendance Correction Request</h3>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="font-semibold text-ink">Correction Type</span>
                <select
                  value={corrForm.requestType}
                  onChange={(e) => setCorrForm((f) => ({ ...f, requestType: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 font-semibold"
                >
                  <option>Missing Check-In</option>
                  <option>Missing Check-Out</option>
                  <option>Late Regularization</option>
                  <option>Shift Correction</option>
                </select>
              </label>
              <label className="block">
                <span className="font-semibold text-ink">Attendance Date</span>
                <input
                  type="date"
                  value={corrForm.attendanceDate}
                  onChange={(e) => setCorrForm((f) => ({ ...f, attendanceDate: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 font-semibold"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-ink">Requested Time / Value</span>
                <input
                  value={corrForm.requestedValue}
                  onChange={(e) => setCorrForm((f) => ({ ...f, requestedValue: e.target.value }))}
                  placeholder="e.g. Check-Out 14:15"
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2 font-semibold"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-ink">Reason</span>
                <textarea
                  rows={3}
                  value={corrForm.reason}
                  onChange={(e) => setCorrForm((f) => ({ ...f, reason: e.target.value }))}
                  placeholder="Explain reason for manual correction..."
                  className="mt-1 w-full rounded-xl border border-line bg-well px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCorrModal(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink-2"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
