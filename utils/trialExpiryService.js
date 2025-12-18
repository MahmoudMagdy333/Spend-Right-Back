const User = require("../models/usersModel");
const { saveNotification } = require("../utils/notificationService");
const { sendEmailNotification } = require("../utils/notificationService");

/**
 * Check for trial expirations and send notifications
 * Run this daily via a cron job or scheduler
 */
async function checkTrialExpirations() {
  try {
    console.log("🔍 Checking for trial expirations...");

    const now = new Date();

    // Find users with active subscriptions
    const users = await User.find({
      "subscription.status": "active",
      "subscription.currentPeriodStart": { $exists: true },
    });

    let notificationsSent = 0;

    for (const user of users) {
      const startDate = new Date(user.subscription.currentPeriodStart);
      const trialEndDate = new Date(startDate);
      trialEndDate.setDate(trialEndDate.getDate() + 30); // 30-day trial

      const diffTime = trialEndDate - now;
      const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      // Send notification 3 days before expiration
      if (daysRemaining === 3) {
        await saveNotification(
          user._id,
          "warning",
          "Trial Ending Soon! ⏰",
          `Your trial period ends in ${daysRemaining} days. Subscribe now to continue enjoying premium features!`,
          {
            operation: "trial_expiry_warning",
            daysRemaining: daysRemaining,
          }
        );

        await sendEmailNotification(
          user.email,
          "Your Trial is Ending Soon",
          `Hi ${user.name},\n\nYour trial period ends in ${daysRemaining} days. Subscribe now to continue accessing all premium features!\n\nVisit ${process.env.FRONTEND_URL}/pricing to choose your plan.`,
          generateTrialExpiryEmailHTML(user.name, daysRemaining)
        );

        notificationsSent++;
        console.log(`✅ Sent 3-day warning to ${user.email}`);
      }

      // Send notification 1 day before expiration
      if (daysRemaining === 1) {
        await saveNotification(
          user._id,
          "warning",
          "Trial Expires Tomorrow! ⚠️",
          "Your trial period ends tomorrow. Subscribe today to keep all your premium features!",
          {
            operation: "trial_expiry_final",
            daysRemaining: 1,
          }
        );

        await sendEmailNotification(
          user.email,
          "Final Reminder: Trial Expires Tomorrow",
          `Hi ${user.name},\n\nThis is your final reminder - your trial period ends tomorrow! Subscribe now to avoid losing access to premium features.\n\nVisit ${process.env.FRONTEND_URL}/pricing to subscribe.`,
          generateTrialExpiryEmailHTML(user.name, 1)
        );

        notificationsSent++;
        console.log(`✅ Sent 1-day warning to ${user.email}`);
      }

      // Trial has expired - downgrade to free plan
      if (daysRemaining <= 0) {
        // Downgrade user to free plan
        user.subscription.plan = "free";
        user.subscription.status = "inactive";
        user.setLimitsByPlan();
        await user.save();

        console.log(`⬇️ Downgraded ${user.email} to free plan`);

        await saveNotification(
          user._id,
          "error",
          "Subscription Expired 📆",
          "Your trial period has ended. You've been moved to the free plan. Subscribe now to regain access to premium features!",
          {
            operation: "trial_expired",
          }
        );

        await sendEmailNotification(
          user.email,
          "Trial Period Ended - Subscribe to Continue",
          `Hi ${user.name},\n\nYour trial period has ended and your account has been downgraded to the free plan.\n\nSubscribe now to continue enjoying premium features: ${process.env.FRONTEND_URL}/pricing`,
          generateTrialExpiredEmailHTML(user.name)
        );

        notificationsSent++;
        console.log(`✅ Sent expiry notification and downgraded ${user.email} to free`);
      }
    }

    console.log(`✅ Trial expiration check complete. Sent ${notificationsSent} notifications.`);
    return { success: true, notificationsSent };
  } catch (error) {
    console.error("❌ Error checking trial expirations:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Generate HTML email for trial expiry warning
 */
function generateTrialExpiryEmailHTML(userName, daysRemaining) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
          color: white;
          padding: 30px;
          text-align: center;
          border-radius: 10px 10px 0 0;
        }
        .content {
          background: #f9f9f9;
          padding: 30px;
          border-radius: 0 0 10px 10px;
        }
        .countdown {
          background: white;
          border: 2px solid #f59e0b;
          border-radius: 8px;
          padding: 20px;
          text-align: center;
          margin: 20px 0;
        }
        .countdown .number {
          font-size: 48px;
          font-weight: bold;
          color: #d97706;
        }
        .countdown .label {
          font-size: 18px;
          color: #666;
        }
        .button {
          display: inline-block;
          background: #d97706;
          color: white;
          padding: 12px 30px;
          text-decoration: none;
          border-radius: 5px;
          margin: 20px 0;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>⏰ Trial Ending Soon!</h1>
      </div>
      <div class="content">
        <h2>Hi ${userName},</h2>
        <p>Your trial period is coming to an end soon!</p>
        
        <div class="countdown">
          <div class="number">${daysRemaining}</div>
          <div class="label">Day${daysRemaining > 1 ? "s" : ""} Remaining</div>
        </div>
        
        <p>Don't lose access to all the amazing premium features you've been enjoying:</p>
        <ul>
          <li>📸 Unlimited receipt scanning</li>
          <li>📊 Advanced analytics & insights</li>
          <li>💡 AI-powered spending recommendations</li>
          <li>📱 Multi-device sync</li>
        </ul>
        
        <p style="text-align: center;">
          <a href="${process.env.FRONTEND_URL}/pricing" class="button">Subscribe Now</a>
        </p>
        
        <p>Thank you for trying Receipt Manager!</p>
        
        <p>Best regards,<br>The Receipt Manager Team</p>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate HTML email for trial expired
 */
function generateTrialExpiredEmailHTML(userName) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%);
          color: white;
          padding: 30px;
          text-align: center;
          border-radius: 10px 10px 0 0;
        }
        .content {
          background: #f9f9f9;
          padding: 30px;
          border-radius: 0 0 10px 10px;
        }
        .button {
          display: inline-block;
          background: #dc2626;
          color: white;
          padding: 12px 30px;
          text-decoration: none;
          border-radius: 5px;
          margin: 20px 0;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📆 Trial Period Ended</h1>
      </div>
      <div class="content">
        <h2>Hi ${userName},</h2>
        <p>Your trial period has ended. We hope you enjoyed all the premium features!</p>
        
        <p>To continue managing your receipts with all premium features, subscribe to one of our plans today:</p>
        <ul>
          <li>📸 Unlimited receipt scanning</li>
          <li>📊 Advanced analytics & insights</li>
          <li>💡 AI-powered spending recommendations</li>
          <li>📱 Multi-device sync</li>
        </ul>
        
        <p style="text-align: center;">
          <a href="${process.env.FRONTEND_URL}/pricing" class="button">View Plans & Subscribe</a>
        </p>
        
        <p>Thank you for trying Receipt Manager. We'd love to have you back!</p>
        
        <p>Best regards,<br>The Receipt Manager Team</p>
      </div>
    </body>
    </html>
  `;
}

module.exports = {
  checkTrialExpirations,
};
