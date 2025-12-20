const express = require("express");
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.post("/signup", authController.signup);
router.post("/login", authController.login);
router.post("/google", authController.googleAuth);
router.get("/google/callback", authController.googleAuthCallback);
// Public config endpoint for runtime client-side configuration
router.get("/config", authController.getConfig);
router.post("/logout", authController.logout);

// Password reset routes (public)
router.post("/forgot-password", authController.forgotPassword);
router.get("/verify-reset-token/:token", authController.verifyResetToken);
router.patch("/reset-password/:token", authController.resetPassword);

// Protected routes
router.use(authMiddleware.protect);
router.get("/me", authController.getMe);
router.patch("/update-password", authController.updatePassword);

module.exports = router;