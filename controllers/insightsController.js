const Receipt = require("../models/receiptModel");
const User = require("../models/usersModel");
const mongoose = require("mongoose");
const { generateWeeklyAiInsights } = require("../utils/aiInsightsService");

/**
 * Insights Controller
 * Handles AI-powered financial insights generation
 */

// In-memory cache for insights to prevent excessive API calls
const insightsCache = new Map();
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour in milliseconds
const RATE_LIMIT_DURATION = 10 * 1000; // 10 seconds between requests per user

// Track last request time per user
const userRequestTimestamps = new Map();

/**
 * Check if cached insights are still valid
 * @param {String} userId - User ID
 * @returns {Object|null} Cached insights or null
 */
function getCachedInsights(userId) {
  const cached = insightsCache.get(userId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  return null;
}

/**
 * Store insights in cache
 * @param {String} userId - User ID
 * @param {Object} data - Insights data to cache
 */
function setCachedInsights(userId, data) {
  insightsCache.set(userId, {
    data,
    timestamp: Date.now(),
  });
}

/**
 * Check if user is rate limited
 * @param {String} userId - User ID
 * @returns {Boolean} True if rate limited
 */
function isRateLimited(userId) {
  const lastRequest = userRequestTimestamps.get(userId);
  if (lastRequest && Date.now() - lastRequest < RATE_LIMIT_DURATION) {
    const waitTime = Math.ceil((RATE_LIMIT_DURATION - (Date.now() - lastRequest)) / 1000);
    return waitTime;
  }
  return false;
}

/**
 * Update user request timestamp
 * @param {String} userId - User ID
 */
function updateRequestTimestamp(userId) {
  userRequestTimestamps.set(userId, Date.now());
}

/**
 * Generate weekly AI insights for a user
 * @route POST /api/v1/insights/weekly
 * @access Private (requires authentication)
 */
exports.generateWeeklyInsights = async (req, res) => {
  try {
    // Get userId from authenticated user
    const userId = req.user?.id || req.user?._id;
    const { userName, forceRefresh, language } = req.body;

    console.log('📊 Weekly insights request:', {
      userId,
      userName,
      userEmail: req.user?.email,
      userRole: req.user?.role,
      userPlan: req.user?.subscription?.plan,
      language,
      forceRefresh
    });

    // Validate user is authenticated
    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    // Don't use cache - always fetch fresh data for current week
    const cacheKey = `${userId}_${language || 'en'}`;

    // Check rate limiting
    const rateLimitWait = isRateLimited(userId);
    if (rateLimitWait) {
      return res.status(429).json({
        status: "error",
        message: `Please wait ${rateLimitWait} seconds before requesting new insights.`,
        retryAfter: rateLimitWait,
      });
    }

    // Fetch current week's receipt data (always fresh, no cache)
    const userObjectId = new mongoose.Types.ObjectId(userId);
    let weeklyData = await fetchCurrentWeekReceipts(userId);

    // Also check if user has ANY receipts at all
    const totalUserReceipts = await Receipt.countDocuments({ user: userObjectId, status: "Processed" });
    
    console.log('📋 Receipts data:', {
      weeklyReceipts: weeklyData.length,
      totalReceipts: totalUserReceipts,
      userId,
      userObjectId
    });

    if (weeklyData.length === 0) {
      // Debug counts: check separately for `date` and `createdAt` matches
      let dateCount = 0;
      let createdAtCount = 0;
      try {
        const endOfWindow = new Date();
        const startOfWindow = new Date();
        startOfWindow.setDate(endOfWindow.getDate() - 6);
        startOfWindow.setHours(0, 0, 0, 0);

        dateCount = await Receipt.countDocuments({ user: userObjectId, status: 'Processed', date: { $gte: startOfWindow, $lte: endOfWindow } });
        createdAtCount = await Receipt.countDocuments({ user: userObjectId, status: 'Processed', createdAt: { $gte: startOfWindow, $lte: endOfWindow } });
        console.warn('🔍 Weekly receipt counts by field:', { dateCount, createdAtCount });
      } catch (debugErr) {
        console.warn('🔍 Error computing debug counts:', debugErr.message);
      }

      // If we have receipts in the week but with non-Processed status, try including Pending/Processing
      try {
        const endOfWindow = new Date();
        const startOfWindow = new Date();
        startOfWindow.setDate(endOfWindow.getDate() - 6);
        startOfWindow.setHours(0, 0, 0, 0);

        const alt = await Receipt.find({
          user: userObjectId,
          $or: [
            { date: { $gte: startOfWindow, $lte: endOfWindow } },
            { createdAt: { $gte: startOfWindow, $lte: endOfWindow } },
          ],
          status: { $in: ['Processed', 'Pending', 'Processing'] },
        })
          .sort({ date: -1, createdAt: -1 })
          .lean();

        if (alt && alt.length > 0) {
          console.warn('ℹ️ Using non-Processed receipts for weekly insights (status in Pending/Processing)');
          weeklyData = alt;
        }
      } catch (altErr) {
        console.warn('🔍 Error checking alternative receipt statuses:', altErr.message);
      }
    }

    // Still no receipts after fallback
    if (weeklyData.length === 0) {
      const response = {
        status: "success",
        message: "No receipt data available for this week",
        insights:
          totalUserReceipts > 0 
            ? "You haven't logged any receipts this week yet. Start tracking your spending to get personalized insights!"
            : "Welcome! Upload your first receipt to start getting AI-powered financial insights!",
        data: {
          weeklyData: [],
          previousWeeks: [],
          totalReceipts: totalUserReceipts,
        },
      };
      setCachedInsights(cacheKey, response);
      return res.status(200).json(response);
    }

    // Fetch previous weeks' aggregate data
    const previousWeeks = await fetchPreviousWeeksData(userId, 4); // Last 4 weeks

    // Generate AI insights with fallback
    let insights;
    let usedFallback = false;
    
    try {
      // Update rate limit timestamp before making AI request
      updateRequestTimestamp(userId);
      
      insights = await generateWeeklyAiInsights({
        weeklyData,
        previousWeeks,
        userName: userName || "there",
        language: language || 'en',
      });
    } catch (aiError) {
      console.error('AI service error, using fallback:', aiError.message);
      usedFallback = true;
      insights = generateFallbackInsights(weeklyData, previousWeeks, userName || "there", language);
    }

    // Prepare response
    const response = {
      status: "success",
      insights,
      aiGenerated: !usedFallback,
      fallbackUsed: usedFallback,
      data: {
        currentWeekSummary: {
          totalSpent: weeklyData.reduce((sum, r) => sum + r.total, 0),
          receiptCount: weeklyData.length,
          dateRange: {
            start: getStartOfCurrentWeek(),
            end: new Date(),
          },
        },
        previousWeeksCount: previousWeeks.length,
      },
    };

    // Cache the response with language-specific key
    setCachedInsights(cacheKey, response);

    // Return the insights
    res.status(200).json(response);
  } catch (error) {
    console.error("Error generating weekly insights:", error);

    // Handle specific error types
    if (error.message.includes("Gemini")) {
      return res.status(503).json({
        status: "error",
        message:
          "AI service temporarily unavailable. Please try again in a moment.",
        error: error.message,
      });
    }

    res.status(500).json({
      status: "error",
      message: "Failed to generate weekly insights",
      error: error.message,
    });
  }
};

/**
 * Get insights history for a user
 * @route GET /api/v1/insights/history
 * @access Private
 */
exports.getInsightsHistory = async (req, res) => {
  try {
    // Get userId from authenticated user
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Check if user has any receipts at all
    const totalUserReceipts = await Receipt.countDocuments({ user: userObjectId, status: "Processed" });

    // Fetch last 8 weeks of data for historical view
    const weeks = await fetchPreviousWeeksData(userId, 8);

    const history = weeks.map((week, index) => ({
      weekNumber: weeks.length - index,
      dateRange: week.dateRange,
      totalSpent: week.totalSpent,
      receiptCount: week.receiptCount,
      topCategory: week.topCategory,
    }));

    res.status(200).json({
      status: "success",
      message: history.length === 0 ? "No historical data available yet" : "History fetched successfully",
      data: {
        history: history,
        totalWeeks: history.length,
        totalReceipts: totalUserReceipts,
      },
    });
  } catch (error) {
    console.error("Error fetching insights history:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch insights history",
      error: error.message,
    });
  }
};

