import { Activity } from '../models/Activity.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isValidObjectId, parsePagination } from '../utils/validators.js';

export const getWorkspaceActivities = asyncHandler(async (req, res) => {
  const { projectId, taskId, action } = req.query;
  const { page, limit, skip } = parsePagination(req.query);

  const query = { workspaceId: req.workspaceId };
  if (projectId && isValidObjectId(projectId)) query.projectId = projectId;
  if (taskId && isValidObjectId(taskId)) query.taskId = taskId;
  if (action && String(action).trim()) query.action = String(action).trim();

  const [activities, total] = await Promise.all([
    Activity.find(query)
      .populate('userId', 'name email avatar')
      .populate('projectId', 'name color')
      .populate('taskId', 'title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Activity.countDocuments(query),
  ]);

  res.json({
    success: true,
    activities,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});
