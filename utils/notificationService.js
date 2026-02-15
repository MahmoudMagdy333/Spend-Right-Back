const nodemailer = require("nodemailer");
const Notification = require("../models/notificationModel");

/**
 * Notification Service
 * Handles email and in-app notifications for receipt operations
 */

// Create reusable email transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });
};

/**
 * Send email notification to user
 * @param {String} userEmail - Recipient email address
 * @param {String} subject - Email subject
 * @param {String} message - Plain text message
 * @param {Object} htmlTemplate - Optional HTML template data
 * @returns {Promise<Object>} Email send result
 */
async function sendEmailNotification(userEmail, subject, message, htmlTemplate = null) {
  try {
    const transporter = createTransporter();

    const mailOptions = {
      from: `"Receipt Manager" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: userEmail,
      subject: subject,
      text: message,
    };

    // Add HTML if template provided
    if (htmlTemplate) {
      mailOptions.html = htmlTemplate;
    }

    const info = await transporter.sendMail(mailOptions);

    console.log(`✅ Email notification sent to ${userEmail} - Subject: ${subject}`);

    return {
      success: true,
      messageId: info.messageId,
      email: userEmail,
    };
  } catch (error) {
    console.error(`❌ Failed to send email notification to ${userEmail}:`, error.message);
    // Don't throw - log error but continue
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Save in-app notification to database
 * @param {String} userId - User ID
 * @param {String} type - Notification type (create, update, delete, info, warning, error)
 * @param {String} title - Notification title
 * @param {String} message - Notification message
 * @param {Object} metadata - Additional data (receiptId, merchantName, amount, etc.)
 * @returns {Promise<Object>} Saved notification
 */
async function saveNotification(userId, type, title, message, metadata = {}, options = {}) {
  // options: { titleKey, messageKey, messageParams }
  try {
    const notificationData = {
      user: userId,
      type,
      title,
      message,
      metadata,
      seen: false,
    };

    if (options.titleKey) notificationData.titleKey = options.titleKey;
    if (options.messageKey) notificationData.messageKey = options.messageKey;
    if (options.messageParams) notificationData.messageParams = options.messageParams;

    const notification = await Notification.create(notificationData);

    console.log(`✅ In-app notification saved for user ${userId} - Type: ${type}`);

    return {
      success: true,
      notification,
    };
  } catch (error) {
    console.error(`❌ Failed to save notification for user ${userId}:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Send notification for receipt creation
 * @param {Object} user - User object with email and id
 * @param {Object} receipt - Receipt object
 */
async function notifyReceiptCreated(user, receipt) {
  const merchantName = receipt.merchant?.name || "Unknown Merchant";
  const amount = receipt.total?.toFixed(2) || "0.00";
  const receiptId = receipt._id.toString();

  // Email content
  const subject = "✅ Receipt Created Successfully";
  const textMessage = `
Hi ${user.name},

Your receipt has been successfully processed!

Operation: CREATE
Receipt ID: ${receiptId}
Merchant: ${merchantName}
Amount: $${amount}
Category: ${receipt.category}
Date: ${new Date(receipt.date).toLocaleDateString()}
Timestamp: ${new Date().toLocaleString()}

The receipt has been added to your account and is now available in your dashboard.

Best regards,
Receipt Manager Team
  `.trim();

  const htmlMessage = createReceiptEmailHTML({
    userName: user.name,
    operation: "CREATED",
    operationColor: "#28a745",
    receiptId,
    merchantName,
    amount,
    category: receipt.category,
    date: new Date(receipt.date).toLocaleDateString(),
    timestamp: new Date().toLocaleString(),
    items: receipt.items || [],
  });

  // In-app notification content
  const notificationTitle = "Receipt Created";
  const notificationMessage = `Receipt from ${merchantName} ($${amount}) has been successfully processed and added to your account.`;
  const metadata = {
    receiptId,
    merchantName,
    amount: receipt.total,
    category: receipt.category,
    operation: "CREATE",
  };

  // Send both notifications (non-blocking)
  await Promise.allSettled([
    sendEmailNotification(user.email, subject, textMessage, htmlMessage),
    // Store localization keys and params so frontend can render messages in user's language
    saveNotification(
      user._id,
      "create",
      notificationTitle,
      notificationMessage,
      metadata,
      {
        titleKey: "notification_messages.receipt_created_title",
        messageKey: "notification_messages.receipt_created",
        messageParams: { merchant: merchantName, amount: amount }
      }
    ),
  ]);
}

/**
 * Send notification for receipt update
 * @param {Object} user - User object
 * @param {Object} receipt - Updated receipt object
 * @param {Object} changes - Object describing what changed
 */
async function notifyReceiptUpdated(user, receipt, changes = {}) {
  const merchantName = receipt.merchant?.name || "Unknown Merchant";
  const amount = receipt.total?.toFixed(2) || "0.00";
  const receiptId = receipt._id.toString();

  const changesList = Object.entries(changes)
    .map(([key, value]) => `- ${key}: ${value}`)
    .join("\n");

  // Email content
  const subject = "📝 Receipt Updated";
  const textMessage = `
Hi ${user.name},

Your receipt has been updated.

Operation: UPDATE
Receipt ID: ${receiptId}
Merchant: ${merchantName}
Amount: $${amount}
Category: ${receipt.category}
Timestamp: ${new Date().toLocaleString()}

${changesList ? `Changes made:\n${changesList}` : ""}

Best regards,
Receipt Manager Team
  `.trim();

  const htmlMessage = createReceiptEmailHTML({
    userName: user.name,
    operation: "UPDATED",
    operationColor: "#ffc107",
    receiptId,
    merchantName,
    amount,
    category: receipt.category,
    date: new Date(receipt.date).toLocaleDateString(),
    timestamp: new Date().toLocaleString(),
    changes: changesList,
  });

  // In-app notification
  const notificationTitle = "Receipt Updated";
  const notificationMessage = `Receipt from ${merchantName} ($${amount}) has been updated.`;
  const metadata = {
    receiptId,
    merchantName,
    amount: receipt.total,
    category: receipt.category,
    operation: "UPDATE",
  };

  await Promise.allSettled([
    sendEmailNotification(user.email, subject, textMessage, htmlMessage),
    saveNotification(
      user._id,
      "update",
      notificationTitle,
      notificationMessage,
      metadata,
      {
        titleKey: "notification_messages.receipt_updated_title",
        messageKey: "notification_messages.receipt_updated",
        messageParams: { merchant: merchantName, amount: amount }
      }
    ),
  ]);
}

/**
 * Send notification for receipt deletion
 * @param {Object} user - User object
 * @param {Object} receipt - Deleted receipt object
 */
async function notifyReceiptDeleted(user, receipt) {
  const merchantName = receipt.merchant?.name || "Unknown Merchant";
  const amount = receipt.total?.toFixed(2) || "0.00";
  const receiptId = receipt._id.toString();

  // Email content
  const subject = "🗑️ Receipt Deleted";
  const textMessage = `
Hi ${user.name},

A receipt has been deleted from your account.

Operation: DELETE
Receipt ID: ${receiptId}
Merchant: ${merchantName}
Amount: $${amount}
Category: ${receipt.category}
Date: ${new Date(receipt.date).toLocaleDateString()}
Timestamp: ${new Date().toLocaleString()}

This receipt has been permanently removed from your account.

Best regards,
Receipt Manager Team
  `.trim();

  const htmlMessage = createReceiptEmailHTML({
    userName: user.name,
    operation: "DELETED",
    operationColor: "#dc3545",
    receiptId,
    merchantName,
    amount,
    category: receipt.category,
    date: new Date(receipt.date).toLocaleDateString(),
    timestamp: new Date().toLocaleString(),
  });

  // In-app notification
  const notificationTitle = "Receipt Deleted";
  const notificationMessage = `Receipt from ${merchantName} ($${amount}) has been deleted from your account.`;
  const metadata = {
    receiptId,
    merchantName,
    amount: receipt.total,
    category: receipt.category,
    operation: "DELETE",
  };

  await Promise.allSettled([
    sendEmailNotification(user.email, subject, textMessage, htmlMessage),
    saveNotification(
      user._id,
      "delete",
      notificationTitle,
      notificationMessage,
      metadata,
      {
        titleKey: "notification_messages.receipt_deleted_title",
        messageKey: "notification_messages.receipt_deleted",
        messageParams: { merchant: merchantName, amount: amount }
      }
    ),
  ]);
}

/**
 * Create HTML email template for receipt notifications
 * @param {Object} data - Template data
 * @returns {String} HTML string
 */
function createReceiptEmailHTML(data) {
  const {
    userName,
    operation,
    operationColor,
    receiptId,
    merchantName,
    amount,
    category,
    date,
    timestamp,
    items = [],
    changes = "",
  } = data;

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
          background: ${operationColor};
          color: white;
          padding: 20px;
          text-align: center;
          border-radius: 10px 10px 0 0;
        }
        .content {
          background: #f9f9f9;
          padding: 30px;
          border-radius: 0 0 10px 10px;
        }
        .info-row {
          margin: 10px 0;
          padding: 10px;
          background: white;
          border-left: 3px solid ${operationColor};
        }
        .label {
          font-weight: bold;
          color: #666;
        }
        .value {
          color: #333;
        }
        .button {
          display: inline-block;
          background: ${operationColor};
          color: white;
          padding: 12px 30px;
          text-decoration: none;
          border-radius: 5px;
          margin: 20px 0;
        }
        .footer {
          text-align: center;
          margin-top: 20px;
          padding-top: 20px;
          border-top: 1px solid #ddd;
          color: #666;
          font-size: 12px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>Receipt ${operation}</h1>
      </div>
      <div class="content">
        <h2>Hi ${userName},</h2>
        <p>Your receipt has been <strong>${operation.toLowerCase()}</strong>.</p>
        
        <div class="info-row">
          <span class="label">Receipt ID:</span>
          <span class="value">${receiptId}</span>
        </div>
        
        <div class="info-row">
          <span class="label">Merchant:</span>
          <span class="value">${merchantName}</span>
        </div>
        
        <div class="info-row">
          <span class="label">Amount:</span>
          <span class="value">$${amount}</span>
        </div>
        
        <div class="info-row">
          <span class="label">Category:</span>
          <span class="value">${category}</span>
        </div>
        
        <div class="info-row">
          <span class="label">Date:</span>
          <span class="value">${date}</span>
        </div>
        
        <div class="info-row">
          <span class="label">Timestamp:</span>
          <span class="value">${timestamp}</span>
        </div>
        
        ${
          changes
            ? `<div class="info-row">
          <span class="label">Changes:</span><br/>
          <pre style="margin: 10px 0;">${changes}</pre>
        </div>`
            : ""
        }
        
        <a href="${process.env.FRONTEND_URL}/receipts/${receiptId}" class="button">View Receipt</a>
        
        <p>Best regards,<br>The Receipt Manager Team</p>
      </div>
      <div class="footer">
        <p>This is an automated notification from Receipt Manager</p>
        <p>© ${new Date().getFullYear()} Receipt Manager. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
}

/**
 * Get user's unread notifications
 * @param {String} userId - User ID
 * @param {Number} limit - Maximum number of notifications to return
 * @returns {Promise<Array>} Array of notifications
 */
async function getUnreadNotifications(userId, limit = 50) {
  try {
    const notifications = await Notification.find({
      user: userId,
      seen: false,
    })
      .sort({ createdAt: -1 })
      .limit(limit);

    return notifications;
  } catch (error) {
    console.error(`Failed to fetch notifications for user ${userId}:`, error.message);
    return [];
  }
}

/**
 * Mark notifications as seen
 * @param {String} userId - User ID
 * @param {Array} notificationIds - Array of notification IDs to mark as seen
 * @returns {Promise<Object>} Update result
 */
async function markNotificationsAsSeen(userId, notificationIds) {
  try {
    const result = await Notification.updateMany(
      {
        _id: { $in: notificationIds },
        user: userId,
      },
      {
        $set: { seen: true },
      }
    );

    console.log(`✅ Marked ${result.modifiedCount} notifications as seen for user ${userId}`);

    return {
      success: true,
      modifiedCount: result.modifiedCount,
    };
  } catch (error) {
    console.error(`Failed to mark notifications as seen:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Delete old notifications (cleanup)
 * @param {Number} daysOld - Delete notifications older than this many days
 * @returns {Promise<Object>} Delete result
 */
async function deleteOldNotifications(daysOld = 30) {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await Notification.deleteMany({
      createdAt: { $lt: cutoffDate },
      seen: true,
    });

    console.log(`✅ Deleted ${result.deletedCount} old notifications`);

    return {
      success: true,
      deletedCount: result.deletedCount,
    };
  } catch (error) {
    console.error("Failed to delete old notifications:", error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Notify admin about new contact message
 * @param {Object} contactMessage - Contact message object
 */
async function notifyAdminNewContact(contactMessage) {
  try {
    const User = require("../models/usersModel");
    
    // Find all admin users
    const admins = await User.find({ role: "admin" });

    if (admins.length === 0) {
      console.warn("⚠️ No admin users found to notify about contact message");
      return;
    }

    const title = `New Contact Message from ${contactMessage.firstName} ${contactMessage.lastName}`;
    const message = `${contactMessage.message.substring(0, 100)}${contactMessage.message.length > 100 ? "..." : ""}`;

    // Send in-app notification to all admins
    const notifications = admins.map((admin) =>
      saveNotification(
        admin._id,
        "info",
        title,
        message,
        {
          contactMessageId: contactMessage._id,
          email: contactMessage.email,
          fullName: `${contactMessage.firstName} ${contactMessage.lastName}`,
        },
        {
          titleKey: "notification_messages.admin_contact_title",
          messageKey: "notification_messages.admin_contact",
          messageParams: { fullName: `${contactMessage.firstName} ${contactMessage.lastName}`, email: contactMessage.email }
        }
      )
    );

    await Promise.all(notifications);

    console.log(`✅ Notified ${admins.length} admin(s) about new contact message`);
  } catch (error) {
    console.error("❌ Failed to notify admin about contact message:", error.message);
  }
}

module.exports = {
  sendEmailNotification,
  saveNotification,
  notifyReceiptCreated,
  notifyReceiptUpdated,
  notifyReceiptDeleted,
  notifyAdminNewContact,
  getUnreadNotifications,
  markNotificationsAsSeen,
  deleteOldNotifications,
};
