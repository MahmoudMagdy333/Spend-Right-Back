const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/usersModel");
const { sendPasswordResetEmail } = require("../utils/emailService");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Generate JWT token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "90d",
  });
};

// Send token response
const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);

  // Remove password from output
  user.password = undefined;

  res.status(statusCode).json({
    status: "success",
    token,
    data: {
      user,
    },
  });
};

// Regular signup
exports.signup = async (req, res) => {
  try {
    const { name, email, password, passwordConfirm } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        status: "error",
        message: "Please provide name, email and password",
      });
    }

    if (password !== passwordConfirm) {
      return res.status(400).json({
        status: "error",
        message: "Passwords do not match",
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        status: "error",
        message: "Email already in use",
      });
    }

    // Create new user
    const newUser = await User.create({
      name,
      email,
      password,
      authProvider: "local",
    });

    createSendToken(newUser, 201, res);
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Regular login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if email and password exist
    if (!email || !password) {
      return res.status(400).json({
        status: "error",
        message: "Please provide email and password",
      });
    }

    // Check if user exists && password is correct
    const user = await User.findOne({ email }).select("+password");

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        status: "error",
        message: "Incorrect email or password",
      });
    }

    // Check if user used Google OAuth
    if (user.authProvider === "google") {
      return res.status(400).json({
        status: "error",
        message: "This account uses Google sign-in. Please sign in with Google.",
      });
    }

    createSendToken(user, 200, res);
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Google OAuth login
exports.googleAuth = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        status: "error",
        message: "Please provide Google token",
      });
    }

    // Verify Google token
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, name, sub: googleId, picture } = payload;

    // Check if user exists
    let user = await User.findOne({ email });

    if (user) {
      // User exists - update Google info if needed
      if (!user.googleId) {
        user.googleId = googleId;
        user.authProvider = "google";
        user.profilePicture = picture;
        await user.save();
      }
    } else {
      // Create new user with Google data
      user = await User.create({
        name,
        email,
        googleId,
        authProvider: "google",
        profilePicture: picture,
        // No password needed for Google OAuth users
      });
    }

    createSendToken(user, 200, res);
  } catch (error) {
    console.error("Google auth error:", error);
    res.status(400).json({
      status: "error",
      message: "Google authentication failed",
      details: error.message,
    });
  }
};

// Get current user
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    res.status(200).json({
      status: "success",
      data: {
        user,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Update password
exports.updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, newPasswordConfirm } = req.body;

    // Check if user used Google OAuth
    const user = await User.findById(req.user.id).select("+password");
    
    if (user.authProvider === "google") {
      return res.status(400).json({
        status: "error",
        message: "Cannot change password for Google OAuth accounts",
      });
    }

    // Validate
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        status: "error",
        message: "Please provide current and new password",
      });
    }

    if (newPassword !== newPasswordConfirm) {
      return res.status(400).json({
        status: "error",
        message: "New passwords do not match",
      });
    }

    // Check current password
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({
        status: "error",
        message: "Current password is incorrect",
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    createSendToken(user, 200, res);
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Forgot Password - Request reset token
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: "error",
        message: "Please provide your email address",
      });
    }

    // Find user by email
    const user = await User.findOne({ email });

    if (!user) {
      // Don't reveal if user exists or not (security best practice)
      return res.status(200).json({
        status: "success",
        message: "If your email is registered, you will receive a password reset link shortly",
      });
    }

    // Check if user uses Google OAuth
    if (user.authProvider === "google") {
      return res.status(400).json({
        status: "error",
        message: "This account uses Google sign-in. Password reset is not available for Google accounts.",
      });
    }

    // Generate reset token
    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    // Create reset URL
    const resetURL = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    try {
      // Send email with reset token
      await sendPasswordResetEmail(user.email, user.name, resetURL);

      res.status(200).json({
        status: "success",
        message: "Password reset link sent to your email",
      });
    } catch (emailError) {
      // If email fails, remove the reset token
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });

      console.error("Failed to send password reset email:", emailError);
      
      return res.status(500).json({
        status: "error",
        message: "Failed to send password reset email. Please try again later.",
      });
    }
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Verify Reset Token - Check if token is valid
exports.verifyResetToken = async (req, res) => {
  try {
    const { token } = req.params;

    // Hash the token from URL to compare with stored hashed token
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // Find user with valid token
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        status: "error",
        message: "Invalid or expired reset token",
      });
    }

    res.status(200).json({
      status: "success",
      message: "Token is valid",
      data: {
        email: user.email,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Reset Password - Actually reset the password
exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password, passwordConfirm } = req.body;

    // Validate
    if (!password || !passwordConfirm) {
      return res.status(400).json({
        status: "error",
        message: "Please provide password and password confirmation",
      });
    }

    if (password !== passwordConfirm) {
      return res.status(400).json({
        status: "error",
        message: "Passwords do not match",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        status: "error",
        message: "Password must be at least 8 characters long",
      });
    }

    // Hash the token from URL
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // Find user with valid token
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        status: "error",
        message: "Invalid or expired reset token",
      });
    }

    // Update password
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    // Log the user in with new token
    createSendToken(user, 200, res);
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Logout (client-side token removal)
exports.logout = (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Logged out successfully",
  });
};

