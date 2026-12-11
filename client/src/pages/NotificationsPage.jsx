import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Check } from 'lucide-react';
import { notificationAPI } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { formatRelativeTime } from '../utils/dateUtils';

export function NotificationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { setUnreadCount } = useWorkspace();
  const { socket, reconnectTick } = useSocket();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await notificationAPI.list({
        unreadOnly: filter === 'unread' ? 'true' : undefined,
        limit: 50,
      });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  }, [filter, setUnreadCount]);

  useEffect(() => {
    setLoading(true);
    loadNotifications();
  }, [loadNotifications, reconnectTick]);

  useEffect(() => {
    if (!socket) return;
    const handleNew = (n) => {
      setNotifications((prev) => (prev.some((x) => x._id === n._id) ? prev : [n, ...prev]));
    };
    socket.on('notification:new', handleNew);
    return () => socket.off('notification:new', handleNew);
  }, [socket]);

  const handleMarkRead = async (n) => {
    if (!n.isRead) {
      const { data } = await notificationAPI.markRead(n._id);
      setUnreadCount(data.unreadCount);
      setNotifications((prev) =>
        prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x))
      );
    }
    if (n.link) navigate(n.link);
  };

  const handleMarkAllRead = async () => {
    await notificationAPI.markAllRead();
    setUnreadCount(0);
    setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
    toast.success('All notifications marked as read');
  };

  const handleDelete = async (id) => {
    const { data } = await notificationAPI.remove(id);
    setUnreadCount(data.unreadCount);
    setNotifications((prev) => prev.filter((x) => x._id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Stay updated on task assignments, status changes, comments, and deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              onClick={() => setFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                filter === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                filter === 'unread'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Unread
            </button>
          </div>
          <button
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No Notifications"
          description="You have no notifications matching this filter."
        />
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`flex items-center justify-between gap-4 px-5 py-4 transition ${
                n.isRead ? '' : 'bg-indigo-50/50 dark:bg-indigo-950/30'
              }`}
            >
              <button
                onClick={() => handleMarkRead(n)}
                className="flex-1 text-left"
              >
                <div className="flex items-center gap-2">
                  {!n.isRead && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600" />
                  )}
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {n.message}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {n.workspaceId?.name ? `${n.workspaceId.name} • ` : ''}
                  {formatRelativeTime(n.createdAt)}
                </p>
              </button>

              <div className="flex items-center gap-1">
                {!n.isRead && (
                  <button
                    onClick={() => handleMarkRead(n)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                    title="Mark as read"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(n._id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
