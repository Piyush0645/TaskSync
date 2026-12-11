import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckSquare,
  Edit3,
  MessageSquare,
  Send,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { commentAPI, taskAPI } from '../api/endpoints';
import { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';
import { Avatar } from '../components/common/Avatar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { formatDate, formatRelativeTime, isTaskOverdue } from '../utils/dateUtils';

export function TaskDetailsPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [role, setRole] = useState('Member');
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendingComment, setSendingComment] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadTaskAndComments = useCallback(async () => {
    try {
      const [taskRes, commRes] = await Promise.all([
        taskAPI.get(taskId),
        commentAPI.list(taskId),
      ]);
      setTask(taskRes.data.task);
      setRole(taskRes.data.role || 'Member');
      setComments(commRes.data.comments || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load task'));
      navigate('/kanban');
    } finally {
      setLoading(false);
    }
  }, [taskId, navigate, toast]);

  useEffect(() => {
    setLoading(true);
    loadTaskAndComments();
  }, [loadTaskAndComments]);

  useEffect(() => {
    if (!socket || !taskId) return;

    const handleTaskUpdated = (updated) => {
      if (updated?._id === taskId) setTask(updated);
    };
    const handleTaskStatus = ({ task: updated }) => {
      if (updated?._id === taskId) setTask(updated);
    };
    const handleCommentCreated = ({ taskId: tid, comment }) => {
      if (tid === taskId && comment) {
        setComments((prev) =>
          prev.some((c) => c._id === comment._id) ? prev : [...prev, comment]
        );
      }
    };
    const handleCommentDeleted = ({ taskId: tid, commentId }) => {
      if (tid === taskId) {
        setComments((prev) => prev.filter((c) => c._id !== commentId));
      }
    };

    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:statusChanged', handleTaskStatus);
    socket.on('comment:created', handleCommentCreated);
    socket.on('comment:deleted', handleCommentDeleted);

    return () => {
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:statusChanged', handleTaskStatus);
      socket.off('comment:created', handleCommentCreated);
      socket.off('comment:deleted', handleCommentDeleted);
    };
  }, [socket, taskId]);

  const canModify =
    role === 'Owner' ||
    role === 'Admin' ||
    String(task?.createdBy?._id || task?.createdBy) === String(user?._id) ||
    String(task?.assignedTo?._id || task?.assignedTo) === String(user?._id);

  const canDelete =
    role === 'Owner' ||
    role === 'Admin' ||
    String(task?.createdBy?._id || task?.createdBy) === String(user?._id);

  const handleToggleSubtask = async (idx) => {
    if (!task || !canModify) return;
    const updatedSubtasks = task.subtasks.map((s, i) =>
      i === idx ? { ...s, completed: !s.completed } : s
    );
    try {
      const { data } = await taskAPI.update(task._id, { subtasks: updatedSubtasks });
      setTask(data.task);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update subtask'));
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!task || !canModify) return;
    try {
      const { data } = await taskAPI.update(task._id, { status: newStatus });
      setTask(data.task);
      toast.success(`Status changed to ${newStatus}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to change status'));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSendingComment(true);
    try {
      const { data } = await commentAPI.create(task._id, newComment.trim());
      setComments((prev) =>
        prev.some((c) => c._id === data.comment._id) ? prev : [...prev, data.comment]
      );
      setNewComment('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add comment'));
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await commentAPI.remove(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      toast.success('Comment deleted');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete comment'));
    }
  };

  const handleDeleteTask = async () => {
    setDeleting(true);
    try {
      await taskAPI.remove(task._id);
      toast.success('Task deleted');
      navigate('/kanban');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete task'));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading task details..." />;
  if (!task) return null;

  const overdue = isTaskOverdue(task);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="flex items-center gap-2">
          {canModify && (
            <button
              onClick={() => setEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Edit3 className="h-4 w-4" /> Edit Task
            </button>
          )}
          {canDelete && (
            <button
              onClick={() => setDeleteDialogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
              {overdue && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  <AlertCircle className="h-3.5 w-3.5" /> Overdue
                </span>
              )}
              {(task.labels || []).map((l) => (
                <span
                  key={l}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  {l}
                </span>
              ))}
            </div>

            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
              {task.title}
            </h1>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {task.description || 'No description provided for this task.'}
            </p>

            {/* Subtasks */}
            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <CheckSquare className="h-4 w-4 text-indigo-600" />
                Subtasks ({(task.subtasks || []).filter((s) => s.completed).length}/
                {(task.subtasks || []).length})
              </h2>
              {(task.subtasks || []).length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">No subtasks added.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {task.subtasks.map((st, idx) => (
                    <li
                      key={st._id || idx}
                      className="flex items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/60"
                    >
                      <input
                        type="checkbox"
                        checked={st.completed}
                        disabled={!canModify}
                        onChange={() => handleToggleSubtask(idx)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span
                        className={
                          st.completed
                            ? 'text-slate-400 line-through'
                            : 'text-slate-800 dark:text-slate-200'
                        }
                      >
                        {st.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Comments */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Discussion ({comments.length})
            </h2>

            <div className="mt-4 space-y-4">
              {comments.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No comments yet. Start the conversation below.
                </p>
              ) : (
                comments.map((c) => (
                  <div
                    key={c._id}
                    className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50"
                  >
                    <Avatar user={c.userId} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {c.userId?.name}
                          <span className="ml-2 font-normal text-slate-400">
                            {formatRelativeTime(c.createdAt)}
                          </span>
                        </p>
                        {(String(c.userId?._id) === String(user?._id) ||
                          role === 'Owner' ||
                          role === 'Admin') && (
                          <button
                            onClick={() => handleDeleteComment(c._id)}
                            className="text-slate-400 hover:text-rose-500"
                            title="Delete comment"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
                        {c.content}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="mt-5 flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment... (updates live for teammates)"
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={sendingComment || !newComment.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </form>
          </div>
        </div>

        {/* Metadata Sidebar */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Task Details
            </h3>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="mt-1">
                  <select
                    value={task.status}
                    disabled={!canModify}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Completed</option>
                  </select>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Project</dt>
                <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                  {task.projectId?.name || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Assigned To</dt>
                <dd className="mt-1 flex items-center gap-2">
                  {task.assignedTo ? (
                    <>
                      <Avatar user={task.assignedTo} size="xs" />
                      <span className="font-medium">{task.assignedTo.name}</span>
                    </>
                  ) : (
                    <span className="text-slate-400">Unassigned</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Created By</dt>
                <dd className="mt-1 flex items-center gap-2">
                  <Avatar user={task.createdBy} size="xs" />
                  <span className="font-medium">{task.createdBy?.name}</span>
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-slate-500">Start Date</dt>
                  <dd className="mt-1 flex items-center gap-1 text-xs font-medium">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {task.startDate ? formatDate(task.startDate) : 'None'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Due Date</dt>
                  <dd
                    className={`mt-1 flex items-center gap-1 text-xs font-medium ${
                      overdue ? 'text-rose-600 dark:text-rose-400' : ''
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {task.dueDate ? formatDate(task.dueDate) : 'None'}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Updated</dt>
                <dd className="mt-1 text-xs text-slate-500">
                  {formatRelativeTime(task.updatedAt)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <TaskFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        task={task}
        onSaved={(updated) => setTask(updated)}
      />

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteTask}
        loading={deleting}
        title="Delete Task"
        message={`Are you sure you want to delete "${task.title}"?`}
        confirmText="Delete Task"
      />
    </div>
  );
}
