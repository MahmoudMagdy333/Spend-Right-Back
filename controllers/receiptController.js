const Receipt = require("../models/receiptModel");
const User = require("../models/usersModel");
const tabscannerService = require("../utils/tabscannerService");
const multer = require("multer");
const mongoose = require("mongoose");
const {
  notifyReceiptCreated,
  notifyReceiptUpdated,
  notifyReceiptDeleted,
} = require("../utils/notificationService");
const { generateReceiptEmbedding } = require("../utils/embeddingService");
const {
  semanticSearch,
  findSimilarReceipts,
  suggestCategory,
  getSpendingClusters,
} = require("../utils/vectorSearchService");
const {
  answerQuestion,
  generateSpendingSummary,
  detectAnomalies,
} = require("../utils/ragService");
const {
  generateExcelExport,
  generatePDFExport,
} = require("../utils/exportService");

// Configure multer for file upload
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Only accept JPG and PNG images (Tabscanner requirement)
    if (file.mimetype === "image/jpeg" || file.mimetype === "image/jpg" || file.mimetype === "image/png") {
      cb(null, true);
    } else {
      cb(new Error("Only JPG and PNG images are supported"), false);
    }
  },
});

// Add middleware with error handling
exports.uploadMiddleware = (req, res, next) => {
  // Use multer.any() to capture ALL uploaded files
  const multerAny = upload.any();
  
  multerAny(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        status: "error",
        message: err.message,
      });
    }
    
    // Map the first file to req.file for compatibility
    if (req.files && req.files.length > 0) {
      req.file = req.files[0];
    }
    
    next();
  });
};

