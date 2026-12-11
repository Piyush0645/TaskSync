import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './config/db.js';
import { User } from './models/User.js';
import { Workspace } from './models/Workspace.js';
import { WorkspaceMember } from './models/WorkspaceMember.js';
import { Project } from './models/Project.js';
import { Task } from './models/Task.js';
import { Comment } from './models/Comment.js';
import { Activity } from './models/Activity.js';
import { Notification } from './models/Notification.js';

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB. Clearing existing sample data...');

  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    WorkspaceMember.deleteMany({}),
    Project.deleteMany({}),
    Task.deleteMany({}),
    Comment.deleteMany({}),
    Activity.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Password123!', salt);

  const [rahul, priya, piyush, ananya] = await User.create([
    {
      name: 'Rahul Sharma',
      email: 'rahul@tasksync.dev',
      passwordHash,
      jobTitle: 'Engineering Lead',
    },
    {
      name: 'Priya Patel',
      email: 'priya@tasksync.dev',
      passwordHash,
      jobTitle: 'Backend Architect',
    },
    {
      name: 'Piyush Verma',
      email: 'piyush@tasksync.dev',
      passwordHash,
      jobTitle: 'Frontend Developer',
    },
    {
      name: 'Ananya Nair',
      email: 'ananya@tasksync.dev',
      passwordHash,
      jobTitle: 'Product Designer',
    },
  ]);

  const engWorkspace = await Workspace.create({
    name: 'TaskSync Core Engineering',
    description: 'Primary engineering workspace for product sprints, API services, and UI releases.',
    owner: rahul._id,
  });

  const designWorkspace = await Workspace.create({
    name: 'Design & Research Lab',
    description: 'UX research, design systems, and prototype reviews.',
    owner: ananya._id,
  });

  await WorkspaceMember.create([
    { workspaceId: engWorkspace._id, userId: rahul._id, role: 'Owner' },
    { workspaceId: engWorkspace._id, userId: priya._id, role: 'Admin' },
    { workspaceId: engWorkspace._id, userId: piyush._id, role: 'Member' },
    { workspaceId: engWorkspace._id, userId: ananya._id, role: 'Member' },
    { workspaceId: designWorkspace._id, userId: ananya._id, role: 'Owner' },
    { workspaceId: designWorkspace._id, userId: rahul._id, role: 'Member' },
  ]);

  const now = new Date();
  const day = 24 * 60 * 60 * 1000;

  const [projPlatform, projMobile, projSecurity] = await Project.create([
    {
      workspaceId: engWorkspace._id,
      name: 'Real-Time Collaboration Engine',
      description: 'Socket.IO workspace rooms, presence indicators, and optimistic Kanban updates.',
      createdBy: rahul._id,
      members: [rahul._id, priya._id, piyush._id],
      status: 'Active',
      startDate: new Date(now.getTime() - 14 * day),
      dueDate: new Date(now.getTime() + 14 * day),
      color: '#4f46e5',
    },
    {
      workspaceId: engWorkspace._id,
      name: 'Analytics & Reporting Suite',
      description: 'Interactive Recharts dashboard for sprint velocity, team workload, and overdue metrics.',
      createdBy: priya._id,
      members: [priya._id, piyush._id, ananya._id],
      status: 'Active',
      startDate: new Date(now.getTime() - 7 * day),
      dueDate: new Date(now.getTime() + 21 * day),
      color: '#0ea5e9',
    },
    {
      workspaceId: engWorkspace._id,
      name: 'Auth & Role Permissions Audit',
      description: 'JWT hardening, bcrypt password rotation, and workspace RBAC verification.',
      createdBy: rahul._id,
      members: [rahul._id, priya._id],
      status: 'Completed',
      startDate: new Date(now.getTime() - 25 * day),
      dueDate: new Date(now.getTime() - 2 * day),
      color: '#10b981',
    },
  ]);

  const tasks = await Task.create([
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      title: 'Design Login & Registration Flow',
      description: 'Create accessible auth forms with real-time validation and clear error banners.',
      assignedTo: ananya._id,
      createdBy: rahul._id,
      priority: 'High',
      status: 'Completed',
      labels: ['UI/UX', 'Auth'],
      subtasks: [
        { title: 'Create responsive form layout', completed: true },
        { title: 'Add validation states', completed: true },
      ],
      startDate: new Date(now.getTime() - 10 * day),
      dueDate: new Date(now.getTime() - 3 * day),
      completedAt: new Date(now.getTime() - 3 * day),
      position: 0,
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      title: 'Implement Socket.IO Workspace Rooms',
      description: 'Verify WorkspaceMember permissions before allowing clients to join workspace rooms.',
      assignedTo: priya._id,
      createdBy: rahul._id,
      priority: 'Urgent',
      status: 'Completed',
      labels: ['Backend', 'WebSockets'],
      subtasks: [
        { title: 'JWT socket handshake middleware', completed: true },
        { title: 'Presence tracking map', completed: true },
      ],
      startDate: new Date(now.getTime() - 8 * day),
      dueDate: new Date(now.getTime() - 1 * day),
      completedAt: new Date(now.getTime() - 1 * day),
      position: 1,
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      title: 'Build Drag-and-Drop Kanban Board',
      description: 'Use dnd-kit for smooth column transitions with optimistic updates and rollback on error.',
      assignedTo: piyush._id,
      createdBy: rahul._id,
      priority: 'High',
      status: 'In Progress',
      labels: ['Frontend', 'Kanban'],
      subtasks: [
        { title: 'Configure DndContext sensors', completed: true },
        { title: 'Implement column drop targets', completed: false },
      ],
      startDate: new Date(now.getTime() - 3 * day),
      dueDate: new Date(now.getTime() + 2 * day),
      position: 0,
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      title: 'Review Activity Timeline Event Payloads',
      description: 'Verify previous/new values are recorded cleanly when task statuses change.',
      assignedTo: rahul._id,
      createdBy: priya._id,
      priority: 'Medium',
      status: 'In Review',
      labels: ['API', 'Audit'],
      startDate: new Date(now.getTime() - 2 * day),
      dueDate: new Date(now.getTime() + 1 * day),
      position: 0,
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      title: 'Fix Overdue Deadline Alert Banner',
      description: 'Highlight overdue dates in red across Kanban cards, My Tasks, and Calendar view.',
      assignedTo: piyush._id,
      createdBy: rahul._id,
      priority: 'Urgent',
      status: 'To Do',
      labels: ['Bug', 'Frontend'],
      startDate: new Date(now.getTime() - 5 * day),
      dueDate: new Date(now.getTime() - 1 * day), // intentionally overdue!
      position: 0,
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projMobile._id,
      title: 'Build Recharts Weekly Completion Chart',
      description: 'Aggregate completed tasks over the past 7 days from MongoDB.',
      assignedTo: piyush._id,
      createdBy: priya._id,
      priority: 'Medium',
      status: 'To Do',
      labels: ['Analytics', 'Charts'],
      dueDate: new Date(now.getTime() + 5 * day),
      position: 1,
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projSecurity._id,
      title: 'Enforce RBAC Middleware on All Endpoints',
      description: 'Ensure Owner, Admin, and Member permissions are checked server-side.',
      assignedTo: priya._id,
      createdBy: rahul._id,
      priority: 'High',
      status: 'Completed',
      labels: ['Security'],
      completedAt: new Date(now.getTime() - 2 * day),
      dueDate: new Date(now.getTime() - 2 * day),
      position: 0,
    },
  ]);

  await Comment.create([
    {
      taskId: tasks[2]._id,
      workspaceId: engWorkspace._id,
      userId: rahul._id,
      content: 'Make sure failed PATCH requests snap the card back to its original column immediately.',
    },
    {
      taskId: tasks[2]._id,
      workspaceId: engWorkspace._id,
      userId: piyush._id,
      content: 'Confirmed! Implementing state snapshot & rollback in KanbanPage.',
    },
  ]);

  await Activity.create([
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      taskId: tasks[0]._id,
      userId: rahul._id,
      action: 'task_created',
      description: 'Rahul Sharma created the task "Design Login & Registration Flow"',
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      taskId: tasks[2]._id,
      userId: piyush._id,
      action: 'task_status_changed',
      description: 'Piyush Verma moved "Build Drag-and-Drop Kanban Board" to In Progress',
      changes: { field: 'status', from: 'To Do', to: 'In Progress' },
    },
    {
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      taskId: tasks[1]._id,
      userId: priya._id,
      action: 'task_completed',
      description: 'Priya Patel completed "Implement Socket.IO Workspace Rooms"',
      changes: { field: 'status', from: 'In Review', to: 'Completed' },
    },
  ]);

  await Notification.create([
    {
      userId: rahul._id,
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      taskId: tasks[3]._id,
      message: 'Priya Patel assigned you to "Review Activity Timeline Event Payloads".',
      type: 'task_assigned',
      link: `/tasks/${tasks[3]._id}`,
    },
    {
      userId: piyush._id,
      workspaceId: engWorkspace._id,
      projectId: projPlatform._id,
      taskId: tasks[4]._id,
      message: 'Task "Fix Overdue Deadline Alert Banner" is overdue.',
      type: 'deadline_overdue',
      link: `/tasks/${tasks[4]._id}`,
    },
  ]);

  console.log('Seed complete! Demo accounts (password: Password123!):');
  console.log('  Owner:  rahul@tasksync.dev');
  console.log('  Admin:  priya@tasksync.dev');
  console.log('  Member: piyush@tasksync.dev');
  console.log('  Member: ananya@tasksync.dev');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
