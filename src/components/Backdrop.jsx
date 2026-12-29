import { useSidebar } from '../context/SidebarContext';

export default function Backdrop() {
  const { isMobileOpen, toggleMobileSidebar } = useSidebar();
  return (
    <div
      aria-hidden
      onClick={toggleMobileSidebar}
      className={`fixed inset-0 z-40 transition-opacity duration-300 xl:hidden ${isMobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      style={{ background: 'var(--scrim)' }}
    />
  );
}
