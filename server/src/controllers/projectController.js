import { Project, PROJECT_STATUSES } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { Comment } from '../models/Comment.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { recordActivity } from '../utils/activityLogger.js';
import { emitToWorkspace } from '../socket/index.js';
import { isValidObjectId } from '../utils/validators.js';

async function attachProjectProgress(projects) {
  const projectIds = projects.map((p) => p._id);
  const stats = await Task.aggregate([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: '$projectId',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
        },
        overdueTasks: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Completed'] },
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', new Date()] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const statMap = new Map(stats.map((s) => [String(s._id), s]));

  return projects.map((proj) => {
    const plain = typeof proj.toObject === 'function' ? proj.toObject() : proj;
    const s = statMap.get(String(plain._id)) || {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
    };
    const progress =
      s.totalTasks > 0 ? Math.round((s.completedTasks / s.totalTasks) * 100) : 0;
    return {
      ...plain,
      totalTasks: s.totalTasks,
      completedTasks: s.completedTasks,
      inProgressTasks: s.inProgressTasks,
      overdueTasks: s.overdueTasks,
      progress,
    };
  });
}

export const createProject = asyncHandler(async (req, res) => {
  const {
    name,
    description = '',
    members = [],
    status = 'Active',
    startDate = null,
    dueDate = null,
    color = '#4f46e5',
  } = req.body;

  if (!name || String(name).trim().length < 2) {
    throw new ApiError(400, 'Project name must be at least 2 characters');
  }
  if (!PROJECT_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${PROJECT_STATUSES.join(', ')}`);
  }

  // Validate members belong to workspace
  const validMembers = new Set([String(req.user._id)]);
  if (Array.isArray(members) && members.length > 0) {
    const cleanIds = members.filter((id) => isValidObjectId(id));
    const wsMembers = await WorkspaceMember.find({
      workspaceId: req.workspaceId,
      userId: { $in: cleanIds },
    }).select('userId');
    wsMembers.forEach((m) => validMembers.add(String(m.userId)));
  }

  const project = await Project.create({
    workspaceId: req.workspaceId,
    name: String(name).trim(),
    description: String(description || '').trim(),
    createdBy: req.user._id,
    members: Array.from(validMembers),
    status,
    startDate: startDate ? new Date(startDate) : null,
    dueDate: dueDate ? new Date(dueDate) : null,
    color,
  });

  const populated = await Project.findById(project._id)
    .populate('createdBy', 'name email avatar')
    .populate('members', 'name email avatar');

  const [withProgress] = await attachProjectProgress([populated]);

  await recordActivity({
    workspaceId: req.workspaceId,
    projectId: project._id,
    userId: req.user._id,
    action: 'project_created',
    description: `${req.user.name} created project "${project.name}"`,
  });

  emitToWorkspace(req.workspaceId, 'project:created', withProgress);

  res.status(201).json({
    success: true,
    message: 'Project created successfully',
    project: withProgress,
  });
});

export const getWorkspaceProjects = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const query = { workspaceId: req.workspaceId };

  if (status && PROJECT_STATUSES.includes(status)) {
    query.status = status;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim(), 'i');
    query.$or = [{ name: regex }, { description: regex }];
  }

  const projects = await Project.find(query)
    .populate('createdBy', 'name email avatar')
    .populate('members', 'name email avatar')
    .sort({ createdAt: -1 })
    .lean();

  const withProgress = await attachProjectProgress(projects);

  res.json({
    success: true,
    projects: withProgress,
  });
});

export const getProjectById = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  if (!isValidObjectId(projectId)) {
    throw new ApiError(400, 'Invalid projectId');
  }

  const project = await Project.findOne({
    _id: projectId,
    workspaceId: req.workspaceId,
  })
    .populate('createdBy', 'name email avatar')
    .populate('members', 'name email avatar')
    .lean();

  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const [withProgress] = await attachProjectProgress([project]);

  res.json({
    success: true,
    project: withProgress,
  });
});

export const updateProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  if (!isValidObjectId(projectId)) {
    throw new ApiError(400, 'Invalid projectId');
  }

  const project = await Project.findOne({
    _id: projectId,
    workspaceId: req.workspaceId,
  });

  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const { name, description, members, status, startDate, dueDate, color } = req.body;

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Project name must be at least 2 characters');
    }
    project.name = trimmed;
  }
  if (description !== undefined) project.description = String(description).trim();
  if (status !== undefined) {
    if (!PROJECT_STATUSES.includes(status)) {
      throw new ApiError(400, `Status must be one of: ${PROJECT_STATUSES.join(', ')}`);
    }
    project.status = status;
  }
  if (startDate !== undefined) project.startDate = startDate ? new Date(startDate) : null;
  if (dueDate !== undefined) project.dueDate = dueDate ? new Date(dueDate) : null;
  if (color !== undefined) project.color = color;

  if (Array.isArray(members)) {
    const cleanIds = members.filter((id) => isValidObjectId(id));
    const wsMembers = await WorkspaceMember.find({
      workspaceId: req.workspaceId,
      userId: { $in: cleanIds },
    }).select('userId');
    project.members = wsMembers.map((m) => m.userId);
  }

  await project.save();

  const populated = await Project.findById(project._id)
    .populate('createdBy', 'name email avatar')
    .populate('members', 'name email avatar');

  const [withProgress] = await attachProjectProgress([populated]);

  await recordActivity({
    workspaceId: req.workspaceId,
    projectId: project._id,
    userId: req.user._id,
    action: 'project_updated',
    description: `${req.user.name} updated project "${project.name}"`,
  });

  emitToWorkspace(req.workspaceId, 'project:updated', withProgress);

  res.json({
    success: true,
    message: 'Project updated successfully',
    project: withProgress,
  });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  if (!isValidObjectId(projectId)) {
    throw new ApiError(400, 'Invalid projectId');
  }

  const project = await Project.findOne({
    _id: projectId,
    workspaceId: req.workspaceId,
  });

  if (!project) {
    throw new ApiError(404, 'Project not found');
  }

  const taskIds = await Task.find({ projectId: project._id }).distinct('_id');
  await Promise.all([
    Comment.deleteMany({ taskId: { $in: taskIds } }),
    Task.deleteMany({ projectId: project._id }),
    Project.deleteOne({ _id: project._id }),
  ]);

  await recordActivity({
    workspaceId: req.workspaceId,
    userId: req.user._id,
    action: 'project_deleted',
    description: `${req.user.name} deleted project "${project.name}"`,
  });

  emitToWorkspace(req.workspaceId, 'project:deleted', {
    projectId: String(project._id),
    workspaceId: String(req.workspaceId),
  });

  res.json({
    success: true,
    message: 'Project deleted successfully',
  });
});
