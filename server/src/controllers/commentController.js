import { Comment } from '../models/Comment.js';
import { Task } from '../models/Task.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { recordActivity } from '../utils/activityLogger.js';
import { createNotification } from '../utils/notificationService.js';
import { emitToWorkspace } from '../socket/index.js';
import { isValidObjectId } from '../utils/validators.js';

export const getTaskComments = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  if (!isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid taskId');
  }

  const task = await Task.findById(taskId).select('workspaceId');
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId: task.workspaceId,
    userId: req.user._id,
  });
  if (!membership) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  const comments = await Comment.find({ taskId })
    .populate('userId', 'name email avatar jobTitle')
    .sort({ createdAt: 1 })
    .lean();

  res.json({
    success: true,
    comments,
  });
});

export const createComment = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  const { content } = req.body;

  if (!isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid taskId');
  }
  if (!content || !String(content).trim()) {
    throw new ApiError(400, 'Comment content cannot be empty');
  }

  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId: task.workspaceId,
    userId: req.user._id,
  });
  if (!membership) {
    throw new ApiError(403, 'You are not a member of this workspace');
  }

  const comment = await Comment.create({
    taskId: task._id,
    workspaceId: task.workspaceId,
    userId: req.user._id,
    content: String(content).trim(),
  });

  const populated = await Comment.findById(comment._id).populate(
    'userId',
    'name email avatar jobTitle'
  );

  await recordActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    userId: req.user._id,
    action: 'comment_created',
    description: `${req.user.name} commented on "${task.title}"`,
  });

  // Notify assignee and creator if distinct from commenter
  const notifyUsers = new Set();
  if (task.assignedTo && String(task.assignedTo) !== String(req.user._id)) {
    notifyUsers.add(String(task.assignedTo));
  }
  if (task.createdBy && String(task.createdBy) !== String(req.user._id)) {
    notifyUsers.add(String(task.createdBy));
  }

  for (const recipientId of notifyUsers) {
    await createNotification({
      userId: recipientId,
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      message: `${req.user.name} commented on "${task.title}".`,
      type: 'comment',
      link: `/tasks/${task._id}`,
    });
  }

  emitToWorkspace(task.workspaceId, 'comment:created', {
    taskId: String(task._id),
    comment: populated,
  });

  res.status(201).json({
    success: true,
    message: 'Comment added',
    comment: populated,
  });
});

export const deleteComment = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  if (!isValidObjectId(commentId)) {
    throw new ApiError(400, 'Invalid commentId');
  }

  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new ApiError(404, 'Comment not found');
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId: comment.workspaceId,
    userId: req.user._id,
  });
  if (!membership) {
    throw new ApiError(403, 'Unauthorized');
  }

  const isAuthor = String(comment.userId) === String(req.user._id);
  const isPrivileged = ['Owner', 'Admin'].includes(membership.role);
  if (!isAuthor && !isPrivileged) {
    throw new ApiError(403, 'You can only delete your own comments');
  }

  await Comment.deleteOne({ _id: comment._id });

  emitToWorkspace(comment.workspaceId, 'comment:deleted', {
    taskId: String(comment.taskId),
    commentId: String(comment._id),
  });

  res.json({
    success: true,
    message: 'Comment deleted',
  });
});
