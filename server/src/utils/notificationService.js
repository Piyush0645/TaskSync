import { Notification } from '../models/Notification.js';
import { Task } from '../models/Task.js';
import { emitToUser } from '../socket/index.js';

export async function createNotification({
  userId,
  workspaceId = null,
  projectId = null,
  taskId = null,
  message,
  type = 'workspace',
  link = '',
}) {
  if (!userId) return null;

  const notification = await Notification.create({
    userId,
    workspaceId,
    projectId,
    taskId,
    message,
    type,
    link,
  });

  emitToUser(userId, 'notification:new', notification);
  return notification;
}

/**
 * Generates upcoming (next 24h) and overdue deadline notifications for a user
 * without duplicating notifications for the same task & type within 24 hours.
 */
export async function syncDeadlineNotificationsForUser(userId) {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const lookback = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const tasks = await Task.find({
    assignedTo: userId,
    status: { $ne: 'Completed' },
    dueDate: { $ne: null, $lte: in24Hours },
  }).select('_id workspaceId projectId title dueDate');

  if (!tasks.length) return [];

  const created = [];
  for (const task of tasks) {
    const isOverdue = task.dueDate < now;
    const type = isOverdue ? 'deadline_overdue' : 'deadline_upcoming';
    const existing = await Notification.findOne({
      userId,
      taskId: task._id,
      type,
      createdAt: { $gte: lookback },
    });
    if (existing) continue;

    const message = isOverdue
      ? `Task "${task.title}" is overdue.`
      : `Task "${task.title}" is due within 24 hours.`;

    const notif = await createNotification({
      userId,
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      message,
      type,
      link: `/tasks/${task._id}`,
    });
    if (notif) created.push(notif);
  }
  return created;
}
