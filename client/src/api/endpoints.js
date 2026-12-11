import { api } from './axios';

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
};

export const workspaceAPI = {
  list: () => api.get('/workspaces'),
  create: (data) => api.post('/workspaces', data),
  get: (workspaceId) => api.get(`/workspaces/${workspaceId}`),
  update: (workspaceId, data) => api.put(`/workspaces/${workspaceId}`, data),
  remove: (workspaceId) => api.delete(`/workspaces/${workspaceId}`),
  members: (workspaceId) => api.get(`/workspaces/${workspaceId}/members`),
  updateMemberRole: (workspaceId, memberId, role) =>
    api.put(`/workspaces/${workspaceId}/members/${memberId}/role`, { role }),
  removeMember: (workspaceId, memberId) =>
    api.delete(`/workspaces/${workspaceId}/members/${memberId}`),
};

export const invitationAPI = {
  list: (workspaceId) => api.get(`/invitations/workspace/${workspaceId}`),
  create: (workspaceId, data) => api.post(`/invitations/workspace/${workspaceId}`, data),
  revoke: (workspaceId, invitationId) =>
    api.delete(`/invitations/workspace/${workspaceId}/${invitationId}`),
  verify: (token) => api.get(`/invitations/verify/${token}`),
  accept: (token) => api.post(`/invitations/accept/${token}`),
};

export const projectAPI = {
  list: (workspaceId, params) => api.get(`/projects/workspace/${workspaceId}`, { params }),
  create: (workspaceId, data) => api.post(`/projects/workspace/${workspaceId}`, data),
  get: (workspaceId, projectId) =>
    api.get(`/projects/workspace/${workspaceId}/${projectId}`),
  update: (workspaceId, projectId, data) =>
    api.put(`/projects/workspace/${workspaceId}/${projectId}`, data),
  remove: (workspaceId, projectId) =>
    api.delete(`/projects/workspace/${workspaceId}/${projectId}`),
};

export const taskAPI = {
  list: (workspaceId, params) => api.get(`/tasks/workspace/${workspaceId}`, { params }),
  myTasks: (params) => api.get('/tasks/my', { params }),
  create: (workspaceId, data) => api.post(`/tasks/workspace/${workspaceId}`, data),
  get: (taskId) => api.get(`/tasks/${taskId}`),
  update: (taskId, data) => api.put(`/tasks/${taskId}`, data),
  move: (taskId, data) => api.patch(`/tasks/${taskId}/move`, data),
  remove: (taskId) => api.delete(`/tasks/${taskId}`),
};

export const commentAPI = {
  list: (taskId) => api.get(`/comments/task/${taskId}`),
  create: (taskId, content) => api.post(`/comments/task/${taskId}`, { content }),
  remove: (commentId) => api.delete(`/comments/${commentId}`),
};

export const activityAPI = {
  list: (workspaceId, params) => api.get(`/activities/workspace/${workspaceId}`, { params }),
};

export const notificationAPI = {
  list: (params) => api.get('/notifications', { params }),
  markRead: (notificationId) => api.patch(`/notifications/${notificationId}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  remove: (notificationId) => api.delete(`/notifications/${notificationId}`),
};

export const analyticsAPI = {
  workspace: (workspaceId) => api.get(`/analytics/workspace/${workspaceId}`),
};

export const searchAPI = {
  global: (q) => api.get('/search', { params: { q } }),
};
