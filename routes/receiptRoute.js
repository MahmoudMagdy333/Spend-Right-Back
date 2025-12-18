const express = require("express");
const receiptController = require("../controllers/receiptController");
const authMiddleware = require("../middleware/authMiddleware");
const premiumMiddleware = require("../middleware/premiumMiddleware");

const router = express.Router();

// Protect all routes
router.use(authMiddleware.protect);

// ========== BASIC RECEIPT CRUD OPERATIONS ==========

// Receipt CRUD operations
router
  .route("/")
  .get(receiptController.getReceipts)
  .post(
    receiptController.uploadMiddleware,
    receiptController.uploadReceipt
  );

// ========== EXPORT ENDPOINTS (BUSINESS USERS ONLY) ==========

/**
 * @route   GET /api/v1/receipts/export/excel
 * @desc    Export receipts to Excel (Premium plans only)
 * @access  Private - Premium Consumer, Specialized Business
 * @query   category?: String, startDate?: Date, endDate?: Date
 */
router.get("/export/excel", premiumMiddleware.checkPremiumAccess, receiptController.exportToExcel);

/**
 * @route   GET /api/v1/receipts/export/pdf
 * @desc    Export receipts to PDF (Premium plans only)
 * @access  Private - Premium Consumer, Specialized Business
 * @query   category?: String, startDate?: Date, endDate?: Date
 */
router.get("/export/pdf", premiumMiddleware.checkPremiumAccess, receiptController.exportToPDF);

router
  .route("/:id")
  .get(receiptController.getReceipt)
  .patch(receiptController.updateReceipt)
  .delete(receiptController.deleteReceipt);

// Analytics
router.get("/analytics/stats", receiptController.getAnalytics);
router.get("/analytics/detailed-report", receiptController.getDetailedReport);

// ========== VECTOR SEARCH ENDPOINTS ==========

/**
 * @route   POST /api/v1/receipts/search/semantic
 * @desc    Semantic search using vector embeddings
 * @access  Private
 * @body    { query: String, limit?: Number, category?: String, startDate?: Date, endDate?: Date }
 * @example
 * {
 *   "query": "coffee shops in downtown",
 *   "limit": 10,
 *   "category": "Food & Dining",
 *   "minScore": 0.75
 * }
 */
router.post("/search/semantic", receiptController.semanticSearch);

/**
 * @route   GET /api/v1/receipts/:id/similar
 * @desc    Find receipts similar to a specific receipt
 * @access  Private
 * @query   limit?: Number
 */
router.get("/:id/similar", receiptController.getSimilarReceipts);

/**
 * @route   GET /api/v1/receipts/clusters/spending
 * @desc    Get spending clusters using vector similarity
 * @access  Private
 * @query   period?: Number (days to look back)
 */
router.get("/clusters/spending", receiptController.getSpendingClusters);

// ========== RAG (Retrieval-Augmented Generation) ENDPOINTS ==========

/**
 * @route   POST /api/v1/receipts/rag/ask
 * @desc    Ask natural language questions about receipts using RAG
 * @access  Private
 * @body    { question: String }
 * @example
 * {
 *   "question": "How much did I spend on food last month?"
 * }
 */
router.post("/rag/ask", receiptController.askQuestion);

/**
 * @route   GET /api/v1/receipts/rag/summary
 * @desc    Get AI-generated spending summary
 * @access  Private
 * @query   days?: Number (default: 30)
 */
router.get("/rag/summary", receiptController.getSpendingSummary);

/**
 * @route   GET /api/v1/receipts/rag/anomalies
 * @desc    Detect unusual spending patterns
 * @access  Private
 */
router.get("/rag/anomalies", receiptController.detectAnomalies);

// ========== EMBEDDING MANAGEMENT ENDPOINTS ==========

/**
 * @route   POST /api/v1/receipts/:id/generate-embedding
 * @desc    Manually generate embedding for a specific receipt
 * @access  Private
 */
router.post("/:id/generate-embedding", receiptController.generateEmbedding);

/**
 * @route   POST /api/v1/receipts/embeddings/batch-generate
 * @desc    Generate embeddings for all receipts without embeddings
 * @access  Private
 */
router.post("/embeddings/batch-generate", receiptController.batchGenerateEmbeddings);

module.exports = router;