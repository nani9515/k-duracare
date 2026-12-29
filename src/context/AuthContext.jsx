import { createContext, useContext, useState } from 'react';
import { ROLES, ROLE_PERMISSIONS, ROLE_DESCRIPTIONS, permissionsFor, roleCan } from '../config/access';
import { DEMO_USERS } from '../data/demoUsers';

// Re-exported so existing imports keep working.
export { ROLES, ROLE_PERMISSIONS, ROLE_DESCRIPTIONS, DEMO_USERS };

/** Set VITE_DEMO_MODE=false to remove one-click personas from a build. */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false';

const AuthContext = createContext(null);
const SESSION_KEY = 'kduracare_user';

// Only the account id is stored. The role is always looked up again, so
// editing local storage cannot raise anyone's access.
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

  const signIn = (account) => {
    writeSession(account);
    setUser(account);
    return { success: true, user: account };
  };

  const login = (identifier, password) => {
    const id = (identifier || '').trim().toLowerCase();
    if (!id || !password) return null;
    const account = DEMO_USERS.find((u) => u.username === id || u.email === id);
    if (!account) return null;
    if (password !== account.password && password !== account.passwordAlt) return null;
    return signIn(account);
  };

  // Persona sign-in skips the password, so it only exists in demo builds.
  const loginAsDemo = (userObj) => {
    if (!DEMO_MODE || !userObj) return null;
    const account = DEMO_USERS.find((u) => u.id === userObj.id);
    return account ? signIn(account) : null;
  };

  const switchRole = (roleOrUsername) => {
    const account = DEMO_USERS.find((u) => u.role === roleOrUsername || u.username === roleOrUsername);
    return account && loginAsDemo(account) ? account : null;
  };

  const logout = () => {
    writeSession(null);
    setUser(null);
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
