import { Project } from '../models/Project.js';
import { Task, TASK_STATUSES } from '../models/Task.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getWorkspaceAnalytics = asyncHandler(async (req, res) => {
  const workspaceId = req.workspaceId;
  const now = new Date();

  const [projects, tasks, members] = await Promise.all([
    Project.find({ workspaceId }).select('name status color dueDate').lean(),
    Task.find({ workspaceId })
      .populate('assignedTo', 'name email avatar')
      .select('title status priority dueDate completedAt updatedAt projectId assignedTo')
      .lean(),
    WorkspaceMember.find({ workspaceId })
      .populate('userId', 'name email avatar')
      .lean(),
  ]);

  const totalProjects = projects.length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length;
  const inReviewTasks = tasks.filter((t) => t.status === 'In Review').length;
  const todoTasks = tasks.filter((t) => t.status === 'To Do').length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < now
  ).length;

  const overallCompletionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Task status distribution pie chart
  const statusDistribution = TASK_STATUSES.map((status) => ({
    name: status,
    value: tasks.filter((t) => t.status === status).length,
  }));

  // Weekly task completion bar chart (last 7 days)
  const weeklyCompletion = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    dayStart.setDate(dayStart.getDate() - i);

    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);

    const count = tasks.filter((t) => {
      if (t.status !== 'Completed') return false;
      const doneDate = new Date(t.completedAt || t.updatedAt);
      return doneDate >= dayStart && doneDate <= dayEnd;
    }).length;

    weeklyCompletion.push({
      day: dayStart.toLocaleDateString('en-US', { weekday: 'short' }),
      date: dayStart.toISOString().slice(0, 10),
      completed: count,
    });
  }

  // Team workload chart
  const teamWorkload = members
    .filter((m) => m.userId)
    .map((m) => {
      const uid = String(m.userId._id);
      const userTasks = tasks.filter(
        (t) => t.assignedTo && String(t.assignedTo._id) === uid
      );
      return {
        userId: uid,
        name: m.userId.name.split(' ')[0],
        fullName: m.userId.name,
        total: userTasks.length,
        completed: userTasks.filter((t) => t.status === 'Completed').length,
        active: userTasks.filter((t) => t.status !== 'Completed').length,
      };
    });

  // Project progress visualization
  const projectProgress = projects.map((p) => {
    const pTasks = tasks.filter((t) => String(t.projectId) === String(p._id));
    const pCompleted = pTasks.filter((t) => t.status === 'Completed').length;
    const progress =
      pTasks.length > 0 ? Math.round((pCompleted / pTasks.length) * 100) : 0;
    return {
      _id: p._id,
      name: p.name,
      status: p.status,
      color: p.color,
      totalTasks: pTasks.length,
      completedTasks: pCompleted,
      progress,
    };
  });

  res.json({
    success: true,
    analytics: {
      summary: {
        totalProjects,
        totalTasks,
        completedTasks,
        pendingTasks,
        todoTasks,
        inProgressTasks,
        inReviewTasks,
        overdueTasks,
        teamMembers: members.length,
        overallCompletionPercentage,
      },
      statusDistribution,
      weeklyCompletion,
      teamWorkload,
      projectProgress,
    },
  });
});
