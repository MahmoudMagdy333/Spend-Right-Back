const Receipt = require("../models/receiptModel");
const { generateEmbedding } = require("./embeddingService");

/**
 * Vector Search Service
 * Implements semantic search using MongoDB Atlas Vector Search
 */

const VECTOR_INDEX_NAME = "receipt_vector_index";
const DEFAULT_LIMIT = 10;
const DEFAULT_NUM_CANDIDATES = 100;

/**
 * Perform semantic search on receipts
 * @param {String} userId - User ID to filter results
 * @param {String} queryText - Natural language search query
 * @param {Object} options - Search options
 * @returns {Promise<Array>} Array of matching receipts with scores
 */
async function semanticSearch(userId, queryText, options = {}) {
  try {
    const {
      limit = DEFAULT_LIMIT,
      numCandidates = DEFAULT_NUM_CANDIDATES,
      minScore = 0.7, // Minimum similarity score
      category = null,
      startDate = null,
      endDate = null,
    } = options;

    // Generate embedding for query
    console.log(`🔍 Searching for: "${queryText}"`);
    const queryEmbedding = await generateEmbedding(queryText);

    // Build MongoDB aggregation pipeline
    const pipeline = [
      {
        $vectorSearch: {
          index: VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector: queryEmbedding,
          numCandidates: numCandidates,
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
        $match: {
          score: { $gte: minScore },
        },
      },
    ];

    // Add category filter if specified
    if (category) {
      pipeline.splice(2, 0, {
        $match: { category: category },
      });
    }

    // Add date range filter if specified
    if (startDate || endDate) {
      const dateMatch = { date: {} };
      if (startDate) dateMatch.date.$gte = new Date(startDate);
      if (endDate) dateMatch.date.$lte = new Date(endDate);
      pipeline.splice(2, 0, { $match: dateMatch });
    }

    // Add sorting and field selection
    pipeline.push(
      { $sort: { score: -1 } },
      {
        $project: {
          merchant: 1,
          date: 1,
          total: 1,
          category: 1,
          notes: 1,
          tags: 1,
          items: 1,
          score: 1,
          createdAt: 1,
        },
      }
    );

    const results = await Receipt.aggregate(pipeline);

    console.log(`✅ Found ${results.length} results for semantic search`);

    return results;
  } catch (error) {
    console.error("Semantic search error:", error);
    throw new Error(`Semantic search failed: ${error.message}`);
  }
}

/**
 * Find similar receipts to a given receipt
 * @param {String} receiptId - Receipt ID to find similar ones
 * @param {String} userId - User ID
 * @param {Number} limit - Number of results
 * @returns {Promise<Array>} Similar receipts
 */
async function findSimilarReceipts(receiptId, userId, limit = 5) {
  try {
    // Get the source receipt with its embedding
    const sourceReceipt = await Receipt.findOne({
      _id: receiptId,
      user: userId,
    }).select("+embedding");

    if (!sourceReceipt) {
      throw new Error("Receipt not found");
    }

    if (!sourceReceipt.embedding || sourceReceipt.embedding.length === 0) {
      throw new Error("Source receipt has no embedding. Generate embedding first.");
    }

    // Use vector search with source receipt's embedding
    const pipeline = [
      {
        $vectorSearch: {
          index: VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector: sourceReceipt.embedding,
          numCandidates: 100,
          limit: limit + 1, // +1 to exclude the source receipt
        },
      },
      {
        $match: {
          user: userId,
          _id: { $ne: sourceReceipt._id }, // Exclude source receipt
        },
      },
      {
        $addFields: {
          similarity: { $meta: "vectorSearchScore" },
        },
      },
      {
        $sort: { similarity: -1 },
      },
      {
        $limit: limit,
      },
      {
        $project: {
          merchant: 1,
          date: 1,
          total: 1,
          category: 1,
          notes: 1,
          similarity: 1,
        },
      },
    ];

    const similarReceipts = await Receipt.aggregate(pipeline);

    console.log(`✅ Found ${similarReceipts.length} similar receipts`);

    return similarReceipts;
  } catch (error) {
    console.error("Find similar receipts error:", error);
    throw new Error(`Failed to find similar receipts: ${error.message}`);
  }
}

/**
 * Suggest category for a receipt based on similar receipts
 * @param {String} searchableText - Receipt text representation
 * @param {String} userId - User ID
 * @returns {Promise<String>} Suggested category
 */
async function suggestCategory(searchableText, userId) {
  try {
    const queryEmbedding = await generateEmbedding(searchableText);

    const pipeline = [
      {
        $vectorSearch: {
          index: VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector: queryEmbedding,
          numCandidates: 50,
          limit: 10,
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
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          avgScore: { $avg: "$score" },
        },
      },
      {
        $sort: { avgScore: -1, count: -1 },
      },
      {
        $limit: 1,
      },
    ];

    const results = await Receipt.aggregate(pipeline);

    if (results.length > 0) {
      console.log(`✅ Suggested category: ${results[0]._id}`);
      return results[0]._id;
    }

    return "Other";
  } catch (error) {
    console.error("Category suggestion error:", error);
    return "Other";
  }
}

/**
 * Get spending insights using vector clustering
 * @param {String} userId - User ID
 * @param {Number} period - Days to look back
 * @returns {Promise<Object>} Spending insights
 */
async function getSpendingClusters(userId, period = 30) {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - period);

    // Get recent receipts with embeddings
    const receipts = await Receipt.find({
      user: userId,
      date: { $gte: startDate },
      embedding: { $exists: true, $ne: [] },
    }).select("+embedding merchant total category date");

    if (receipts.length === 0) {
      return {
        clusters: [],
        message: "No receipts with embeddings found for clustering",
      };
    }

    // Simple clustering by category with vector similarity
    const categoryGroups = {};

    receipts.forEach((receipt) => {
      const category = receipt.category || "Other";
      if (!categoryGroups[category]) {
        categoryGroups[category] = {
          receipts: [],
          totalSpent: 0,
          count: 0,
        };
      }
      categoryGroups[category].receipts.push(receipt);
      categoryGroups[category].totalSpent += receipt.total;
      categoryGroups[category].count++;
    });

    const clusters = Object.entries(categoryGroups).map(([category, data]) => ({
      category,
      count: data.count,
      totalSpent: data.totalSpent,
      averageSpent: data.totalSpent / data.count,
      topMerchants: getTopMerchants(data.receipts),
    }));

    clusters.sort((a, b) => b.totalSpent - a.totalSpent);

    console.log(`✅ Generated ${clusters.length} spending clusters`);

    return {
      clusters,
      period,
      totalSpent: receipts.reduce((sum, r) => sum + r.total, 0),
    };
  } catch (error) {
    console.error("Spending clusters error:", error);
    throw new Error(`Failed to generate spending clusters: ${error.message}`);
  }
}

/**
 * Get top merchants from receipt array
 * @param {Array} receipts - Array of receipts
 * @returns {Array} Top merchants with spend amounts
 */
function getTopMerchants(receipts) {
  const merchantMap = {};

  receipts.forEach((receipt) => {
    const merchantName = receipt.merchant?.name || "Unknown";
    if (!merchantMap[merchantName]) {
      merchantMap[merchantName] = { name: merchantName, total: 0, count: 0 };
    }
    merchantMap[merchantName].total += receipt.total;
    merchantMap[merchantName].count++;
  });

  return Object.values(merchantMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3)
    .map((m) => ({
      name: m.name,
      total: m.total,
      visits: m.count,
    }));
}

module.exports = {
  semanticSearch,
  findSimilarReceipts,
  suggestCategory,
  getSpendingClusters,
};