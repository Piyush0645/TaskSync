import mongoose from 'mongoose';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { ApiError } from './errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function requireWorkspaceRole(allowedRoles = ['Owner', 'Admin', 'Member']) {
  return asyncHandler(async (req, _res, next) => {
    const workspaceId =
      req.params.workspaceId || req.body.workspaceId || req.query.workspaceId;

    if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
      throw new ApiError(400, 'A valid workspaceId is required');
    }

    const membership = await WorkspaceMember.findOne({
      workspaceId,
      userId: req.user._id,
    });

    if (!membership) {
      throw new ApiError(403, 'You are not a member of this workspace');
    }

    if (!allowedRoles.includes(membership.role)) {
      throw new ApiError(
        403,
        `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}`
      );
    }

    req.membership = membership;
    req.workspaceId = workspaceId;
    next();
  });
}