// Upload and process receipt
exports.uploadReceipt = async (req, res) => {
  try {
    // Check user limits
    const user = await User.findById(req.user.id);
    if (!user.canUploadReceipt()) {
      return res.status(403).json({
        status: "error",
        message: "Receipt upload limit reached for your plan. Please upgrade.",
      });
    }

    // Ensure a file was uploaded before attempting OCR processing
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        status: "error",
        message:
          "Receipt file is required. Upload it as multipart/form-data with the field name 'receipt'.",
      });
    }

    // Convert buffer to base64 data URL for preview
    const base64Image = req.file.buffer.toString('base64');
    const imageUrl = `data:${req.file.mimetype};base64,${base64Image}`;

    // Get language parameter from request body (default: auto)
    // Supported languages: auto, en, ar, zh, es, fr, de, it, ja, ko, pt, ru
    const language = req.body.language || "auto";

    // Process receipt with Tabscanner OCR API
    const receiptData = await tabscannerService.extractReceiptData(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname,
      language
    );

    // Create receipt document
    const receipt = await Receipt.create({
      user: req.user.id,
      merchant: {
        name: receiptData.merchant || "Unknown Merchant",
        address: receiptData.merchantAddress,
        phone: receiptData.merchantPhone,
      },
      date: receiptData.date || new Date(),
      total: receiptData.total || 0,
      subtotal: receiptData.subtotal,
      tax: receiptData.tax,
      tip: receiptData.tip,
      category: req.body.category || receiptData.suggestedCategory || "Other",
      paymentMethod: receiptData.paymentMethod,
      items: receiptData.items || [],
      currency: receiptData.currency || "USD",
      rawData: receiptData.raw,
      receiptImage: {
        url: imageUrl,
        publicId: `receipt_${Date.now()}`,
      },
      status: "Processed",
      notes: req.body.notes,
      tags: req.body.tags ? req.body.tags.split(",") : [],
    });

    // Generate embedding for the receipt (async, non-blocking)
    generateReceiptEmbedding(receipt)
      .then(async (embedding) => {
        receipt.embedding = embedding;
        receipt.embeddingGeneratedAt = new Date();
        // Use skipNotification flag to prevent update notification
        receipt._skipNotification = true;
        await receipt.save();
      })
      .catch((err) => {
        console.error(`Failed to generate embedding for receipt ${receipt._id}:`, err.message);
      });

    // Update user usage counter
    user.limits.receiptsUsedThisMonth += 1;
    // Initialize next reset date only for free / limited plans (not unlimited/business premium)
    if (!user.limits.nextResetDate && (user.subscription?.plan === 'free' || (user.limits.receiptsPerMonth && user.limits.receiptsPerMonth > 0))) {
      const now = new Date();
      // Set next reset to 30 days from now (first upload starts a 30-day quota window)
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;
      const next = new Date(now.getTime() + thirtyDays);
      next.setHours(0, 0, 0, 0);
      user.limits.nextResetDate = next;
    }
    await user.save();

    // Send notifications (non-blocking)
    notifyReceiptCreated(user, receipt).catch((err) =>
      console.error("Notification error:", err)
    );

    res.status(201).json({
      status: "success",
      data: { receipt },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get all receipts for user with filters
exports.getReceipts = async (req, res) => {
  try {
    const { search, category, startDate, endDate, page = 1, limit = 6 } = req.query;

    const query = { user: req.user.id };

    // Apply filters
    if (search) {
      query["merchant.name"] = { $regex: search, $options: "i" };
    }
    if (category && category !== "All Categories") {
      query.category = category;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const receipts = await Receipt.find(query)
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const count = await Receipt.countDocuments(query);

    res.status(200).json({
      status: "success",
      data: {
        receipts,
        totalPages: Math.ceil(count / limit),
        currentPage: page,
        total: count,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get single receipt
exports.getReceipt = async (req, res) => {
  try {
    const receipt = await Receipt.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!receipt) {
      return res.status(404).json({
        status: "error",
        message: "Receipt not found",
      });
    }

    res.status(200).json({
      status: "success",
      data: { receipt },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Update receipt
exports.updateReceipt = async (req, res) => {
  try {
    // Store old values for change tracking
    const oldReceipt = await Receipt.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!oldReceipt) {
      return res.status(404).json({
        status: "error",
        message: "Receipt not found",
      });
    }

    // Track changes - only track if values actually changed
    const changes = {};
    
    // Check category change
    if (req.body.category && req.body.category !== oldReceipt.category) {
      changes.category = `${oldReceipt.category} → ${req.body.category}`;
    }
    
    // Check notes change
    if (req.body.notes !== undefined && req.body.notes !== oldReceipt.notes) {
      changes.notes = "Updated";
    }
    
    // Check tags change
    if (req.body.tags) {
      const oldTags = (oldReceipt.tags || []).sort().join(',');
      const newTags = (Array.isArray(req.body.tags) ? req.body.tags : req.body.tags.split(',')).sort().join(',');
      if (oldTags !== newTags) {
        changes.tags = "Updated";
      }
    }
    
    // Check merchant name change
    if (req.body.merchant?.name && req.body.merchant.name !== oldReceipt.merchant?.name) {
      changes.merchant = `${oldReceipt.merchant?.name} → ${req.body.merchant.name}`;
    }
    
    // Check total/amount change
    const newTotal = req.body.total || req.body.amount;
    if (newTotal !== undefined && parseFloat(newTotal) !== parseFloat(oldReceipt.total)) {
      changes.total = `$${oldReceipt.total} → $${newTotal}`;
    }
    
    // Check date change
    if (req.body.date && new Date(req.body.date).toISOString() !== new Date(oldReceipt.date).toISOString()) {
      changes.date = "Updated";
    }

    // Update receipt
    const receipt = await Receipt.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      req.body,
      { new: true, runValidators: true }
    );

    // Regenerate embedding if content changed
    if (receipt.needsEmbedding()) {
      generateReceiptEmbedding(receipt)
        .then(async (embedding) => {
          receipt.embedding = embedding;
          receipt.embeddingGeneratedAt = new Date();
          await receipt.save();
        })
        .catch((err) => {
          console.error(`Failed to re-generate embedding:`, err.message);
        });
    }

    // Get user info for notification
    const user = await User.findById(req.user.id);

    // Send notifications (non-blocking) - only if there are actual changes
    if (Object.keys(changes).length > 0) {
      notifyReceiptUpdated(user, receipt, changes).catch((err) =>
        console.error("Notification error:", err.message)
      );
    }

    res.status(200).json({
      status: "success",
      data: { receipt },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Delete receipt
exports.deleteReceipt = async (req, res) => {
  try {
    const receipt = await Receipt.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!receipt) {
      return res.status(404).json({
        status: "error",
        message: "Receipt not found",
      });
    }

    // Get user info for notification (before deletion)
    const user = await User.findById(req.user.id);

    // Delete the receipt
    await Receipt.findByIdAndDelete(receipt._id);

    // Send notifications (non-blocking)
    notifyReceiptDeleted(user, receipt).catch((err) =>
      console.error("Notification error:", err)
    );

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

// Get analytics/statistics
exports.getAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = "month" } = req.query;

    // Calculate date range
    const now = new Date();
    const startDate = new Date();
    if (period === "month") {
      startDate.setDate(1);
      startDate.setHours(0, 0, 0, 0);
    } else if (period === "week") {
      startDate.setDate(now.getDate() - 7);
    } else if (period === "year") {
      startDate.setMonth(0, 1);
      startDate.setHours(0, 0, 0, 0);
    }

    // Total receipts this period
    const totalReceipts = await Receipt.countDocuments({
      user: userId,
      date: { $gte: startDate },
    });

    // Total spent
    const spentAgg = await Receipt.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(userId), date: { $gte: startDate } } },
      { $group: { _id: null, total: { $sum: "$total" } } },
    ]);
    const totalSpent = spentAgg[0]?.total || 0;

    // Top spending category
    const categoryAgg = await Receipt.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(userId), date: { $gte: startDate } } },
      { $group: { _id: "$category", total: { $sum: "$total" } } },
      { $sort: { total: -1 } },
      { $limit: 1 },
    ]);
    const topCategory = categoryAgg[0]?._id || "N/A";

    // Average per day
    const daysInPeriod = Math.ceil((now - startDate) / (1000 * 60 * 60 * 24));
    const averagePerDay = totalSpent / daysInPeriod;

    // Previous period comparison
    const prevStartDate = new Date(startDate);
    if (period === "month") {
      prevStartDate.setMonth(prevStartDate.getMonth() - 1);
    } else if (period === "week") {
      prevStartDate.setDate(prevStartDate.getDate() - 7);
    }

    const prevSpentAgg = await Receipt.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(userId),
          date: { $gte: prevStartDate, $lt: startDate },
        },
      },
      { $group: { _id: null, total: { $sum: "$total" } } },
    ]);
    const prevTotalSpent = prevSpentAgg[0]?.total || 0;
    const spentChange = prevTotalSpent
      ? ((totalSpent - prevTotalSpent) / prevTotalSpent) * 100
      : 0;

    res.status(200).json({
      status: "success",
      data: {
        totalReceipts,
        totalSpent: totalSpent.toFixed(2),
        topCategory,
        averagePerDay: averagePerDay.toFixed(2),
        spentChange: spentChange.toFixed(1),
      },
    });
  } catch (error) {
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get detailed financial report
exports.getDetailedReport = async (req, res) => {
  try {
    console.log('📊 Generating detailed report...');
    const userId = req.user.id;
    const { period = "month" } = req.query;

    // Calculate date range
    const now = new Date();
    const startDate = new Date();
    if (period === "month") {
      // Look at last 30 days instead of current calendar month
      startDate.setDate(now.getDate() - 30);
      startDate.setHours(0, 0, 0, 0);
    } else if (period === "week") {
      startDate.setDate(now.getDate() - 7);
    } else if (period === "year") {
      startDate.setMonth(0, 1);
      startDate.setHours(0, 0, 0, 0);
    } else if (period === "all") {
      // Get all receipts
      startDate.setFullYear(2000, 0, 1);
    }

    console.log('📅 Date range:', { startDate, now, period });

    // Get user budget goals
    const User = require("../models/usersModel");
    const user = await User.findById(userId);
    const budgetGoals = user?.budgetGoals || { monthly: 0, categories: {} };

    console.log('💰 Budget goals:', budgetGoals);

    // Total spent by category
    const categoryBreakdown = await Receipt.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(userId), date: { $gte: startDate } } },
      { 
        $group: { 
          _id: "$category", 
          total: { $sum: "$total" },
          count: { $sum: 1 },
          avgAmount: { $avg: "$total" }
        } 
      },
      { $sort: { total: -1 } },
    ]);

    console.log('📂 Category breakdown:', categoryBreakdown);

    // Monthly trend (last 6 months)
    const monthlyTrend = await Receipt.aggregate([
      { 
        $match: { 
          user: new mongoose.Types.ObjectId(userId),
          date: { $gte: new Date(new Date().setMonth(now.getMonth() - 6)) }
        } 
      },
      {
        $group: {
          _id: { 
            year: { $year: "$date" },
            month: { $month: "$date" }
          },
          total: { $sum: "$total" },
          count: { $sum: 1 }
        }
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } }
    ]);

    // Top merchants
    const topMerchants = await Receipt.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(userId), date: { $gte: startDate } } },
      { 
        $group: { 
          _id: "$merchant.name", 
          total: { $sum: "$total" },
          count: { $sum: 1 }
        } 
      },
      { $sort: { total: -1 } },
      { $limit: 10 }
    ]);

    // Total spent this period
    const totalSpent = categoryBreakdown.reduce((sum, cat) => sum + cat.total, 0);
    const totalReceipts = categoryBreakdown.reduce((sum, cat) => sum + cat.count, 0);

    console.log('💵 Total spent:', totalSpent);
    console.log('📄 Total receipts:', totalReceipts);

    // Budget comparison
    const budgetComparison = {
      monthly: {
        budget: budgetGoals.monthly || 0,
        spent: totalSpent,
        remaining: (budgetGoals.monthly || 0) - totalSpent,
        percentage: budgetGoals.monthly > 0 ? (totalSpent / budgetGoals.monthly) * 100 : 0
      },
      categories: categoryBreakdown.map(cat => ({
        category: cat._id,
        budget: budgetGoals.categories?.[cat._id] || 0,
        spent: cat.total,
        remaining: (budgetGoals.categories?.[cat._id] || 0) - cat.total,
        percentage: budgetGoals.categories?.[cat._id] > 0 
          ? (cat.total / budgetGoals.categories[cat._id]) * 100 
          : 0,
        count: cat.count,
        avgAmount: cat.avgAmount
      }))
    };

    const responseData = {
      period,
      summary: {
        totalSpent: totalSpent.toFixed(2),
        totalReceipts: totalReceipts,
        averagePerReceipt: (totalSpent / (totalReceipts || 1)).toFixed(2)
      },
      categoryBreakdown,
      budgetComparison,
      monthlyTrend,
      topMerchants
    };

    console.log('✅ Sending report response:', responseData);

    res.status(200).json({
      status: "success",
      data: responseData,
    });
  } catch (error) {
    console.error('❌ Report generation error:', error);
    res.status(400).json({
      status: "error",
      message: error.message,
    });
  }
};

