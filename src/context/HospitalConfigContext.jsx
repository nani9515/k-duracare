import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  getHospitalConfig,
  saveHospitalConfig,
  updateConfigSection,
  resetHospitalConfigToDefaults,
  exportConfigJSON,
  importConfigJSON,
  getConfigAuditLogs,
  clearConfigAuditLogs,
} from '../services/configService';
import toast from 'react-hot-toast';

const HospitalConfigContext = createContext(null);

export function HospitalConfigProvider({ children }) {
  const [config, setConfig] = useState(getHospitalConfig);
  const [auditLogs, setAuditLogs] = useState(getConfigAuditLogs);

  // Sync state if another tab or component updates config
  useEffect(() => {
    const handleConfigEvent = (e) => {
      if (e.detail) {
        setConfig(e.detail);
        setAuditLogs(getConfigAuditLogs());
      }
    };
    window.addEventListener('kduracare:config_updated', handleConfigEvent);
    return () => window.removeEventListener('kduracare:config_updated', handleConfigEvent);
  }, []);

  // Dynamically apply document title & CSS branding root variables
  useEffect(() => {
    if (config?.hospitalInfo?.name) {
      document.title = `${config.hospitalInfo.name} | K-DuraCare Enterprise`;
    }

    if (config?.brandingTheme) {
      const root = document.documentElement;
      root.style.setProperty('--color-brand-primary', config.brandingTheme.primaryColor || '#14313A');
      root.style.setProperty('--color-brand-soft', config.brandingTheme.softTeal || '#F5FAFA');
      root.style.setProperty('--color-brand-secondary', config.brandingTheme.secondaryTeal || '#1F2D3D');
      root.style.setProperty('--color-brand-accent', config.brandingTheme.accentColor || '#14313A');
    }
  }, [config]);

  const refreshAuditLogs = useCallback(() => {
    setAuditLogs(getConfigAuditLogs());
  }, []);

  // Update whole config
  const setWholeConfig = useCallback((newConfig, summary = 'Updated full hospital configuration') => {
    const saved = saveHospitalConfig(newConfig, 'Admin', summary);
    setConfig(saved);
    setAuditLogs(getConfigAuditLogs());
    return saved;
  }, []);

  // 1. Hospital Info
  const updateHospitalInfo = useCallback((hospitalInfo) => {
    const updated = updateConfigSection('hospitalInfo', hospitalInfo, 'Admin', 'Updated hospital general profile & branding');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Hospital information updated successfully');
  }, []);

  // 2. Departments
  const updateDepartments = useCallback((departments) => {
    const updated = updateConfigSection('departments', departments, 'Admin', 'Updated department roster');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
  }, []);

  const addDepartment = useCallback((newDept) => {
    const current = config.departments || [];
    const updated = [...current, newDept];
    updateDepartments(updated);
    toast.success(`Department "${newDept.name}" added`);
  }, [config.departments, updateDepartments]);

  const deleteDepartment = useCallback((deptId) => {
    const current = config.departments || [];
    const target = current.find((d) => d.id === deptId);
    const updated = current.filter((d) => d.id !== deptId);
    updateDepartments(updated);
    toast.success(`Department "${target?.name || deptId}" removed`);
  }, [config.departments, updateDepartments]);

  // 3. Employee Categories
  const updateCategories = useCallback((categories) => {
    const updated = updateConfigSection('employeeCategories', categories, 'Admin', 'Updated staff categories');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
  }, []);

  const addCategory = useCallback((newCat) => {
    const current = config.employeeCategories || [];
    const updated = [...current, newCat];
    updateCategories(updated);
    toast.success(`Category "${newCat.name}" created`);
  }, [config.employeeCategories, updateCategories]);

  const deleteCategory = useCallback((catId) => {
    const current = config.employeeCategories || [];
    const target = current.find((c) => c.id === catId);
    const updated = current.filter((c) => c.id !== catId);
    updateCategories(updated);
    toast.success(`Category "${target?.name || catId}" removed`);
  }, [config.employeeCategories, updateCategories]);

  // 4. Designations
  const updateDesignations = useCallback((designations) => {
    const updated = updateConfigSection('designations', designations, 'Admin', 'Updated job designations list');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
  }, []);

  // 5. Custom Fields
  const updateCustomFields = useCallback((fields) => {
    const updated = updateConfigSection('customFields', fields, 'Admin', 'Updated profile custom fields builder');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
  }, []);

  const addCustomField = useCallback((field) => {
    const current = config.customFields || [];
    const updated = [...current, field];
    updateCustomFields(updated);
    toast.success(`Custom field "${field.label}" created`);
  }, [config.customFields, updateCustomFields]);

  const deleteCustomField = useCallback((fieldId) => {
    const current = config.customFields || [];
    const target = current.find((f) => f.id === fieldId);
    const updated = current.filter((f) => f.id !== fieldId);
    updateCustomFields(updated);
    toast.success(`Field "${target?.label || fieldId}" removed`);
  }, [config.customFields, updateCustomFields]);

  // 6. Dashboard Config
  const updateDashboardConfig = useCallback((dashConfig) => {
    const updated = updateConfigSection('dashboardConfig', dashConfig, 'Admin', 'Updated dashboard widget layout');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Dashboard layout saved');
  }, []);

  // 7. Shifts
  const updateShifts = useCallback((shifts) => {
    const updated = updateConfigSection('shifts', shifts, 'Admin', 'Updated shift definitions');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Shift configurations updated');
  }, []);

  // 8. Attendance Policy
  const updateAttendancePolicy = useCallback((policy) => {
    const updated = updateConfigSection('attendancePolicy', policy, 'Admin', 'Updated biometric attendance policy');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Attendance policy rules saved');
  }, []);

  // 9. Leave Policies
  const updateLeavePolicies = useCallback((policies) => {
    const updated = updateConfigSection('leavePolicies', policies, 'Admin', 'Updated leave allowances');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Leave policies updated');
  }, []);

  // 10. Roles & Permissions
  const updateRolesPermissions = useCallback((rolesConfig) => {
    const updated = updateConfigSection('rolesPermissions', rolesConfig, 'Admin', 'Updated RBAC permissions');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Role permissions matrix saved');
  }, []);

  // 11. Workflows
  const updateWorkflows = useCallback((workflows) => {
    const updated = updateConfigSection('workflows', workflows, 'Admin', 'Updated approval workflows');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Approval workflows updated');
  }, []);

  // 12. Notification Rules
  const updateNotificationRules = useCallback((rules) => {
    const updated = updateConfigSection('notificationRules', rules, 'Admin', 'Updated alert trigger rules');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Notification settings saved');
  }, []);

  // 13. UI & Branding
  const updateBrandingTheme = useCallback((theme) => {
    const updated = updateConfigSection('brandingTheme', theme, 'Admin', 'Updated UI theme palette');
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Theme colors applied');
  }, []);

  // 14. Table configs
  const updateTableConfig = useCallback((tableKey, tableCfg) => {
    const current = config.tableConfigs || {};
    const updatedTables = {
      ...current,
      [tableKey]: tableCfg,
    };
    const updated = updateConfigSection('tableConfigs', updatedTables, 'Admin', `Updated table layout for ${tableKey}`);
    setConfig(updated);
    setAuditLogs(getConfigAuditLogs());
  }, [config.tableConfigs]);

  // Export / Import / Reset
  const exportConfig = useCallback(() => {
    exportConfigJSON();
    toast.success('Configuration backup exported to JSON');
  }, []);

  const importConfig = useCallback((jsonString) => {
    const result = importConfigJSON(jsonString, 'Admin');
    if (result.success) {
      setConfig(result.config);
      setAuditLogs(getConfigAuditLogs());
      toast.success('Hospital configuration imported successfully!');
      return true;
    } else {
      toast.error(`Import failed: ${result.error}`);
      return false;
    }
  }, []);

  const resetConfig = useCallback(() => {
    const defaults = resetHospitalConfigToDefaults('Admin');
    setConfig(defaults);
    setAuditLogs(getConfigAuditLogs());
    toast.success('Restored factory default hospital configuration');
  }, []);

  const handleClearAuditLogs = useCallback(() => {
    clearConfigAuditLogs();
    setAuditLogs([]);
    toast.success('Audit trail cleared');
  }, []);

  const value = {
    config,
    auditLogs,
    refreshAuditLogs,
    setWholeConfig,
    updateHospitalInfo,
    updateDepartments,
    addDepartment,
    deleteDepartment,
    updateCategories,
    addCategory,
    deleteCategory,
    updateDesignations,
    updateCustomFields,
    addCustomField,
    deleteCustomField,
    updateDashboardConfig,
    updateShifts,
    updateAttendancePolicy,
    updateLeavePolicies,
    updateRolesPermissions,
    updateWorkflows,
    updateNotificationRules,
    updateBrandingTheme,
    updateTableConfig,
    exportConfig,
    importConfig,
    resetConfig,
    clearAuditLogs: handleClearAuditLogs,
  };

  return (
    <HospitalConfigContext.Provider value={value}>
      {children}
    </HospitalConfigContext.Provider>
  );
}

export function useHospitalConfig() {
  const ctx = useContext(HospitalConfigContext);
  if (!ctx) {
    throw new Error('useHospitalConfig must be used within a HospitalConfigProvider');
  }
  return ctx;
}
