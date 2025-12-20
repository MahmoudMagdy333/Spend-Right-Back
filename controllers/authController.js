const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/usersModel");
const { sendPasswordResetEmail } = require("../utils/emailService");

// Construct callback URL from env (BACKEND_URL) so it works both locally and in production
const callbackPath = '/api/v9/auth/google/callback';
const backendBase = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3000}`;
const googleCallbackUrl = `${backendBase}${callbackPath}`;

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  googleCallbackUrl
);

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
    console.error('Login handler error:', error && error.stack);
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

// Public config endpoint for client-side runtime values
exports.getConfig = async (req, res) => {
  try {
    res.status(200).json({
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      googleCallbackUrl,
      frontendUrl: process.env.FRONTEND_URL || null
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: 'Failed to load config' });
  }
};

// Google OAuth callback (for redirect flow)
exports.googleAuthCallback = async (req, res) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.redirect(`${process.env.FRONTEND_URL}/login?error=no_code`);
    }

    // Exchange code for tokens
    const { tokens } = await googleClient.getToken({
      code,
      redirect_uri: googleCallbackUrl,
    });

    // Verify the ID token
    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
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
      });
    }

    // Fetch fresh user data to ensure we have latest subscription info
    const fullUser = await User.findById(user._id).select('-password');

    // Generate JWT token
    const jwtToken = signToken(user._id);

    // Redirect to frontend with token and complete user data
    res.redirect(`${process.env.FRONTEND_URL}/login?token=${jwtToken}&user=${encodeURIComponent(JSON.stringify({
      id: fullUser._id,
      name: fullUser.name,
      email: fullUser.email,
      role: fullUser.role,
      profilePicture: fullUser.profilePicture,
      subscription: fullUser.subscription,
      limits: fullUser.limits
    }))}`);
  } catch (error) {
    console.error("Google callback error:", error);
    res.redirect(`${process.env.FRONTEND_URL}/login?error=auth_failed&details=${encodeURIComponent(error.message)}`);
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