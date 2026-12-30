import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HOUSEKEEPING_ZONES, LAUNDRY_INVENTORY, SECURITY_POSTS } from '../../data/clinicalData';
import {
  Sparkles, Shield, Camera, AlertTriangle, UserCheck, DollarSign,
  Building2, Users, FileText, CheckCircle2, XCircle, Clock, Calendar,
  ArrowUpRight, Check, X, ShieldAlert, Video, Eye, RefreshCw, Cpu
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { faceAttendanceApi } from '../../services/faceAttendanceApi';

function FrsDeviceOverviewWidget() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let active = true;
    faceAttendanceApi
      .getFrsDevicesDashboard()
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch(() => {
        // handled silently on dashboard widget
      });
    return () => {
      active = false;
    };
  }, []);

  const kpis = summary?.kpis || {
    onlineDevices: 2,
    totalDevices: 3,
    punchesSyncedToday: 0,
    checkedInToday: 0,
    checkedOutToday: 0,
  };

  return (
    <div className="glass-card p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-ok-ink bg-ok-soft border border-ok/35 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" /> Integrated External FRS Device Feed
          </span>
          <h2 className="text-base font-bold text-white mt-1.5">
            Hospital FRS Biometric Device Attendance Sync
          </h2>
          <p className="text-xs text-ink-3">
            Live attendance punches pushed from reception &amp; entrance FRS hardware terminals
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/attendance/frs-device')}
          className="px-4 py-2 rounded-lg bg-accent hover:bg-accent text-on-accent text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto"
        >
          Open FRS Device Attendance Hub <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white/5 rounded-xl p-3 border border-white/5">
          <p className="text-xs text-ink-3">FRS Hardware Online</p>
          <p className="text-lg font-bold text-white mt-0.5">
            {kpis.onlineDevices} / {kpis.totalDevices}
          </p>
        </div>
        <div className="bg-white/5 rounded-xl p-3 border border-white/5">
          <p className="text-xs text-ink-3">Device Punches Today</p>
          <p className="text-lg font-bold text-info-ink mt-0.5">{kpis.punchesSyncedToday}</p>
        </div>
        <div className="bg-white/5 rounded-xl p-3 border border-white/5">
          <p className="text-xs text-ink-3">Employees Checked In</p>
          <p className="text-lg font-bold text-ok-ink mt-0.5">{kpis.checkedInToday}</p>
        </div>
        <div className="bg-white/5 rounded-xl p-3 border border-white/5">
          <p className="text-xs text-ink-3">Completed Shifts</p>
          <p className="text-lg font-bold text-warn-ink mt-0.5">{kpis.checkedOutToday}</p>
        </div>
      </div>
    </div>
  );
}

