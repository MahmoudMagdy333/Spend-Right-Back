const axios = require("axios");
const Receipt = require("../models/receiptModel");
const { generateEmbedding } = require("./embeddingService");

/**
 * RAG (Retrieval-Augmented Generation) Service
 * Answers questions about receipts using vector search + LLM
 */

// Gemini API configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

const VECTOR_INDEX_NAME = "receipt_vector_index";

/**
 * Answer a question about user's receipts using RAG
 * @param {String} userId - User ID
 * @param {String} question - Natural language question
 * @param {Object} options - Options for retrieval and generation
 * @returns {Promise<Object>} Answer with context and sources
 */
async function answerQuestion(userId, question, options = {}) {
  try {
    const {
      retrievalLimit = 10,
      model = "gemini-2.0-flash",
      temperature = 0.7,
      includeAllReceipts = false,
    } = options;

    console.log(`🤖 RAG Query: "${question}"`);

    // Step 1: Retrieve relevant receipts using vector search
    let relevantReceipts;
    
    if (includeAllReceipts) {
      // For aggregate questions, get more context
      relevantReceipts = await getAllRecentReceipts(userId, 100);
    } else {
      // Use semantic search for specific questions
      relevantReceipts = await retrieveRelevantReceipts(
        userId,
        question,
        retrievalLimit
      );
    }

    if (relevantReceipts.length === 0) {
      return {
        answer: "I couldn't find any receipts to answer your question. Please make sure you have uploaded some receipts first.",
        sources: [],
        confidence: 0,
      };
    }

    // Step 2: Build context from retrieved receipts
    const context = buildContext(relevantReceipts);

    // Step 3: Generate answer using LLM
    const answer = await generateAnswer(question, context, model, temperature);

    // Step 4: Extract source receipts
    const sources = relevantReceipts.slice(0, 5).map((r) => ({
      id: r._id,
      merchant: r.merchant?.name,
      date: r.date,
      total: r.total,
      category: r.category,
      relevanceScore: r.score || 1.0,
    }));

    console.log(`✅ RAG answer generated with ${sources.length} sources`);

    return {
      answer,
      sources,
      confidence: calculateConfidence(relevantReceipts),
      receiptsAnalyzed: relevantReceipts.length,
    };
  } catch (error) {
    console.error("RAG question answering error:", error);
    throw new Error(`Failed to answer question: ${error.message}`);
  }
}

/**
 * Retrieve relevant receipts using vector search
 * @param {String} userId - User ID
 * @param {String} query - Search query
 * @param {Number} limit - Number of results
 * @returns {Promise<Array>} Relevant receipts
 */
async function retrieveRelevantReceipts(userId, query, limit = 10) {
  try {
    const queryEmbedding = await generateEmbedding(query);

    const pipeline = [
      {
        $vectorSearch: {
          index: VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector: queryEmbedding,
          numCandidates: Math.min(limit * 10, 200),
          limit: limit,
        },
      },
      {
        $match: {
          user: userId,
        },
      },
      {
        $addFields: {
          score: { $meta: "vectorSearchScore" },
        },
      },
      {
        $sort: { score: -1 },
      },
      {
        $project: {
          merchant: 1,
          date: 1,
          total: 1,
          subtotal: 1,
          tax: 1,
          tip: 1,
          category: 1,
          items: 1,
          notes: 1,
          tags: 1,
          score: 1,
        },
      },
    ];

    return await Receipt.aggregate(pipeline);
  } catch (error) {
    console.error("Receipt retrieval error:", error);
    throw error;
  }
}

/**
 * Get all recent receipts for aggregate questions
 * @param {String} userId - User ID
 * @param {Number} limit - Maximum receipts
 * @returns {Promise<Array>} Recent receipts
 */
async function getAllRecentReceipts(userId, limit = 100) {
  const receipts = await Receipt.find({ user: userId })
    .sort({ date: -1 })
    .limit(limit)
    .select("merchant date total category items notes tags");

  return receipts;
}

/**
 * Build context string from receipts
 * @param {Array} receipts - Array of receipt objects
 * @returns {String} Formatted context
 */
function buildContext(receipts) {
  const contextParts = receipts.map((receipt, index) => {
    const items = receipt.items
      ? receipt.items
          .slice(0, 5)
          .map((item) => `${item.description} ($${item.totalPrice})`)
          .join(", ")
      : "No items listed";

    const notes = receipt.notes ? `Notes: ${receipt.notes}` : "";
    const tags = receipt.tags && receipt.tags.length > 0 
      ? `Tags: ${receipt.tags.join(", ")}` 
      : "";

    return `
Receipt ${index + 1}:
- Merchant: ${receipt.merchant?.name || "Unknown"}
- Date: ${new Date(receipt.date).toLocaleDateString()}
- Total: $${receipt.total.toFixed(2)}
- Category: ${receipt.category}
- Items: ${items}
${notes}
${tags}
    `.trim();
  });

  return contextParts.join("\n\n");
}

/**
 * Generate answer using LLM
 * @param {String} question - User's question
 * @param {String} context - Retrieved context
 * @param {String} model - Gemini model
 * @param {Number} temperature - Sampling temperature
 * @returns {Promise<String>} Generated answer
 */
