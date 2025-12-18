const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: function() {
      return this.authProvider === "local";
    },
    select: false,
  },
  // OAuth fields
  authProvider: {
    type: String,
    enum: ["local", "google"],
    default: "local",
  },
  googleId: {
    type: String,
    sparse: true,
    unique: true,
  },
  profilePicture: String,
  // Password reset fields
  passwordResetToken: String,
  passwordResetExpires: Date,
  // Subscription details
  subscription: {
    plan: {
      type: String,
      enum: [
        "free",
        // Legacy plan names
        "consumer",
        "consumer-premium",
        "business-premium",
        // New plan names
        "Classic Consumer",
        "Premium Consumer",
        "Specialized Business"
      ],
      default: "free",
    },
    status: {
      type: String,
      enum: ["active", "inactive", "cancelled", "past_due"],
      default: "inactive",
    },
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    currentPeriodStart: Date,
    currentPeriodEnd: Date,
    cancelAtPeriodEnd: Boolean,
  },
  // Usage limits based on plan
  limits: {
    receiptsPerMonth: {
      type: Number,
      default: 10, // Free plan limit
    },
    receiptsUsedThisMonth: {
      type: Number,
      default: 0,
    },
    lastResetDate: {
      type: Date,
      default: null,
    },
    nextResetDate: {
      type: Date,
      default: null,
    },
  },
  // Budget goals for different categories
  budgetGoals: {
    monthly: {
      type: Number,
      default: 0,
    },
    categories: {
      "Food & Dining": { type: Number, default: 0 },
      Transport: { type: Number, default: 0 },
      Shopping: { type: Number, default: 0 },
      Entertainment: { type: Number, default: 0 },
      Other: { type: Number, default: 0 },
    },
  },
  role: {
    type: String,
    enum: ["user", "business", "admin"],
    default: "user",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Create password reset token
userSchema.methods.createPasswordResetToken = function () {
  // Generate random token
  const resetToken = crypto.randomBytes(32).toString("hex");

  // Hash token and store in database
  this.passwordResetToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  // Set expiration time (10 minutes)
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  // Return unhashed token (this will be sent to user)
  return resetToken;
};

// Set limits based on subscription plan
userSchema.methods.setLimitsByPlan = function () {
  const limits = {
    free: 10,
    // Legacy plan names (for backward compatibility)
    consumer: 100,
    "consumer-premium": 500,
    "business-premium": -1, // Unlimited
    // New plan names
    "Classic Consumer": 100,
    "Premium Consumer": 500,
    "Specialized Business": -1, // Unlimited
  };
  this.limits.receiptsPerMonth = limits[this.subscription.plan] || 10;
};

// Check if user can upload more receipts
userSchema.methods.canUploadReceipt = function () {
  // Reset counter if new month
  const now = new Date();
  const nextReset = this.limits.nextResetDate ? new Date(this.limits.nextResetDate) : null;
  if (nextReset && now >= nextReset) {
    // Move the counters forward to the new cycle
    this.limits.receiptsUsedThisMonth = 0;
    this.limits.lastResetDate = nextReset;
    // Advance nextResetDate by 30 days for rolling 30-day quota windows
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    const next = new Date(nextReset.getTime() + thirtyDays);
    next.setHours(0, 0, 0, 0);
    this.limits.nextResetDate = next;
  }
  // If nextResetDate is not set, ensure defaults on first upload
  if (!this.limits.nextResetDate) {
    const start = new Date();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    const next = new Date(start.getTime() + thirtyDays);
    next.setHours(0, 0, 0, 0);
    this.limits.nextResetDate = next;
  }

  // Unlimited for premium business plan
  if (this.limits.receiptsPerMonth === -1) return true;

  return this.limits.receiptsUsedThisMonth < this.limits.receiptsPerMonth;
};

module.exports = mongoose.model("User", userSchema);