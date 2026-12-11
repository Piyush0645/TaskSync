import { Activity } from '../models/Activity.js';
import { emitToWorkspace } from '../socket/index.js';

export async function recordActivity({
  workspaceId,
  projectId = null,
  taskId = null,
  userId,
  action,
  description,
  changes = null,
}) {
  const activity = await Activity.create({
    workspaceId,
    projectId,
    taskId,
    userId,
    action,
    description,
    changes,
  });

  const populated = await Activity.findById(activity._id)
    .populate('userId', 'name email avatar')
    .populate('projectId', 'name color')
    .populate('taskId', 'title');

  emitToWorkspace(workspaceId, 'activity:created', populated);
  return populated;
}