async function generateAnswer(question, context, model, temperature) {
  const systemPrompt = `You are a helpful financial assistant that answers questions about receipts and spending patterns. 

Your role is to:
- Provide accurate, data-driven answers based on the receipt information provided
- Calculate totals, averages, and trends when asked
- Identify spending patterns and insights
- Be concise but informative
- Always cite specific receipts when making claims
- If the data doesn't support an answer, say so clearly

When answering:
- Use exact numbers from the receipts
- Format currency properly (e.g., $123.45)
- Provide context and comparisons when helpful
- Be friendly and conversational`;

  const userPrompt = `Based on the following receipts, please answer this question:

QUESTION: ${question}

RECEIPT DATA:
${context}

Please provide a clear, accurate answer based on the receipt data above.`;

  const response = await axios.post(
    `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
    {
      contents: [
        {
          parts: [
            {
              text: systemPrompt + "\n\n" + userPrompt
            }
          ]
        }
      ],
      generationConfig: {
        temperature: temperature,
        maxOutputTokens: 500,
      }
    },
    {
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
}

/**
 * Calculate confidence score based on retrieval results
 * @param {Array} receipts - Retrieved receipts
 * @returns {Number} Confidence score (0-1)
 */
function calculateConfidence(receipts) {
  if (receipts.length === 0) return 0;

  // If receipts have similarity scores, use average
  const scoresExist = receipts[0].score !== undefined;
  if (scoresExist) {
    const avgScore =
      receipts.reduce((sum, r) => sum + (r.score || 0), 0) / receipts.length;
    return Math.min(avgScore, 1.0);
  }

  // Otherwise, base on number of receipts
  const receiptCountScore = Math.min(receipts.length / 10, 1.0);
  return receiptCountScore;
}

/**
 * Generate spending summary for a time period
 * @param {String} userId - User ID
 * @param {Number} days - Days to look back
 * @returns {Promise<Object>} Spending summary
 */
async function generateSpendingSummary(userId, days = 30) {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const receipts = await Receipt.find({
      user: userId,
      date: { $gte: startDate },
    }).select("merchant date total category");

    if (receipts.length === 0) {
      return {
        summary: `No receipts found in the last ${days} days.`,
        stats: null,
      };
    }

    // Calculate statistics
    const totalSpent = receipts.reduce((sum, r) => sum + r.total, 0);
    const avgPerReceipt = totalSpent / receipts.length;

    const categoryBreakdown = {};
    receipts.forEach((r) => {
      const cat = r.category || "Other";
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + r.total;
    });

    const topCategory = Object.entries(categoryBreakdown).sort(
      (a, b) => b[1] - a[1]
    )[0];

    const stats = {
      period: `${days} days`,
      totalReceipts: receipts.length,
      totalSpent: totalSpent.toFixed(2),
      averagePerReceipt: avgPerReceipt.toFixed(2),
      topCategory: topCategory[0],
      topCategoryAmount: topCategory[1].toFixed(2),
      categoryBreakdown,
    };

    // Generate natural language summary
    const context = buildContext(receipts.slice(0, 20));
    const question = `Summarize my spending over the last ${days} days. Include total spent, number of purchases, average per purchase, and main spending categories.`;

    const summary = await generateAnswer(question, context, "gemini-2.0-flash", 0.7);

    return {
      summary,
      stats,
    };
  } catch (error) {
    console.error("Spending summary error:", error);
    throw error;
  }
}

/**
 * Detect unusual spending patterns
 * @param {String} userId - User ID
 * @returns {Promise<Object>} Anomaly detection results
 */
async function detectAnomalies(userId) {
  try {
    const receipts = await Receipt.find({ user: userId })
      .sort({ date: -1 })
      .limit(100)
      .select("merchant date total category");

    if (receipts.length < 10) {
      return {
        anomalies: [],
        message: "Not enough data for anomaly detection",
      };
    }

    // Calculate average and standard deviation
    const amounts = receipts.map((r) => r.total);
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const stdDev = Math.sqrt(
      amounts.reduce((sq, n) => sq + Math.pow(n - avg, 2), 0) / amounts.length
    );

    // Find outliers (> 2 standard deviations from mean)
    const threshold = avg + 2 * stdDev;
    const anomalies = receipts
      .filter((r) => r.total > threshold)
      .map((r) => ({
        receipt: {
          id: r._id,
          merchant: r.merchant?.name,
          date: r.date,
          total: r.total,
          category: r.category,
        },
        deviationFromAvg: ((r.total - avg) / avg * 100).toFixed(1),
        reason: `Unusually high amount ($${r.total.toFixed(2)} vs avg $${avg.toFixed(2)})`,
      }));

    console.log(`✅ Detected ${anomalies.length} spending anomalies`);

    return {
      anomalies,
      averageSpending: avg.toFixed(2),
      standardDeviation: stdDev.toFixed(2),
      threshold: threshold.toFixed(2),
    };
  } catch (error) {
    console.error("Anomaly detection error:", error);
    throw error;
  }
}

module.exports = {
  answerQuestion,
  generateSpendingSummary,
  detectAnomalies,
};