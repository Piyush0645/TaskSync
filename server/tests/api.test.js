import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { initSocketIO } from '../src/socket/index.js';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { WorkspaceMember } from '../src/models/WorkspaceMember.js';
import { Project } from '../src/models/Project.js';
import { Task } from '../src/models/Task.js';
import { Comment } from '../src/models/Comment.js';
import { Activity } from '../src/models/Activity.js';
import { Notification } from '../src/models/Notification.js';
import { Invitation } from '../src/models/Invitation.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/tasksync_test';

let server;
let baseUrl;

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await mongoose.connect(TEST_DB_URI);
  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    WorkspaceMember.deleteMany({}),
    Project.deleteMany({}),
    Task.deleteMany({}),
    Comment.deleteMany({}),
    Activity.deleteMany({}),
    Notification.deleteMany({}),
    Invitation.deleteMany({}),
  ]);

  const app = createApp();
  server = http.createServer(app);
  initSocketIO(server);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('TaskSync end-to-end API, RBAC, Kanban, Activity, and Analytics flow', async () => {
  // 1. Register Owner & Member
  const ownerReg = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: { name: 'Owner User', email: 'owner@test.dev', password: 'Password123!' },
  });
  assert.equal(ownerReg.status, 201);
  assert.ok(ownerReg.data.token);
  const ownerToken = ownerReg.data.token;

  const memberReg = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: { name: 'Member User', email: 'member@test.dev', password: 'Password123!' },
  });
  assert.equal(memberReg.status, 201);
  const memberToken = memberReg.data.token;
  const memberId = memberReg.data.user._id;

  // 2. Owner creates a workspace
  const wsRes = await apiFetch('/api/workspaces', {
    method: 'POST',
    token: ownerToken,
    body: { name: 'Engineering Test', description: 'Test workspace' },
  });
  assert.equal(wsRes.status, 201);
  const workspaceId = wsRes.data.workspace._id;

  // 3. Unauthorized member cannot access Owner's workspace
  const unauthProj = await apiFetch(`/api/projects/workspace/${workspaceId}`, {
    token: memberToken,
  });
  assert.equal(unauthProj.status, 403);

  // 4. Owner generates invitation & Member accepts
  const invRes = await apiFetch(`/api/invitations/workspace/${workspaceId}`, {
    method: 'POST',
    token: ownerToken,
    body: { invitedEmail: 'member@test.dev', role: 'Member' },
  });
  assert.equal(invRes.status, 201);
  const inviteToken = invRes.data.invitation.token;

  const acceptRes = await apiFetch(`/api/invitations/accept/${inviteToken}`, {
    method: 'POST',
    token: memberToken,
  });
  assert.equal(acceptRes.status, 200);

  // 5. Member cannot create a project (only Owner/Admin)
  const forbiddenProj = await apiFetch(`/api/projects/workspace/${workspaceId}`, {
    method: 'POST',
    token: memberToken,
    body: { name: 'Forbidden Project' },
  });
  assert.equal(forbiddenProj.status, 403);

  // 6. Owner creates a project
  const projRes = await apiFetch(`/api/projects/workspace/${workspaceId}`, {
    method: 'POST',
    token: ownerToken,
    body: { name: 'Core Platform', status: 'Active' },
  });
  assert.equal(projRes.status, 201);
  const projectId = projRes.data.project._id;

  // 7. Owner creates a task assigned to Member
  const taskRes = await apiFetch(`/api/tasks/workspace/${workspaceId}`, {
    method: 'POST',
    token: ownerToken,
    body: {
      projectId,
      title: 'Implement Kanban Sync',
      priority: 'High',
      status: 'To Do',
      assignedTo: memberId,
      subtasks: [{ title: 'Step 1', completed: false }],
    },
  });
  assert.equal(taskRes.status, 201);
  const taskId = taskRes.data.task._id;

  // 8. Member moves assigned task to Completed
  const moveRes = await apiFetch(`/api/tasks/${taskId}/move`, {
    method: 'PATCH',
    token: memberToken,
    body: { status: 'Completed', position: 0 },
  });
  assert.equal(moveRes.status, 200);
  assert.equal(moveRes.data.task.status, 'Completed');

  // 9. Member adds comment
  const commRes = await apiFetch(`/api/comments/task/${taskId}`, {
    method: 'POST',
    token: memberToken,
    body: { content: 'Completed and verified!' },
  });
  assert.equal(commRes.status, 201);

  // 10. Check project auto-calculated 100% progress & analytics
  const projGet = await apiFetch(`/api/projects/workspace/${workspaceId}/${projectId}`, {
    token: ownerToken,
  });
  assert.equal(projGet.status, 200);
  assert.equal(projGet.data.project.progress, 100);

  const anaRes = await apiFetch(`/api/analytics/workspace/${workspaceId}`, {
    token: ownerToken,
  });
  assert.equal(anaRes.status, 200);
  assert.equal(anaRes.data.analytics.summary.completedTasks, 1);
  assert.equal(anaRes.data.analytics.summary.overallCompletionPercentage, 100);

  // 11. Check activity timeline recorded entries
  const actRes = await apiFetch(`/api/activities/workspace/${workspaceId}`, {
    token: ownerToken,
  });
  assert.equal(actRes.status, 200);
  assert.ok(actRes.data.activities.length >= 4);

  // 12. Member received assignment notification
  const notifRes = await apiFetch('/api/notifications', { token: memberToken });
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.data.notifications.length >= 1);
});
