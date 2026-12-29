import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import Landing from './pages/Landing';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Employees = lazy(() => import('./pages/Employees'));
const Employee360 = lazy(() => import('./pages/Employee360'));
const Departments = lazy(() => import('./pages/Departments'));
const Roles = lazy(() => import('./pages/Roles'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Shifts = lazy(() => import('./pages/Shifts'));
const Leave = lazy(() => import('./pages/Leave'));
const Payroll = lazy(() => import('./pages/Payroll'));
const Monitor = lazy(() => import('./pages/Monitor'));
const WorkerActivity = lazy(() => import('./pages/WorkerActivity'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Reports = lazy(() => import('./pages/Reports'));
const AuditLogs = lazy(() => import('./pages/AuditLogs'));
const Settings = lazy(() => import('./pages/Settings'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Documentation = lazy(() => import('./pages/Documentation'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [pathname]);
  return null;
}

// Access to each path is decided in config/access.js and applied by AppLayout.
export default function App() {
  return (
    <ThemeProvider>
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
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />

              <Route element={<AppLayout />}>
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
                <Route path="settings" element={<Settings />} />
                <Route path="audit" element={<AuditLogs />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
