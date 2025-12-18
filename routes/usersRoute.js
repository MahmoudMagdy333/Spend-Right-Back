const express = require("express");
const userController = require("../controllers/usersController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Protect all routes
router.use(authMiddleware.protect);

// User routes
router.get("/me", userController.getUser);
router.patch("/me", userController.updateMe);
router.delete("/me", userController.deleteMe);

// Budget routes
router.get("/me/budget", userController.getBudgetGoals);
router.patch("/me/budget", userController.updateBudgetGoals);

// Admin only routes
router.get(
  "/",
  authMiddleware.restrictTo("admin"),
  userController.getAllUsers
);

// Admin stats routes
router.get(
  "/admin/stats",
  authMiddleware.restrictTo("admin"),
  userController.getAdminStats
);

router.get(
  "/admin/categories",
  authMiddleware.restrictTo("admin"),
  userController.getCategoryDistribution
);

router.get(
  "/admin/activity",
  authMiddleware.restrictTo("admin"),
  userController.getPlatformActivity
);

// Get user subscription (admin only)
router.get(
  "/:id/subscription",
  authMiddleware.restrictTo("admin"),
  userController.getUserSubscription
);

router
  .route("/:id")
  .get(authMiddleware.restrictTo("admin"), userController.getUser)
  .patch(authMiddleware.restrictTo("admin"), userController.updateUserByAdmin)
  .delete(authMiddleware.restrictTo("admin"), userController.deleteUser);

module.exports = router;