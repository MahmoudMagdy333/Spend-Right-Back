const express = require("express");
const router = express.Router();
const contactController = require("../controllers/contactController");
const { protect, restrictTo } = require("../middleware/authMiddleware");

// Public route - anyone can submit a contact message
router.post("/", contactController.submitContactMessage);

// Admin-only routes
router.use(protect); // All routes below require authentication
router.use(restrictTo("admin")); // All routes below require admin role

router.get("/stats", contactController.getContactStats);
router.get("/", contactController.getAllContactMessages);
router.get("/:id", contactController.getContactMessage);
router.patch("/:id", contactController.updateMessageStatus);
router.delete("/:id", contactController.deleteContactMessage);

module.exports = router;
