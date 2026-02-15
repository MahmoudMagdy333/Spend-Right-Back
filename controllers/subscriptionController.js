const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const User = require("../models/usersModel");
const {
  sendSubscriptionEmail,
  sendPaymentSuccessEmail,
  sendPaymentFailureEmail,
  sendCancellationEmail,
} = require("../utils/emailService");
const { saveNotification } = require("../utils/notificationService");

// Stripe Price IDs (create these in Stripe Dashboard)
const PLANS = {
  "Classic Consumer": {
    priceId: process.env.STRIPE_CONSUMER_PRICE_ID,
    amount: 9.99,
    receiptsLimit: 100,
    legacyKey: "consumer",
  },
  "Premium Consumer": {
    priceId: process.env.STRIPE_CONSUMER_PREMIUM_PRICE_ID,
    amount: 19.99,
    receiptsLimit: 500,
    legacyKey: "consumer-premium",
  },
  "Specialized Business": {
    priceId: process.env.STRIPE_BUSINESS_PREMIUM_PRICE_ID,
    amount: 69.99,
    receiptsLimit: -1, // Unlimited
    legacyKey: "business-premium",
  },
};

// Get available plans
exports.getPlans = async (req, res) => {
  try {
    const plans = [
      {
        id: "free",
        name: "Free",
        type: "consumer",
        price: 0,
        receiptsPerMonth: 10,
        features: [
          "10 receipts per month",
          "Basic analytics",
          "User dashboard",
        ],
      },
      {
        id: "Classic Consumer",
        name: "Classic Consumer",
        type: "consumer",
        price: 9.99,
        receiptsPerMonth: 100,
        features: [
          "100 receipts per month",
          "Basic analytics",
          "Email support",
          "User dashboard",
        ],
      },
      {
        id: "Premium Consumer",
        name: "Premium Consumer",
        type: "consumer",
        price: 19.99,
        receiptsPerMonth: 500,
        features: [
          "500 receipts per month",
          "Advanced analytics",
          "Export to PDF and Excel",
          "Priority email support",
          "Unique user dashboard",
        ],
      },
      {
        id: "Specialized Business",
        name: "Specialized Business",
        type: "business",
        price: 69.99,
        receiptsPerMonth: -1, // Unlimited
        features: [
          "Unlimited receipts",
          "ADVANCED business analytics",
          "Export to PDF and Excel",
          "Priority email support",
          "Unique business dashboard",
        ],
      },
    ];

    res.status(200).json({
      status: "success",
      data: { plans },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Create checkout session
exports.createCheckoutSession = async (req, res) => {
  try {
    const { plan } = req.body;
    const user = await User.findById(req.user.id);

    if (!PLANS[plan]) {
      return res.status(400).json({
        status: "error",
        message: "Invalid plan selected",
      });
    }

    // Create or retrieve Stripe customer
    let customerId = user.subscription.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: {
          userId: user._id.toString(),
        },
      });
      customerId = customer.id;
      user.subscription.stripeCustomerId = customerId;
      await user.save();
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [
        {
          price: PLANS[plan].priceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: `${process.env.FRONTEND_URL}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/subscription/cancel`,
      metadata: {
        userId: user._id.toString(),
        plan,
      },
    });

    res.status(200).json({
      status: "success",
      data: {
        sessionId: session.id,
        url: session.url,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get current subscription
exports.getCurrentSubscription = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    res.status(200).json({
      status: "success",
      data: {
        subscription: user.subscription,
        limits: user.limits,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Cancel subscription
exports.cancelSubscription = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user.subscription.stripeSubscriptionId) {
      return res.status(400).json({
        status: "error",
        message: "No active subscription found",
      });
    }

    // Cancel at period end (don't cancel immediately)
    await stripe.subscriptions.update(user.subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });

    user.subscription.cancelAtPeriodEnd = true;
    await user.save();

    // Send cancellation confirmation email
    try {
      await sendCancellationEmail(
        user.email,
        user.name,
        user.subscription.currentPeriodEnd
      );
    } catch (emailError) {
      console.error("Failed to send cancellation email:", emailError.message);
    }

    res.status(200).json({
      status: "success",
      message: "Subscription will be cancelled at the end of billing period",
      data: {
        subscription: user.subscription,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Reactivate cancelled subscription
exports.reactivateSubscription = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user.subscription.stripeSubscriptionId) {
      return res.status(400).json({
        status: "error",
        message: "No subscription found",
      });
    }

    // Remove cancellation
    await stripe.subscriptions.update(user.subscription.stripeSubscriptionId, {
      cancel_at_period_end: false,
    });

    user.subscription.cancelAtPeriodEnd = false;
    await user.save();

    res.status(200).json({
      status: "success",
      message: "Subscription reactivated successfully",
      data: {
        subscription: user.subscription,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Handle Stripe webhook
exports.handleStripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig) {
    return res.status(400).send("Missing stripe-signature header");
  }

  if (!endpointSecret) {
    console.error("STRIPE_WEBHOOK_SECRET not configured");
    return res.status(400).send("Webhook secret not configured");
  }

  let event;

  try {
    // CRITICAL: req.body must be a Buffer, not parsed JSON
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object);
        break;
      case "customer.subscription.created":
        await handleSubscriptionCreated(event.data.object);
        break;
      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object);
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object);
        break;
      case "invoice.payment_failed":
        await handlePaymentFailed(event.data.object);
        break;
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Error processing webhook:", error.message);
    res.json({ received: true, error: error.message });
  }
};

// Helper functions for webhook handlers
async function handleCheckoutCompleted(session) {
  try {
    const userId = session.metadata?.userId;
    const plan = session.metadata?.plan;

    if (!userId) {
      console.error("No userId in session metadata");
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      console.error(`User not found: ${userId}`);
      return;
    }

    if (!session.subscription) {
      return;
    }

    const subscription = await stripe.subscriptions.retrieve(
      session.subscription
    );

    if (!user.subscription) {
      user.subscription = {};
    }

    user.subscription.plan = plan || "free";
    user.subscription.status = "active";
    user.subscription.stripeSubscriptionId = subscription.id;
    user.subscription.currentPeriodStart = new Date(
      subscription.current_period_start * 1000
    );
    user.subscription.currentPeriodEnd = new Date(
      subscription.current_period_end * 1000
    );
    user.subscription.cancelAtPeriodEnd = false;

    // Set business role for Specialized Business plan
    if (plan === "Specialized Business") {
      user.role = "business";
    }

    user.setLimitsByPlan();
    await user.save();

    // Get plan details for notifications
    const planDetails = PLANS[plan];
    const planName = plan || "Premium Plan";
    const planId = (planName || "").toString().toLowerCase().replace(/\s+/g, "_");
    const amount = planDetails?.amount || 0;

    // Send payment success notification
    try {
      await saveNotification(
        user._id,
        "info",
        "Payment Successful! 🎉",
        `Your payment of $${amount} for ${planName} has been processed successfully. Your subscription is now active!`,
        {
          operation: "payment_success",
          amount: amount,
          plan: planName,
        },
        {
          titleKey: "notification_messages.payment_success_title",
          messageKey: "notification_messages.payment_success",
          messageParams: { amount: amount, planId }
        }
      );
    } catch (notifError) {
      console.error("Failed to create notification:", notifError.message);
    }

    // Send payment confirmation email
    try {
      await sendPaymentSuccessEmail(
        user.email,
        user.name,
        planName,
        amount,
        user.subscription.currentPeriodEnd
      );
    } catch (emailError) {
      console.error("Failed to send payment email:", emailError.message);
    }

    // Send welcome email
    try {
      const displayName = getPlanDisplayName(plan);
      await sendSubscriptionEmail(user.email, user.name, displayName);
    } catch (emailError) {
      console.error("Failed to send welcome email:", emailError.message);
    }
  } catch (error) {
    console.error("Error in handleCheckoutCompleted:", error.message);
  }
}

async function handleSubscriptionCreated(subscription) {
  try {
    const userId = subscription.metadata?.userId;
    const plan = subscription.metadata?.plan;

    if (!userId) {
      console.error("No userId found in subscription metadata");
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      console.error(`User not found: ${userId}`);
      return;
    }

    if (!user.subscription) {
      user.subscription = {};
    }

    user.subscription.plan = plan;
    user.subscription.status = subscription.status;
    user.subscription.stripeSubscriptionId = subscription.id;
    user.subscription.currentPeriodStart = new Date(
      subscription.current_period_start * 1000
    );
    user.subscription.currentPeriodEnd = new Date(
      subscription.current_period_end * 1000
    );
    user.subscription.cancelAtPeriodEnd = subscription.cancel_at_period_end;

    // Set business role for Specialized Business plan
    if (plan === "Specialized Business") {
      user.role = "business";
    }

    user.setLimitsByPlan();
    await user.save();
  } catch (error) {
    console.error("Error in handleSubscriptionCreated:", error.message);
  }
}

async function handleSubscriptionUpdated(subscription) {
  try {
    let user = await User.findOne({
      "subscription.stripeSubscriptionId": subscription.id,
    });

    if (!user && subscription.customer) {
      user = await User.findOne({
        "subscription.stripeCustomerId": subscription.customer,
      });
    }

    if (!user) {
      console.error(`User not found for subscription: ${subscription.id}`);
      return;
    }

    if (!user.subscription) {
      user.subscription = {};
    }

    const previousStatus = user.subscription.status;

    user.subscription.status = subscription.status;
    user.subscription.stripeSubscriptionId = subscription.id;
    user.subscription.currentPeriodStart = new Date(
      subscription.current_period_start * 1000
    );
    user.subscription.currentPeriodEnd = new Date(
      subscription.current_period_end * 1000
    );
    user.subscription.cancelAtPeriodEnd =
      subscription.cancel_at_period_end || false;

    // Get plan from metadata if available, otherwise determine from price ID
    if (subscription.metadata?.plan) {
      user.subscription.plan = subscription.metadata.plan;
    } else {
      const priceId = subscription.items?.data?.[0]?.price?.id;
      if (priceId) {
        const planEntry = Object.entries(PLANS).find(
          ([_, details]) => details.priceId === priceId
        );
        if (planEntry) {
          user.subscription.plan = planEntry[0];
        }
      }
    }

    user.setLimitsByPlan();
    await user.save();

    // Send notification if subscription became active
    if (previousStatus !== "active" && subscription.status === "active") {
      try {
        await saveNotification(
          user._id,
          "info",
          "Subscription Activated ✅",
          `Your ${user.subscription.plan} subscription is now active and ready to use!`,
          {
            operation: "subscription_activated",
            plan: user.subscription.plan,
          },
          {
            titleKey: "notification_messages.subscription_activated_title",
            messageKey: "notification_messages.subscription_activated",
            messageParams: { planId: (user.subscription.plan || '').toString().toLowerCase().replace(/\s+/g, '_') }
          }
        );
      } catch (notifError) {
        console.error("Failed to create notification:", notifError.message);
      }
    }
  } catch (error) {
    console.error("Error in handleSubscriptionUpdated:", error.message);
  }
}

async function handleSubscriptionDeleted(subscription) {
  try {
    const user = await User.findOne({
      "subscription.stripeSubscriptionId": subscription.id,
    });

    if (!user) {
      console.error(`User not found for subscription: ${subscription.id}`);
      return;
    }

    if (!user.subscription) {
      user.subscription = {};
    }

    user.subscription.plan = "free";
    user.subscription.status = "inactive";
    user.subscription.stripeSubscriptionId = null;
    user.subscription.cancelAtPeriodEnd = false;
    user.setLimitsByPlan();

    await user.save();

    // Send notification about subscription cancellation
    try {
      await saveNotification(
        user._id,
        "info",
        "Subscription Ended",
        "Your subscription has ended. You've been moved to the free plan.",
        {
          operation: "subscription_deleted",
        },
        {
          titleKey: "notification_messages.subscription_deleted_title",
          messageKey: "notification_messages.subscription_deleted",
          messageParams: {}
        }
      );
    } catch (notifError) {
      console.error("Failed to create notification:", notifError.message);
    }
  } catch (error) {
    console.error("Error in handleSubscriptionDeleted:", error.message);
  }
}

async function handlePaymentFailed(invoice) {
  try {
    const user = await User.findOne({
      "subscription.stripeCustomerId": invoice.customer,
    });

    if (!user) {
      console.error(`User not found for customer: ${invoice.customer}`);
      return;
    }

    if (!user.subscription) {
      user.subscription = {};
    }

    user.subscription.status = "past_due";
    await user.save();

    // Send notification about payment failure
    try {
      await saveNotification(
        user._id,
        "warning",
        "Payment Failed ⚠️",
        "We couldn't process your payment. Please update your payment method to continue your subscription.",
        {
          operation: "payment_failed",
        },
        {
          titleKey: "notification_messages.payment_failed_title",
          messageKey: "notification_messages.payment_failed",
          messageParams: {}
        }
      );
    } catch (notifError) {
      console.error("Failed to create notification:", notifError.message);
    }

    // Send email notification to user about payment failure
    try {
      await sendPaymentFailureEmail(user.email, user.name);
    } catch (emailError) {
      console.error(
        "Failed to send payment failure email:",
        emailError.message
      );
    }
  } catch (error) {
    console.error("Error in handlePaymentFailed:", error.message);
  }
}

// Helper function to get plan display name
function getPlanDisplayName(planId) {
  const planNames = {
    "Classic Consumer": "Classic Consumer",
    "Premium Consumer": "Premium Consumer",
    "Specialized Business": "Specialized Business",
    consumer: "Consumer Plan",
    "consumer-premium": "Consumer Premium Plan",
    business: "Business Plan",
    "business-premium": "Business Premium Plan",
  };
  return planNames[planId] || planId || "Receipt Manager";
}
