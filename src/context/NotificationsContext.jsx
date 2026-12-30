import { createContext, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { NOTIFICATIONS } from '../data/notifications';
import { markNotifications, useLive } from '../services/liveSync';
import { usePrefs, wants } from '../data/prefs';
import { ago } from '../utils/time';

const NotificationsContext = createContext(null);

/** One list shared by the bell menu and the Notifications page. The server decides who gets what. */
export function NotificationsProvider({ children }) {
  const { user, hasPermission } = useAuth();
  const { online, notifications } = useLive();
  const choices = usePrefs(user?.id);
  const muted = JSON.stringify(choices);

  const value = useMemo(() => {
    const items = (online === false && !notifications.length
      ? NOTIFICATIONS.filter((n) => hasPermission(n.permission))
      : notifications.map((n) => ({ ...n, time: ago(n.at) }))).filter((n) => wants(choices, n));
    return {
      items,
      unread: items.filter((n) => !n.read).length,
      markRead: (id) => markNotifications([id], { read: true }),
      markAllRead: () => markNotifications('all', { read: true }),
      dismiss: (id) => markNotifications([id], { dismiss: true }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, notifications, user, muted]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export const useNotifications = () => useContext(NotificationsContext);
