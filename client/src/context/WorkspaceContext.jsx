import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { workspaceAPI, projectAPI, notificationAPI } from '../api/endpoints';
import { useAuth } from './AuthContext';

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(() =>
    localStorage.getItem('tasksync_active_workspace')
  );
  const [members, setMembers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);

  const activeWorkspace =
    workspaces.find((w) => w._id === activeWorkspaceId) || workspaces[0] || null;

  const currentRole = activeWorkspace?.role || 'Member';
  const isOwner = currentRole === 'Owner';
  const isAdminOrOwner = currentRole === 'Owner' || currentRole === 'Admin';

  const fetchWorkspaces = useCallback(async () => {
    if (!isAuthenticated) {
      setWorkspaces([]);
      setMembers([]);
      setProjects([]);
      return [];
    }
    setLoadingWorkspaces(true);
    try {
      const { data } = await workspaceAPI.list();
      const list = data.workspaces || [];
      setWorkspaces(list);

      const stored = localStorage.getItem('tasksync_active_workspace');
      const exists = list.some((w) => w._id === stored);
      if (exists) {
        setActiveWorkspaceId(stored);
      } else if (list.length > 0) {
        setActiveWorkspaceId(list[0]._id);
        localStorage.setItem('tasksync_active_workspace', list[0]._id);
      } else {
        setActiveWorkspaceId(null);
      }
      return list;
    } finally {
      setLoadingWorkspaces(false);
    }
  }, [isAuthenticated]);

  const fetchWorkspaceDetails = useCallback(async (wsId) => {
    if (!wsId) {
      setMembers([]);
      setProjects([]);
      return;
    }
    try {
      const [membersRes, projectsRes] = await Promise.all([
        workspaceAPI.members(wsId),
        projectAPI.list(wsId),
      ]);
      setMembers(membersRes.data.members || []);
      setProjects(projectsRes.data.projects || []);
    } catch {
      // Handled gracefully if workspace changed
    }
  }, []);

  const fetchUnreadNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const { data } = await notificationAPI.list({ limit: 1 });
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchWorkspaces();
      fetchUnreadNotifications();
    } else {
      setWorkspaces([]);
      setMembers([]);
      setProjects([]);
      setUnreadCount(0);
    }
  }, [isAuthenticated, fetchWorkspaces, fetchUnreadNotifications]);

  useEffect(() => {
    if (activeWorkspace?._id) {
      fetchWorkspaceDetails(activeWorkspace._id);
    } else {
      setMembers([]);
      setProjects([]);
    }
  }, [activeWorkspace?._id, fetchWorkspaceDetails]);

  const selectWorkspace = (workspaceId) => {
    setActiveWorkspaceId(workspaceId);
    localStorage.setItem('tasksync_active_workspace', workspaceId);
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        activeWorkspaceId: activeWorkspace?._id || null,
        currentRole,
        isOwner,
        isAdminOrOwner,
        members,
        setMembers,
        projects,
        setProjects,
        unreadCount,
        setUnreadCount,
        loadingWorkspaces,
        selectWorkspace,
        refreshWorkspaces: fetchWorkspaces,
        refreshWorkspaceDetails: () =>
          activeWorkspace?._id && fetchWorkspaceDetails(activeWorkspace._id),
        refreshUnreadCount: fetchUnreadNotifications,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