// 1. HOUSEKEEPING SUPERVISOR DASHBOARD
export function HousekeepingSupervisorDashboard() {
  const { user } = useAuth();
  const [zones, setZones] = useState(HOUSEKEEPING_ZONES);

  const handleInspectZone = (zoneName) => {
    toast.success(`Sanitation audit for "${zoneName}" certified 100% sterile!`);
    setZones(prev => prev.map(z => z.zone === zoneName ? { ...z, status: 'Clean & Certified', rating: '100% Sterile' } : z));
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-ok-ink bg-ok-soft border border-ok/35 px-2.5 py-0.5 rounded-full">
          Sanitation & Facility Hygiene Command
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Housekeeping Operations
        </h1>
        <p className="text-sm text-slate-300">
          Supervisor: <span className="text-ok-ink font-semibold">{user?.name || 'Mr. Suresh Yadav'}</span> • NABH Infection Control Standard
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Total Sanitation Staff</p>
            <p className="text-xl font-bold text-white mt-0.5">54 Staff</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Present On Shift</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">48 Present</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Absent / On Leave</p>
            <p className="text-xl font-bold text-warn-ink mt-0.5">4 Absent, 2 Leave</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Average Audit Score</p>
            <p className="text-xl font-bold text-info-ink mt-0.5">96.8% Clean</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Ward & Zone Sanitation Deployments</h2>
        <div className="space-y-3">
          {zones.map(z => (
            <div key={z.zone} className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">{z.zone}</h3>
                <p className="text-xs text-slate-300">Rostered Staff: <span className="font-semibold text-ok-ink">{z.staff}</span></p>
                <p className="text-[11px] text-ink-3 mt-0.5">Protocol: {z.frequency} • Last Cleaned: {z.lastCleaned} (Next: {z.nextDue})</p>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                <span className="text-xs font-mono font-bold text-ok-ink">{z.rating}</span>
                <button
                  onClick={() => handleInspectZone(z.zone)}
                  className="px-3 py-1.5 rounded-lg bg-ok-soft hover:bg-ok-soft text-ok-ink border border-ok/35 text-xs font-semibold"
                >
                  Verify Audit
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 2. DHOBI / LAUNDRY DASHBOARD
export function DhobiDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-info-ink bg-info-soft border border-info/35 px-2.5 py-0.5 rounded-full">
          Hospital Linen & Sterile Laundry
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Laundry & Linen Operations
        </h1>
        <p className="text-sm text-slate-300">
          Laundry Master: <span className="text-info-ink font-semibold">{user?.name || 'Mr. Balaiah'}</span> • Basement Laundry Complex
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Total Linen Received</p>
            <p className="text-xl font-bold text-white mt-0.5">150 Pieces</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Washed & Disinfected</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">130 Clean</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">In Press / Drying</p>
            <p className="text-xl font-bold text-warn-ink mt-0.5">20 In Process</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">OT Sterile Packs</p>
            <p className="text-xl font-bold text-plum-ink mt-0.5">18 Dispatched</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Daily Hospital Linen Batch Ledger</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/5 text-slate-300 font-semibold border-b border-white/10">
              <tr>
                <th className="p-3">Linen Item Category</th>
                <th className="p-3">Received Today</th>
                <th className="p-3">Processed</th>
                <th className="p-3">Pending Wash</th>
                <th className="p-3">Cycle Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {LAUNDRY_INVENTORY.map((item, idx) => (
                <tr key={idx} className="hover:bg-white/5">
                  <td className="p-3 font-semibold text-white">{item.item}</td>
                  <td className="p-3 font-mono">{item.received}</td>
                  <td className="p-3 font-mono text-ok-ink">{item.processed}</td>
                  <td className="p-3 font-mono text-warn-ink">{item.pending}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-info-soft text-info-ink">
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 3. SECURITY SUPERVISOR DASHBOARD
export function SecuritySupervisorDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-accent-ink bg-accent-soft border border-accent/35 px-2.5 py-0.5 rounded-full">
          CCTV Command & Guard Operations
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Security Operations Command
        </h1>
        <p className="text-sm text-slate-300">
          Chief Security Officer: <span className="text-accent-ink font-semibold">{user?.name || 'Mr. Nagaraju'}</span> • 24/7 Hospital Surveillance
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Cameras Online</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">24 Online</p>
            <p className="text-[10px] text-crit-ink">1 Offline (CAM-OT-01)</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Active AI Alerts</p>
            <p className="text-xl font-bold text-warn-ink mt-0.5">3 Alerts</p>
            <p className="text-[10px] text-ink-3">Corridor Loitering</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Restricted Events</p>
            <p className="text-xl font-bold text-crit-ink mt-0.5">2 Events</p>
            <p className="text-[10px] text-crit-ink">ICU Entry After Hours</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Security Guards</p>
            <p className="text-xl font-bold text-info-ink mt-0.5">11 / 12 Present</p>
            <p className="text-[10px] text-ok-ink">100% Post Coverage</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Live Guard Post Allocations</h2>
        <div className="space-y-3">
          {SECURITY_POSTS.map((sp, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">{sp.post}</h3>
                <p className="text-xs text-slate-300">Guard: <span className="font-semibold text-accent-ink">{sp.guard}</span> • Shift: {sp.shift}</p>
                {sp.visitorsLogged !== undefined && (
                  <p className="text-[11px] text-ink-3 mt-0.5">Visitors Logged: {sp.visitorsLogged} | Vehicle Checks: {sp.vehicleChecks}</p>
                )}
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-accent-soft text-accent-ink border border-accent/35 self-start sm:self-auto">
                {sp.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 4. SECURITY GUARD DASHBOARD (Main Gate)
export function SecurityGuardDashboard() {
  const { user } = useAuth();
  const [visitorName, setVisitorName] = useState('');
  const [visitorCount, setVisitorCount] = useState(84);

  const handleLogVisitor = (e) => {
    e.preventDefault();
    setVisitorCount(c => c + 1);
    toast.success(`Visitor "${visitorName}" gate pass issued!`);
    setVisitorName('');
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-accent-ink bg-accent-soft border border-accent/35 px-2.5 py-0.5 rounded-full">
          Gate Duty & Patrol Post
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Main Gate Security Post
        </h1>
        <p className="text-sm text-slate-300">
          Guard: <span className="text-accent-ink font-semibold">{user?.name || 'Mr. Siva Kumar'}</span> • Shift C (07:00 PM – 08:00 AM)
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Post Status</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">ON DUTY</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Visitors Logged</p>
            <p className="text-xl font-bold text-white mt-0.5">{visitorCount} Entries</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Vehicle Checks</p>
            <p className="text-xl font-bold text-accent-ink mt-0.5">32 Vehicles</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Patrol Checkpoints</p>
            <p className="text-xl font-bold text-info-ink mt-0.5">18 / 24 Done</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Log Visitor Entry</h2>
        <form onSubmit={handleLogVisitor} className="flex gap-2">
          <input
            type="text"
            value={visitorName}
            onChange={e => setVisitorName(e.target.value)}
            placeholder="Visitor Name & Patient Attending..."
            className="flex-1 p-2.5 rounded-xl bg-white/10 border border-white/10 text-white text-xs"
            required
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-accent text-ink font-bold text-xs">
            Issue Gate Pass
          </button>
        </form>
      </div>
    </div>
  );
}

// 5. ATTENDANCE OFFICER DASHBOARD
export function AttendanceOfficerDashboard() {
  const { user } = useAuth();
  const [corrections, setCorrections] = useState([
    { id: 'COR-001', name: 'Priya Sharma', dept: 'Reception', type: 'Punch Missing', reason: 'Biometric terminal 2 offline', status: 'Pending' },
    { id: 'COR-002', name: 'Kavitha Nair', dept: 'OT', type: 'Late Regularization', reason: 'Emergency Cesarean section call', status: 'Pending' },
    { id: 'COR-003', name: 'Kumar Swamy', dept: 'ICU', type: 'Shift Correction', reason: 'Substituted for nurse on sick leave', status: 'Pending' }
  ]);

  const handleApprove = (id) => {
    toast.success(`Correction request ${id} APPROVED and updated in Bio-Terminal DB!`);
    setCorrections(prev => prev.filter(c => c.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-info-ink bg-info-soft border border-info/35 px-2.5 py-0.5 rounded-full">
          Biometric Muster & Regularization Operations
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Attendance Operations Center
        </h1>
        <p className="text-sm text-slate-300">
          Attendance Officer: <span className="text-info-ink font-semibold">{user?.name || 'Mrs. Sarala Devi'}</span> • 3 Biometric Gateways Active
        </p>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Present Today</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">278 Present</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Absent</p>
            <p className="text-xl font-bold text-crit-ink mt-0.5">12 Absent</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Late Punches</p>
            <p className="text-xl font-bold text-warn-ink mt-0.5">18 Late</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Missing Punches</p>
            <p className="text-xl font-bold text-plum-ink mt-0.5">7 Missing</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Pending Regularization</p>
            <p className="text-xl font-bold text-info-ink mt-0.5">{corrections.length} Requests</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Pending Attendance Regularization Requests</h2>
        {corrections.length > 0 ? (
          <div className="space-y-3">
            {corrections.map(c => (
              <div key={c.id} className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-mono font-bold text-info-ink">{c.id}</span>
                  <h3 className="text-sm font-bold text-white">{c.name} ({c.dept})</h3>
                  <p className="text-xs text-warn-ink">{c.type}</p>
                  <p className="text-xs text-ink-3 mt-0.5">Reason: {c.reason}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(c.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-ok hover:bg-ok text-ink font-bold text-xs"
                  >
                    Approve Punch
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ok-ink">All attendance corrections for today have been reviewed and approved!</p>
        )}
      </div>
    </div>
  );
}

// 6. PAYROLL OFFICER DASHBOARD
export function PayrollOfficerDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-plum-ink bg-plum-soft border border-plum/35 px-2.5 py-0.5 rounded-full">
          Compensation & Disbursal Command
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Payroll & Financial Disbursement
        </h1>
        <p className="text-sm text-slate-300">
          Payroll Officer: <span className="text-plum-ink font-semibold">{user?.name || 'Mr. Rajesh Varma'}</span> • September 2026 Batch
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Employees in Cycle</p>
            <p className="text-xl font-bold text-white mt-0.5">326 Staff</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Reviewed</p>
            <p className="text-xl font-bold text-info-ink mt-0.5">300 Reviewed</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Approved by Management</p>
            <p className="text-xl font-bold text-warn-ink mt-0.5">280 Approved</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Finalized & Disbursed</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">260 Finalized</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Monthly Disbursal Breakdown (INR)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-white/5 border border-white/5">
            <p className="text-xs text-ink-3">Gross Salary</p>
            <p className="text-xl font-bold text-white mt-1">₹78,40,000</p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/5">
            <p className="text-xs text-ink-3">Approved Overtime</p>
            <p className="text-xl font-bold text-ok-ink mt-1">₹12,84,000</p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/5">
            <p className="text-xs text-ink-3">LOP & Deductions</p>
            <p className="text-xl font-bold text-crit-ink mt-1">-₹8,20,000</p>
          </div>
        </div>
      </div>

      <FrsDeviceOverviewWidget />
    </div>
  );
}

// 7. HOSPITAL MANAGEMENT DASHBOARD
export function ManagementDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-info-ink bg-info-soft border border-info/35 px-2.5 py-0.5 rounded-full">
          Executive Hospital Command
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          Hospital Executive Overview
        </h1>
        <p className="text-sm text-slate-300">
          Managing Director: <span className="text-info-ink font-semibold">{user?.name || 'Sri P. Venkateswara Rao'}</span> • 120 Beds • NABH Accredited
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Total Workforce</p>
            <p className="text-2xl font-bold text-white mt-0.5">326</p>
            <p className="text-[11px] text-ok-ink mt-0.5">278 Present (85%)</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Current Inpatients</p>
            <p className="text-2xl font-bold text-info-ink mt-0.5">142</p>
            <p className="text-[11px] text-ink-3 mt-0.5">88% Bed Occupancy</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Doctors Available</p>
            <p className="text-2xl font-bold text-ok-ink mt-0.5">18</p>
            <p className="text-[11px] text-ink-3 mt-0.5">All Specialties Staffed</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Staffing & Ops Alerts</p>
            <p className="text-2xl font-bold text-warn-ink mt-0.5">4 Alerts</p>
            <p className="text-[11px] text-warn-ink mt-0.5">Actionable insights</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Departmental Operations Summary Cards</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-white/5 border border-white/5">
            <h3 className="text-sm font-bold text-info-ink">Intensive Care Unit (ICU)</h3>
            <p className="text-xs text-slate-300 mt-1">Staff: 42 | Present: 36 (86% coverage)</p>
            <p className="text-xs text-ok-ink mt-1">Inpatients: 18 Beds Active</p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/5">
            <h3 className="text-sm font-bold text-plum-ink">Outpatient (OPD)</h3>
            <p className="text-xs text-slate-300 mt-1">Staff: 38 | Present: 31 (82% coverage)</p>
            <p className="text-xs text-ok-ink mt-1">Footfall: 74 Consultations</p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/5">
            <h3 className="text-sm font-bold text-info-ink">Diagnostic Laboratory</h3>
            <p className="text-xs text-slate-300 mt-1">Staff: 16 | Present: 15 (94% coverage)</p>
            <p className="text-xs text-info-ink mt-1">Workload: 28 Samples Accessioned</p>
          </div>
        </div>
      </div>

      <FrsDeviceOverviewWidget />
    </div>
  );
}

// 8. DEPARTMENT HEAD / HOD DASHBOARD
export function HodDashboard() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div className="glass-card p-6" style={{ background: 'transparent' }}>
        <span className="text-xs font-bold uppercase tracking-wider text-plum-ink bg-plum-soft border border-plum/35 px-2.5 py-0.5 rounded-full">
          Department Head Operations
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
          {user?.dept || 'Critical Care Medicine'} — HOD Command
        </h1>
        <p className="text-sm text-slate-300">
          HOD: <span className="text-plum-ink font-semibold">{user?.name || 'Dr. Ramesh Babu'}</span> • Departmental Scope
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Department Staff</p>
            <p className="text-xl font-bold text-white mt-0.5">42 Staff</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Present On Duty</p>
            <p className="text-xl font-bold text-ok-ink mt-0.5">36 Present</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">On Leave / Absent</p>
            <p className="text-xl font-bold text-warn-ink mt-0.5">4 Leave, 2 Absent</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-xs text-ink-3">Shift Coverage</p>
            <p className="text-xl font-bold text-info-ink mt-0.5">86% Optimal</p>
          </div>
        </div>
      </div>
    </div>
  );
}
