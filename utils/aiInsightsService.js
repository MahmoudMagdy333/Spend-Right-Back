const axios = require("axios");

/**
 * AI Insights Service
 * Generates personalized weekly financial insights using Gemini 2.5 Flash-Lite
 */

// Gemini API configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent";

// Retry configuration
const MAX_RETRIES = 2;
const RETRY_DELAY = 2000; // 2 seconds
const REQUEST_TIMEOUT = 30000; // 30 seconds

/**
 * Generate weekly AI-powered financial insights
 * @param {Object} options - Configuration options
 * @param {Array} options.weeklyData - Array of receipt objects for the current week
 * @param {Array} options.previousWeeks - Array of aggregate data for previous weeks
 * @param {String} options.userName - Optional user name for personalization
 * @param {String} options.language - Language code (en, ar, etc.)
 * @returns {Promise<String>} AI-generated personalized summary
 */
async function generateWeeklyAiInsights({
  weeklyData = [],
  previousWeeks = [],
  userName = "there",
  language = "en",
}) {
  try {
    // Validate inputs
    if (!Array.isArray(weeklyData)) {
      throw new Error("weeklyData must be an array");
    }
    if (!Array.isArray(previousWeeks)) {
      throw new Error("previousWeeks must be an array");
    }

    // Calculate current week statistics
    const weekStats = calculateWeekStats(weeklyData);

    // Calculate previous weeks average for comparison
    const prevWeeksStats = calculatePreviousWeeksStats(previousWeeks);

    // Build structured data for the AI prompt
    const dataForAI = buildDataSummary(
      weekStats,
      prevWeeksStats,
      weeklyData,
      previousWeeks
    );

    // Create the AI prompt
    const prompt = buildPrompt(dataForAI, userName, language);

    // Call Gemini API with retry logic
    const insight = await callGeminiWithRetry(prompt, userName, language);
    
    return insight.trim();
  } catch (error) {
    console.error("Error generating AI insights:", error);

    // Handle specific Gemini errors
    if (error.response?.status === 429) {
      throw new Error(
        "Gemini API rate limit exceeded. Please try again in a few minutes."
      );
    }
    if (error.response?.status === 401 || error.response?.status === 403) {
      throw new Error("Invalid Gemini API key. Please check your configuration.");
    }

    throw new Error(`Failed to generate insights: ${error.message}`);
  }
}

/**
 * Call Gemini API with retry logic
 * @param {String} prompt - The prompt to send
 * @param {String} userName - User name for context
 * @param {String} language - Language code
 * @returns {Promise<String>} AI-generated insight
 */
