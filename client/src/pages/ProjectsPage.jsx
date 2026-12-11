import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Edit3,
  FolderKanban,
  KanbanSquare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import { projectAPI } from '../api/endpoints';
import { getErrorMessage } from '../api/axios';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { StatusBadge } from '../components/common/Badge';
import { Avatar } from '../components/common/Avatar';
import { EmptyState } from '../components/common/EmptyState';
import { formatDate } from '../utils/dateUtils';

export function ProjectsPage() {
  const toast = useToast();
  const {
    activeWorkspaceId,
    projects,
    isAdminOrOwner,
    refreshWorkspaceDetails,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = projects.filter((p) => {
    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    const matchesSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleDelete = async () => {
    if (!deleteTarget || !activeWorkspaceId) return;
    setDeleting(true);
    try {
      await projectAPI.remove(activeWorkspaceId, deleteTarget._id);
      toast.success('Project deleted');
      setDeleteTarget(null);
      await refreshWorkspaceDetails();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete project'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Projects</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track project milestones, deadlines, and automatic task completion rates.
          </p>
        </div>
        {isAdminOrOwner && (
          <button
            onClick={() => {
              setEditingProject(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> New Project
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="All">All Statuses</option>
          <option value="Planning">Planning</option>
          <option value="Active">Active</option>
          <option value="On Hold">On Hold</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No Projects Found"
          description={
            isAdminOrOwner
              ? 'Create your first project to organize tasks and collaborate on the Kanban board.'
              : 'No projects match your filters yet.'
          }
          action={
            isAdminOrOwner && (
              <button
                onClick={() => setModalOpen(true)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Create Project
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((proj) => (
            <div
              key={proj._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: proj.color || '#4f46e5' }}
                    />
                    <h3 className="font-semibold text-slate-900 dark:text-white">
                      {proj.name}
                    </h3>
                  </div>
                  <StatusBadge status={proj.status} />
                </div>

                <p className="mt-2.5 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                  {proj.description || 'No description provided.'}
                </p>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Progress ({proj.completedTasks || 0}/{proj.totalTasks || 0} tasks)
                    </span>
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      {proj.progress || 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${proj.progress || 0}%`,
                        backgroundColor: proj.color || '#4f46e5',
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Due: {proj.dueDate ? formatDate(proj.dueDate) : 'No deadline'}
                  </span>
                  <div className="flex -space-x-2">
                    {(proj.members || []).slice(0, 4).map((m) => (
                      <Avatar key={m._id} user={m} size="xs" />
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <Link
                  to={`/kanban?projectId=${proj._id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <KanbanSquare className="h-3.5 w-3.5" /> Open Board
                </Link>

                {isAdminOrOwner && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingProject(proj);
                        setModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                      title="Edit Project"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(proj)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Delete Project"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ProjectFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        project={editingProject}
        onSaved={() => refreshWorkspaceDetails()}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Project"
        message={`Deleting "${deleteTarget?.name}" will permanently delete all tasks and comments inside it.`}
        confirmText="Delete Project"
      />
    </div>
  );
}
