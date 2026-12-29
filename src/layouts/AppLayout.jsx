import { Suspense } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SidebarProvider, useSidebar } from '../context/SidebarContext';
import { NotificationsProvider } from '../context/NotificationsContext';
import { permissionForPath } from '../config/access';
import Sidebar from '../components/Sidebar';
import TopBar from '../components/TopBar';
import Backdrop from '../components/Backdrop';
import AccessRestricted from '../components/AccessRestricted';
import ErrorBoundary from '../components/ErrorBoundary';
import { PageSkeleton } from '../components/ui';
import { cn } from '@/utils';

function LayoutContent() {
  const { isExpanded, isMobileOpen } = useSidebar();
  const { user, hasPermission } = useAuth();
  const { pathname } = useLocation();
  // Every page under this layout is checked here, so a new route cannot be
  // added without the guard applying to it.
  const permission = permissionForPath(pathname);

  return (
    <>
      <a href="#main" className="btn-primary fixed left-4 top-3 z-[70] -translate-y-24 focus:translate-y-0">Skip to content</a>
      <div className="backdrop-sky" aria-hidden />
      <Sidebar />
      <Backdrop />
      <div inert={isMobileOpen} className={cn('min-w-0 transition-[padding] duration-300 ease-out-soft', isExpanded ? 'xl:pl-[19.25rem]' : 'xl:pl-[6.5rem]')}>
        <TopBar />
        <main id="main" tabIndex={-1} className="mx-auto max-w-[100rem] px-3 pb-16 pt-6 outline-none sm:px-5 xl:pl-1">
          <ErrorBoundary resetKey={`${user.id}${pathname}`}>
            <Suspense fallback={<PageSkeleton />}>
              <div key={user.id} className="animate-fade-in">
                {hasPermission(permission) ? <Outlet /> : <AccessRestricted module={permission} />}
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <SidebarProvider>
      <NotificationsProvider>
        <LayoutContent />
      </NotificationsProvider>
    </SidebarProvider>
  );
}
