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
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Routes
// v9 auth exposes signup/login/google/forgot-password/me with protection baked in
app.use('/api/v9/auth', authRouter);
app.use("/api/v1/users", usersRouter);
app.use("/api/v1/receipts", receiptRouter);
app.use("/api/v1/subscriptions", subscriptionRouter);
app.use("/api/v1/insights", insightsRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1/contact", contactRouter);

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