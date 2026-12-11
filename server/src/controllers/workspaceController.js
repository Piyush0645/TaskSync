import { Workspace } from '../models/Workspace.js';
import { WorkspaceMember, WORKSPACE_ROLES } from '../models/WorkspaceMember.js';
import { Invitation } from '../models/Invitation.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { Comment } from '../models/Comment.js';
import { Activity } from '../models/Activity.js';
import { Notification } from '../models/Notification.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { recordActivity } from '../utils/activityLogger.js';
import { createNotification } from '../utils/notificationService.js';
import { emitToWorkspace, getWorkspaceOnlineUserIds } from '../socket/index.js';
import { isValidObjectId } from '../utils/validators.js';

export const createWorkspace = asyncHandler(async (req, res) => {
  const { name, description = '' } = req.body;
  if (!name || String(name).trim().length < 2) {
    throw new ApiError(400, 'Workspace name must be at least 2 characters');
  }

  const workspace = await Workspace.create({
    name: String(name).trim(),
    description: String(description || '').trim(),
    owner: req.user._id,
  });

  const membership = await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId: req.user._id,
    role: 'Owner',
  });

  await recordActivity({
    workspaceId: workspace._id,
    userId: req.user._id,
    action: 'workspace_created',
    description: `${req.user.name} created workspace "${workspace.name}"`,
  });

  res.status(201).json({
    success: true,
    message: 'Workspace created successfully',
    workspace: {
      ...workspace.toObject(),
      role: membership.role,
      memberCount: 1,
    },
  });
});

export const getUserWorkspaces = asyncHandler(async (req, res) => {
  const memberships = await WorkspaceMember.find({ userId: req.user._id }).lean();
  const workspaceIds = memberships.map((m) => m.workspaceId);

  const [workspaces, memberCounts, projectCounts] = await Promise.all([
    Workspace.find({ _id: { $in: workspaceIds } })
      .populate('owner', 'name email avatar')
      .sort({ createdAt: -1 })
      .lean(),
    WorkspaceMember.aggregate([
      { $match: { workspaceId: { $in: workspaceIds } } },
      { $group: { _id: '$workspaceId', count: { $sum: 1 } } },
    ]),
    Project.aggregate([
      { $match: { workspaceId: { $in: workspaceIds } } },
      { $group: { _id: '$workspaceId', count: { $sum: 1 } } },
    ]),
  ]);

  const roleMap = new Map(memberships.map((m) => [String(m.workspaceId), m.role]));
  const countMap = new Map(memberCounts.map((c) => [String(c._id), c.count]));
  const projMap = new Map(projectCounts.map((p) => [String(p._id), p.count]));

  const data = workspaces.map((ws) => ({
    ...ws,
    role: roleMap.get(String(ws._id)) || 'Member',
    memberCount: countMap.get(String(ws._id)) || 1,
    projectCount: projMap.get(String(ws._id)) || 0,
  }));

  res.json({
    success: true,
    workspaces: data,
  });
});

export const getWorkspaceById = asyncHandler(async (req, res) => {
  const workspace = await Workspace.findById(req.workspaceId)
    .populate('owner', 'name email avatar')
    .lean();

  if (!workspace) {
    throw new ApiError(404, 'Workspace not found');
  }

  const memberCount = await WorkspaceMember.countDocuments({
    workspaceId: req.workspaceId,
  });

  res.json({
    success: true,
    workspace: {
      ...workspace,
      role: req.membership.role,
      memberCount,
    },
  });
});

export const updateWorkspace = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const workspace = await Workspace.findById(req.workspaceId);
  if (!workspace) {
    throw new ApiError(404, 'Workspace not found');
  }

  const previous = { name: workspace.name, description: workspace.description };

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Workspace name must be at least 2 characters');
    }
    workspace.name = trimmed;
  }
  if (description !== undefined) {
    workspace.description = String(description).trim();
  }

  await workspace.save();

  await recordActivity({
    workspaceId: workspace._id,
    userId: req.user._id,
    action: 'workspace_updated',
    description: `${req.user.name} updated workspace settings`,
    changes: { from: previous, to: { name: workspace.name, description: workspace.description } },
  });

  emitToWorkspace(workspace._id, 'workspace:updated', workspace);

  res.json({
    success: true,
    message: 'Workspace updated successfully',
    workspace: {
      ...workspace.toObject(),
      role: req.membership.role,
    },
  });
});

export const deleteWorkspace = asyncHandler(async (req, res) => {
  const workspace = await Workspace.findById(req.workspaceId);
  if (!workspace) {
    throw new ApiError(404, 'Workspace not found');
  }

  if (String(workspace.owner) !== String(req.user._id) && req.membership.role !== 'Owner') {
    throw new ApiError(403, 'Only the workspace Owner can delete this workspace');
  }

  const taskIds = await Task.find({ workspaceId: workspace._id }).distinct('_id');

  await Promise.all([
    Comment.deleteMany({ taskId: { $in: taskIds } }),
    Task.deleteMany({ workspaceId: workspace._id }),
    Project.deleteMany({ workspaceId: workspace._id }),
    Activity.deleteMany({ workspaceId: workspace._id }),
    Notification.deleteMany({ workspaceId: workspace._id }),
    Invitation.deleteMany({ workspaceId: workspace._id }),
    WorkspaceMember.deleteMany({ workspaceId: workspace._id }),
    Workspace.deleteOne({ _id: workspace._id }),
  ]);

  emitToWorkspace(workspace._id, 'workspace:deleted', { workspaceId: String(workspace._id) });

  res.json({
    success: true,
    message: 'Workspace and all related data deleted successfully',
  });
});

