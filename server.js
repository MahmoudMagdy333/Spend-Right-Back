//server.js
const dotenv = require("dotenv");
dotenv.config({ path: `${__dirname}/.env` });
const mongoose = require("mongoose");
const app = require("./app");
const { checkTrialExpirations } = require("./utils/trialExpiryService");

mongoose.connect(process.env.MONGODB_CONNECTION_STRING).then(() => {
  console.log("connected to db");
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

