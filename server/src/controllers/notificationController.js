import { Notification } from '../models/Notification.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../middleware/errorHandler.js';
import { syncDeadlineNotificationsForUser } from '../utils/notificationService.js';
import { isValidObjectId, parsePagination } from '../utils/validators.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly } = req.query;
  const { page, limit, skip } = parsePagination(req.query);

  // Opportunistically check deadline alerts
  await syncDeadlineNotificationsForUser(req.user._id);

  const query = { userId: req.user._id };
  if (unreadOnly === 'true') {
    query.isRead = false;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(query)
      .populate('workspaceId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(query),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    notifications,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  if (!isValidObjectId(notificationId)) {
    throw new ApiError(400, 'Invalid notificationId');
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, userId: req.user._id },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }

  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    isRead: false,
  });

  res.json({
    success: true,
    notification,
    unreadCount,
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { isRead: true }
  );

  res.json({
    success: true,
    message: 'All notifications marked as read',
    unreadCount: 0,
  });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  if (!isValidObjectId(notificationId)) {
    throw new ApiError(400, 'Invalid notificationId');
  }

  const deleted = await Notification.findOneAndDelete({
    _id: notificationId,
    userId: req.user._id,
  });

  if (!deleted) {
    throw new ApiError(404, 'Notification not found');
  }

  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    isRead: false,
  });

  res.json({
    success: true,
    message: 'Notification removed',
    unreadCount,
  });
});
