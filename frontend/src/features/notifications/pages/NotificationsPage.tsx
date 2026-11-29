import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage } from '../../../shared/components/ErrorMessage';
import { BellIcon } from '../../../shared/components/Icons';
import { formatDateTime } from '../../../shared/utils/format';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications.api';
import { useNotificationsStore } from '../store/notifications.store';
import { notificationText, type NotificationItem } from '../types';

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const unread = useNotificationsStore((s) => s.unreadCount);
  const setUnread = useNotificationsStore((s) => s.setUnreadCount);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const res = await fetchNotifications({}, signal);
      setItems(res.items);
      setUnread(res.unreadCount);
    },
    [setUnread],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch((e) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(e);
    });
    return () => controller.abort();
  }, [load]);

  const markOne = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await markNotificationRead(id);
      await load();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const markAll = async () => {
    setBusyId('all');
    setError(null);
    try {
      await markAllNotificationsRead();
      await load();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section>
      <div className="page-header">
        <h1 className="page-header__title">
          <BellIcon size={26} />
          <span>Notifications</span>
        </h1>
        <p className="muted">Updates about your registrations and the events you are attending.</p>
      </div>

      <ErrorMessage error={error} />

      {!items && !error && <p className="muted">Loading notifications…</p>}

      {items && items.length === 0 && (
        <div className="card">
          <p className="muted">
            No notifications yet. Register for an <Link to="/events">event</Link> to get updates.
          </p>
        </div>
      )}

      {items && items.length > 0 && (
        <>
          <div className="notifications-toolbar">
            <span className="muted">{unread > 0 ? `${unread} unread` : 'All caught up'}</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={unread === 0 || busyId !== null}
              onClick={markAll}
            >
              {busyId === 'all' ? 'Marking…' : 'Mark all as read'}
            </button>
          </div>

          <ul className="notifications-list">
            {items.map((n) => (
              <li
                key={n.id}
                className={`card notification${n.readAt ? '' : ' notification--unread'}`}
              >
                <div className="notification__body">
                  <p className="notification__text">{notificationText(n)}</p>
                  <p className="muted notification__meta">
                    {formatDateTime(n.createdAt)} ·{' '}
                    <Link to={`/events/${n.event.id}`}>View event</Link>
                  </p>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={busyId !== null}
                    onClick={() => markOne(n.id)}
                  >
                    {busyId === n.id ? 'Marking…' : 'Mark as read'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
