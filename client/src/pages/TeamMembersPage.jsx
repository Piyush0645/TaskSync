import { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus, Users, Mail, Clock, XCircle } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { invitationAPI, workspaceAPI } from '../api/endpoints';
import { getErrorMessage } from '../api/axios';
import { Avatar } from '../components/common/Avatar';
import { RoleBadge } from '../components/common/Badge';
import { InviteMemberModal } from '../components/workspaces/InviteMemberModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { formatDate } from '../utils/dateUtils';

export function TeamMembersPage() {
  const toast = useToast();
  const { user } = useAuth();
  const {
    activeWorkspace,
    activeWorkspaceId,
    members,
    isOwner,
    isAdminOrOwner,
    refreshWorkspaceDetails,
  } = useWorkspace();
  const { onlineUserIds } = useSocket();

  const [invitations, setInvitations] = useState([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);

  const loadInvitations = useCallback(async () => {
    if (!activeWorkspaceId || !isAdminOrOwner) {
      setInvitations([]);
      return;
    }
    try {
      const { data } = await invitationAPI.list(activeWorkspaceId);
      setInvitations(data.invitations || []);
    } catch {
      // Ignore
    }
  }, [activeWorkspaceId, isAdminOrOwner]);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  const handleRoleChange = async (memberId, role) => {
    try {
      await workspaceAPI.updateMemberRole(activeWorkspaceId, memberId, role);
      toast.success('Member role updated');
      await refreshWorkspaceDetails();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update role'));
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await workspaceAPI.removeMember(activeWorkspaceId, removeTarget._id);
      toast.success('Member removed from workspace');
      setRemoveTarget(null);
      await refreshWorkspaceDetails();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to remove member'));
    } finally {
      setRemoving(false);
    }
  };

  const handleRevokeInvite = async (invitationId) => {
    try {
      await invitationAPI.revoke(activeWorkspaceId, invitationId);
      toast.success('Invitation revoked');
      loadInvitations();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to revoke invitation'));
    }
  };

  if (!activeWorkspace) {
    return (
      <EmptyState
        icon={Users}
        title="No Active Workspace"
        description="Select or create a workspace to view and manage team members."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Team Members
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live online status, roles, and invitations for {activeWorkspace.name}.
          </p>
        </div>

        {isAdminOrOwner && (
          <button
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" /> Invite Member
          </button>
        )}
      </div>

      {/* Members grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => {
          const isOnline =
            onlineUserIds.includes(String(m.user._id)) ||
            String(m.user._id) === String(user?._id);
          const isSelf = String(m.user._id) === String(user?._id);
          const canChangeRole =
            m.role !== 'Owner' &&
            (isOwner || (isAdminOrOwner && m.role === 'Member'));
          const canRemove =
            m.role !== 'Owner' &&
            !isSelf &&
            (isOwner || (isAdminOrOwner && m.role === 'Member'));

          return (
            <div
              key={m._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  onClick={() => setSelectedProfile({ ...m, isOnline })}
                  className="flex items-center gap-3 text-left"
                >
                  <Avatar
                    user={m.user}
                    size="lg"
                    showOnline
                    isOnline={isOnline}
                  />
                  <div>
                    <h3 className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-white">
                      {m.user.name} {isSelf && '(You)'}
                    </h3>
                    <p className="text-xs text-slate-500">{m.user.email}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {m.user.jobTitle || 'Team Member'}
                    </p>
                  </div>
                </button>
                <RoleBadge role={m.role} />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span
                  className={`font-medium ${
                    isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {isOnline ? 'Online now' : 'Offline'}
                </span>

                <div className="flex items-center gap-2">
                  {canChangeRole && (
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m._id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="Member">Member</option>
                      {isOwner && <option value="Admin">Admin</option>}
                    </select>
                  )}
                  {canRemove && (
                    <button
                      onClick={() => setRemoveTarget(m)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Remove Member"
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

      {/* Pending Invitations */}
      {isAdminOrOwner && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Workspace Invitations
          </h2>
          <p className="text-xs text-slate-500">Recent invitation links and statuses</p>

          {invitations.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No invitations sent yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {invitations.map((inv) => (
                <div
                  key={inv._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-indigo-500" />
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {inv.invitedEmail || 'Open Invitation Link'}
                      </p>
                      <p className="text-xs text-slate-400">
                        Role: {inv.role} • Expires {formatDate(inv.expiresAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <Clock className="h-3 w-3" /> {inv.status}
                    </span>
                    {inv.status === 'pending' && (
                      <button
                        onClick={() => handleRevokeInvite(inv._id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <InviteMemberModal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        workspaceId={activeWorkspaceId}
        onCreated={loadInvitations}
      />

      <ConfirmDialog
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        title="Remove Team Member"
        message={`Remove ${removeTarget?.user?.name} from ${activeWorkspace.name}? They will lose access to its projects and tasks.`}
        confirmText="Remove Member"
      />

      <Modal
        isOpen={Boolean(selectedProfile)}
        onClose={() => setSelectedProfile(null)}
        title="Member Profile"
        size="sm"
      >
        {selectedProfile && (
          <div className="flex flex-col items-center text-center">
            <Avatar
              user={selectedProfile.user}
              size="xl"
              showOnline
              isOnline={selectedProfile.isOnline}
            />
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              {selectedProfile.user.name}
            </h3>
            <p className="text-sm text-slate-500">{selectedProfile.user.email}</p>
            <div className="mt-3 flex items-center gap-2">
              <RoleBadge role={selectedProfile.role} />
              <span className="text-xs text-slate-500">
                {selectedProfile.user.jobTitle || 'Collaborator'}
              </span>
            </div>
            <p className="mt-4 text-xs text-slate-400">
              Joined workspace on {formatDate(selectedProfile.joinedAt)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
