import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { BellIcon } from '../../../shared/components/Icons';
import { fetchNotifications } from '../api/notifications.api';
import { useNotificationsStore } from '../store/notifications.store';

const REFRESH_MS = 60_000;

/** Header link with the unread counter; refreshes on navigation and every minute. */
export function NotificationsNavLink() {
  const { pathname } = useLocation();
  const unread = useNotificationsStore((s) => s.unreadCount);
  const setUnread = useNotificationsStore((s) => s.setUnreadCount);

  useEffect(() => {
    const controller = new AbortController();
    const load = () =>
      fetchNotifications({ unreadOnly: true }, controller.signal)
        .then((res) => setUnread(res.unreadCount))
        .catch(() => {
          // The badge is best-effort; the page itself shows errors.
        });
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [pathname, setUnread]);

  return (
    <NavLink
      to="/notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
    >
      <BellIcon size={17} />
      <span>Notifications</span>
      {unread > 0 && <span className="nav__badge">{unread > 99 ? '99+' : unread}</span>}
    </NavLink>
  );
}