/**
 * Fetch receipts for the current week
 * @param {String} userId - User ID
 * @returns {Promise<Array>} Array of receipt objects
 */
async function fetchCurrentWeekReceipts(userId) {
  try {
    // Use a rolling 7-day window (including today) for weekly insights to
    // match user expectations (last 7 days rather than strict Mon-Sun week).
    const endOfWindow = new Date();
    const startOfWindow = new Date();
    startOfWindow.setDate(endOfWindow.getDate() - 6);
    startOfWindow.setHours(0, 0, 0, 0);

    // Fetch receipts where either the receipt `date` (printed date)
    // or the `createdAt` (upload date) falls within the last 7 days.
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const receipts = await Receipt.find({
      user: userObjectId,
      status: "Processed",
      $or: [
        { date: { $gte: startOfWindow, $lte: endOfWindow } },
        { createdAt: { $gte: startOfWindow, $lte: endOfWindow } },
      ],
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    console.log('📆 Using 7-day window for weekly insights:', { startOfWindow, endOfWindow, receiptsFound: receipts.length, userObjectId });

    return receipts;
  } catch (error) {
    console.error("Error fetching current week receipts:", error.message);
    throw new Error("Failed to fetch weekly receipt data");
  }
}

/**
 * Fetch aggregate data for previous weeks
 * @param {String} userId - User ID
 * @param {Number} weekCount - Number of previous weeks to fetch
 * @returns {Promise<Array>} Array of weekly aggregate data
 */
async function fetchPreviousWeeksData(userId, weekCount = 4) {
  try {
    const weeks = [];
    const now = new Date();
    const userObjectId = new mongoose.Types.ObjectId(userId);

    // First, get all receipts for the user - use createdAt (upload date) for consistency
    const allReceipts = await Receipt.find({
      user: userObjectId,
      status: "Processed",
    }).select('createdAt total category').lean();

    for (let i = 0; i < weekCount; i++) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - i * 7);
      weekStart.setHours(0, 0, 0, 0);

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);

      // Filter receipts for this week using createdAt (upload date)
      const receipts = allReceipts.filter(r => {
        const receiptDate = new Date(r.createdAt);
        return receiptDate >= weekStart && receiptDate <= weekEnd;
      });

      if (receipts.length > 0) {
        // Calculate aggregate statistics for this week
        const totalSpent = receipts.reduce((sum, r) => sum + (r.total || 0), 0);

        const categoryBreakdown = {};
        let topCategory = { name: "Other", amount: 0 };

        receipts.forEach((receipt) => {
          const category = receipt.category || "Other";
          categoryBreakdown[category] =
            (categoryBreakdown[category] || 0) + (receipt.total || 0);

          if (categoryBreakdown[category] > topCategory.amount) {
            topCategory = { name: category, amount: categoryBreakdown[category] };
          }
        });

        weeks.push({
          dateRange: {
            start: weekStart,
            end: weekEnd,
          },
          totalSpent,
          receiptCount: receipts.length,
          categoryBreakdown,
          topCategory: topCategory.name,
        });
      }
    }

    return weeks;
  } catch (error) {
    console.error("Error fetching previous weeks data:", error.message);
    throw new Error("Failed to fetch historical data");
  }
}

