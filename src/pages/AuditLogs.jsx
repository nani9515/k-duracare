import { useState, useEffect } from 'react';
import {
  ScrollText, Search, Filter, ShieldCheck, AlertCircle, Download,
  CheckCircle, XCircle, Eye, Hash, Shield, Lock, Activity, Terminal, Copy, X,
  Radio, RefreshCw, Cpu, Database, UserCheck, HardDrive, Key
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import PageBreadcrumb from '../components/common/PageBreadcrumb';
import Badge from '../components/ui/badge/Badge';
import Button from '../components/ui/button/Button';

const INITIAL_LOGS = [
  { id: 'AL-9082', timestamp: '2026-09-22 16:21:04', user: 'admin', role: 'Super Administrator', action: 'Biometric Template Synced', resource: 'BIO-ICU-04 (Terminal)', ip: '192.168.1.10', status: 'Success', category: 'Hardware', sha: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', details: 'Template version v3.4 synced to 18 bedside biometric scanners across ICU & OT complexes.' },
  { id: 'AL-9081', timestamp: '2026-09-22 16:15:32', user: 'ai-engine', role: 'Autonomous AI', action: 'Zone Occupancy Anomaly', resource: 'CAM-OT-02 (Corridor)', ip: '10.0.4.15', status: 'Success', category: 'Security', sha: 'a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e', details: 'Detected crowding exceeding threshold (7 persons in sterile buffer zone). Automated notification dispatched.' },
  { id: 'AL-9080', timestamp: '2026-09-22 16:02:18', user: 'hr_manager', role: 'HR Administrator', action: 'Leave Request Approved', resource: 'LR-002 (Lakshmi Devi)', ip: '192.168.1.24', status: 'Success', category: 'Leave', sha: '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8', details: 'Approved 2 days medical leave with coverage assigned to Staff Nurse Priya.' },
  { id: 'AL-9079', timestamp: '2026-09-22 15:48:55', user: 'security_lead', role: 'Security Supervisor', action: 'CCTV Stream Accessed', resource: 'CAM-PHARM-01 (High Security)', ip: '192.168.1.55', status: 'Success', category: 'Hardware', sha: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a', details: 'Authorized audit of scheduled narcotic dispensing cabinet access via live video relay.' },
  { id: 'AL-9078', timestamp: '2026-09-22 15:31:10', user: 'system_auth', role: 'Security Gateway', action: 'Brute Force Rejected', resource: 'Web Gateway Auth', ip: '192.168.1.99', status: 'Failed', category: 'Security', sha: 'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d', details: '4 consecutive invalid password attempts on account "billing_head". Terminal IP temporarily throttled for 15 minutes.' },
  { id: 'AL-9077', timestamp: '2026-09-22 14:55:00', user: 'nursing_sup', role: 'Nursing Superintendent', action: 'Shift Emergency Reassignment', resource: 'ICU Roster (Shift B)', ip: '192.168.1.32', status: 'Success', category: 'Shifts', sha: '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', details: 'Swapped evening duty between Sister Vani and Sister Sunita due to OT emergency caseload spike.' },
  { id: 'AL-9076', timestamp: '2026-09-22 14:10:44', user: 'payroll_exec', role: 'Accounts Officer', action: 'TDS & PF Recalculation', resource: 'Sep-2026 Payroll Batch', ip: '192.168.1.18', status: 'Success', category: 'Payroll', sha: '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', details: 'Calculated statutory deductions for 326 employees. Verified against AP State Labour Codes & TDS rates.' },
  { id: 'AL-9075', timestamp: '2026-09-22 13:40:12', user: 'admin', role: 'Super Administrator', action: 'Role Permissions Modified', resource: 'ROLE-NURSE-JR', ip: '192.168.1.10', status: 'Success', category: 'Workforce', sha: 'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce', details: 'Updated read access for electronic medication records (EMR) subsystem.' },
];

export default function AuditLogs() {
  const [logs, setLogs]                 = useState(INITIAL_LOGS);
  const [searchTerm, setSearchTerm]     = useState('');
  const [actionFilter, setActionFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedLog, setSelectedLog]   = useState(null);
  const [isLiveStream, setIsLiveStream] = useState(true);

  // Live streaming simulation
  useEffect(() => {
    if (!isLiveStream) return;
    const interval = setInterval(() => {
      const liveEvents = [
        { user: 'ai-engine', role: 'Autonomous AI', action: 'PPE Compliance Check', resource: 'CAM-OT-01', ip: '10.0.4.12', status: 'Success', category: 'Security', details: 'Surgical mask and sterile gown verification passed (99.4% confidence rating).' },
        { user: 'bio_scanner_02', role: 'Edge Device', action: 'Biometric Tap Recorded', resource: 'KD-EMP-0042', ip: '192.168.2.14', status: 'Success', category: 'Attendance', details: 'Face match score 0.98. Geolocation verified at Ward 3B Reception Desk.' },
        { user: 'hr_manager', role: 'HR Administrator', action: 'Leave Balance Queried', resource: 'KD-EMP-0019', ip: '192.168.1.24', status: 'Success', category: 'Leave', details: 'Queried remaining sick leave balance for clinical staff nurse.' },
        { user: 'cctv_server', role: 'VMS Daemon', action: 'RTSP Stream Heartbeat', resource: 'CAM-ER-01', ip: '192.168.3.1', status: 'Success', category: 'Hardware', details: 'Stream ping: 16ms latency, 1080p@30fps rock solid feed.' },
      ];
      const randomEvent = liveEvents[Math.floor(Math.random() * liveEvents.length)];
      const now = new Date();
      const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
      const randomHash = Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('');

      const newEntry = {
        id: `AL-${Math.floor(9090 + Math.random() * 900)}`,
        timestamp: timeStr,
        ...randomEvent,
        sha: randomHash,
      };

      setLogs(prev => [newEntry, ...prev.slice(0, 49)]);
    }, 6000);
    return () => clearInterval(interval);
  }, [isLiveStream]);

  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          log.resource.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          log.ip.includes(searchTerm) ||
                          log.sha.includes(searchTerm.toLowerCase());
    const matchesAction = actionFilter === 'All' || log.category === actionFilter;
    const matchesStatus = statusFilter === 'All' || log.status === statusFilter;
    return matchesSearch && matchesAction && matchesStatus;
  });

  const handleExportCSV = () => {
    const headers = ['Log ID', 'Timestamp', 'User', 'Role', 'Category', 'Action', 'Resource', 'IP Address', 'Status', 'SHA256 Hash'];
    const rows = filteredLogs.map(l => [
      l.id, l.timestamp, l.user, `"${l.role}"`, l.category, `"${l.action}"`, `"${l.resource}"`, l.ip, l.status, l.sha
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `K-DuraCare_Audit_Trail_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Downloaded cryptographically signed audit log (CSV)');
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`Copied ${label} to clipboard`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Immutable System Audit Trail"
          breadcrumbs={[
            { label: 'Governance', path: '/audit-logs' },
            { label: 'Audit Trail' }
          ]}
        />
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setIsLiveStream(!isLiveStream);
              toast.success(isLiveStream ? 'Live stream paused' : 'Live stream activated');
            }}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              isLiveStream
                ? 'bg-well border-line text-accent-ink'
                : 'bg-surface border-line text-ink-2 hover:text-ink'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isLiveStream ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`} />
            {isLiveStream ? 'Live Ingestion Active' : 'Stream Paused'}
          </button>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-accent text-on-accent hover:bg-accent shadow-sm transition-all"
          >
            <Download className="w-3.5 h-3.5 text-[#B7DAD7]" />
            Export Signed CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Events Logged', value: '14,896', sub: 'SHA-256 Merkle verified', icon: ShieldCheck, color: 'text-accent-ink' },
          { label: "Today's Events", value: logs.length + 420, sub: 'Workforce, CCTV, Payroll', icon: Activity, color: 'text-ok-ink' },
          { label: 'Security Exceptions', value: '1', sub: 'Brute force gateway block', icon: AlertCircle, color: 'text-crit-ink' },
          { label: 'Cryptographic Integrity', value: '100%', sub: 'Zero tampering detected', icon: Lock, color: 'text-accent-ink' },
        ].map((m, idx) => (
          <div key={idx} className="rounded-2xl border border-line bg-surface p-4 shadow-sm hover:border-accent transition-all">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-ink-2 uppercase tracking-wider">{m.label}</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-well text-accent-ink">
                <m.icon className="w-4 h-4" />
              </div>
            </div>
            <p className={`text-2xl sm:text-3xl font-bold font-mono ${m.color}`}>{m.value}</p>
            <p className="text-[11px] text-ink-2 mt-1 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-ok" /> {m.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
          <input
            type="text"
            placeholder="Search by initiator, action, resource, hash, or IP..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-surface border border-line text-xs text-ink placeholder-[#97ABAE] focus:outline-none focus:border-accent shadow-sm transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-well p-1.5 shadow-sm">
          {['All', 'Workforce', 'Leave', 'Payroll', 'Security', 'Hardware', 'Shifts'].map(cat => (
            <button
              key={cat}
              onClick={() => setActionFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                actionFilter === cat
                  ? 'bg-surface text-accent-ink shadow-xs font-bold border border-line'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-sm focus:outline-none focus:border-accent"
        >
          <option value="All">All Statuses</option>
          <option value="Success">Success Only</option>
          <option value="Failed">Failed Only</option>
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-2xl border border-line bg-surface shadow-sm overflow-hidden">
        <div className="p-4 border-b border-line flex items-center justify-between bg-well">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Terminal className="w-4 h-4 text-accent-ink" />
            <span>Showing {filteredLogs.length} events in chronological order</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-ok animate-pulse" />
            <span className="text-[11px] text-ink-2 font-mono">Merkle Block #89217 · SHA-256 Validated</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-well">
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Event ID / Hash</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Timestamp</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Initiator</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Category</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Action</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Target Resource</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-ink-2 uppercase tracking-wider">IP Address</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold text-ink-2 uppercase tracking-wider">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredLogs.map(log => (
                <tr
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className="hover:bg-well cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3.5 font-mono text-xs">
                    <span className="font-bold text-accent-ink">{log.id}</span>
                    <span className="block text-[10px] text-ink-2 truncate max-w-[110px]">{log.sha.slice(0, 12)}...</span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-accent-ink whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-ink text-xs">{log.user}</p>
                    <p className="text-[10px] text-ink-2">{log.role}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-well text-accent-ink border border-line">
                      {log.category}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-ink text-xs">
                    {log.action}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                    {log.resource}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                    {log.ip}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      log.status === 'Success'
                        ? 'bg-ok-soft text-ok-ink border border-ok/35'
                        : 'bg-crit-soft text-crit-ink border border-crit/35'
                    }`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      className="p-1.5 rounded-lg border border-line text-accent-ink hover:text-accent-ink hover:bg-well transition-all"
                      onClick={e => { e.stopPropagation(); setSelectedLog(log); }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Detail Inspector Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in" onClick={() => setSelectedLog(null)}>
          <div className="w-full max-w-xl bg-surface rounded-2xl border border-line shadow-2xl overflow-hidden animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-line bg-well">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-well text-accent-ink">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-ink">
                    Audit Event · {selectedLog.id}
                  </h3>
                  <p className="font-mono text-xs text-ink-2">{selectedLog.timestamp}</p>
                </div>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-ink-2 hover:text-ink p-1.5 rounded-lg hover:bg-well transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-line bg-well p-3.5">
                  <span className="text-ink-2 block text-[10px] uppercase font-bold tracking-wider mb-1">Initiator & Role</span>
                  <p className="font-bold text-ink text-sm">{selectedLog.user}</p>
                  <p className="text-accent-ink mt-0.5">{selectedLog.role}</p>
                </div>
                <div className="rounded-xl border border-line bg-well p-3.5">
                  <span className="text-ink-2 block text-[10px] uppercase font-bold tracking-wider mb-1">Target Resource</span>
                  <p className="font-mono font-bold text-accent-ink text-sm">{selectedLog.resource}</p>
                  <p className="text-accent-ink mt-0.5">Category: {selectedLog.category}</p>
                </div>
              </div>

              <div className="rounded-xl border border-line bg-well p-3.5 text-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-ink">Action Telemetry</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    selectedLog.status === 'Success'
                      ? 'bg-ok-soft text-ok-ink border border-ok/35'
                      : 'bg-crit-soft text-crit-ink border border-crit/35'
                  }`}>
                    {selectedLog.status}
                  </span>
                </div>
                <p className="text-accent-ink leading-relaxed">
                  {selectedLog.details || `${selectedLog.action} executed against ${selectedLog.resource}. Verified by internal policy engine.`}
                </p>
              </div>

              <div className="rounded-xl border border-line bg-well p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-semibold text-accent-ink flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-accent-ink" /> SHA-256 Cryptographic Hash
                  </span>
                  <button
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-surface border border-line text-accent-ink hover:bg-well transition-colors"
                    onClick={() => copyToClipboard(selectedLog.sha, 'SHA-256 Hash')}
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <p className="font-mono text-[11px] text-accent-ink break-all select-all leading-relaxed bg-white/70 p-2 rounded-lg border border-line">
                  {selectedLog.sha}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
                <div className="flex items-center gap-1.5 text-ok-ink font-medium">
                  <CheckCircle className="w-4 h-4 text-ok-ink" />
                  <span>Valid Signature: K-DuraCare Root Authority</span>
                </div>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-accent text-on-accent hover:bg-accent transition-all"
                >
                  Close Inspector
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
