import { createContext, useContext, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { NOTIFICATIONS } from '../data/notifications';

const NotificationsContext = createContext(null);

/** One list shared by the bell menu and the Notifications page, filtered by role. */
export function NotificationsProvider({ children }) {
  const { user, hasPermission } = useAuth();
  const [all, setAll] = useState(NOTIFICATIONS);

  const value = useMemo(() => {
    const items = all.filter((n) => hasPermission(n.permission));
    const mine = new Set(items.map((n) => n.id));
    return {
      items,
      unread: items.filter((n) => !n.read).length,
      markRead: (id) => setAll((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n))),
      markAllRead: () => setAll((prev) => prev.map((n) => (mine.has(n.id) ? { ...n, read: true } : n))),
      dismiss: (id) => setAll((prev) => prev.filter((n) => n.id !== id)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, user]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export const useNotifications = () => useContext(NotificationsContext);
