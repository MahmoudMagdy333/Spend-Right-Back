const express = require("express");
const notificationsController = require("../controllers/notificationsController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

/**
 * Notifications Routes
 * All routes require authentication
 */

// Protect all routes
router.use(authMiddleware.protect);

/**
 * @route   GET /api/v1/notifications
 * @desc    Get all notifications for authenticated user
 * @access  Private
 * @query   page, limit, seen
 */
router.get("/", notificationsController.getNotifications);

/**
 * @route   GET /api/v1/notifications/unread-count
 * @desc    Get count of unread notifications
 * @access  Private
 */
router.get("/unread-count", notificationsController.getUnreadCount);

/**
 * @route   PATCH /api/v1/notifications/mark-seen
 * @desc    Mark specific notifications as seen
 * @access  Private
 * @body    { notificationIds: [String] }
 */
router.patch("/mark-seen", notificationsController.markAsSeen);

/**
 * @route   PATCH /api/v1/notifications/mark-all-seen
 * @desc    Mark all notifications as seen
 * @access  Private
 */
router.patch("/mark-all-seen", notificationsController.markAllAsSeen);

/**
 * @route   DELETE /api/v1/notifications/clear-seen
 * @desc    Delete all seen notifications
 * @access  Private
 */
router.delete("/clear-seen", notificationsController.clearSeenNotifications);

/**
 * @route   DELETE /api/v1/notifications/:id
 * @desc    Delete a specific notification
 * @access  Private
 */
router.delete("/:id", notificationsController.deleteNotification);

module.exports = router;
