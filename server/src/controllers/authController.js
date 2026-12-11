import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { WorkspaceMember } from '../models/WorkspaceMember.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { signAccessToken } from '../utils/tokens.js';
import { isValidEmail, sanitizeEmail } from '../utils/validators.js';
import { syncDeadlineNotificationsForUser } from '../utils/notificationService.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, jobTitle } = req.body;

  if (!name || String(name).trim().length < 2) {
    throw new ApiError(400, 'Name must be at least 2 characters long');
  }
  const cleanEmail = sanitizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new ApiError(400, 'Please provide a valid email address');
  }
  if (!password || String(password).length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters long');
  }

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(String(password), salt);

  const user = await User.create({
    name: String(name).trim(),
    email: cleanEmail,
    passwordHash,
    jobTitle: jobTitle ? String(jobTitle).trim() : '',
  });

  // Create a default personal/starter workspace for immediate onboarding
  const defaultWorkspace = await Workspace.create({
    name: `${user.name.split(' ')[0]}'s Workspace`,
    description: 'Default workspace created automatically on signup',
    owner: user._id,
  });

  await WorkspaceMember.create({
    workspaceId: defaultWorkspace._id,
    userId: user._id,
    role: 'Owner',
  });

  const token = signAccessToken(user._id);

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    token,
    user: user.toPublicJSON(),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const cleanEmail = sanitizeEmail(email);
  if (!cleanEmail || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const user = await User.findOne({ email: cleanEmail }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(String(password), user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const token = signAccessToken(user._id);

  // Trigger non-blocking deadline notification check
  syncDeadlineNotificationsForUser(user._id).catch(() => {});

  res.json({
    success: true,
    message: 'Logged in successfully',
    token,
    user: user.toPublicJSON(),
  });
});

export const logout = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toPublicJSON(),
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, avatar, jobTitle } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Name must be at least 2 characters long');
    }
    user.name = trimmed;
  }
  if (avatar !== undefined) {
    user.avatar = String(avatar).trim();
  }
  if (jobTitle !== undefined) {
    user.jobTitle = String(jobTitle).trim();
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    user: user.toPublicJSON(),
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current password and new password are required');
  }
  if (String(newPassword).length < 6) {
    throw new ApiError(400, 'New password must be at least 6 characters long');
  }
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must differ from current password');
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await bcrypt.compare(String(currentPassword), user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  const salt = await bcrypt.genSalt(10);
  user.passwordHash = await bcrypt.hash(String(newPassword), salt);
  await user.save();

  res.json({
    success: true,
    message: 'Password changed successfully',
  });
});
