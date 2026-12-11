import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity as ActivityIcon } from 'lucide-react';
import { activityAPI } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSocket } from '../context/SocketContext';
import { Avatar } from '../components/common/Avatar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { formatRelativeTime } from '../utils/dateUtils';

export function ActivityPage() {
  const { activeWorkspaceId, projects } = useWorkspace();
  const { socket, reconnectTick } = useSocket();

  const [activities, setActivities] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadActivities = useCallback(async () => {
    if (!activeWorkspaceId) {
      setActivities([]);
      setLoading(false);
      return;
    }
    try {
      const params = { limit: 50 };
      if (projectId) params.projectId = projectId;
      const { data } = await activityAPI.list(activeWorkspaceId, params);
      setActivities(data.activities || []);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, projectId]);

  useEffect(() => {
    setLoading(true);
    loadActivities();
  }, [loadActivities, reconnectTick]);

  useEffect(() => {
    if (!socket || !activeWorkspaceId) return;
    const handleNewActivity = (act) => {
      if (String(act.workspaceId) !== activeWorkspaceId) return;
      if (projectId && String(act.projectId?._id || act.projectId) !== projectId) return;
      setActivities((prev) =>
        prev.some((a) => a._id === act._id) ? prev : [act, ...prev]
      );
    };
    socket.on('activity:created', handleNewActivity);
    return () => socket.off('activity:created', handleNewActivity);
  }, [socket, activeWorkspaceId, projectId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Activity Timeline
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time chronological audit trail of workspace changes.
          </p>
        </div>

        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading activity timeline..." />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={ActivityIcon}
          title="No Activities Recorded"
          description="Actions such as creating tasks, moving Kanban cards, and commenting appear here live."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="relative space-y-6 before:absolute before:bottom-2 before:left-4 before:top-2 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-800">
            {activities.map((act) => (
              <div key={act._id} className="relative flex items-start gap-4 pl-1">
                <div className="relative z-10">
                  <Avatar user={act.userId} size="sm" />
                </div>
                <div className="flex-1 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {act.description}
                    </p>
                    <span className="text-xs text-slate-400">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    {act.projectId?.name && (
                      <span className="rounded-md bg-white px-2 py-0.5 font-medium dark:bg-slate-900">
                        {act.projectId.name}
                      </span>
                    )}
                    {act.taskId?._id && (
                      <Link
                        to={`/tasks/${act.taskId._id}`}
                        className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        View Task
                      </Link>
                    )}
                    {act.changes?.from && act.changes?.to && (
                      <span>
                        {String(act.changes.from)} → <strong>{String(act.changes.to)}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
