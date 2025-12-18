const mongoose = require("mongoose");

const receiptSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  merchant: {
    name: {
      type: String,
      required: true,
    },
    address: String,
    phone: String,
  },
  date: {
    type: Date,
    required: true,
    index: true,
  },
  total: {
    type: Number,
    required: true,
    index: true,
  },
  subtotal: Number,
  tax: Number,
  tip: Number,
  category: {
    type: String,
    enum: [
      "Food & Dining",
      "Transport",
      "Shopping",
      "Entertainment",
      "Utilities",
      "Healthcare",
      "Groceries",
      "Other",
    ],
    default: "Other",
    index: true,
  },
  paymentMethod: {
    type: String,
    enum: [
      "Cash",
      "Credit Card",
      "Debit Card",
      "Mobile Payment",
      "Other",
      "Debit",
      "Credit",
      "American Express",
    ],
  },
  description: {
    type: String,
  },
  items: [
    {
      description: String,
      quantity: Number,
      unitPrice: Number,
      totalPrice: Number,
    },
  ],
  currency: {
    type: String,
    default: "USD",
  },
  // Tabscanner OCR extracted data
  rawData: {
    type: mongoose.Schema.Types.Mixed,
  },
  // Receipt image details
  receiptImage: {
    url: String,
    publicId: String,
  },
  // Status and metadata
  status: {
    type: String,
    enum: ["Pending", "Processed", "Processing", "Failed"],
    default: "Pending",
  },
  processingError: String,
  notes: String,
  tags: [String],

  // Vector embedding for semantic search and RAG
  embedding: {
    type: [Number],
    select: false, // Don't return by default (large array)
  },
  embeddingModel: {
    type: String,
    default: "text-embedding-3-small",
  },
  embeddingGeneratedAt: Date,

  // Text content for embedding generation (searchable representation)
  searchableText: {
    type: String,
    select: false, // Used for embedding generation
  },

  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Compound indexes for efficient querying
receiptSchema.index({ user: 1, date: -1 });
receiptSchema.index({ user: 1, category: 1 });
receiptSchema.index({ user: 1, "merchant.name": 1 });
receiptSchema.index({ user: 1, total: -1 });

// Text index for traditional text search (backup to vector search)
receiptSchema.index({
  "merchant.name": "text",
  notes: "text",
  tags: "text",
  category: "text",
});

// Update timestamp on save
receiptSchema.pre("save", function (next) {
  this.updatedAt = Date.now();

  // Generate searchable text for embedding
  this.searchableText = this.generateSearchableText();

  next();
});

// Generate searchable text representation of receipt
receiptSchema.methods.generateSearchableText = function () {
  const parts = [];

  // Merchant info
  parts.push(`Merchant: ${this.merchant.name}`);
  if (this.merchant.address) parts.push(`Location: ${this.merchant.address}`);

  // Transaction details
  parts.push(`Amount: $${this.total.toFixed(2)}`);
  parts.push(`Category: ${this.category}`);
  parts.push(`Date: ${this.date.toDateString()}`);

  // Payment method
  if (this.paymentMethod) parts.push(`Payment: ${this.paymentMethod}`);

  // Items
  if (this.items && this.items.length > 0) {
    const itemDescriptions = this.items
      .map(
        (item) => `${item.description} (${item.quantity}x $${item.unitPrice})`
      )
      .join(", ");
    parts.push(`Items: ${itemDescriptions}`);
  }

  // Notes and tags
  if (this.notes) parts.push(`Notes: ${this.notes}`);
  if (this.tags && this.tags.length > 0)
    parts.push(`Tags: ${this.tags.join(", ")}`);

  return parts.join(". ");
};

// Method to check if embedding needs regeneration
receiptSchema.methods.needsEmbedding = function () {
  if (!this.embedding || this.embedding.length === 0) return true;
  if (!this.embeddingGeneratedAt) return true;

  // Regenerate if receipt was updated after embedding generation
  return this.updatedAt > this.embeddingGeneratedAt;
};

module.exports = mongoose.model("Receipt", receiptSchema);
