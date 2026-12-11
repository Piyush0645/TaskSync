import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { KanbanSquare, Plus, Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { taskAPI } from '../api/endpoints';
import { getErrorMessage } from '../api/axios';
import { KanbanBoard } from '../components/kanban/KanbanBoard';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';

export function KanbanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { user } = useAuth();
  const {
    activeWorkspaceId,
    projects,
    members,
    isAdminOrOwner,
  } = useWorkspace();
  const { socket, reconnectTick } = useSocket();

  const [selectedProjectId, setSelectedProjectId] = useState(
    () => searchParams.get('projectId') || ''
  );
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('position');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState('To Do');

  useEffect(() => {
    const paramProj = searchParams.get('projectId');
    if (paramProj) {
      setSelectedProjectId(paramProj);
    } else if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0]._id);
    }
  }, [projects, searchParams, selectedProjectId]);

  const loadTasks = useCallback(async () => {
    if (!activeWorkspaceId) {
      setTasks([]);
      setLoading(false);
      return;
    }
    try {
      const params = { sortBy };
      if (selectedProjectId && selectedProjectId !== 'ALL') {
        params.projectId = selectedProjectId;
      }
      const { data } = await taskAPI.list(activeWorkspaceId, params);
      setTasks(data.tasks || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load board tasks'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, selectedProjectId, sortBy, toast]);

  useEffect(() => {
    setLoading(true);
    loadTasks();
  }, [loadTasks, reconnectTick]);

  // Real-time Socket.IO task synchronization without duplicate listeners
  useEffect(() => {
    if (!socket || !activeWorkspaceId) return;

    const handleTaskCreated = (task) => {
      if (String(task.workspaceId) !== activeWorkspaceId) return;
      if (
        selectedProjectId &&
        selectedProjectId !== 'ALL' &&
        String(task.projectId?._id || task.projectId) !== selectedProjectId
      ) {
        return;
      }
      setTasks((prev) => (prev.some((t) => t._id === task._id) ? prev : [...prev, task]));
    };

    const handleTaskUpdated = (task) => {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
    };

    const handleTaskStatusChanged = ({ task }) => {
      if (!task) return;
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
    };

    const handleTaskDeleted = ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
    };

    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:statusChanged', handleTaskStatusChanged);
    socket.on('task:deleted', handleTaskDeleted);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:statusChanged', handleTaskStatusChanged);
      socket.off('task:deleted', handleTaskDeleted);
    };
  }, [socket, activeWorkspaceId, selectedProjectId]);

  const canDragTask = useCallback(
    (task) => {
      if (isAdminOrOwner) return true;
      const uid = String(user?._id || '');
      return (
        String(task.assignedTo?._id || task.assignedTo) === uid ||
        String(task.createdBy?._id || task.createdBy) === uid
      );
    },
    [isAdminOrOwner, user?._id]
  );

  const handleMoveTask = async (draggedTask, targetStatus, targetPosition) => {
    const previousTasks = tasks;

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) =>
        t._id === draggedTask._id
          ? { ...t, status: targetStatus, position: targetPosition }
          : t
      )
    );

    try {
      const { data } = await taskAPI.move(draggedTask._id, {
        status: targetStatus,
        position: targetPosition,
      });
      setTasks((prev) =>
        prev.map((t) => (t._id === draggedTask._id ? data.task : t))
      );
    } catch (err) {
      // Restore previous task position on failed update
      setTasks(previousTasks);
      toast.error(getErrorMessage(err, 'Could not move task; restored previous position'));
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (assigneeFilter === 'unassigned' && t.assignedTo) return false;
      if (
        assigneeFilter !== 'All' &&
        assigneeFilter !== 'unassigned' &&
        String(t.assignedTo?._id || t.assignedTo) !== assigneeFilter
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.labels || []).some((l) => l.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [tasks, priorityFilter, assigneeFilter, search]);

  if (loading) return <LoadingSpinner label="Loading Kanban board..." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Kanban Board</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Drag and drop tasks across stages. All updates sync live across your team.
          </p>
        </div>

        <button
          onClick={() => {
            setDefaultStatus('To Do');
            setTaskModalOpen(true);
          }}
          disabled={projects.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> New Task
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={selectedProjectId}
          onChange={(e) => {
            setSelectedProjectId(e.target.value);
            if (e.target.value && e.target.value !== 'ALL') {
              setSearchParams({ projectId: e.target.value });
            } else {
              setSearchParams({});
            }
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="ALL">All Workspace Projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tasks by title or label..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="All">All Priorities</option>
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="All">All Assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => (
            <option key={m.user._id} value={m.user._id}>
              {m.user.name}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="position">Board Order</option>
          <option value="priority">Sort by Priority</option>
          <option value="dueDate">Sort by Due Date</option>
        </select>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={KanbanSquare}
          title="No Projects Available"
          description="Create a project first to add tasks and collaborate on the Kanban board."
        />
      ) : (
        <KanbanBoard
          tasks={filteredTasks}
          onMoveTask={handleMoveTask}
          canDragTask={canDragTask}
          onAddTask={(status) => {
            setDefaultStatus(status);
            setTaskModalOpen(true);
          }}
        />
      )}

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        defaultProjectId={selectedProjectId !== 'ALL' ? selectedProjectId : projects[0]?._id}
        defaultStatus={defaultStatus}
        onSaved={(newTask) => {
          if (newTask) {
            setTasks((prev) =>
              prev.some((t) => t._id === newTask._id) ? prev : [...prev, newTask]
            );
          }
        }}
      />
    </div>
  );
}