async function callGeminiWithRetry(prompt, userName, language = 'en', retryCount = 0) {
  const languageInstructions = {
    'ar': 'Respond ONLY in Arabic (العربية). Use Arabic language for all text, numbers can remain in Western numerals.',
    'en': 'Respond in English.',
  };

  const languageInstruction = languageInstructions[language] || languageInstructions['en'];
  
  const systemInstruction = `You are a friendly, knowledgeable personal finance advisor. Your goal is to provide clear, actionable, and encouraging financial insights. Use warm, conversational language and focus on practical advice that can help improve spending habits. Always be positive and motivational while being honest about financial patterns. ${languageInstruction}`;
  
  try {
    console.log(`🤖 Calling Gemini API (attempt ${retryCount + 1}/${MAX_RETRIES + 1})...`);
    
    const response = await axios.post(
      `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
      {
        contents: [
          {
            parts: [
              {
                text: systemInstruction + "\n\n" + prompt
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1200,
          topK: 40,
          topP: 0.95,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_NONE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH",
            threshold: "BLOCK_NONE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_NONE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_NONE"
          }
        ]
      },
      {
        headers: {
          "Content-Type": "application/json",
        },
        timeout: REQUEST_TIMEOUT,
      }
    );

    // Check for blocked content
    const candidate = response.data?.candidates?.[0];
    
    if (candidate?.finishReason === "SAFETY") {
      console.warn("⚠️ Content blocked by safety filters");
      throw new Error("Content blocked by safety filters");
    }
    
    if (candidate?.finishReason === "RECITATION") {
      console.warn("⚠️ Content blocked due to recitation");
      throw new Error("Content blocked due to recitation");
    }

    // Extract the generated insight
    const insight = candidate?.content?.parts?.[0]?.text;

    if (!insight) {
      console.error("❌ No insight text in response:", JSON.stringify(response.data, null, 2));
      throw new Error("No insight generated from Gemini");
    }

    console.log("✅ Successfully generated AI insights");
    return insight;
    
  } catch (error) {
    // Log detailed error information
    if (error.response) {
      console.error("❌ Gemini API Error Response:", {
        status: error.response.status,
        statusText: error.response.statusText,
        data: error.response.data,
      });
    } else if (error.request) {
      console.error("❌ No response received from Gemini API:", error.message);
    } else {
      console.error("❌ Error setting up Gemini request:", error.message);
    }

    // Retry logic for transient errors
    if (retryCount < MAX_RETRIES) {
      // Check if API provided a retry-after delay
      let retryDelay = RETRY_DELAY * (retryCount + 1);
      
      if (error.response?.status === 429) {
        // Extract retry delay from error message or Retry-After header
        const retryAfterMatch = error.response.data?.error?.message?.match(/retry in ([0-9.]+)s/);
        if (retryAfterMatch) {
          retryDelay = Math.ceil(parseFloat(retryAfterMatch[1]) * 1000);
          console.log(`⏱️  API requested retry after ${retryDelay}ms`);
        } else if (error.response.headers['retry-after']) {
          retryDelay = parseInt(error.response.headers['retry-after']) * 1000;
        }
        
        // For 429 errors, always retry
        console.log(`🔄 Rate limited. Retrying in ${(retryDelay / 1000).toFixed(1)}s...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        return callGeminiWithRetry(prompt, userName, language, retryCount + 1);
      }
      
      const shouldRetry = 
        error.code === 'ECONNABORTED' || // Timeout
        error.code === 'ENOTFOUND' ||    // DNS error
        error.code === 'ECONNRESET' ||   // Connection reset
        error.response?.status === 503 || // Service unavailable
        error.response?.status === 500;   // Internal server error

      if (shouldRetry) {
        console.log(`⏳ Retrying in ${retryDelay}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        return callGeminiWithRetry(prompt, userName, language, retryCount + 1);
      }
    }

    // Re-throw the error to be handled by the main function
    throw error;
  }
}

/**
 * Calculate statistics for the current week
 * @param {Array} weeklyData - Receipt data for current week
 * @returns {Object} Week statistics
 */
function calculateWeekStats(weeklyData) {
  const stats = {
    totalSpent: 0,
    receiptCount: weeklyData.length,
    categoryBreakdown: {},
    storeBreakdown: {},
    largestPurchase: null,
    averagePerTransaction: 0,
    uniqueStores: 0,
  };

  if (weeklyData.length === 0) {
    return stats;
  }

  weeklyData.forEach((receipt) => {
    const amount = receipt.total || 0;
    const category = receipt.category || "Other";
    const store = receipt.merchant?.name || "Unknown Store";

    // Total spent
    stats.totalSpent += amount;

    // Category breakdown
    stats.categoryBreakdown[category] =
      (stats.categoryBreakdown[category] || 0) + amount;

    // Store breakdown
    stats.storeBreakdown[store] = (stats.storeBreakdown[store] || 0) + amount;

    // Track largest purchase
    if (!stats.largestPurchase || amount > stats.largestPurchase.amount) {
      stats.largestPurchase = {
        amount,
        store,
        category,
        date: receipt.date,
      };
    }
  });

  stats.averagePerTransaction = stats.totalSpent / stats.receiptCount;
  stats.uniqueStores = Object.keys(stats.storeBreakdown).length;

  return stats;
}

/**
 * Calculate aggregate statistics from previous weeks
 * @param {Array} previousWeeks - Array of previous week aggregates
 * @returns {Object} Previous weeks statistics
 */
function calculatePreviousWeeksStats(previousWeeks) {
  if (!previousWeeks || previousWeeks.length === 0) {
    return {
      avgWeeklySpend: 0,
      avgReceiptCount: 0,
      avgCategoryBreakdown: {},
      weekCount: 0,
    };
  }

  const totalSpend = previousWeeks.reduce(
    (sum, week) => sum + (week.totalSpent || 0),
    0
  );
  const totalReceipts = previousWeeks.reduce(
    (sum, week) => sum + (week.receiptCount || 0),
    0
  );

  const categoryTotals = {};
  previousWeeks.forEach((week) => {
    if (week.categoryBreakdown) {
      Object.entries(week.categoryBreakdown).forEach(([category, amount]) => {
        categoryTotals[category] = (categoryTotals[category] || 0) + amount;
      });
    }
  });

  const avgCategoryBreakdown = {};
  Object.entries(categoryTotals).forEach(([category, total]) => {
    avgCategoryBreakdown[category] = total / previousWeeks.length;
  });

  return {
    avgWeeklySpend: totalSpend / previousWeeks.length,
    avgReceiptCount: totalReceipts / previousWeeks.length,
    avgCategoryBreakdown,
    weekCount: previousWeeks.length,
  };
}

/**
 * Build data summary for AI prompt
 * @param {Object} weekStats - Current week statistics
 * @param {Object} prevWeeksStats - Previous weeks statistics
 * @param {Array} weeklyData - Raw weekly data
 * @param {Array} previousWeeks - Raw previous weeks data
 * @returns {Object} Structured data summary
 */
function buildDataSummary(weekStats, prevWeeksStats, weeklyData, previousWeeks) {
  const changeVsPrevious = prevWeeksStats.avgWeeklySpend
    ? ((weekStats.totalSpent - prevWeeksStats.avgWeeklySpend) /
        prevWeeksStats.avgWeeklySpend) *
      100
    : 0;

  // Sort categories by spending
  const topCategories = Object.entries(weekStats.categoryBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, amount]) => {
      const prevAmount = prevWeeksStats.avgCategoryBreakdown[category] || 0;
      const categoryChange = prevAmount
        ? ((amount - prevAmount) / prevAmount) * 100
        : 0;
      return {
        category,
        amount,
        percentage: (amount / weekStats.totalSpent) * 100,
        changeVsPrevious: categoryChange,
      };
    });

  // Sort stores by frequency and spending
  const topStores = Object.entries(weekStats.storeBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([store, amount]) => ({
      store,
      amount,
      visits: weeklyData.filter((r) => r.merchant?.name === store).length,
    }));

  return {
    currentWeek: {
      totalSpent: weekStats.totalSpent,
      receiptCount: weekStats.receiptCount,
      averageTransaction: weekStats.averagePerTransaction,
      uniqueStores: weekStats.uniqueStores,
      largestPurchase: weekStats.largestPurchase,
    },
    comparison: {
      changeVsPrevious,
      previousAverage: prevWeeksStats.avgWeeklySpend,
      weeksCompared: prevWeeksStats.weekCount,
    },
    topCategories,
    topStores,
  };
}

/**
 * Build the AI prompt with structured data
 * @param {Object} data - Structured data summary
 * @param {String} userName - User name for personalization
 * @param {String} language - Language code (en, ar, etc.)
 * @returns {String} Formatted prompt
 */
function buildPrompt(data, userName, language = 'en') {
  const languageNote = language === 'ar' 
    ? '\n\nIMPORTANT: Please respond entirely in Arabic (العربية). All text should be in Arabic.'
    : '';

  return `Generate a personalized weekly financial insight for ${userName}.${languageNote}

CURRENT WEEK DATA:
- Total Spent: $${data.currentWeek.totalSpent.toFixed(2)}
- Number of Transactions: ${data.currentWeek.receiptCount}
- Average per Transaction: $${data.currentWeek.averageTransaction.toFixed(2)}
- Unique Stores: ${data.currentWeek.uniqueStores}
${
  data.currentWeek.largestPurchase
    ? `- Largest Purchase: $${data.currentWeek.largestPurchase.amount.toFixed(2)} at ${data.currentWeek.largestPurchase.store} (${data.currentWeek.largestPurchase.category})`
    : ""
}

COMPARISON TO PREVIOUS ${data.comparison.weeksCompared} WEEKS:
- Previous Average: $${data.comparison.previousAverage.toFixed(2)}
- Change: ${data.comparison.changeVsPrevious >= 0 ? "+" : ""}${data.comparison.changeVsPrevious.toFixed(1)}%

TOP SPENDING CATEGORIES:
${data.topCategories
  .map(
    (cat) =>
      `- ${cat.category}: $${cat.amount.toFixed(2)} (${cat.percentage.toFixed(1)}% of total) - ${cat.changeVsPrevious >= 0 ? "+" : ""}${cat.changeVsPrevious.toFixed(1)}% vs previous`
  )
  .join("\n")}

TOP STORES:
${data.topStores
  .map((store) => `- ${store.store}: $${store.amount.toFixed(2)} (${store.visits} visits)`)
  .join("\n")}

Please provide a friendly, conversational weekly financial summary that includes:

1. **Weekly Overview**: Start with a warm greeting and summarize total spending, number of receipts, and the change compared to previous weeks. Be encouraging or gently cautionary based on the data.

2. **Category Breakdown**: Highlight the biggest spending categories and mention any significant percentage changes. Point out both positive trends and areas that might need attention.

3. **Notable Patterns**: Identify interesting patterns such as:
   - Stores visited frequently
   - Unusual spikes in spending
   - Large purchases that stand out
   - Any concerning or positive trends

4. **Savings Opportunities**: Provide 2-3 realistic, actionable recommendations for saving money based on the spending patterns. Include estimated potential savings where possible.

5. **Motivational Tip**: End with ONE short, encouraging financial tip or motivational message to keep them engaged.

Write in clear paragraphs (not JSON or bullet points). Be warm, supportive, and actionable. Keep the total response under 400 words.`;
}

module.exports = {
  generateWeeklyAiInsights,
  calculateWeekStats,
  calculatePreviousWeeksStats,
};
