import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useWorkspace } from './WorkspaceContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const {
    activeWorkspaceId,
    refreshWorkspaceDetails,
    refreshWorkspaces,
    setUnreadCount,
  } = useWorkspace();
  const toast = useToast();

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [reconnectTick, setReconnectTick] = useState(0);

  const joinedWsRef = useRef(null);
  const activeWsRef = useRef(activeWorkspaceId);
  activeWsRef.current = activeWorkspaceId;

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setConnected(false);
      setOnlineUserIds([]);
      joinedWsRef.current = null;
      return;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const s = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    let hasConnectedOnce = false;

    s.on('connect', () => {
      setConnected(true);
      if (activeWsRef.current) {
        s.emit('workspace:join', { workspaceId: activeWsRef.current }, (ack) => {
          if (ack?.ok) {
            joinedWsRef.current = activeWsRef.current;
            setOnlineUserIds(ack.onlineUserIds || []);
          }
        });
      }
      if (hasConnectedOnce) {
        // Refetch data after reconnection to stay consistent
        refreshWorkspaces();
        refreshWorkspaceDetails();
        setReconnectTick((prev) => prev + 1);
      }
      hasConnectedOnce = true;
    });

    s.on('disconnect', () => {
      setConnected(false);
    });

    s.on('presence:updated', (payload) => {
      if (payload?.workspaceId === activeWsRef.current) {
        setOnlineUserIds(payload.onlineUserIds || []);
      }
    });

    s.on('notification:new', (notification) => {
      setUnreadCount((prev) => prev + 1);
      if (notification?.message) {
        toast.info(notification.message);
      }
    });

    s.on('member:joined', () => {
      refreshWorkspaceDetails();
    });

    s.on('member:removed', () => {
      refreshWorkspaceDetails();
      refreshWorkspaces();
    });

    s.on('member:updated', () => {
      refreshWorkspaceDetails();
      refreshWorkspaces();
    });

    s.on('project:created', () => refreshWorkspaceDetails());
    s.on('project:updated', () => refreshWorkspaceDetails());
    s.on('project:deleted', () => refreshWorkspaceDetails());

    setSocket(s);

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
      setConnected(false);
      joinedWsRef.current = null;
    };
  }, [isAuthenticated, token]);

  // Switch Socket.IO room when active workspace changes
  useEffect(() => {
    if (!socket || !connected) return;

    const prevWs = joinedWsRef.current;
    if (prevWs && prevWs !== activeWorkspaceId) {
      socket.emit('workspace:leave', { workspaceId: prevWs });
      joinedWsRef.current = null;
      setOnlineUserIds([]);
    }

    if (activeWorkspaceId && joinedWsRef.current !== activeWorkspaceId) {
      socket.emit('workspace:join', { workspaceId: activeWorkspaceId }, (ack) => {
        if (ack?.ok) {
          joinedWsRef.current = activeWorkspaceId;
          setOnlineUserIds(ack.onlineUserIds || []);
        }
      });
    }
  }, [socket, connected, activeWorkspaceId]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        onlineUserIds,
        reconnectTick,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
