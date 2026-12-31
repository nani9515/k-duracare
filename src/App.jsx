import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { HospitalConfigProvider } from './context/HospitalConfigContext';
import AppLayout from './layouts/AppLayout';
import ErrorBoundary from './components/common/ErrorBoundary';
import Landing from './pages/Landing';
import Login from './pages/Login';

// Each page is its own file. Once someone is signed in and idle, the rest load quietly so moving between them is instant.
const loaders = [];
const page = (load) => { loaders.push(load); return lazy(load); };
const warmUp = () => {
  const next = (i) => { if (i < loaders.length) loaders[i]().catch(() => {}).finally(() => (window.requestIdleCallback || setTimeout)(() => next(i + 1))); };
  if (!navigator.connection?.saveData) next(0);
};

const Dashboard = page(() => import('./pages/Dashboard'));
const Employees = page(() => import('./pages/Employees'));
const Employee360 = page(() => import('./pages/Employee360'));
const Departments = page(() => import('./pages/Departments'));
const Roles = page(() => import('./pages/Roles'));
const Attendance = page(() => import('./pages/Attendance'));
const Shifts = page(() => import('./pages/Shifts'));
const Leave = page(() => import('./pages/Leave'));
const Payroll = page(() => import('./pages/Payroll'));
const Monitor = page(() => import('./pages/Monitor'));
const WorkerActivity = page(() => import('./pages/WorkerActivity'));
const Analytics = page(() => import('./pages/Analytics'));
const Reports = page(() => import('./pages/Reports'));
const AuditLogs = page(() => import('./pages/AuditLogs'));
const Settings = page(() => import('./pages/Settings'));
const Notifications = page(() => import('./pages/Notifications'));
const Documentation = page(() => import('./pages/Documentation'));
const FaceAttendance = page(() => import('./pages/FaceAttendance'));
const FrsDeviceAttendance = page(() => import('./pages/FrsDeviceAttendance'));
const MobileFrsTerminal = page(() => import('./pages/MobileFrsTerminal'));
const FaceEnrollment = page(() => import('./pages/FaceEnrollment'));
const CameraManagement = page(() => import('./pages/CameraManagement'));
const HospitalConfigCenter = page(() => import('./pages/HospitalConfigCenter'));
const PatientRegistration = page(() => import('./pages/PatientRegistration'));
const OpdManagement = page(() => import('./pages/OpdManagement'));
const IpdManagement = page(() => import('./pages/IpdManagement'));
const BedManagement = page(() => import('./pages/BedManagement'));
const ChargeMaster = page(() => import('./pages/ChargeMaster'));
const BillingDashboard = page(() => import('./pages/BillingDashboard'));
const DischargeManagement = page(() => import('./pages/DischargeManagement'));
const BillTemplateBuilder = page(() => import('./pages/BillTemplateBuilder'));
const PatientClinicalNotes = page(() => import('./pages/PatientClinicalNotes'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [pathname]);
  return null;
}

function Workspace() {
  useEffect(() => { const t = setTimeout(warmUp, 1200); return () => clearTimeout(t); }, []);
  return <AppLayout />;
}

// Access to each path is decided in config/access.js and applied by AppLayout.
export default function App() {
  return (
    <ThemeProvider>
      <HospitalConfigProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <Toaster
            position="bottom-center"
            toastOptions={{
              style: { background: 'var(--raised)', color: 'var(--ink)', border: '1px solid var(--line-2)', borderRadius: 16, boxShadow: 'var(--lift-2)', fontSize: 15, padding: '10px 14px' },
              success: { iconTheme: { primary: 'var(--ok)', secondary: 'var(--raised)' } },
              error: { iconTheme: { primary: 'var(--crit)', secondary: 'var(--raised)' } },
            }}
          />
          <ErrorBoundary>
            <Suspense fallback={<div role="status" aria-live="polite" className="grid min-h-dvh place-items-center text-sm text-ink-2">Loading workspace…</div>}>
              <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/mobile-frs" element={<MobileFrsTerminal />} />

              <Route element={<Workspace />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="employees" element={<Employees />} />
                <Route path="employees/:id" element={<Employee360 />} />
                <Route path="departments" element={<Departments />} />
                <Route path="roles" element={<Roles />} />

                {['attendance', 'attendance/me', 'attendance/history', 'attendance/weekly', 'attendance/coverage', 'attendance/corrections'].map((p) => <Route key={p} path={p} element={<Attendance />} />)}
                {['shifts', 'shifts/roster', 'shifts/coverage'].map((p) => <Route key={p} path={p} element={<Shifts />} />)}

                <Route path="leave" element={<Navigate to="/leave/requests" replace />} />
                {['leave/apply', 'leave/requests', 'leave/pending', 'leave/balance', 'leave/calendar'].map((p) => <Route key={p} path={p} element={<Leave />} />)}

                {['payroll', 'payroll/structure', 'payroll/process', 'payroll/payslips', 'payroll/reports'].map((p) => <Route key={p} path={p} element={<Payroll />} />)}

                <Route path="activity" element={<WorkerActivity />} />
                <Route path="activity/*" element={<WorkerActivity />} />

                {['monitor', 'monitor/cameras', 'monitor/zones', 'monitor/alerts'].map((p) => <Route key={p} path={p} element={<Monitor />} />)}
                <Route path="monitor/activity" element={<WorkerActivity />} />

                <Route path="analytics" element={<Navigate to="/analytics/hospital" replace />} />
                {['hospital', 'departments', 'employee360', 'attendance', 'leave', 'payroll', 'shifts'].map((p) => <Route key={p} path={`analytics/${p}`} element={<Analytics />} />)}

                <Route path="reports" element={<Reports />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="docs" element={<Documentation />} />
                <Route path="attendance/face" element={<FaceAttendance />} />
                <Route path="attendance/frs-device" element={<FrsDeviceAttendance />} />
                <Route path="attendance/face-enrollment" element={<FaceEnrollment />} />
                <Route path="face-attendance" element={<Navigate to="/attendance/frs-device" replace />} />
                <Route path="monitor/attendance-cameras" element={<CameraManagement />} />
                <Route path="patients" element={<PatientRegistration />} />
                <Route path="opd" element={<OpdManagement />} />
                <Route path="ipd" element={<IpdManagement />} />
                <Route path="beds" element={<BedManagement />} />
                <Route path="charge-master" element={<ChargeMaster />} />
                <Route path="billing" element={<BillingDashboard />} />
                <Route path="discharge" element={<DischargeManagement />} />
                <Route path="bill-templates" element={<BillTemplateBuilder />} />
                <Route path="clinical-notes" element={<PatientClinicalNotes />} />
                {['hospital-config', 'config', 'settings/config'].map((p) => <Route key={p} path={p} element={<HospitalConfigCenter />} />)}
                <Route path="settings" element={<Settings />} />
                <Route path="audit" element={<AuditLogs />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </AuthProvider>
      </BrowserRouter>
      </HospitalConfigProvider>
    </ThemeProvider>
  );
}
