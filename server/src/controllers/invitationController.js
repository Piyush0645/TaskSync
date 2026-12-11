import { Invitation } from '../models/Invitation.js';
import { Workspace } from '../models/Workspace.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { generateInviteToken, hashInviteToken } from '../utils/tokens.js';
import { recordActivity } from '../utils/activityLogger.js';
import { createNotification } from '../utils/notificationService.js';
import { emitToWorkspace } from '../socket/index.js';
import { env } from '../config/env.js';
import { isValidEmail, isValidObjectId, sanitizeEmail } from '../utils/validators.js';

export const createInvitation = asyncHandler(async (req, res) => {
  const { invitedEmail = '', role = 'Member', expiresInDays = 7 } = req.body;

  if (!['Admin', 'Member'].includes(role)) {
    throw new ApiError(400, 'Invitation role must be Admin or Member');
  }

  if (req.membership.role === 'Admin' && role === 'Admin') {
    throw new ApiError(403, 'Only the workspace Owner can invite users as Admin');
  }

  const cleanEmail = invitedEmail ? sanitizeEmail(invitedEmail) : '';
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    throw new ApiError(400, 'Please enter a valid email address');
  }

  if (cleanEmail) {
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      const existingMember = await WorkspaceMember.findOne({
        workspaceId: req.workspaceId,
        userId: existingUser._id,
      });
      if (existingMember) {
        throw new ApiError(409, 'This user is already a member of the workspace');
      }
    }
  }

  const { rawToken, tokenHash } = generateInviteToken();
  const days = Math.min(30, Math.max(1, Number(expiresInDays) || 7));
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const invitation = await Invitation.create({
    workspaceId: req.workspaceId,
    invitedEmail: cleanEmail,
    invitedBy: req.user._id,
    tokenHash,
    role,
    expiresAt,
  });

  const workspace = await Workspace.findById(req.workspaceId).select('name');
  const inviteUrl = `${env.clientUrl.split(',')[0].trim()}/invite/${rawToken}`;

  // If invited user already has an account, send them an in-app notification
  if (cleanEmail) {
    const targetUser = await User.findOne({ email: cleanEmail });
    if (targetUser) {
      await createNotification({
        userId: targetUser._id,
        workspaceId: req.workspaceId,
        message: `${req.user.name} invited you to join "${workspace?.name || 'a workspace'}" as ${role}.`,
        type: 'invitation',
        link: `/invite/${rawToken}`,
      });
    }
  }

  await recordActivity({
    workspaceId: req.workspaceId,
    userId: req.user._id,
    action: 'invitation_created',
    description: cleanEmail
      ? `${req.user.name} invited ${cleanEmail} as ${role}`
      : `${req.user.name} generated a ${role} invitation link`,
  });

  res.status(201).json({
    success: true,
    message: 'Invitation created successfully',
    invitation: {
      _id: invitation._id,
      workspaceId: invitation.workspaceId,
      invitedEmail: invitation.invitedEmail,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      status: invitation.status,
      inviteUrl,
      token: rawToken,
    },
  });
});

export const listWorkspaceInvitations = asyncHandler(async (req, res) => {
  const invitations = await Invitation.find({ workspaceId: req.workspaceId })
    .populate('invitedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  const now = new Date();
  const formatted = invitations.map((inv) => ({
    ...inv,
    status:
      inv.status === 'pending' && inv.expiresAt < now ? 'expired' : inv.status,
  }));

  res.json({
    success: true,
    invitations: formatted,
  });
});

export const revokeInvitation = asyncHandler(async (req, res) => {
  const { invitationId } = req.params;
  if (!isValidObjectId(invitationId)) {
    throw new ApiError(400, 'Invalid invitationId');
  }

  const invitation = await Invitation.findOne({
    _id: invitationId,
    workspaceId: req.workspaceId,
  });

  if (!invitation) {
    throw new ApiError(404, 'Invitation not found');
  }

  if (invitation.status !== 'pending') {
    throw new ApiError(400, `Cannot revoke an invitation that is ${invitation.status}`);
  }

  invitation.status = 'revoked';
  await invitation.save();

  res.json({
    success: true,
    message: 'Invitation revoked',
    invitation,
  });
});

export const verifyInvitation = asyncHandler(async (req, res) => {
  const { token } = req.params;
  if (!token) {
    throw new ApiError(400, 'Invitation token is required');
  }

  const tokenHash = hashInviteToken(token);
  const invitation = await Invitation.findOne({ tokenHash })
    .populate('workspaceId', 'name description')
    .populate('invitedBy', 'name email');

  if (!invitation) {
    throw new ApiError(404, 'Invitation link is invalid');
  }

  if (invitation.status === 'revoked') {
    throw new ApiError(410, 'This invitation has been revoked');
  }
  if (invitation.status === 'accepted') {
    throw new ApiError(410, 'This invitation has already been used');
  }
  if (invitation.expiresAt < new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new ApiError(410, 'This invitation has expired');
  }

  res.json({
    success: true,
    invitation: {
      _id: invitation._id,
      workspace: invitation.workspaceId,
      invitedBy: invitation.invitedBy,
      invitedEmail: invitation.invitedEmail,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      status: invitation.status,
    },
  });
});

export const acceptInvitation = asyncHandler(async (req, res) => {
  const { token } = req.params;
  if (!token) {
    throw new ApiError(400, 'Invitation token is required');
  }

  const tokenHash = hashInviteToken(token);
  const invitation = await Invitation.findOne({ tokenHash });

  if (!invitation) {
    throw new ApiError(404, 'Invitation link is invalid');
  }
  if (invitation.status !== 'pending') {
    throw new ApiError(410, `This invitation is ${invitation.status}`);
  }
  if (invitation.expiresAt < new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new ApiError(410, 'This invitation has expired');
  }

  if (
    invitation.invitedEmail &&
    sanitizeEmail(invitation.invitedEmail) !== sanitizeEmail(req.user.email)
  ) {
    throw new ApiError(
      403,
      `This invitation was issued for ${invitation.invitedEmail}. Please sign in with that email.`
    );
  }

  const existingMembership = await WorkspaceMember.findOne({
    workspaceId: invitation.workspaceId,
    userId: req.user._id,
  });

  if (existingMembership) {
    return res.json({
      success: true,
      message: 'You are already a member of this workspace',
      workspaceId: invitation.workspaceId,
    });
  }

  const membership = await WorkspaceMember.create({
    workspaceId: invitation.workspaceId,
    userId: req.user._id,
    role: invitation.role,
  });

  invitation.status = 'accepted';
  invitation.acceptedBy = req.user._id;
  await invitation.save();

  await recordActivity({
    workspaceId: invitation.workspaceId,
    userId: req.user._id,
    action: 'member_joined',
    description: `${req.user.name} joined the workspace as ${invitation.role}`,
  });

  emitToWorkspace(invitation.workspaceId, 'member:joined', {
    memberId: String(membership._id),
    user: req.user.toPublicJSON(),
    role: membership.role,
  });

  res.json({
    success: true,
    message: 'Joined workspace successfully',
    workspaceId: invitation.workspaceId,
    role: membership.role,
  });
});
