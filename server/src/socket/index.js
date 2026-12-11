import { Server } from 'socket.io';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { User } from '../models/User.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';

let ioInstance = null;

// Map<workspaceId, Map<userId, Set<socketId>>>
const workspacePresence = new Map();

export function getIO() {
  return ioInstance;
}

export function getWorkspaceOnlineUserIds(workspaceId) {
  const wsMap = workspacePresence.get(String(workspaceId));
  if (!wsMap) return [];
  return Array.from(wsMap.keys());
}

function addUserToWorkspacePresence(workspaceId, userId, socketId) {
  const wsKey = String(workspaceId);
  const userKey = String(userId);
  if (!workspacePresence.has(wsKey)) {
    workspacePresence.set(wsKey, new Map());
  }
  const wsMap = workspacePresence.get(wsKey);
  if (!wsMap.has(userKey)) {
    wsMap.set(userKey, new Set());
  }
  wsMap.get(userKey).add(socketId);
}

function removeSocketFromWorkspacePresence(workspaceId, userId, socketId) {
  const wsKey = String(workspaceId);
  const userKey = String(userId);
  const wsMap = workspacePresence.get(wsKey);
  if (!wsMap) return false;
  const sockets = wsMap.get(userKey);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    wsMap.delete(userKey);
  }
  if (wsMap.size === 0) {
    workspacePresence.delete(wsKey);
  }
  return true;
}

function emitPresence(io, workspaceId) {
  const onlineUserIds = getWorkspaceOnlineUserIds(workspaceId);
  io.to(`workspace:${workspaceId}`).emit('presence:updated', {
    workspaceId: String(workspaceId),
    onlineUserIds,
  });
}

export function initSocketIO(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub);
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = user;
      socket.joinedWorkspaces = new Set();
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    // Personal room for direct user notifications
    socket.join(`user:${userId}`);

    socket.on('workspace:join', async ({ workspaceId } = {}, callback) => {
      try {
        if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
          if (typeof callback === 'function') {
            callback({ ok: false, message: 'Invalid workspaceId' });
          }
          return;
        }

        const membership = await WorkspaceMember.findOne({
          workspaceId,
          userId: socket.user._id,
        });

        if (!membership) {
          if (typeof callback === 'function') {
            callback({ ok: false, message: 'Unauthorized workspace access' });
          }
          return;
        }

        const roomName = `workspace:${workspaceId}`;
        if (!socket.joinedWorkspaces.has(String(workspaceId))) {
          await socket.join(roomName);
          socket.joinedWorkspaces.add(String(workspaceId));
        }

        addUserToWorkspacePresence(workspaceId, userId, socket.id);
        emitPresence(io, workspaceId);

        if (typeof callback === 'function') {
          callback({
            ok: true,
            workspaceId: String(workspaceId),
            onlineUserIds: getWorkspaceOnlineUserIds(workspaceId),
          });
        }
      } catch (err) {
        if (typeof callback === 'function') {
          callback({ ok: false, message: err.message || 'Failed to join workspace' });
        }
      }
    });

    socket.on('workspace:leave', async ({ workspaceId } = {}, callback) => {
      if (!workspaceId) return;
      const wsKey = String(workspaceId);
      const roomName = `workspace:${wsKey}`;
      await socket.leave(roomName);
      socket.joinedWorkspaces.delete(wsKey);
      removeSocketFromWorkspacePresence(wsKey, userId, socket.id);
      emitPresence(io, wsKey);

      if (typeof callback === 'function') {
        callback({ ok: true });
      }
    });

    socket.on('disconnect', () => {
      for (const wsKey of socket.joinedWorkspaces) {
        removeSocketFromWorkspacePresence(wsKey, userId, socket.id);
        emitPresence(io, wsKey);
      }
      socket.joinedWorkspaces.clear();
    });
  });

  ioInstance = io;
  return io;
}

export function emitToWorkspace(workspaceId, event, payload) {
  if (!ioInstance || !workspaceId) return;
  ioInstance.to(`workspace:${String(workspaceId)}`).emit(event, payload);
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}
