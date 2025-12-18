const express = require("express");
const insightsController = require("../controllers/insightsController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

/**
 * Insights Routes
 * All routes require authentication
 */

// Protect all routes in this router
router.use(authMiddleware.protect);

/**
 * @route   POST /api/v1/insights/weekly
 * @desc    Generate AI-powered weekly financial insights
 * @access  Private
 * @body    { userId: String, userName: String (optional) }
 */
router.post("/weekly", insightsController.generateWeeklyInsights);

/**
 * @route   GET /api/v1/insights/history
 * @desc    Get historical spending data (last 8 weeks)
 * @access  Private
 * @query   userId: String
 */
router.get("/history", insightsController.getInsightsHistory);

module.exports = router;
