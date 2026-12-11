import { Task, TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { Comment } from '../models/Comment.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { recordActivity } from '../utils/activityLogger.js';
import { createNotification } from '../utils/notificationService.js';
import { emitToWorkspace } from '../socket/index.js';
import { isValidObjectId } from '../utils/validators.js';

const PRIORITY_RANK = { Urgent: 4, High: 3, Medium: 2, Low: 1 };

async function getPopulatedTask(taskId) {
  return Task.findById(taskId)
    .populate('assignedTo', 'name email avatar jobTitle')
    .populate('createdBy', 'name email avatar')
    .populate('projectId', 'name color status');
}

function canMemberModifyTask(membership, task, userId) {
  if (['Owner', 'Admin'].includes(membership.role)) return true;
  const uid = String(userId);
  return (
    String(task.createdBy?._id || task.createdBy) === uid ||
    String(task.assignedTo?._id || task.assignedTo) === uid
  );
}

export const createTask = asyncHandler(async (req, res) => {
  const {
    projectId,
    title,
    description = '',
    assignedTo = null,
    priority = 'Medium',
    status = 'To Do',
    labels = [],
    subtasks = [],
    startDate = null,
    dueDate = null,
  } = req.body;

  if (!isValidObjectId(projectId)) {
    throw new ApiError(400, 'A valid projectId is required');
  }
  if (!title || String(title).trim().length < 2) {
    throw new ApiError(400, 'Task title must be at least 2 characters');
  }
  if (!TASK_PRIORITIES.includes(priority)) {
    throw new ApiError(400, `Priority must be one of: ${TASK_PRIORITIES.join(', ')}`);
  }
  if (!TASK_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${TASK_STATUSES.join(', ')}`);
  }

  const project = await Project.findOne({
    _id: projectId,
    workspaceId: req.workspaceId,
  });
  if (!project) {
    throw new ApiError(404, 'Project not found in this workspace');
  }

  // Only Owner/Admin can assign tasks to other members; Members can self-assign or leave unassigned
  let finalAssignee = null;
  if (assignedTo) {
    if (!isValidObjectId(assignedTo)) {
      throw new ApiError(400, 'Invalid assignedTo user ID');
    }
    if (
      req.membership.role === 'Member' &&
      String(assignedTo) !== String(req.user._id)
    ) {
      throw new ApiError(403, 'Members can only assign tasks to themselves');
    }
    const assigneeMember = await WorkspaceMember.findOne({
      workspaceId: req.workspaceId,
      userId: assignedTo,
    });
    if (!assigneeMember) {
      throw new ApiError(400, 'Assigned user is not a member of this workspace');
    }
    finalAssignee = assignedTo;
  }

  const maxPosTask = await Task.findOne({
    workspaceId: req.workspaceId,
    projectId,
    status,
  })
    .sort({ position: -1 })
    .select('position');

  const position = maxPosTask ? maxPosTask.position + 1 : 0;

  const cleanSubtasks = Array.isArray(subtasks)
    ? subtasks
        .filter((st) => st && String(st.title || '').trim())
        .map((st) => ({
          title: String(st.title).trim(),
          completed: Boolean(st.completed),
        }))
    : [];

  const cleanLabels = Array.isArray(labels)
    ? labels.map((l) => String(l).trim()).filter(Boolean)
    : [];

  const task = await Task.create({
    workspaceId: req.workspaceId,
    projectId,
    title: String(title).trim(),
    description: String(description || '').trim(),
    assignedTo: finalAssignee,
    createdBy: req.user._id,
    priority,
    status,
    labels: cleanLabels,
    subtasks: cleanSubtasks,
    startDate: startDate ? new Date(startDate) : null,
    dueDate: dueDate ? new Date(dueDate) : null,
    position,
    completedAt: status === 'Completed' ? new Date() : null,
  });

  const populated = await getPopulatedTask(task._id);

  await recordActivity({
    workspaceId: req.workspaceId,
    projectId: project._id,
    taskId: task._id,
    userId: req.user._id,
    action: 'task_created',
    description: `${req.user.name} created the task "${task.title}"`,
  });

  if (finalAssignee && String(finalAssignee) !== String(req.user._id)) {
    await createNotification({
      userId: finalAssignee,
      workspaceId: req.workspaceId,
      projectId: project._id,
      taskId: task._id,
      message: `${req.user.name} assigned you to "${task.title}".`,
      type: 'task_assigned',
      link: `/tasks/${task._id}`,
    });
  }

  emitToWorkspace(req.workspaceId, 'task:created', populated);

  res.status(201).json({
    success: true,
    message: 'Task created successfully',
    task: populated,
  });
});

export const getWorkspaceTasks = asyncHandler(async (req, res) => {
  const {
    projectId,
    status,
    priority,
    assignedTo,
    search,
    overdue,
    sortBy = 'position',
    sortOrder = 'asc',
  } = req.query;

  const query = { workspaceId: req.workspaceId };

  if (projectId && isValidObjectId(projectId)) query.projectId = projectId;
  if (status && TASK_STATUSES.includes(status)) query.status = status;
  if (priority && TASK_PRIORITIES.includes(priority)) query.priority = priority;
  if (assignedTo === 'unassigned') {
    query.assignedTo = null;
  } else if (assignedTo && isValidObjectId(assignedTo)) {
    query.assignedTo = assignedTo;
  }
  if (overdue === 'true') {
    query.status = { $ne: 'Completed' };
    query.dueDate = { $ne: null, $lt: new Date() };
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim(), 'i');
    query.$or = [{ title: regex }, { description: regex }, { labels: regex }];
  }

  let tasks = await Task.find(query)
    .populate('assignedTo', 'name email avatar jobTitle')
    .populate('createdBy', 'name email avatar')
    .populate('projectId', 'name color status')
    .lean();

  const dir = sortOrder === 'desc' ? -1 : 1;
  tasks.sort((a, b) => {
    if (sortBy === 'priority') {
      return (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) * dir;
    }
    if (sortBy === 'dueDate') {
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return (da - db) * dir;
    }
    if (sortBy === 'createdAt') {
      return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
    }
    return (a.position - b.position) * dir;
  });

  res.json({
    success: true,
    tasks,
  });
});

export const getMyTasks = asyncHandler(async (req, res) => {
  const { workspaceId, status, priority, search, overdue, sortBy = 'dueDate' } = req.query;
  const memberships = await WorkspaceMember.find({ userId: req.user._id }).select('workspaceId');
  const authorizedWsIds = memberships.map((m) => String(m.workspaceId));

  const query = {
    assignedTo: req.user._id,
    workspaceId:
      workspaceId && authorizedWsIds.includes(String(workspaceId))
        ? workspaceId
        : { $in: authorizedWsIds },
  };

  if (status && TASK_STATUSES.includes(status)) query.status = status;
  if (priority && TASK_PRIORITIES.includes(priority)) query.priority = priority;
  if (overdue === 'true') {
    query.status = { $ne: 'Completed' };
    query.dueDate = { $ne: null, $lt: new Date() };
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim(), 'i');
    query.$or = [{ title: regex }, { description: regex }, { labels: regex }];
  }

  const tasks = await Task.find(query)
    .populate('assignedTo', 'name email avatar')
    .populate('createdBy', 'name email avatar')
    .populate('projectId', 'name color')
    .populate('workspaceId', 'name')
    .lean();

  tasks.sort((a, b) => {
    if (sortBy === 'priority') {
      return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
    }
    const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    return da - db;
  });

  res.json({
    success: true,
    tasks,
  });
});

export const getTaskById = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  if (!isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid taskId');
  }

  const task = await Task.findById(taskId)
    .populate('assignedTo', 'name email avatar jobTitle')
    .populate('createdBy', 'name email avatar')
    .populate('projectId', 'name color status')
    .populate('workspaceId', 'name');

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId: task.workspaceId?._id || task.workspaceId,
    userId: req.user._id,
  });

  if (!membership) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  res.json({
    success: true,
    task,
    role: membership.role,
  });
});

export const updateTask = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  if (!isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid taskId');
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

  if (!canMemberModifyTask(membership, task, req.user._id)) {
    throw new ApiError(403, 'You only have permission to update tasks assigned to or created by you');
  }

  const {
    title,
    description,
    assignedTo,
    priority,
    status,
    labels,
    subtasks,
    startDate,
    dueDate,
    projectId,
  } = req.body;

  const previousStatus = task.status;
  const previousAssignee = task.assignedTo ? String(task.assignedTo) : null;

  if (title !== undefined) {
    const trimmed = String(title).trim();
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Task title must be at least 2 characters');
    }
    task.title = trimmed;
  }
  if (description !== undefined) task.description = String(description).trim();
  if (priority !== undefined) {
    if (!TASK_PRIORITIES.includes(priority)) {
      throw new ApiError(400, `Priority must be one of: ${TASK_PRIORITIES.join(', ')}`);
    }
    task.priority = priority;
  }
  if (status !== undefined) {
    if (!TASK_STATUSES.includes(status)) {
      throw new ApiError(400, `Status must be one of: ${TASK_STATUSES.join(', ')}`);
    }
    task.status = status;
    task.completedAt = status === 'Completed' ? task.completedAt || new Date() : null;
  }
  if (labels !== undefined && Array.isArray(labels)) {
    task.labels = labels.map((l) => String(l).trim()).filter(Boolean);
  }
  if (subtasks !== undefined && Array.isArray(subtasks)) {
    task.subtasks = subtasks
      .filter((st) => st && String(st.title || '').trim())
      .map((st) => ({
        ...(st._id ? { _id: st._id } : {}),
        title: String(st.title).trim(),
        completed: Boolean(st.completed),
      }));
  }
  if (startDate !== undefined) task.startDate = startDate ? new Date(startDate) : null;
  if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : null;
  if (projectId !== undefined && isValidObjectId(projectId)) {
    const proj = await Project.findOne({ _id: projectId, workspaceId: task.workspaceId });
    if (!proj) throw new ApiError(404, 'Target project not found in workspace');
    task.projectId = projectId;
  }

  if (assignedTo !== undefined) {
    if (assignedTo === null || assignedTo === '') {
      if (membership.role === 'Member' && previousAssignee && previousAssignee !== String(req.user._id)) {
        throw new ApiError(403, 'Members cannot unassign other team members');
      }
      task.assignedTo = null;
    } else {
      if (!isValidObjectId(assignedTo)) {
        throw new ApiError(400, 'Invalid assignedTo user ID');
      }
      if (membership.role === 'Member' && String(assignedTo) !== String(req.user._id)) {
        throw new ApiError(403, 'Members cannot assign tasks to other members');
      }
      const assigneeMember = await WorkspaceMember.findOne({
        workspaceId: task.workspaceId,
        userId: assignedTo,
      });
      if (!assigneeMember) {
        throw new ApiError(400, 'Assigned user is not a member of this workspace');
      }
      task.assignedTo = assignedTo;
    }
  }

  await task.save();
  const populated = await getPopulatedTask(task._id);

  // Activity logging
  const newAssignee = task.assignedTo ? String(task.assignedTo) : null;
  if (status !== undefined && status !== previousStatus) {
    const isCompleted = status === 'Completed';
    await recordActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: isCompleted ? 'task_completed' : 'task_status_changed',
      description: isCompleted
        ? `${req.user.name} completed "${task.title}"`
        : `${req.user.name} moved "${task.title}" from ${previousStatus} to ${status}`,
      changes: { field: 'status', from: previousStatus, to: status },
    });

    emitToWorkspace(task.workspaceId, 'task:statusChanged', {
      task: populated,
      previousStatus,
      newStatus: status,
    });

    if (newAssignee && newAssignee !== String(req.user._id)) {
      await createNotification({
        userId: newAssignee,
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        message: `${req.user.name} moved "${task.title}" to ${status}.`,
        type: 'task_status',
        link: `/tasks/${task._id}`,
      });
    }
  } else if (newAssignee !== previousAssignee && newAssignee) {
    await recordActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: 'task_assigned',
      description: `${req.user.name} assigned "${task.title}" to ${populated.assignedTo?.name || 'a member'}`,
      changes: { field: 'assignedTo', from: previousAssignee, to: newAssignee },
    });
  } else {
    await recordActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: 'task_updated',
      description: `${req.user.name} updated the task "${task.title}"`,
    });
  }

  if (newAssignee && newAssignee !== previousAssignee && newAssignee !== String(req.user._id)) {
    await createNotification({
      userId: newAssignee,
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      message: `${req.user.name} assigned you to "${task.title}".`,
      type: 'task_assigned',
      link: `/tasks/${task._id}`,
    });
  }

  emitToWorkspace(task.workspaceId, 'task:updated', populated);

  res.json({
    success: true,
    message: 'Task updated successfully',
    task: populated,
  });
});

export const moveTask = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  const { status, position = 0 } = req.body;

  if (!isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid taskId');
  }
  if (!TASK_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${TASK_STATUSES.join(', ')}`);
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

  if (!canMemberModifyTask(membership, task, req.user._id)) {
    throw new ApiError(403, 'You can only move tasks assigned to or created by you');
  }

  const previousStatus = task.status;
  const targetStatus = status;
  const targetPosition = Math.max(0, Number(position) || 0);

  // Reorder target column tasks cleanly
  const columnTasks = await Task.find({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    status: targetStatus,
    _id: { $ne: task._id },
  }).sort({ position: 1 });

  const clampedPos = Math.min(targetPosition, columnTasks.length);
  columnTasks.splice(clampedPos, 0, task);

  task.status = targetStatus;
  task.completedAt = targetStatus === 'Completed' ? task.completedAt || new Date() : null;

  await Promise.all(
    columnTasks.map((t, idx) => {
      t.position = idx;
      return t.save();
    })
  );

  const populated = await getPopulatedTask(task._id);

  if (previousStatus !== targetStatus) {
    const isCompleted = targetStatus === 'Completed';
    await recordActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: isCompleted ? 'task_completed' : 'task_status_changed',
      description: isCompleted
        ? `${req.user.name} completed "${task.title}"`
        : `${req.user.name} moved "${task.title}" to ${targetStatus}`,
      changes: { field: 'status', from: previousStatus, to: targetStatus },
    });

    if (task.assignedTo && String(task.assignedTo) !== String(req.user._id)) {
      await createNotification({
        userId: task.assignedTo,
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        message: `${req.user.name} moved "${task.title}" to ${targetStatus}.`,
        type: 'task_status',
        link: `/tasks/${task._id}`,
      });
    }
  }

  emitToWorkspace(task.workspaceId, 'task:statusChanged', {
    task: populated,
    previousStatus,
    newStatus: targetStatus,
    position: clampedPos,
  });

  res.json({
    success: true,
    message: 'Task moved successfully',
    task: populated,
  });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const { taskId } = req.params;
  if (!isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid taskId');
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

  if (
    membership.role === 'Member' &&
    String(task.createdBy) !== String(req.user._id)
  ) {
    throw new ApiError(403, 'Only Owners, Admins, or the task creator can delete this task');
  }

  await Promise.all([
    Comment.deleteMany({ taskId: task._id }),
    Task.deleteOne({ _id: task._id }),
  ]);

  await recordActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    userId: req.user._id,
    action: 'task_deleted',
    description: `${req.user.name} deleted the task "${task.title}"`,
  });

  emitToWorkspace(task.workspaceId, 'task:deleted', {
    taskId: String(task._id),
    projectId: String(task.projectId),
    workspaceId: String(task.workspaceId),
  });

  res.json({
    success: true,
    message: 'Task deleted successfully',
  });
});