export const getWorkspaceMembers = asyncHandler(async (req, res) => {
  const members = await WorkspaceMember.find({ workspaceId: req.workspaceId })
    .populate('userId', 'name email avatar jobTitle createdAt')
    .sort({ joinedAt: 1 })
    .lean();

  const onlineIds = new Set(getWorkspaceOnlineUserIds(req.workspaceId));

  const formatted = members
    .filter((m) => m.userId)
    .map((m) => ({
      _id: m._id,
      workspaceId: m.workspaceId,
      role: m.role,
      joinedAt: m.joinedAt,
      user: m.userId,
      isOnline: onlineIds.has(String(m.userId._id)),
    }));

  res.json({
    success: true,
    members: formatted,
  });
});

export const updateMemberRole = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  const { role } = req.body;

  if (!isValidObjectId(memberId)) {
    throw new ApiError(400, 'Invalid memberId');
  }
  if (!WORKSPACE_ROLES.includes(role) || role === 'Owner') {
    throw new ApiError(400, 'Role must be Admin or Member');
  }

  const targetMembership = await WorkspaceMember.findOne({
    _id: memberId,
    workspaceId: req.workspaceId,
  }).populate('userId', 'name email avatar');

  if (!targetMembership) {
    throw new ApiError(404, 'Workspace member not found');
  }

  if (targetMembership.role === 'Owner') {
    throw new ApiError(403, 'Cannot change the role of the workspace Owner');
  }

  // Only Owner can promote/demote Admins; Admin can only manage Members
  if (req.membership.role === 'Admin' && (targetMembership.role === 'Admin' || role === 'Admin')) {
    throw new ApiError(403, 'Only the workspace Owner can assign or change Admin roles');
  }

  const previousRole = targetMembership.role;
  targetMembership.role = role;
  await targetMembership.save();

  await recordActivity({
    workspaceId: req.workspaceId,
    userId: req.user._id,
    action: 'member_role_updated',
    description: `${req.user.name} changed ${targetMembership.userId.name}'s role from ${previousRole} to ${role}`,
    changes: { from: previousRole, to: role },
  });

  await createNotification({
    userId: targetMembership.userId._id,
    workspaceId: req.workspaceId,
    message: `Your role in the workspace was updated to ${role}.`,
    type: 'workspace',
    link: '/team',
  });

  emitToWorkspace(req.workspaceId, 'member:updated', {
    memberId: String(targetMembership._id),
    userId: String(targetMembership.userId._id),
    role,
  });

  res.json({
    success: true,
    message: 'Member role updated successfully',
    member: targetMembership,
  });
});

export const removeMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  if (!isValidObjectId(memberId)) {
    throw new ApiError(400, 'Invalid memberId');
  }

  const targetMembership = await WorkspaceMember.findOne({
    _id: memberId,
    workspaceId: req.workspaceId,
  }).populate('userId', 'name email');

  if (!targetMembership) {
    throw new ApiError(404, 'Member not found');
  }

  if (targetMembership.role === 'Owner') {
    throw new ApiError(403, 'Workspace Owner cannot be removed');
  }

  const isSelf = String(targetMembership.userId._id) === String(req.user._id);

  if (!isSelf) {
    if (req.membership.role === 'Member') {
      throw new ApiError(403, 'Members cannot remove other members');
    }
    if (req.membership.role === 'Admin' && targetMembership.role === 'Admin') {
      throw new ApiError(403, 'Admins cannot remove other Admins');
    }
  }

  await WorkspaceMember.deleteOne({ _id: targetMembership._id });

  // Clean up project memberships and unassign tasks in this workspace
  await Promise.all([
    Project.updateMany(
      { workspaceId: req.workspaceId },
      { $pull: { members: targetMembership.userId._id } }
    ),
    Task.updateMany(
      { workspaceId: req.workspaceId, assignedTo: targetMembership.userId._id },
      { $set: { assignedTo: null } }
    ),
  ]);

  await recordActivity({
    workspaceId: req.workspaceId,
    userId: req.user._id,
    action: isSelf ? 'member_left' : 'member_removed',
    description: isSelf
      ? `${targetMembership.userId.name} left the workspace`
      : `${req.user.name} removed ${targetMembership.userId.name} from the workspace`,
  });

  emitToWorkspace(req.workspaceId, 'member:removed', {
    memberId: String(targetMembership._id),
    userId: String(targetMembership.userId._id),
  });

  res.json({
    success: true,
    message: isSelf ? 'You left the workspace' : 'Member removed successfully',
  });
});
