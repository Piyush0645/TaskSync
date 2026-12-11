import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  TrendingUp,
  ListTodo,
  Activity as ActivityIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { analyticsAPI, activityAPI } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSocket } from '../context/SocketContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Avatar } from '../components/common/Avatar';
import { formatRelativeTime } from '../utils/dateUtils';

const PIE_COLORS = ['#94a3b8', '#4f46e5', '#f59e0b', '#10b981'];

export function DashboardPage() {
  const { activeWorkspace, activeWorkspaceId } = useWorkspace();
  const { socket, reconnectTick } = useSocket();

  const [analytics, setAnalytics] = useState(null);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    try {
      const [anaRes, actRes] = await Promise.all([
        analyticsAPI.workspace(activeWorkspaceId),
        activityAPI.list(activeWorkspaceId, { limit: 6 }),
      ]);
      setAnalytics(anaRes.data.analytics);
      setRecentActivities(actRes.data.activities || []);
    } catch {
      // Handled silently
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    setLoading(true);
    loadDashboard();
  }, [loadDashboard, reconnectTick]);

  useEffect(() => {
    if (!socket || !activeWorkspaceId) return;
    const refresh = () => loadDashboard();
    socket.on('task:created', refresh);
    socket.on('task:updated', refresh);
    socket.on('task:deleted', refresh);
    socket.on('task:statusChanged', refresh);
    socket.on('activity:created', (act) => {
      setRecentActivities((prev) => [act, ...prev].slice(0, 6));
    });

    return () => {
      socket.off('task:created', refresh);
      socket.off('task:updated', refresh);
      socket.off('task:deleted', refresh);
      socket.off('task:statusChanged', refresh);
      socket.off('activity:created');
    };
  }, [socket, activeWorkspaceId, loadDashboard]);

  if (loading) return <LoadingSpinner label="Loading workspace analytics..." />;

  if (!activeWorkspace) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No Workspace Selected"
        description="Create or join a workspace to start tracking projects and tasks."
        action={
          <Link
            to="/workspaces"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Workspace
          </Link>
        }
      />
    );
  }

  const s = analytics?.summary || {};

  const kpis = [
    { label: 'Total Projects', value: s.totalProjects ?? 0, icon: FolderKanban, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400' },
    { label: 'Total Tasks', value: s.totalTasks ?? 0, icon: ListTodo, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Completed Tasks', value: s.completedTasks ?? 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'In Progress', value: s.inProgressTasks ?? 0, icon: Clock, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Overdue Tasks', value: s.overdueTasks ?? 0, icon: AlertTriangle, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400' },
    { label: 'Team Members', value: s.teamMembers ?? 0, icon: Users, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {activeWorkspace.name} Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time project health, task velocity, and team workload metrics.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 dark:border-indigo-900 dark:bg-indigo-950/40">
          <TrendingUp className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Overall Completion
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {s.overallCompletionPercentage ?? 0}%{' '}
              <span className="text-xs font-normal text-slate-500">
                ({s.pendingTasks ?? 0} pending)
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </span>
              <span className={`rounded-lg p-1.5 ${item.color}`}>
                <item.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Task Status Distribution
          </h2>
          <p className="text-xs text-slate-500">Breakdown across Kanban workflow stages</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.statusDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {(analytics?.statusDistribution || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Weekly Task Completion
          </h2>
          <p className="text-xs text-slate-500">Tasks completed over the last 7 days</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.weeklyCompletion || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="completed" name="Completed" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Team Workload
          </h2>
          <p className="text-xs text-slate-500">Active vs completed tasks per teammate</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.teamWorkload || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="active" name="Active" stackId="a" fill="#0ea5e9" />
                <Bar dataKey="completed" name="Completed" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Project Progress Visualization */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Project Progress
              </h2>
              <p className="text-xs text-slate-500">Completion computed from project tasks</p>
            </div>
            <Link
              to="/projects"
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            {(analytics?.projectProgress || []).length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No projects created in this workspace yet.
              </p>
            ) : (
              analytics.projectProgress.map((p) => (
                <div key={p._id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {p.name}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {p.completedTasks}/{p.totalTasks} tasks ({p.progress}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${p.progress}%`,
                        backgroundColor: p.color || '#4f46e5',
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ActivityIcon className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
          </div>
          <Link
            to="/activity"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Full timeline
          </Link>
        </div>

        {recentActivities.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No recent activity yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentActivities.map((act) => (
              <div key={act._id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <Avatar user={act.userId} size="sm" />
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {act.description}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {formatRelativeTime(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
