import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const globalSearch = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 2) {
    return res.json({
      success: true,
      results: { tasks: [], projects: [], members: [] },
    });
  }

  const memberships = await WorkspaceMember.find({ userId: req.user._id }).select(
    'workspaceId'
  );
  const authorizedWorkspaceIds = memberships.map((m) => m.workspaceId);

  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const [tasks, projects, memberRows] = await Promise.all([
    Task.find({
      workspaceId: { $in: authorizedWorkspaceIds },
      $or: [{ title: regex }, { description: regex }, { labels: regex }],
    })
      .populate('projectId', 'name color')
      .populate('workspaceId', 'name')
      .limit(10)
      .lean(),
    Project.find({
      workspaceId: { $in: authorizedWorkspaceIds },
      $or: [{ name: regex }, { description: regex }],
    })
      .populate('workspaceId', 'name')
      .limit(8)
      .lean(),
    WorkspaceMember.find({
      workspaceId: { $in: authorizedWorkspaceIds },
    })
      .populate({
        path: 'userId',
        match: { $or: [{ name: regex }, { email: regex }, { jobTitle: regex }] },
        select: 'name email avatar jobTitle',
      })
      .populate('workspaceId', 'name')
      .lean(),
  ]);

  const members = [];
  const seenUsers = new Set();
  for (const row of memberRows) {
    if (!row.userId) continue;
    const uid = String(row.userId._id);
    if (seenUsers.has(uid)) continue;
    seenUsers.add(uid);
    members.push({
      ...row.userId,
      role: row.role,
      workspaceName: row.workspaceId?.name || '',
    });
    if (members.length >= 8) break;
  }

  res.json({
    success: true,
    results: { tasks, projects, members },
  });
});
