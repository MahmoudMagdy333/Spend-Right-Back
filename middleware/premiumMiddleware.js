/**
 * Middleware to check if user has a premium plan that allows export
 * Only Premium Consumer and Specialized Business can export
 */
exports.checkPremiumAccess = async (req, res, next) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        status: "error",
        message: "Not authenticated",
      });
    }

    // Check role - business users always have export access
    const userRole = (user.role || "").toString().toLowerCase();
    
    // Normalize plan name and check for premium/business access
    const userPlan = (user.subscription?.plan || "free").toString().toLowerCase();

    console.log('🔐 Export access check:', {
      userId: user._id,
      role: userRole,
      plan: userPlan,
      originalPlan: user.subscription?.plan
    });

    // Allow if: admin OR business role OR plan contains premium/business/specialized
    const hasAccess = userRole === 'business' || userRole === 'admin' ||
                     userPlan.includes('premium') || 
                     userPlan.includes('business') || 
                     userPlan.includes('specialized');

    if (!hasAccess) {
      return res.status(403).json({
        status: "error",
        message: "Export functionality is only available for Premium or Business plans. Please upgrade your subscription.",
        currentPlan: user.subscription?.plan || "free",
        currentRole: user.role,
        requiredPlans: ["Premium Consumer", "Specialized Business"],
      });
    }

    console.log('✅ Export access granted for user:', user.email);
    // User has premium access, continue
    next();
  } catch (error) {
    console.error("Premium access check error:", error);
    res.status(500).json({
      status: "error",
      message: "Error checking subscription access",
    });
  }
};
