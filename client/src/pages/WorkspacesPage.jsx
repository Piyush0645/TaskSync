import { useState } from 'react';
import {
  Building2,
  Check,
  Edit3,
  Plus,
  Trash2,
  Users,
  FolderKanban,
  UserPlus,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import { workspaceAPI } from '../api/endpoints';
import { getErrorMessage } from '../api/axios';
import { WorkspaceFormModal } from '../components/workspaces/WorkspaceFormModal';
import { InviteMemberModal } from '../components/workspaces/InviteMemberModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { RoleBadge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export function WorkspacesPage() {
  const toast = useToast();
  const {
    workspaces,
    activeWorkspaceId,
    selectWorkspace,
    refreshWorkspaces,
    loadingWorkspaces,
  } = useWorkspace();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState(null);
  const [inviteWsId, setInviteWsId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await workspaceAPI.remove(deleteTarget._id);
      toast.success('Workspace deleted');
      setDeleteTarget(null);
      await refreshWorkspaces();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete workspace'));
    } finally {
      setDeleting(false);
    }
  };

  if (loadingWorkspaces) return <LoadingSpinner label="Loading workspaces..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Workspaces</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create, switch, configure, and invite teammates to shared workspaces.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingWorkspace(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> New Workspace
        </button>
      </div>

      {workspaces.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Workspaces Yet"
          description="Create your first team workspace to start organizing projects and tasks."
          action={
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Create Workspace
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws) => {
            const isActive = ws._id === activeWorkspaceId;
            const canEdit = ws.role === 'Owner' || ws.role === 'Admin';
            const canDelete = ws.role === 'Owner';

            return (
              <div
                key={ws._id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition dark:bg-slate-900 ${
                  isActive
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          {ws.name}
                        </h3>
                        <RoleBadge role={ws.role} />
                      </div>
                    </div>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Check className="h-3 w-3" /> Active
                      </span>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                    {ws.description || 'No description provided.'}
                  </p>

                  <div className="mt-4 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {ws.memberCount || 1} members
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FolderKanban className="h-3.5 w-3.5" /> {ws.projectCount || 0} projects
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <button
                    onClick={() => {
                      selectWorkspace(ws._id);
                      toast.success(`Switched to ${ws.name}`);
                    }}
                    disabled={isActive}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                        : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300'
                    }`}
                  >
                    {isActive ? 'Selected' : 'Switch Here'}
                  </button>

                  <div className="flex items-center gap-1">
                    {canEdit && (
                      <>
                        <button
                          onClick={() => setInviteWsId(ws._id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                          title="Invite Member"
                        >
                          <UserPlus className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingWorkspace(ws);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                          title="Edit Workspace"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => setDeleteTarget(ws)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        title="Delete Workspace"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <WorkspaceFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        workspace={editingWorkspace}
        onSaved={async (saved) => {
          await refreshWorkspaces();
          if (saved?._id && !editingWorkspace) {
            selectWorkspace(saved._id);
          }
        }}
      />

      <InviteMemberModal
        isOpen={Boolean(inviteWsId)}
        onClose={() => setInviteWsId(null)}
        workspaceId={inviteWsId}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Workspace"
        message={`Deleting "${deleteTarget?.name}" will permanently remove all its projects, tasks, comments, and activity logs. This cannot be undone.`}
        confirmText="Delete Workspace"
      />
    </div>
  );
}
