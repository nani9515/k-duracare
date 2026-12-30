import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Wifi,
  RefreshCw,
  Download,
  FileSpreadsheet,
  FileText,
  Upload,
  Plus,
  Send,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Key,
  Server,
  Users,
  Search,
  X,
  Smartphone,
  ExternalLink,
  ToggleRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import { useAuth } from '../context/AuthContext';
import { faceAttendanceApi, exportAttendanceReport } from '../services/faceAttendanceApi';
import { getAllEmployees } from '../services/employeeService';

export default function FrsDeviceAttendance() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(() =>
    ['feed', 'logs', 'devices'].includes(urlTab) ? urlTab : 'feed'
  );
  useEffect(() => {
    if (['feed', 'logs', 'devices'].includes(urlTab)) {
      setActiveTab(urlTab);
    }
  }, [urlTab]);

  const [dateFilter, setDateFilter] = useState(() => new Date().toISOString().slice(0, 10));
  const [deptFilter, setDeptFilter] = useState('All');
  const [deviceFilter, setDeviceFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [devices, setDevices] = useState([]);
  const [punchLogs, setPunchLogs] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [frsOperationMode, setFrsOperationMode] = useState('MOBILE_TEST_DEVICE');
  const [mobileTerminalUrl, setMobileTerminalUrl] = useState('');
  const [mobileLocalUrl, setMobileLocalUrl] = useState('/mobile-frs?key=kdc-mobile-test-key');
  const [switchingMode, setSwitchingMode] = useState(false);
  const [kpis, setKpis] = useState({
    totalDevices: 0,
    onlineDevices: 0,
    punchesSyncedToday: 0,
    checkedInToday: 0,
    checkedOutToday: 0,
    deviceAttendanceCount: 0,
    duplicatesBlockedToday: 0,
  });

  // Sync / Test Device Punch Form
  const staffCatalog = useMemo(() => getAllEmployees(), []);
  const [testForm, setTestForm] = useState({
    deviceId: 'FRS-DEV-REC-01',
    employeeId: 'KD-EMP-0001',
    punchType: 'CHECK_IN',
    temperature: '98.4°F',
    confidence: '99.1',
  });
  const [syncingPunch, setSyncingPunch] = useState(false);

  // Batch CSV/JSON Import Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importDeviceId, setImportDeviceId] = useState('FRS-DEV-REC-01');
  const [importText, setImportText] = useState(
    'KD-EMP-0001,CHECK_IN,2026-12-09T07:04:00+05:30,99.2\nKD-EMP-0002,CHECK_IN,2026-12-09T07:10:00+05:30,98.7'
  );
  const [importing, setImporting] = useState(false);

  // Add/Edit Device Modal
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [deviceForm, setDeviceForm] = useState({
    _isEdit: false,
    device_id: '',
    device_name: '',
    vendor: 'ZKTeco / eSSL',
    location: '',
    ip_address: '192.168.10.65',
    serial_number: '',
    sync_mode: 'WEBHOOK_PUSH',
    direction_mode: 'BOTH',
    status: 'Online',
  });

  const loadDeviceDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await faceAttendanceApi.getFrsDevicesDashboard(dateFilter);
      setDevices(data.devices || []);
      setPunchLogs(data.punchLogs || []);
      setAttendanceRecords(data.attendanceRecords || []);
      if (data.frsOperationMode) setFrsOperationMode(data.frsOperationMode);
      if (data.mobileTerminalUrl) setMobileTerminalUrl(data.mobileTerminalUrl);
      if (data.mobileLocalUrl) setMobileLocalUrl(data.mobileLocalUrl);
      if (data.kpis) setKpis(data.kpis);
      if (data.devices?.length && !data.devices.some((d) => d.device_id === testForm.deviceId)) {
        setTestForm((p) => ({ ...p, deviceId: data.devices[0].device_id }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load FRS hardware device integration data.');
    } finally {
      setLoading(false);
    }
  }, [dateFilter]);

  useEffect(() => {
    loadDeviceDashboard();
  }, [loadDeviceDashboard]);

  const departments = useMemo(() => {
    const set = new Set(['All']);
    attendanceRecords.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set);
  }, [attendanceRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendanceRecords.filter((r) => {
      if (deptFilter !== 'All' && r.department !== deptFilter) return false;
      if (deviceFilter !== 'All' && r.camera_id !== deviceFilter) return false;
      if (q) {
        return (
          r.employee_name?.toLowerCase().includes(q) ||
          r.employee_id?.toLowerCase().includes(q) ||
          r.department?.toLowerCase().includes(q) ||
          r.camera_id?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [attendanceRecords, deptFilter, deviceFilter, search]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return punchLogs.filter((l) => {
      if (deviceFilter !== 'All' && l.device_id !== deviceFilter) return false;
      if (q) {
        return (
          l.employee_name?.toLowerCase().includes(q) ||
          l.employee_id?.toLowerCase().includes(q) ||
          l.device_name?.toLowerCase().includes(q) ||
          l.device_id?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [punchLogs, deviceFilter, search]);

  const handleSyncTestPunch = async (e) => {
    e.preventDefault();
    setSyncingPunch(true);
    try {
      const res = await faceAttendanceApi.pushFrsDevicePunch({
        deviceId: testForm.deviceId,
        employeeId: testForm.employeeId,
        punchType: testForm.punchType,
        temperature: testForm.temperature,
        confidence: Number(testForm.confidence || 99),
        externalEventId: `SYNC-${Date.now()}`,
        syncSource: 'DEVICE_SYNC',
      });
      toast.success(res.message || 'FRS device punch synced into attendance ledger.');
      await loadDeviceDashboard();
    } catch (err) {
      toast.error(err.message || 'Punch rejected by attendance state machine.');
      await loadDeviceDashboard();
    } finally {
      setSyncingPunch(false);
    }
  };

  const handleBatchImport = async (e) => {
    e.preventDefault();
    setImporting(true);
    try {
      let records = [];
      const trimmed = importText.trim();
      if (trimmed.startsWith('[')) {
        records = JSON.parse(trimmed);
      } else {
        records = trimmed
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line, i) => {
            const [employeeId, punchType = 'CHECK_IN', timestamp = '', confidence = '98.5'] = line
              .split(',')
              .map((s) => s.trim());
            return {
              employeeId,
              punchType,
              timestamp: timestamp || undefined,
              confidence: Number(confidence || 98.5),
              externalEventId: `BATCH-${Date.now()}-${i}`,
            };
          });
      }
      if (!records.length) {
        toast.error('Provide at least one CSV or JSON punch line.');
        return;
      }
      const res = await faceAttendanceApi.batchImportFrsDevicePunches(importDeviceId, records);
      toast.success(`Processed ${res.totalProcessed} device log(s): ${res.appliedCount} applied.`);
      setShowImportModal(false);
      await loadDeviceDashboard();
    } catch (err) {
      toast.error(err.message || 'Failed to import FRS device logs.');
    } finally {
      setImporting(false);
    }
  };

  const handleSaveDevice = async (e) => {
    e.preventDefault();
    try {
      await faceAttendanceApi.saveFrsDevice(deviceForm);
      toast.success(`FRS device ${deviceForm.device_name || deviceForm.device_id} saved.`);
      setDeviceModalOpen(false);
      await loadDeviceDashboard();
    } catch (err) {
      toast.error(err.message || 'Failed to save FRS device.');
    }
  };

  const copyText = (txt, label) => {
    navigator.clipboard?.writeText(txt);
    toast.success(`${label} copied.`);
  };

  const handleToggleOperationMode = async () => {
    const nextMode =
      frsOperationMode === 'MOBILE_TEST_DEVICE' ? 'PRODUCTION_HARDWARE' : 'MOBILE_TEST_DEVICE';
    const msg =
      nextMode === 'PRODUCTION_HARDWARE'
        ? 'Switch to Production Hardware Mode? This locks the Mobile Phone Test Terminal and restricts punches to physical FRS hardware devices.'
        : 'Enable Mobile Phone Test Mode? Employees will be able to enroll & punch via /mobile-frs on your phone.';
    if (!window.confirm(msg)) return;

    setSwitchingMode(true);
    try {
      const res = await faceAttendanceApi.setFrsOperationMode(nextMode);
      setFrsOperationMode(res.frsOperationMode);
      toast.success(
        nextMode === 'PRODUCTION_HARDWARE'
          ? 'Cutover complete: Production Hardware Mode active.'
          : 'Mobile Phone FRS Test Mode enabled.'
      );
      await loadDeviceDashboard();
    } catch (err) {
      toast.error(err.message || 'Failed to switch FRS operation mode.');
    } finally {
      setSwitchingMode(false);
    }
  };

  const webhookFullUrl = `${window.location.origin}/api/v1/frs-device/webhook`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <PageBreadcrumb
              pageTitle="Integrated FRS Hardware Device Attendance"
              breadcrumbs={[{ label: 'Attendance', path: '/attendance' }, { label: 'FRS Device Integration' }]}
            />
            <p className="text-sm text-ink-2 mt-1">
              Attendance captured on hospital physical FRS hardware terminals syncs automatically to K-DuraCare for{' '}
              <span className="font-semibold text-accent-ink">
                Super Admin, HR, Payroll Officer &amp; Hospital Administrator
              </span>
              .
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-well border border-line px-2.5 py-1 text-[11px] font-bold text-accent-ink">
                <ShieldCheck className="w-3.5 h-3.5 text-ok-ink" /> Active Role: {user?.role}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-well border border-warn/35 px-2.5 py-1 text-[11px] font-semibold text-warn-ink">
                <Cpu className="w-3.5 h-3.5" /> External Hardware Push + Batch Sync Active
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadDeviceDashboard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-accent-ink hover:bg-well"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Sync
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-well px-3.5 py-2 text-xs font-semibold text-accent-ink hover:bg-well"
            >
              <Upload className="w-3.5 h-3.5" /> Import Device Logs
            </button>
            <button
              type="button"
              onClick={() =>
                exportAttendanceReport({
                  title: `FRS Device Attendance ${dateFilter}`,
                  records: filteredRecords,
                  format: 'XLSX',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-accent"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel (Payroll)
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-crit/35 bg-crit-soft p-4 text-xs text-crit-ink flex items-center justify-between">
          <span className="font-semibold">{errorMsg}</span>
          <button
            type="button"
            onClick={loadDeviceDashboard}
            className="rounded-lg bg-crit px-3 py-1 text-white font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* One-Switch Testing (Mobile Phone) vs Production Cutover Panel */}
      <div
        className={`rounded-xl border p-5 shadow-xs space-y-3 ${
          frsOperationMode === 'MOBILE_TEST_DEVICE'
            ? 'border-warn/35 bg-well'
            : 'border-ok/35 bg-well'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  frsOperationMode === 'MOBILE_TEST_DEVICE'
                    ? 'bg-warn-soft text-warn-ink border-warn/35'
                    : 'bg-ok-soft text-ok-ink border-ok/35'
                }`}
              >
                {frsOperationMode === 'MOBILE_TEST_DEVICE' ? (
                  <Smartphone className="w-3.5 h-3.5" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                {frsOperationMode === 'MOBILE_TEST_DEVICE'
                  ? 'TESTING MODE: Mobile Phone Acting as Biometric FRS Device'
                  : 'PRODUCTION MODE: Physical FRS Hardware Terminals Only'}
              </span>
            </div>
            <h2 className="text-base font-bold text-accent-ink">
              {frsOperationMode === 'MOBILE_TEST_DEVICE'
                ? 'Use Your Mobile Phone as the Hospital FRS Device (All Employees)'
                : 'Production Cutover Active — Hardware Webhook Push Only'}
            </h2>
            <p className="text-xs text-ink-2">
              {frsOperationMode === 'MOBILE_TEST_DEVICE'
                ? 'Open the HTTPS Mobile Terminal URL on your phone (same Wi-Fi). Every employee can enroll their face & punch Check-In / Check-Out on the phone, synced here automatically.'
                : 'The public Mobile Test Terminal (/mobile-frs) is locked. Only configured reception & entrance FRS devices with a valid X-Device-Key can record punches.'}
            </p>
          </div>

          <button
            type="button"
            disabled={switchingMode}
            onClick={handleToggleOperationMode}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold shadow-xs shrink-0 transition-all ${
              frsOperationMode === 'MOBILE_TEST_DEVICE'
                ? 'bg-accent hover:bg-accent text-on-accent'
                : 'border border-line bg-surface hover:bg-well text-accent-ink'
            }`}
          >
            <ToggleRight className="w-4 h-4" />
            {switchingMode
              ? 'Switching...'
              : frsOperationMode === 'MOBILE_TEST_DEVICE'
              ? 'Switch to Production Hardware Mode'
              : 'Re-Enable Mobile Test Mode'}
          </button>
        </div>

        {frsOperationMode === 'MOBILE_TEST_DEVICE' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5">
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-accent-ink block">
                Mobile Phone HTTPS Camera Terminal URL (Same Wi-Fi)
              </span>
              <code className="font-mono text-xs font-semibold text-ink break-all">
                {mobileTerminalUrl || `${window.location.origin}${mobileLocalUrl}`}
              </code>
              <span className="block text-[11px] text-accent-ink mt-0.5">
                First visit on phone: tap &ldquo;Advanced → Proceed&rdquo; to accept the local dev HTTPS certificate for camera access.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyText(mobileTerminalUrl || `${window.location.origin}${mobileLocalUrl}`, 'Mobile FRS URL')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-well px-3 py-2 text-xs font-semibold text-accent-ink hover:bg-well"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Phone URL
              </button>
              <a
                href={mobileLocalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-on-accent hover:bg-accent"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Terminal
              </a>
            </div>
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-2">Registered FRS Devices</span>
            <div className="h-9 w-9 rounded-lg bg-well border border-line flex items-center justify-center text-accent-ink">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-ink mt-2">
            {kpis.onlineDevices} / {kpis.totalDevices}
          </p>
          <p className="text-xs text-ok-ink font-medium mt-1">Fixed biometric terminals online</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-2">Device Punches Synced</span>
            <div className="h-9 w-9 rounded-lg bg-info-soft border border-info/35 flex items-center justify-center text-info-ink">
              <Wifi className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-ink mt-2">{kpis.punchesSyncedToday}</p>
          <p className="text-xs text-ink-2 mt-1">Verified biometric punches ({dateFilter})</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-2">Checked In / Completed</span>
            <div className="h-9 w-9 rounded-lg bg-ok-soft border border-ok/35 flex items-center justify-center text-ok-ink">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-ink mt-2">
            {kpis.checkedInToday} / {kpis.checkedOutToday}
          </p>
          <p className="text-xs text-ink-2 mt-1">In shift vs checked-out for payroll</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-2">Duplicate Punches Blocked</span>
            <div className="h-9 w-9 rounded-lg bg-well border border-warn/35 flex items-center justify-center text-warn-ink">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-ink mt-2">{kpis.duplicatesBlockedToday}</p>
          <p className="text-xs text-ink-2 mt-1">Idempotent hardware guard active</p>
        </div>
      </div>

      {/* Tab Switcher + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface p-1.5 shadow-xs">
          {[
            { id: 'feed', label: 'Synced Attendance Records' },
            { id: 'logs', label: `Raw Hardware Punch Logs (${punchLogs.length})` },
            { id: 'devices', label: `FRS Devices & Integration (${devices.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setSearchParams({ tab: t.id });
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                activeTab === t.id
                  ? 'bg-accent text-[#FFFFFF] shadow-xs'
                  : 'text-ink-2 hover:bg-well hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-accent-ink absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or device ID..."
              className="h-9 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <select
            value={deviceFilter}
            onChange={(e) => setDeviceFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="All">All FRS Devices</option>
            {devices.map((d) => (
              <option key={d.device_id} value={d.device_id}>
                {d.device_id}
              </option>
            ))}
          </select>
          {activeTab === 'feed' && (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Departments' : d}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* TAB 1: Synced Attendance Records */}
      {activeTab === 'feed' && (
        <div className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
            <div>
              <h2 className="text-base font-bold text-accent-ink">
                Synced Attendance Muster ({dateFilter})
              </h2>
              <p className="text-xs text-ink-2">
                Verified check-in, check-out, work duration, late arrival, and overtime calculations from FRS hardware devices.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportAttendanceReport({
                    title: `FRS Device Attendance ${dateFilter}`,
                    records: filteredRecords,
                    format: 'PDF',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-well px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well"
              >
                <FileText className="w-3.5 h-3.5" /> Export PDF
              </button>
              <button
                type="button"
                onClick={() => navigate('/payroll')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-well"
              >
                Open Payroll Sync →
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="bg-well text-accent-ink uppercase text-[11px] font-bold border-b border-line">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Department &amp; Shift</th>
                  <th className="py-3 px-4">Source FRS Device</th>
                  <th className="py-3 px-4">Check-In</th>
                  <th className="py-3 px-4">Check-Out</th>
                  <th className="py-3 px-4">Work / Late / OT</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-10 text-center text-xs text-ink-2">
                      No attendance records synced yet for {dateFilter}. Hardware terminals push automatically to{' '}
                      <code className="font-mono text-accent-ink">{webhookFullUrl}</code>, or test/import a device punch in the{' '}
                      <button
                        type="button"
                        onClick={() => setActiveTab('devices')}
                        className="font-bold text-accent-ink underline"
                      >
                        FRS Devices &amp; Integration
                      </button>{' '}
                      tab.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr key={rec.attendance_id} className="hover:bg-well transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-ink">{rec.employee_name}</div>
                        <div className="font-mono text-[11px] text-accent-ink">{rec.employee_id}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-ink">{rec.department}</div>
                        <div className="text-[11px] text-ink-2">{rec.shift_name}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 rounded-md bg-well border border-line px-2 py-0.5 text-[11px] font-mono font-semibold text-accent-ink">
                          <Cpu className="w-3 h-3" /> {rec.camera_id || 'FRS-DEV'}
                        </span>
                        <div className="text-[10px] text-ink-2 mt-0.5">{rec.check_in_method}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-ink">
                        {rec.check_in_ist_time || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-ink">
                        {rec.check_out_ist_time || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-semibold text-ink">{rec.total_working_duration || 'In Shift'}</div>
                        <div className="text-[11px] text-ink-2">
                          {rec.late_minutes > 0 ? <span className="text-warn-ink font-semibold">Late {rec.late_minutes}m</span> : 'On Time'}
                          {rec.overtime_minutes > 0 ? <span className="ml-2 text-ok-ink font-semibold">OT +{rec.overtime_minutes}m</span> : null}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          color={
                            rec.attendance_state === 'CHECKED_OUT'
                              ? 'success'
                              : rec.late_minutes > 0
                              ? 'warning'
                              : 'info'
                          }
                          size="sm"
                        >
                          {rec.attendance_state === 'CHECKED_OUT'
                            ? 'Completed'
                            : rec.attendance_status || 'Checked In'}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Raw Hardware Punch Logs */}
      {activeTab === 'logs' && (
        <div className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-base font-bold text-accent-ink">Raw FRS Hardware Punch Audit Log</h2>
            <p className="text-xs text-ink-2">
              Every punch transmission received from physical reception &amp; entrance FRS biometric devices.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="bg-well text-accent-ink uppercase text-[11px] font-bold border-b border-line">
                <tr>
                  <th className="py-3 px-4">Punch Time</th>
                  <th className="py-3 px-4">FRS Hardware Terminal</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Direction</th>
                  <th className="py-3 px-4">Match / Temp</th>
                  <th className="py-3 px-4">Processing Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-xs text-ink-2">
                      No raw FRS hardware punches received yet.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.punch_id} className="hover:bg-well">
                      <td className="py-3 px-4 font-mono text-xs text-ink">
                        {new Date(log.punch_timestamp).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                        <div className="text-[10px] text-ink-2">{log.sync_source}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink">{log.device_name || log.device_id}</div>
                        <div className="font-mono text-[10px] text-accent-ink">{log.device_id} • {log.device_vendor}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink">{log.employee_name}</div>
                        <div className="font-mono text-[11px] text-ink-2">{log.employee_id} • {log.department}</div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge color={log.punch_type === 'CHECK_OUT' ? 'warning' : 'info'} size="sm">
                          {log.punch_type}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-ink">
                        {Math.round(log.confidence || 0)}% • {log.temperature || '98.4°F'}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          color={
                            log.processing_status === 'APPLIED'
                              ? 'success'
                              : log.processing_status === 'DUPLICATE_IGNORED'
                              ? 'warning'
                              : 'error'
                          }
                          size="sm"
                        >
                          {log.processing_status}
                        </Badge>
                        <div className="text-[11px] text-ink-2 mt-0.5 max-w-xs truncate" title={log.message}>
                          {log.message}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: FRS Devices & Hardware Integration */}
      {activeTab === 'devices' && (
        <div className="space-y-6">
          {/* Webhook Configuration & Live Hardware Sync Test */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hardware Webhook Endpoint Card */}
            <div className="lg:col-span-7 rounded-xl border border-line bg-surface p-5 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h3 className="text-base font-bold text-accent-ink flex items-center gap-2">
                    <Server className="w-4 h-4 text-accent-ink" />
                    External FRS Device Webhook Endpoint
                  </h3>
                  <p className="text-xs text-ink-2 mt-0.5">
                    Point your ZKTeco / eSSL / Hikvision / Dahua reception FRS device HTTP Push settings to this endpoint.
                  </p>
                </div>
                <Badge color="success" size="sm">HTTP POST READY</Badge>
              </div>

              <div className="rounded-lg bg-well border border-warn/35 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase text-warn-ink">Webhook URL</span>
                  <button
                    type="button"
                    onClick={() => copyText(webhookFullUrl, 'Webhook URL')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-ink hover:underline"
                  >
                    <Copy className="w-3 h-3" /> Copy URL
                  </button>
                </div>
                <code className="block font-mono text-xs text-ink break-all">{webhookFullUrl}</code>
              </div>

              <div className="rounded-lg bg-well border border-line p-3 text-xs space-y-1.5">
                <div className="font-bold text-accent-ink">Sample Device JSON Payload (Headers: <code className="font-mono">X-Device-Key</code>)</div>
                <pre className="font-mono text-[11px] text-ink overflow-x-auto leading-relaxed">
{`{
  "deviceId": "FRS-DEV-REC-01",
  "employeeId": "KD-EMP-0001",
  "punchType": "CHECK_IN",
  "punchTimestamp": "${new Date().toISOString()}",
  "confidence": 99.2,
  "temperature": "98.4°F",
  "externalEventId": "ZK-EVT-10492"
}`}
                </pre>
              </div>
            </div>

            {/* Test / Sync Device Punch Panel */}
            <form
              onSubmit={handleSyncTestPunch}
              className="lg:col-span-5 rounded-xl border border-line bg-surface p-5 shadow-xs space-y-3.5"
            >
              <div className="border-b border-line pb-3">
                <h3 className="text-base font-bold text-accent-ink flex items-center gap-2">
                  <Send className="w-4 h-4 text-accent-ink" />
                  Sync / Test Hardware Device Punch
                </h3>
                <p className="text-xs text-ink-2 mt-0.5">
                  Verify end-to-end attendance sync from a registered FRS terminal into HR, Payroll &amp; Admin muster.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-accent-ink mb-1">Source FRS Device</label>
                <select
                  value={testForm.deviceId}
                  onChange={(e) => setTestForm((p) => ({ ...p, deviceId: e.target.value }))}
                  className="w-full h-10 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                >
                  {devices.map((d) => (
                    <option key={d.device_id} value={d.device_id}>
                      {d.device_id} — {d.device_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-accent-ink mb-1">Registered Employee</label>
                <select
                  value={testForm.employeeId}
                  onChange={(e) => setTestForm((p) => ({ ...p, employeeId: e.target.value }))}
                  className="w-full h-10 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                >
                  {staffCatalog.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.id} — {emp.name} ({emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-accent-ink mb-1">Punch Type</label>
                  <select
                    value={testForm.punchType}
                    onChange={(e) => setTestForm((p) => ({ ...p, punchType: e.target.value }))}
                    className="w-full h-10 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                  >
                    <option value="CHECK_IN">CHECK_IN</option>
                    <option value="CHECK_OUT">CHECK_OUT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-accent-ink mb-1">Thermal Check</label>
                  <input
                    type="text"
                    value={testForm.temperature}
                    onChange={(e) => setTestForm((p) => ({ ...p, temperature: e.target.value }))}
                    className="w-full h-10 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={syncingPunch}
                className="w-full h-10 rounded-lg bg-accent hover:bg-accent text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {syncingPunch ? 'Syncing Device Punch...' : 'Push Device Punch to Attendance'}
              </button>
            </form>
          </div>

          {/* Registered FRS Devices Grid */}
          <div className="rounded-xl border border-line bg-surface p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Configured Physical FRS Hardware Terminals</h3>
                <p className="text-xs text-ink-2">
                  Manage hospital reception, staff entrance, and ICU biometric terminals connected to K-DuraCare.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeviceForm({
                    _isEdit: false,
                    device_id: `FRS-DEV-${Date.now().toString().slice(-3)}`,
                    device_name: '',
                    vendor: 'ZKTeco / eSSL',
                    location: '',
                    ip_address: '192.168.10.65',
                    serial_number: '',
                    sync_mode: 'WEBHOOK_PUSH',
                    direction_mode: 'BOTH',
                    status: 'Online',
                  });
                  setDeviceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-on-accent hover:bg-accent"
              >
                <Plus className="w-3.5 h-3.5" /> Add FRS Device
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {devices.map((dev) => (
                <div
                  key={dev.device_id}
                  className="rounded-xl border border-line bg-well p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-accent-ink">{dev.device_id}</span>
                      <h4 className="text-sm font-bold text-accent-ink mt-0.5">{dev.device_name}</h4>
                      <p className="text-[11px] text-ink-2">{dev.location}</p>
                    </div>
                    <Badge
                      color={dev.status === 'Online' ? 'success' : dev.status === 'Standby' ? 'warning' : 'error'}
                      size="sm"
                    >
                      {dev.status}
                    </Badge>
                  </div>

                  <div className="rounded-lg bg-surface border border-line p-2.5 text-[11px] space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ink-2">Vendor / Model:</span>
                      <span className="font-semibold text-ink">{dev.vendor}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-2">IP / Serial:</span>
                      <span className="font-mono text-ink">{dev.ip_address}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-2">Sync Mode:</span>
                      <span className="font-semibold text-accent-ink">{dev.sync_mode} ({dev.direction_mode})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-2">Synced Punches:</span>
                      <span className="font-mono font-bold text-ok-ink">{dev.total_punches_synced}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyText(dev.api_key, 'Device API Key')}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-accent-ink hover:bg-well"
                    >
                      <Key className="w-3 h-3" /> Copy Key
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeviceForm({ ...dev, _isEdit: true });
                        setDeviceModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:bg-well"
                    >
                      Configure
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Batch Device Log Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="text-base font-bold text-accent-ink">Import External FRS Device Logs (CSV / JSON)</h3>
                <p className="text-xs text-ink-2">Format: employeeId, CHECK_IN|CHECK_OUT, ISO timestamp, confidence</p>
              </div>
              <button type="button" onClick={() => setShowImportModal(false)} className="text-accent-ink">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBatchImport} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-accent-ink mb-1">Source Hardware Device</label>
                <select
                  value={importDeviceId}
                  onChange={(e) => setImportDeviceId(e.target.value)}
                  className="w-full h-10 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
                >
                  {devices.map((d) => (
                    <option key={d.device_id} value={d.device_id}>
                      {d.device_id} — {d.device_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-accent-ink mb-1">Device Export Payload</label>
                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface p-3 font-mono text-xs text-ink"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-accent"
                >
                  {importing ? 'Importing...' : 'Sync Batch to Attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit FRS Hardware Device Modal */}
      {deviceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-base font-bold text-accent-ink">
                {deviceForm._isEdit ? `Configure ${deviceForm.device_id}` : 'Register External FRS Hardware Device'}
              </h3>
              <button type="button" onClick={() => setDeviceModalOpen(false)} className="text-accent-ink">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDevice} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Device ID *</label>
                  <input
                    type="text"
                    required
                    disabled={deviceForm._isEdit}
                    value={deviceForm.device_id}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, device_id: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-3 font-mono text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Vendor / Hardware Model</label>
                  <input
                    type="text"
                    value={deviceForm.vendor}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, vendor: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-3 text-ink"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-accent-ink mb-1">Device Display Name *</label>
                <input
                  type="text"
                  required
                  value={deviceForm.device_name}
                  onChange={(e) => setDeviceForm((p) => ({ ...p, device_name: e.target.value }))}
                  placeholder="e.g. Reception Entrance ZKTeco SpeedFace"
                  className="w-full h-9 rounded-lg border border-line bg-surface px-3 text-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Physical Location *</label>
                  <input
                    type="text"
                    required
                    value={deviceForm.location}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, location: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-3 text-ink"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Device IP Address</label>
                  <input
                    type="text"
                    value={deviceForm.ip_address}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, ip_address: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-3 font-mono text-ink"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Sync Mode</label>
                  <select
                    value={deviceForm.sync_mode}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, sync_mode: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-2 text-ink"
                  >
                    <option value="WEBHOOK_PUSH">WEBHOOK_PUSH</option>
                    <option value="POLL_API">POLL_API</option>
                    <option value="BATCH_IMPORT">BATCH_IMPORT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Direction</label>
                  <select
                    value={deviceForm.direction_mode}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, direction_mode: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-2 text-ink"
                  >
                    <option value="BOTH">BOTH</option>
                    <option value="CHECK_IN">CHECK_IN</option>
                    <option value="CHECK_OUT">CHECK_OUT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-accent-ink mb-1">Status</label>
                  <select
                    value={deviceForm.status}
                    onChange={(e) => setDeviceForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full h-9 rounded-lg border border-line bg-surface px-2 text-ink"
                  >
                    <option value="Online">Online</option>
                    <option value="Standby">Standby</option>
                    <option value="Offline">Offline</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setDeviceModalOpen(false)}
                  className="rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-accent px-4 py-2 font-semibold text-[#FFFFFF] hover:bg-accent"
                >
                  Save Device
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
