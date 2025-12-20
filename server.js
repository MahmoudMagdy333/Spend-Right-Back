//server.js
const dotenv = require("dotenv");
dotenv.config({ path: `${__dirname}/.env` });
const mongoose = require("mongoose");
const app = require("./app");
const { checkTrialExpirations } = require("./utils/trialExpiryService");

// Use on-demand connection helper for more robust connect behaviour
const { ensureConnected } = require('./utils/dbConnector');
console.log('MONGODB_CONNECTION_STRING present:', !!process.env.MONGODB_CONNECTION_STRING);
// Log OAuth & app URLs for easier debugging in deployments (obfuscated client id)
console.log('GOOGLE_CLIENT_ID present:', !!process.env.GOOGLE_CLIENT_ID, 'value:', process.env.GOOGLE_CLIENT_ID ? `${process.env.GOOGLE_CLIENT_ID.slice(0,6)}...${process.env.GOOGLE_CLIENT_ID.slice(-8)}` : null);
console.log('BACKEND_URL:', process.env.BACKEND_URL || null);
console.log('FRONTEND_URL:', process.env.FRONTEND_URL || null);
if (process.env.NODE_ENV === 'production' && !process.env.GOOGLE_CLIENT_ID) {
  console.warn('⚠️ GOOGLE_CLIENT_ID is not set in production!');
}

// Attempt an initial connect but allow requests to trigger connection on-demand
ensureConnected().then(() => {
  console.log('Connected to MongoDB (ensureConnected)');
}).catch((err) => {
  console.error('MongoDB initial connection error (ensureConnected):', err && err.message);
  console.error(err && err.stack);
});

// Log any subsequent mongoose connection errors
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error event:', err && err.message);
  console.error(err && err.stack);
});

// Capture unhandled rejections / exceptions to aid debugging
process.on('unhandledRejection', (reason, p) => {
  console.error('Unhandled Rejection at Promise', p, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err && err.message);
  console.error(err && err.stack);
  process.exit(1);
});

const server = app.listen(3000, () => {
  console.log("server started at port 3000");
});

// Schedule trial expiry check to run daily at midnight
const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
setInterval(async () => {
  console.log("⏰ Running scheduled trial expiry check...");
  try {
    await checkTrialExpirations();
  } catch (error) {
    console.error("❌ Scheduled trial check failed:", error);
  }
}, TWENTY_FOUR_HOURS);

// Run once on startup
setTimeout(async () => {
  console.log("⏰ Running initial trial expiry check...");
  try {
    await checkTrialExpirations();
  } catch (error) {
    console.error("❌ Initial trial check failed:", error);
  }
}, 10000); // Wait 10 seconds after server starts

