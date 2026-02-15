const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ["create", "update", "delete", "info", "warning", "error"],
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  // Optional i18n keys (preferred). If present, frontend will use these keys to localize messages.
  titleKey: { type: String },
  message: {
    type: String,
    required: true,
  },
  messageKey: { type: String },
  // Optional parameters for localization interpolation
  messageParams: { type: Object },
  metadata: {
    receiptId: String,
    merchantName: String,
    amount: Number,
    category: String,
    operation: String,
  },
  seen: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Index for efficient querying
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, seen: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