// ========== VECTOR SEARCH & RAG ENDPOINTS ==========

// Semantic search across receipts
exports.semanticSearch = async (req, res) => {
  try {
    const { query, limit = 10, category, startDate, endDate, minScore } = req.body;

    if (!query) {
      return res.status(400).json({
        status: "error",
        message: "Search query is required",
      });
    }

    const results = await semanticSearch(req.user.id, query, {
      limit: parseInt(limit),
      category,
      startDate,
      endDate,
      minScore: minScore || 0.7,
    });

    res.status(200).json({
      status: "success",
      results: results.length,
      data: { receipts: results },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Find similar receipts
exports.getSimilarReceipts = async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 5 } = req.query;

    const similarReceipts = await findSimilarReceipts(
      id,
      req.user.id,
      parseInt(limit)
    );

    res.status(200).json({
      status: "success",
      data: { similarReceipts },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// RAG-based question answering
exports.askQuestion = async (req, res) => {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({
        status: "error",
        message: "Question is required",
      });
    }

    const result = await answerQuestion(req.user.id, question);

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Generate spending summary
exports.getSpendingSummary = async (req, res) => {
  try {
    const { days = 30 } = req.query;

    const summary = await generateSpendingSummary(req.user.id, parseInt(days));

    res.status(200).json({
      status: "success",
      data: summary,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Get spending clusters
exports.getSpendingClusters = async (req, res) => {
  try {
    const { period = 30 } = req.query;

    const clusters = await getSpendingClusters(req.user.id, parseInt(period));

    res.status(200).json({
      status: "success",
      data: clusters,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Detect spending anomalies
exports.detectAnomalies = async (req, res) => {
  try {
    const anomalies = await detectAnomalies(req.user.id);

    res.status(200).json({
      status: "success",
      data: anomalies,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Manually generate embedding for a receipt
exports.generateEmbedding = async (req, res) => {
  try {
    const receipt = await Receipt.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!receipt) {
      return res.status(404).json({
        status: "error",
        message: "Receipt not found",
      });
    }

    const embedding = await generateReceiptEmbedding(receipt);
    receipt.embedding = embedding;
    receipt.embeddingGeneratedAt = new Date();
    await receipt.save();

    res.status(200).json({
      status: "success",
      message: "Embedding generated successfully",
      data: {
        receiptId: receipt._id,
        embeddingDimensions: embedding.length,
        generatedAt: receipt.embeddingGeneratedAt,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// Batch generate embeddings for all receipts
exports.batchGenerateEmbeddings = async (req, res) => {
  try {
    const receipts = await Receipt.find({
      user: req.user.id,
      $or: [
        { embedding: { $exists: false } },
        { embedding: { $size: 0 } },
      ],
    });

    if (receipts.length === 0) {
      return res.status(200).json({
        status: "success",
        message: "All receipts already have embeddings",
        data: { processed: 0 },
      });
    }

    let processed = 0;
    let failed = 0;

    for (const receipt of receipts) {
      try {
        const embedding = await generateReceiptEmbedding(receipt);
        receipt.embedding = embedding;
        receipt.embeddingGeneratedAt = new Date();
        await receipt.save();
        processed++;
      } catch (error) {
        console.error(`Failed to generate embedding for receipt ${receipt._id}:`, error);
        failed++;
      }
    }

    res.status(200).json({
      status: "success",
      message: `Batch embedding generation completed`,
      data: {
        total: receipts.length,
        processed,
        failed,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

// ========== EXPORT ENDPOINTS (BUSINESS USERS ONLY) ==========

/**
 * Export receipts to Excel
 * Business and Business Premium users only
 */
exports.exportToExcel = async (req, res) => {
  try {
    // Permission checks are handled by premiumMiddleware.checkPremiumAccess
    // Use the authenticated user from req.user for queries and export generation
    const user = await User.findById(req.user.id);

    // Build query with filters
    const { category, startDate, endDate, search } = req.query;
    const query = { user: req.user.id };

    if (search) {
      query["merchant.name"] = { $regex: search, $options: "i" };
    }
    if (category && category !== "All Categories") {
      query.category = category;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    // Fetch receipts
    const receipts = await Receipt.find(query).sort({ date: -1 });

    if (receipts.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "No receipts found matching the criteria",
      });
    }

    // Generate Excel file
    const buffer = await generateExcelExport(receipts, user, { category, startDate, endDate });

    // Set headers for download
    const filename = `receipts_export_${new Date().toISOString().split("T")[0]}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", buffer.length);

    res.send(buffer);
  } catch (error) {
    console.error("Excel export error:", error);
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * Export receipts to PDF
 * Business and Business Premium users only
 */
exports.exportToPDF = async (req, res) => {
  try {
    // Permission checks are handled by premiumMiddleware.checkPremiumAccess
    // Use the authenticated user from req.user for queries and export generation
    const user = await User.findById(req.user.id);

    // Build query with filters
    const { category, startDate, endDate, search } = req.query;
    const query = { user: req.user.id };

    if (search) {
      query["merchant.name"] = { $regex: search, $options: "i" };
    }
    if (category && category !== "All Categories") {
      query.category = category;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    // Fetch receipts
    const receipts = await Receipt.find(query).sort({ date: -1 });

    if (receipts.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "No receipts found matching the criteria",
      });
    }

    // Generate PDF document
    const doc = generatePDFExport(receipts, user, { category, startDate, endDate });

    // Set headers for download
    const filename = `receipts_export_${new Date().toISOString().split("T")[0]}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    // Pipe PDF to response
    doc.pipe(res);
    doc.end();
  } catch (error) {
    console.error("PDF export error:", error);
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};