const {
  getUnreadNotifications,
  markNotificationsAsSeen,
  deleteOldNotifications,
} = require("../utils/notificationService");
const Notification = require("../models/notificationModel");

/**
 * Get all notifications for the authenticated user
 * @route GET /api/v1/notifications
 */
exports.getNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, seen } = req.query;

    const query = { user: req.user.id };

    // Filter by seen status if provided
    if (seen !== undefined) {
      query.seen = seen === "true";
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const count = await Notification.countDocuments(query);

    res.status(200).json({
      status: "success",
      data: {
        notifications,
        totalPages: Math.ceil(count / limit),
        currentPage: parseInt(page),
        total: count,
        unreadCount: await Notification.countDocuments({
          user: req.user.id,
          seen: false,
        }),
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * Get unread notifications count
 * @route GET /api/v1/notifications/unread-count
 */
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      user: req.user.id,
      seen: false,
    });

    res.status(200).json({
      status: "success",
      data: { unreadCount: count },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * Mark notifications as seen
 * @route PATCH /api/v1/notifications/mark-seen
 */
exports.markAsSeen = async (req, res) => {
  try {
    const { notificationIds } = req.body;

    if (!notificationIds || !Array.isArray(notificationIds)) {
      return res.status(400).json({
        status: "error",
        message: "notificationIds array is required",
      });
    }

    const result = await markNotificationsAsSeen(req.user.id, notificationIds);

    if (!result.success) {
      return res.status(400).json({
        status: "error",
        message: result.error,
      });
    }

    res.status(200).json({
      status: "success",
      message: `${result.modifiedCount} notifications marked as seen`,
      data: {
        modifiedCount: result.modifiedCount,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * Mark all notifications as seen
 * @route PATCH /api/v1/notifications/mark-all-seen
 */
exports.markAllAsSeen = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { user: req.user.id, seen: false },
      { $set: { seen: true } }
    );

    res.status(200).json({
      status: "success",
      message: `${result.modifiedCount} notifications marked as seen`,
      data: {
        modifiedCount: result.modifiedCount,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * Delete a notification
 * @route DELETE /api/v1/notifications/:id
 */
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!notification) {
      return res.status(404).json({
        status: "error",
        message: "Notification not found",
      });
    }

    res.status(204).json({
      status: "success",
      data: null,
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * Delete all seen notifications
 * @route DELETE /api/v1/notifications/clear-seen
 */
exports.clearSeenNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      user: req.user.id,
      seen: true,
    });

    res.status(200).json({
      status: "success",
      message: `${result.deletedCount} seen notifications deleted`,
      data: {
        deletedCount: result.deletedCount,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

module.exports = exports;