/**
 * Get the start of the current week (Monday)
 * @returns {Date} Start of current week
 */
function getStartOfCurrentWeek() {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Adjust to Monday

  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  monday.setHours(0, 0, 0, 0);

  return monday;
}

/**
 * Generate fallback insights when AI is unavailable
 * @param {Array} weeklyData - Current week receipts
 * @param {Array} previousWeeks - Previous weeks data
 * @param {String} userName - User name for personalization
 * @returns {String} Formatted fallback insights
 */
function generateFallbackInsights(weeklyData, previousWeeks, userName = "there") {
  const totalSpent = weeklyData.reduce((sum, r) => sum + r.total, 0);
  const receiptCount = weeklyData.length;
  const avgTransaction = totalSpent / receiptCount;
  
  const avgPrevious = previousWeeks.length > 0 
    ? previousWeeks.reduce((sum, w) => sum + w.totalSpent, 0) / previousWeeks.length 
    : 0;
  
  const categories = weeklyData.reduce((acc, r) => {
    const cat = r.category || 'Other';
    acc[cat] = (acc[cat] || 0) + r.total;
    return acc;
  }, {});
  
  const sortedCategories = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedCategories[0];
  const secondCategory = sortedCategories[1];
  
  const stores = weeklyData.reduce((acc, r) => {
    const store = r.merchant?.name || 'Unknown Store';
    acc[store] = (acc[store] || 0) + 1;
    return acc;
  }, {});
  
  const mostVisitedStore = Object.entries(stores).sort((a, b) => b[1] - a[1])[0];
  const largestPurchase = weeklyData.reduce((max, r) => r.total > (max?.total || 0) ? r : max, null);
  
  let insight = `Hi ${userName}! 👋\\n\\n`;
  
  // Weekly overview
  insight += `**📊 Your Week in Review**\\n\\n`;
  insight += `This week, you recorded ${receiptCount} receipt${receiptCount !== 1 ? 's' : ''} `;
  insight += `totaling **$${totalSpent.toFixed(2)}**. `;
  
  if (avgPrevious > 0) {
    const percentChange = ((totalSpent - avgPrevious) / avgPrevious * 100).toFixed(1);
    if (Math.abs(percentChange) < 5) {
      insight += `This is right in line with your recent average! 👍\\n\\n`;
    } else if (totalSpent > avgPrevious) {
      insight += `That's ${Math.abs(percentChange)}% more than your usual $${avgPrevious.toFixed(2)} weekly average. `;
      insight += percentChange > 20 ? `📈 Quite a spike this week!\\n\\n` : `📈\\n\\n`;
    } else {
      insight += `That's ${Math.abs(percentChange)}% less than your usual $${avgPrevious.toFixed(2)} weekly average. `;
      insight += `Great job keeping costs down! 💰\\n\\n`;
    }
  } else {
    insight += `Your average transaction was $${avgTransaction.toFixed(2)}.\\n\\n`;
  }
  
  // Category breakdown
  if (topCategory) {
    insight += `**🏷️ Spending Patterns**\\n\\n`;
    insight += `Your top category was **${topCategory[0]}** at $${topCategory[1].toFixed(2)} `;
    insight += `(${(topCategory[1] / totalSpent * 100).toFixed(0)}% of total). `;
    
    if (secondCategory) {
      insight += `**${secondCategory[0]}** came in second with $${secondCategory[1].toFixed(2)}.\\n\\n`;
    } else {
      insight += `\\n\\n`;
    }
  }
  
  // Notable patterns
  if (mostVisitedStore || largestPurchase) {
    insight += `**🔍 Notable Patterns**\\n\\n`;
    
    if (mostVisitedStore && mostVisitedStore[1] > 1) {
      insight += `You visited **${mostVisitedStore[0]}** ${mostVisitedStore[1]} times this week. `;
      if (mostVisitedStore[1] >= 3) {
        insight += `That's your go-to spot! `;
      }
    }
    
    if (largestPurchase) {
      insight += `Your largest purchase was $${largestPurchase.total.toFixed(2)}`;
      if (largestPurchase.merchant?.name) {
        insight += ` at ${largestPurchase.merchant.name}`;
      }
      insight += `.\\n\\n`;
    } else {
      insight += `\\n\\n`;
    }
  }
  
  // Savings tip
  insight += `**💡 Quick Tip**\\n\\n`;
  if (topCategory && topCategory[0] === 'Food & Dining') {
    insight += `Consider meal planning to reduce dining expenses - even one home-cooked meal can save $15-30 per week!`;
  } else if (sortedCategories.length > 5) {
    insight += `You're spending across many categories. Focusing on your top 2-3 categories could help identify the best savings opportunities.`;
  } else {
    insight += `Track your receipts consistently - the more data you have, the better insights you'll get!`;
  }
  
  insight += `\\n\\n---\\n*Note: AI-powered insights are temporarily unavailable. This is a statistical summary based on your spending data.*`;
  
  return insight;
}

// Periodically clean up old cache entries
setInterval(() => {
  const now = Date.now();
  for (const [userId, cached] of insightsCache.entries()) {
    if (now - cached.timestamp > CACHE_DURATION) {
      insightsCache.delete(userId);
      console.log('🧹 Cleaned up expired cache for user:', userId);
    }
  }
  
  // Clean up old rate limit timestamps
  for (const [userId, timestamp] of userRequestTimestamps.entries()) {
    if (now - timestamp > RATE_LIMIT_DURATION) {
      userRequestTimestamps.delete(userId);
    }
  }
}, 10 * 60 * 1000); // Run every 10 minutes

module.exports = exports;
