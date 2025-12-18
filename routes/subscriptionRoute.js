const express = require("express");
const subscriptionController = require("../controllers/subscriptionController");
const authMiddleware = require("../middleware/authMiddleware");
const { sendSubscriptionEmail, testEmailService } = require("../utils/emailService");

const router = express.Router();

// Public route
router.get("/plans", subscriptionController.getPlans);

// Webhook route (must be BEFORE express.json() in app.js)
router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  subscriptionController.handleStripeWebhook
);

// Protected routes
router.use(authMiddleware.protect);

router.post("/create-checkout-session", subscriptionController.createCheckoutSession);
router.get("/current", subscriptionController.getCurrentSubscription);
router.post("/cancel", subscriptionController.cancelSubscription);
router.post("/reactivate", subscriptionController.reactivateSubscription);

// Test email sending (protected route)
router.post("/test-email", async (req, res) => {
  try {
    const user = req.user;
    await sendSubscriptionEmail(user.email, user.name, "Test Plan");
    res.status(200).json({
      status: "success",
      message: "Test email sent successfully",
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// Check email service configuration (protected route)
router.get("/check-email", async (req, res) => {
  try {
    const isReady = await testEmailService();
    res.status(200).json({
      status: "success",
      emailServiceReady: isReady,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

module.exports = router;