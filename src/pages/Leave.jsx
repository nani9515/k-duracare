import { useState, useMemo, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Calendar, Clock, Check, X, Sparkles, AlertTriangle, User,
  Plus, ChevronLeft, ChevronRight, FileText, BarChart3, Filter
} from "lucide-react";
import { toast } from "react-hot-toast";
import { leaveRequests, leaveBalances as initialBalances, leaveCalendarData } from "../data/leaves";
import { employees } from "../data/employees";
import { useAuth } from "../context/AuthContext";
import PageBreadcrumb from "../components/common/PageBreadcrumb";
import Badge from "../components/ui/badge/Badge";
import Button from "../components/ui/button/Button";

const LEAVE_TYPES = [
  "Casual Leave", "Sick Leave", "Earned Leave", "Maternity Leave",
  "Paternity Leave", "Emergency Leave", "Compensatory Leave", "Holiday Request"
];

const LEAVE_COLORS = {
  "Casual Leave":       "soft-teal",
  "Sick Leave":         "error",
  "Earned Leave":       "success",
  "Maternity Leave":    "purple",
  "Paternity Leave":    "info",
  "Emergency Leave":    "warning",
  "Compensatory Leave": "warning",
  "Holiday Request":    "info",
};

const AI_IMPACTS = {
  "KD-EMP-0001": { level: "High",   msg: "Only 2 senior doctors scheduled. Replacement required.",          color: "error" },
  "KD-EMP-0002": { level: "Medium", msg: "Night shift coverage may drop below 80%. Roster adjustment advised.", color: "warning" },
  "KD-EMP-0005": { level: "Low",    msg: "Sufficient backup available. Auto-suggest: Schedule shift swap.",  color: "success" },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS   = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ─── Apply Leave Modal ────────────────────────────────────────────────────────
function ApplyLeaveModal({ onClose, onSubmit, currentUser }) {
  const [form, setForm] = useState({
    empId: currentUser?.empId || currentUser?.id || "",
    type: "Casual Leave",
    from: "",
    to: "",
    reason: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (currentUser && !form.empId) {
      setForm(p => ({ ...p, empId: currentUser.empId || currentUser.id || "" }));
    }
  }, [currentUser]);

  const allSelectEmployees = useMemo(() => {
    const list = [...employees];
    if (currentUser) {
      const userEmpId = currentUser.empId || currentUser.id;
      const exists = list.some(e => (e.empId || e.id) === userEmpId);
      if (!exists) {
        list.unshift({
          id: currentUser.id,
          empId: userEmpId || 'KD-EMP-SELF',
          name: currentUser.name,
          department: currentUser.dept || 'Department'
        });
      }
    }
    return list;
  }, [currentUser]);

  const days = form.from && form.to
    ? Math.max(1, Math.ceil((new Date(form.to) - new Date(form.from)) / 86400000) + 1)
    : 0;

  const impact = AI_IMPACTS[form.empId];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.empId || !form.from || !form.to || !form.reason.trim()) {
      toast.error("Please fill all required fields");
      return;
    }
    if (new Date(form.to) < new Date(form.from)) {
      toast.error("To date must be after From date");
      return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 600));
    onSubmit(form);
    toast.success("Leave application submitted successfully!");
    setLoading(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-theme-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-ink">Apply for Hospital Leave</h3>
            <p className="text-xs text-ink-2">Kanaka Durga Hospital • Staff Absence Workflow</p>
          </div>
          <button onClick={onClose} className="text-ink-3 hover:text-ink-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Applying Staff Member *</label>
            <select
              className="tail-input text-xs"
              value={form.empId}
              onChange={e => setForm(p => ({ ...p, empId: e.target.value }))}
            >
              <option value="">Select Employee</option>
              {allSelectEmployees.slice(0, 50).map(emp => (
                <option key={emp.empId || emp.id} value={emp.empId || emp.id}>
                  {emp.name} ({emp.empId || emp.id}) • {emp.department}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Leave Category *</label>
            <select
              className="tail-input text-xs"
              value={form.type}
              onChange={e => setForm(p => ({ ...p, type: e.target.value }))}
            >
              {LEAVE_TYPES.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">From Date *</label>
              <input
                type="date"
                className="tail-input text-xs"
                value={form.from}
                onChange={e => setForm(p => ({ ...p, from: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">To Date *</label>
              <input
                type="date"
                className="tail-input text-xs"
                value={form.to}
                onChange={e => setForm(p => ({ ...p, to: e.target.value }))}
                required
              />
            </div>
          </div>

          {days > 0 && (
            <div className="flex items-center justify-between rounded-xl bg-well border border-line px-4 py-2 text-xs font-semibold text-accent-ink">
              <span>Calculated Absence Duration:</span>
              <span className="font-mono text-sm">{days} Day(s)</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Reason for Leave *</label>
            <textarea
              className="tail-input text-xs"
              rows={3}
              placeholder="Provide reason for planned absence or medical leave..."
              value={form.reason}
              onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
              required
            />
          </div>

          {impact && (
            <div className="flex items-start gap-2 rounded-xl border border-warn/35 bg-warn-soft p-3 text-xs">
              <Sparkles className="w-4 h-4 text-warn-ink flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-warn-ink">AI Staffing Impact: </span>
                <span className="text-ink-2">{impact.msg}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
            <Button variant="outline" size="sm" onClick={onClose} type="button">
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={loading}>
              {loading ? "Submitting..." : "Submit Leave Application"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Hospital Calendar ────────────────────────────────────────────────────────
function HospitalCalendar({ requests }) {
  const today = new Date();
  const [viewYear, setViewYear]   = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay    = new Date(viewYear, viewMonth, 1).getDay();

  const leaveMap = useMemo(() => {
    const map = {};
    requests.forEach(r => {
      const from = new Date(r.from);
      const to   = new Date(r.to);
      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
        if (d.getMonth() === viewMonth && d.getFullYear() === viewYear) {
          const key = d.getDate();
          if (!map[key]) map[key] = [];
          map[key].push(r);
        }
      }
    });
    return map;
  }, [requests, viewMonth, viewYear]);

  const calData = leaveCalendarData || {};

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const todayDate = today.getDate();
  const isCurrentMonth = viewMonth === today.getMonth() && viewYear === today.getFullYear();

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-ink">
            {MONTHS[viewMonth]} {viewYear}
          </h3>
          <p className="text-xs text-ink-2 mt-0.5">Hospital Staff Leave & Holiday Schedule</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
              else setViewMonth(m => m - 1);
            }}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
              else setViewMonth(m => m + 1);
            }}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 mb-4 text-xs">
        <span className="flex items-center gap-1.5 text-accent-ink">
          <span className="w-2.5 h-2.5 rounded bg-accent" /> Today
        </span>
        <span className="flex items-center gap-1.5 text-accent-ink">
          <span className="w-2.5 h-2.5 rounded bg-ok" /> Present / Approved
        </span>
        <span className="flex items-center gap-1.5 text-accent-ink">
          <span className="w-2.5 h-2.5 rounded bg-warn" /> Staff on Leave
        </span>
        <span className="flex items-center gap-1.5 text-accent-ink">
          <span className="w-2.5 h-2.5 rounded bg-accent" /> Gazetted Holiday
        </span>
      </div>

      {/* Day of Week */}
      <div className="grid grid-cols-7 gap-2 mb-2">
        {DAYS.map(d => (
          <div key={d} className="text-center font-bold text-ink-2 text-xs py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-2">
        {cells.map((day, i) => {
          if (!day) return <div key={`e-${i}`} className="min-h-[70px]" />;
          const isToday = isCurrentMonth && day === todayDate;
          const leavesOnDay = leaveMap[day] || [];
          const isWeekend = new Date(viewYear, viewMonth, day).getDay() === 0;
          const calEntry = calData[`${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`];
          const isHoliday = calEntry?.holiday;

          return (
            <div
              key={day}
              className={`min-h-[70px] rounded-xl border p-2 text-xs transition-all ${
                isToday
                  ? "border-accent bg-well shadow-theme-xs"
                  : isHoliday
                  ? "border-accent bg-plum-soft"
                  : isWeekend
                  ? "border-line bg-well"
                  : "border-line bg-surface"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`font-mono text-xs font-bold ${isToday ? "text-accent-ink" : "text-ink"}`}>
                  {day}
                </span>
                {isHoliday && (
                  <span className="text-[10px] font-bold text-accent-ink truncate">
                    Holiday
                  </span>
                )}
              </div>

              {leavesOnDay.slice(0, 2).map((lr, li) => (
                <div
                  key={li}
                  className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-well text-accent-ink truncate mb-1"
                >
                  {lr.employeeName?.split(" ")[0]} ({lr.leaveType?.split(" ")[0]})
                </div>
              ))}
              {leavesOnDay.length > 2 && (
                <span className="text-[10px] font-medium text-ink-2">
                  +{leavesOnDay.length - 2} more
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── My Balance ───────────────────────────────────────────────────────────────
function MyBalance({ balances }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-theme-xs">
        <h3 className="text-base font-bold text-ink mb-4">My Leave Quota — FY 2026-27</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(balances || []).map(b => {
            const pct = Math.round((b.used / (b.allocated || 1)) * 100);
            return (
              <div key={b.type} className="rounded-xl border border-line bg-well p-4">
                <div className="flex items-center justify-between mb-2">
                  <Badge color={LEAVE_COLORS[b.type] || "soft-teal"} size="sm">
                    {b.code}
                  </Badge>
                  <span className="font-mono text-xs font-semibold text-ink-2">
                    {b.allocated}d total
                  </span>
                </div>
                <p className="text-xs font-medium text-ink mb-3">{b.type}</p>
                <div className="h-2 w-full rounded-full bg-well-2 overflow-hidden mb-3">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-crit-ink">Used: {b.used}</span>
                  <span className="font-bold text-ok-ink">Avail: {b.available}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Leave Request Card ───────────────────────────────────────────────────────
function LeaveCard({ req, onAction }) {
  const { canApproveLeave } = useAuth();
  const impact = AI_IMPACTS[req.employeeId];
  const statusColor = req.status === "Approved" ? "success" : req.status === "Rejected" ? "error" : "warning";

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-theme-xs transition-all hover:border-accent">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-on-accent font-bold text-xs flex-shrink-0">
              {(req.employeeName || req.name || "?").charAt(0)}
            </div>
            <div>
              <p className="text-sm font-bold text-ink">{req.employeeName || req.name}</p>
              <p className="text-xs text-ink-2 font-mono">
                {req.department} • {req.employeeId}
              </p>
            </div>
            <Badge color={LEAVE_COLORS[req.leaveType || req.type] || "soft-teal"} size="sm">
              {req.leaveType || req.type}
            </Badge>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-line bg-well p-3 text-xs">
            <div>
              <span className="text-ink-2 text-[10px] uppercase font-semibold">From</span>
              <p className="font-mono font-medium text-ink">{req.from}</p>
            </div>
            <div>
              <span className="text-ink-2 text-[10px] uppercase font-semibold">To</span>
              <p className="font-mono font-medium text-ink">{req.to}</p>
            </div>
            <div>
              <span className="text-ink-2 text-[10px] uppercase font-semibold">Duration</span>
              <p className="font-mono font-bold text-accent-ink">{req.days} day(s)</p>
            </div>
          </div>

          <p className="text-xs text-accent-ink">
            <strong className="text-ink">Reason: </strong>
            {req.reason || "Not specified"}
          </p>

          {impact && (
            <div className="flex items-start gap-2 rounded-xl border border-warn/35 bg-warn-soft p-3 text-xs">
              <Sparkles className="w-4 h-4 text-warn-ink flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-warn-ink">AI Staffing Risk: </span>
                <span className="text-ink-2">{impact.msg}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2.5 flex-shrink-0">
          <Badge color={statusColor} size="md">
            {req.status}
          </Badge>
          {req.status === "Pending" && canApproveLeave() && (
            <div className="flex items-center gap-2 mt-1">
              <Button
                variant="success"
                size="sm"
                startIcon={<Check className="w-4 h-4" />}
                onClick={() => onAction(req.id, "approve")}
              >
                Approve
              </Button>
              <Button
                variant="danger"
                size="sm"
                startIcon={<X className="w-4 h-4" />}
                onClick={() => onAction(req.id, "reject")}
              >
                Reject
              </Button>
            </div>
          )}
          {req.approvedBy && (
            <p className="text-[10px] text-ink-2 font-mono">Audited by: {req.approvedBy}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main Leave Component ─────────────────────────────────────────────────────
export default function Leave() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [requests, setRequests]         = useState(leaveRequests);
  const [balances, setBalances]         = useState(initialBalances);
  const [showApply, setShowApply]       = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");

  // Synchronize active tab with URL subroute
  const activeTab = useMemo(() => {
    const path = location.pathname;
    if (path.includes('/leave/balance')) return 'balance';
    if (path.includes('/leave/calendar')) return 'calendar';
    if (path.includes('/leave/pending')) return 'pending';
    return 'requests';
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname.includes('/leave/apply')) {
      setShowApply(true);
    }
  }, [location.pathname]);

  const handleTabChange = (tabId) => {
    if (tabId === 'requests') navigate('/leave/requests');
    else if (tabId === 'pending') navigate('/leave/requests');
    else if (tabId === 'calendar') navigate('/leave/calendar');
    else if (tabId === 'balance') navigate('/leave/balance');
  };

  const handleCloseModal = () => {
    setShowApply(false);
    if (location.pathname.includes('/leave/apply')) {
      navigate('/leave/requests');
    }
  };

  const pending  = requests.filter(r => r.status === "Pending");
  const filtered = requests.filter(r => statusFilter === "All" || r.status === statusFilter);

  const handleAction = (id, action) => {
    setRequests(prev => prev.map(r => r.id === id
      ? { ...r, status: action === "approve" ? "Approved" : "Rejected", approvedBy: user?.name || "Admin" }
      : r));
    toast.success(`Leave request ${action === "approve" ? "approved" : "rejected"}`);
  };

  const handleNewLeave = (form) => {
    const emp = employees.find(e => (e.empId || e.id) === form.empId) || (
      (user?.empId === form.empId || user?.id === form.empId) ? user : null
    );

    const fromDate = new Date(form.from);
    const toDate   = new Date(form.to);
    const calcDays = Math.max(1, Math.ceil((toDate - fromDate) / 86400000) + 1);

    const newReq = {
      id: `LR-${Date.now()}`,
      employeeId: form.empId || user?.empId || "KD-EMP-0001",
      employeeName: emp?.name || user?.name || form.empId,
      department: emp?.department || user?.dept || "General",
      leaveType: form.type,
      type: form.type,
      from: form.from,
      to: form.to,
      days: calcDays,
      reason: form.reason,
      status: "Pending",
      appliedOn: new Date().toISOString().split("T")[0],
      approvedBy: null,
    };

    setRequests(prev => [newReq, ...prev]);

    // Dynamically deduct / update leave balance
    setBalances(prev => prev.map(b => {
      if (b.type === form.type || b.code === form.type) {
        return {
          ...b,
          pending: (b.pending || 0) + 1,
          available: Math.max(0, (b.available || 0) - calcDays)
        };
      }
      return b;
    }));
  };

  const TABS = [
    { id: "requests", label: `All Requests (${requests.length})`, icon: FileText },
    { id: "pending",  label: `Pending Action (${pending.length})`, icon: Clock },
    { id: "calendar", label: "Hospital Calendar",                 icon: Calendar },
    { id: "balance",  label: "My Leave Balance",                  icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageBreadcrumb
          pageTitle="Leave Requests & Entitlements"
          items={[
            { label: 'Workforce', path: '/employees' },
            { label: 'Leave' }
          ]}
        />
        <Button
          variant="primary"
          size="sm"
          startIcon={<Plus className="w-4 h-4" />}
          onClick={() => setShowApply(true)}
        >
          Apply for Leave
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Pending Approvals", value: pending.length, color: "text-warn-ink" },
          { label: "Approved Requests", value: requests.filter(r => r.status === "Approved").length, color: "text-ok-ink" },
          { label: "Staff on Floor Leave", value: 12, color: "text-accent-ink" },
          { label: "Rejected Requests", value: requests.filter(r => r.status === "Rejected").length, color: "text-crit-ink" },
        ].map(item => (
          <div key={item.label} className="rounded-2xl border border-line bg-surface p-4 text-center shadow-theme-xs">
            <p className={`text-2xl sm:text-3xl font-bold font-mono ${item.color}`}>{item.value}</p>
            <p className="mt-1 text-xs font-medium text-ink-2">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Tab bar & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
                activeTab === tab.id
                  ? "bg-accent text-on-accent shadow-theme-xs"
                  : "text-ink-2 hover:text-ink hover:bg-well"
              }`}
              onClick={() => handleTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === "requests" || activeTab === "pending") && (
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="tail-input text-xs w-auto border-line"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        )}
      </div>

      {/* Requests Lists */}
      {(activeTab === "requests" || activeTab === "pending") && (
        <div className="space-y-4">
          {(activeTab === "pending" ? pending : filtered).map(req => (
            <LeaveCard key={req.id} req={req} onAction={handleAction} />
          ))}
          {(activeTab === "pending" ? pending : filtered).length === 0 && (
            <div className="rounded-2xl border border-dashed border-line p-12 text-center bg-surface">
              <Calendar className="w-10 h-10 text-ink-2 mx-auto mb-3" />
              <p className="text-sm font-medium text-ink-2">No matching leave requests</p>
            </div>
          )}
        </div>
      )}

      {/* Calendar */}
      {activeTab === "calendar" && <HospitalCalendar requests={requests} />}

      {/* Balance */}
      {activeTab === "balance" && <MyBalance balances={balances} />}

      {/* Modal */}
      {showApply && (
        <ApplyLeaveModal
          onClose={handleCloseModal}
          onSubmit={handleNewLeave}
          currentUser={user}
        />
      )}
    </div>
  );
}
