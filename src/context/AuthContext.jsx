import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/session';
import { resync, startSync, stopSync } from '../services/liveSync';
import { createStore } from '../utils/store';
import { ROLES, ROLE_PERMISSIONS, ROLE_DESCRIPTIONS, permissionsFor, roleCan, setRoleChanges } from '../config/access';
import { DEMO_USERS } from '../data/demoUsers';

// Re-exported so existing imports keep working.
export { ROLES, ROLE_PERMISSIONS, ROLE_DESCRIPTIONS, DEMO_USERS };

/** Set VITE_DEMO_MODE=false to remove one-click personas from a build. */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false';

const AuthContext = createContext(null);
/** What administrators changed about each role, kept on the server and enforced there too. */
export const roleAccess = createStore('kd_role_access', {}, { shared: true });
const SESSION_KEY = 'kduracare_user';

// The server decides who is signed in. This id only lets the app draw its first
// frame before the server answers; the answer then replaces it.
function readSession() {
  try {
    const stored = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return DEMO_USERS.find((u) => u.id === stored?.id) || null;
  } catch {
    return null;
  }
}

function writeSession(account) {
  try {
    if (account) localStorage.setItem(SESSION_KEY, JSON.stringify({ id: account.id }));
    else localStorage.removeItem(SESSION_KEY);
  } catch (e) {
    console.warn('Could not save the session', e);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);
  setRoleChanges(roleAccess.use());

  const enter = (account) => {
    writeSession(account);
    setUser(DEMO_USERS.find((u) => u.id === account?.id) || null);
  };

  useEffect(() => {
    let live = true;
    // If the server is down, a demo build keeps working on this browser's own data.
    api('/auth/me').then((me) => { if (live) enter(me.user); }).catch(() => { if (live && !DEMO_MODE) enter(null); });
    const ended = () => enter(null);
    window.addEventListener('kduracare:session_ended', ended);
    return () => { live = false; window.removeEventListener('kduracare:session_ended', ended); };
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return undefined;
    startSync();
    return () => stopSync();
  }, [userId]);

  // When this account gains or loses access, its records are fetched again to match.
  const access = user ? permissionsFor(user.role).join() : '';
  const seen = useRef({ userId, access });
  useEffect(() => {
    const before = seen.current;
    seen.current = { userId, access };
    if (userId && before.userId === userId && before.access !== access) resync();
  }, [userId, access]);

  /** Resolves to { success } or { success: false, message }. */
  const login = async (identifier, password) => {
    try {
      const { user: account } = await api('/auth/login', { method: 'POST', body: { identifier, password } });
      enter(account);
      return { success: true, user: account };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  // Persona sign-in skips the password, so it only exists in demo builds.
  const loginAsDemo = async (userObj) => {
    const account = DEMO_MODE && DEMO_USERS.find((u) => u.id === userObj?.id);
    if (!account) return null;
    try {
      await api('/auth/login', { method: 'POST', body: { demoId: account.id } });
    } catch (err) {
      if (!err.offline) return null;
    }
    enter(account);
    return account;
  };

  const switchRole = (roleOrUsername) => loginAsDemo(DEMO_USERS.find((u) => u.role === roleOrUsername || u.username === roleOrUsername));

  const logout = () => {
    api('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    enter(null);
  };

  const hasPermission = (permission) => Boolean(user) && roleCan(user.role, permission);

  const getAccessibleModules = () => (user ? permissionsFor(user.role) : []);

  // Granular Action Permission Helpers
  const canAddEmployee = () => hasPermission('add_employee');
  const canEditEmployee = () => hasPermission('edit_employee');
  const canManageDepartments = () => hasPermission('manage_departments');
  const canManageRoles = () => hasPermission('manage_roles');
  const canApproveLeave = () => hasPermission('leave_approvals');
  const canProcessPayroll = () => hasPermission('process_payroll');
  const canManageShifts = () => hasPermission('manage_shifts');
  const canCorrectAttendance = () => hasPermission('attendance_corrections');
  const canAccessCCTV = () => hasPermission('monitor');
  const canAccessAuditLogs = () => hasPermission('audit');
  const canAccessSettings = () => hasPermission('settings');
  const canViewTeamAttendance = () => hasPermission('attendance_team');
  const canResolveAlerts = () => hasPermission('resolve_alerts');
  const canManageCameras = () => hasPermission('manage_cameras');
  const canViewPayroll = () => hasPermission('payroll');

  // Role Scope & Data Guard Helpers
  const canAccessPatient = (patient) => {
    if (!user || !patient) return false;
    if (user.role === ROLES.SUPER_ADMIN) return true;
    if (user.role === ROLES.DOCTOR) {
      return patient.assignedDoctorId === user.empId;
    }
    if (user.role === ROLES.ICU_STAFF) return patient.ward === 'ICU';
    if (user.role === ROLES.NURSE) return patient.ward === user.assignedWard;
    return false;
  };

  const canAccessClinicalDetails = () => hasPermission('clinical') || user?.role === ROLES.HOD;

  return (
    <AuthContext.Provider value={{
      user,
      login,
      loginAsDemo,
      switchRole,
      logout,
      hasPermission,
      getAccessibleModules,
      canAddEmployee,
      canEditEmployee,
      canManageDepartments,
      canManageRoles,
      canApproveLeave,
      canProcessPayroll,
      canManageShifts,
      canCorrectAttendance,
      canAccessCCTV,
      canAccessAuditLogs,
      canAccessSettings,
      canViewTeamAttendance,
      canResolveAlerts,
      canManageCameras,
      canViewPayroll,
      canAccessPatient,
      canAccessClinicalDetails,
      ROLES,
      ROLE_PERMISSIONS,
      ROLE_DESCRIPTIONS,
      DEMO_USERS,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