// Get user by ID (for individual user and admin)
exports.getUser = async (req, res) => {
  try {
    const userId = req.params.id || req.user.id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    res.status(200).json({
      status: "success",
      data: {
        user,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get user subscription by ID (admin only)
exports.getUserSubscription = async (req, res) => {
  try {
    const userId = req.params.id;
    const user = await User.findById(userId).select('subscription');

    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    res.status(200).json({
      status: "success",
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

// Update current user
exports.updateMe = async (req, res) => {
  try {
    // Don't allow password updates through this route
    if (req.body.password || req.body.passwordConfirm) {
      return res.status(400).json({
        status: "error",
        message: "This route is not for password updates. Please use /update-password",
      });
    }

    // Filter allowed fields
    const allowedFields = ["name", "email", "profilePicture"];
    const filteredBody = {};
    Object.keys(req.body).forEach((key) => {
      if (allowedFields.includes(key)) {
        filteredBody[key] = req.body[key];
      }
    });

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      filteredBody,
      {
        new: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      status: "success",
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Delete current user (soft delete)
exports.deleteMe = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { active: false });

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

// Get all users (admin only)
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find();

    res.status(200).json({
      status: "success",
      results: users.length,
      data: {
        users,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get budget goals
exports.getBudgetGoals = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    res.status(200).json({
      status: "success",
      data: {
        budgetGoals: user.budgetGoals || {
          monthly: 0,
          categories: {
            "Food & Dining": 0,
            Transport: 0,
            Shopping: 0,
            Entertainment: 0,
            Other: 0,
          },
        },
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Update budget goals
exports.updateBudgetGoals = async (req, res) => {
  try {
    const { monthly, categories } = req.body;

    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    // Update budget goals
    if (monthly !== undefined) {
      user.budgetGoals.monthly = monthly;
    }

    if (categories) {
      Object.keys(categories).forEach((category) => {
        if (user.budgetGoals.categories[category] !== undefined) {
          user.budgetGoals.categories[category] = categories[category];
        }
      });
    }

    await user.save();

    res.status(200).json({
      status: "success",
      data: {
        budgetGoals: user.budgetGoals,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Delete user (admin only)
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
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

// Get admin dashboard stats (admin only)
exports.getAdminStats = async (req, res) => {
  try {
    const Receipt = require("../models/receiptModel");

    // Get total users count
    const totalUsers = await User.countDocuments();

    // Get users created in last 30 days for growth calculation
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const newUsersLast30Days = await User.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
    });

    // Calculate user growth percentage
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
    const usersPrevious30Days = await User.countDocuments({
      createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo },
    });
    const userGrowth =
      usersPrevious30Days > 0
        ? Math.round(
            ((newUsersLast30Days - usersPrevious30Days) / usersPrevious30Days) *
              100
          )
        : newUsersLast30Days > 0
        ? 100
        : 0;

    // Get total receipts count
    const totalReceipts = await Receipt.countDocuments();

    // Get receipts created in last 30 days
    const newReceiptsLast30Days = await Receipt.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
    });
    const receiptsPrevious30Days = await Receipt.countDocuments({
      createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo },
    });
    const receiptGrowth =
      receiptsPrevious30Days > 0
        ? Math.round(
            ((newReceiptsLast30Days - receiptsPrevious30Days) /
              receiptsPrevious30Days) *
              100
          )
        : newReceiptsLast30Days > 0
        ? 100
        : 0;

    // Get top spending category for current period (last 30 days)
    const currentCategoryAggregation = await Receipt.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: "$category",
          totalSpent: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 1 },
    ]);
    const topCategory =
      currentCategoryAggregation.length > 0 ? currentCategoryAggregation[0] : null;

    // Get top spending category for previous period (30-60 days ago)
    const previousCategoryAggregation = await Receipt.aggregate([
      { $match: { createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
      {
        $group: {
          _id: "$category",
          totalSpent: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 1 },
    ]);
    const previousTopCategory =
      previousCategoryAggregation.length > 0 ? previousCategoryAggregation[0]._id : null;

    // Get total system spend
    const totalSpendAggregation = await Receipt.aggregate([
      {
        $group: {
          _id: null,
          totalSpent: { $sum: "$total" },
        },
      },
    ]);
    const totalSystemSpend =
      totalSpendAggregation.length > 0
        ? totalSpendAggregation[0].totalSpent
        : 0;

    // Get spend in last 30 days vs previous 30 days
    const spendLast30Days = await Receipt.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: null, total: { $sum: "$total" } } },
    ]);
    const spendPrevious30Days = await Receipt.aggregate([
      { $match: { createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
      { $group: { _id: null, total: { $sum: "$total" } } },
    ]);
    const last30Spend =
      spendLast30Days.length > 0 ? spendLast30Days[0].total : 0;
    const prev30Spend =
      spendPrevious30Days.length > 0 ? spendPrevious30Days[0].total : 0;
    const spendGrowth =
      prev30Spend > 0
        ? Math.round(((last30Spend - prev30Spend) / prev30Spend) * 100)
        : last30Spend > 0
        ? 100
        : 0;

    res.status(200).json({
      status: "success",
      data: {
        totalUsers,
        userGrowth,
        totalReceipts,
        receiptGrowth,
        topCategory: topCategory
          ? {
              name: topCategory._id,
              totalSpent: topCategory.totalSpent,
              count: topCategory.count,
            }
          : null,
        previousTopCategory, // Include previous period's top category for change detection
        totalSystemSpend,
        spendGrowth,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get category distribution for admin (admin only)
exports.getCategoryDistribution = async (req, res) => {
  try {
    const Receipt = require("../models/receiptModel");

    const distribution = await Receipt.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          totalSpent: { $sum: "$total" },
        },
      },
      { $sort: { totalSpent: -1 } },
    ]);

    // Calculate percentages
    const totalSpent = distribution.reduce((sum, cat) => sum + cat.totalSpent, 0);
    const categories = distribution.map((cat) => ({
      name: cat._id || "Other",
      value: totalSpent > 0 ? Math.round((cat.totalSpent / totalSpent) * 100) : 0,
      totalSpent: cat.totalSpent,
      count: cat.count,
    }));

    res.status(200).json({
      status: "success",
      data: {
        categories,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get platform activity data for admin charts (admin only)
exports.getPlatformActivity = async (req, res) => {
  try {
    const Receipt = require("../models/receiptModel");
    const { days = 7 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const activity = await Receipt.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
          },
          count: { $sum: 1 },
          totalSpent: { $sum: "$total" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Fill in missing dates with zero values
    const result = [];
    const currentDate = new Date(startDate);
    const endDate = new Date();

    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split("T")[0];
      const dayData = activity.find((a) => a._id === dateStr);
      result.push({
        date: new Date(currentDate).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        amount: dayData ? dayData.count : 0,
        totalSpent: dayData ? dayData.totalSpent : 0,
        isoDate: dateStr,
      });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Include total system spend for convenience in a single call
    const totalSpendAgg = await Receipt.aggregate([
      { $group: { _id: null, total: { $sum: "$total" } } },
    ]);
    const totalSystemSpend = totalSpendAgg[0]?.total || 0;

    res.status(200).json({
      status: "success",
      data: {
        activity: result,
        totalSystemSpend,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Update user by admin (admin only)
exports.updateUserByAdmin = async (req, res) => {
  try {
    const { name, email, role, status } = req.body;
    const userId = req.params.id;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    // Update allowed fields
    if (name) user.name = name;
    if (email) user.email = email;
    if (role) user.role = role;
    if (status) {
      user.subscription = user.subscription || {};
      user.subscription.status = status === "Active" ? "active" : "inactive";
    }

    await user.save();

    res.status(200).json({
      status: "success",
      data: {
        user,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};