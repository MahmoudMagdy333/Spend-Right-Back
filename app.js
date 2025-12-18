// app.js
const express = require("express");
const cors = require("cors");
const path = require("path");
const authRouter = require("./routes/authRoute");
const usersRouter = require("./routes/usersRoute");
const receiptRouter = require("./routes/receiptRoute");
const subscriptionRouter = require("./routes/subscriptionRoute");
const insightsRouter = require("./routes/insightsRoute");
const notificationsRouter = require("./routes/notificationsRoute");
const contactRouter = require("./routes/contactRoute");

const app = express();

// Stripe webhook routes MUST be before express.json()
app.post(
  "/api/v1/subscriptions/webhook",
  express.raw({ type: "application/json" }),
  require("./controllers/subscriptionController").handleStripeWebhook
);

// Body parser middleware
app.use(express.json());
// Allow the configured FRONTEND_URL plus common local development origins
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174'
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-debug-token']
}));

// Ensure DB is available before handling API requests (reduces buffering/timeouts)
const { ensureConnected } = require('./utils/dbConnector');
app.use('/api', async (req, res, next) => {
  try {
    await ensureConnected();
    return next();
  } catch (err) {
    console.error('DB connect middleware error:', err && err.message);
    return res.status(503).json({ status: 'error', message: 'Database unavailable' });
  }
});

// Routes
// v9 auth exposes signup/login/google/forgot-password/me with protection baked in
app.use('/api/v9/auth', authRouter);
app.use("/api/v1/users", usersRouter);
app.use("/api/v1/receipts", receiptRouter);
app.use("/api/v1/subscriptions", subscriptionRouter);
app.use("/api/v1/insights", insightsRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1/contact", contactRouter);

// Debug DB endpoint (secured). Requires header 'x-debug-token' that matches DEBUG_ENDPOINT_TOKEN.
// Returns sanitized connection state and an optional ping result.
app.get('/debug/db', async (req, res) => {
  const provided = req.headers['x-debug-token'] || req.query.token;
  if (!process.env.DEBUG_ENDPOINT_TOKEN || provided !== process.env.DEBUG_ENDPOINT_TOKEN) {
    // Hide existence of this endpoint when token is absent/invalid
    return res.status(404).json({});
  }
  try {
    const mongooseConn = require('mongoose').connection;
    const state = mongooseConn.readyState; // 0 disconnected, 1 connected
    let pingResult = null;
    if (mongooseConn.db && typeof mongooseConn.db.admin === 'function') {
      try {
        pingResult = await mongooseConn.db.admin().ping();
      } catch (e) {
        pingResult = { error: e.message };
      }
    }
    return res.status(200).json({ ok: true, state, ping: pingResult });
  } catch (err) {
    console.error('/debug/db error:', err && err.stack || err);
    return res.status(500).json({ ok: false, error: 'internal error' });
  }
});

// Probe endpoint: attempts a fresh short-lived connection using native MongoDB driver and returns detailed error.
app.get('/debug/db/probe', async (req, res) => {
  const provided = req.headers['x-debug-token'] || req.query.token;
  if (!process.env.DEBUG_ENDPOINT_TOKEN || provided !== process.env.DEBUG_ENDPOINT_TOKEN) {
    return res.status(404).json({});
  }
  const { MongoClient } = require('mongodb');
  const uri = process.env.MONGODB_CONNECTION_STRING;
  if (!uri) return res.status(500).json({ ok: false, error: 'missing MONGODB_CONNECTION_STRING' });
  try {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, family: 4 });
    await client.connect();
    let pingResult = null;
    try {
      pingResult = await client.db().admin().ping();
    } catch (e) {
      pingResult = { error: e.message };
    }
    await client.close();
    return res.status(200).json({ ok: true, ping: pingResult });
  } catch (err) {
    console.error('/debug/db/probe error:', err && err.stack || err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    status: "error",
    message: err.message || "Something went wrong",
  });
});

module.exports = app;