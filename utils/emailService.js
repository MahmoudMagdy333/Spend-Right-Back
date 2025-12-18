const nodemailer = require("nodemailer");

/**
 * Email Service
 * Handles all email sending functionality using Nodemailer
 */

// Create reusable transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });
};

/**
 * Send welcome email when user subscribes
 * @param {String} toEmail - Recipient email address
 * @param {String} userName - User's name for personalization
 * @param {String} planName - Name of the subscription plan (optional)
 * @returns {Promise<Object>} Email send result
 */
async function sendSubscriptionEmail(toEmail, userName, planName = "our service") {
  try {
    const transporter = createTransporter();

    // Email HTML template
    const htmlContent = `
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
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
            background: #667eea;
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            color: #666;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🎉 Welcome to Receipt Manager!</h1>
        </div>
        <div class="content">
          <h2>Hi ${userName},</h2>
          <p>Thank you for subscribing to <strong>${planName}</strong>! We're thrilled to have you on board.</p>
          
          <p>Your subscription is now active, and you can start enjoying all the amazing features:</p>
          
          <ul>
            <li>📸 AI-powered receipt scanning</li>
            <li>📊 Advanced spending analytics</li>
            <li>💡 Personalized financial insights</li>
            <li>📱 Easy expense tracking</li>
          </ul>
          
          <p>Get started by uploading your first receipt and let our AI do the magic!</p>
          
          <a href="${process.env.FRONTEND_URL}/dashboard" class="button">Go to Dashboard</a>
          
          <p>If you have any questions or need assistance, our support team is here to help.</p>
          
          <p>Best regards,<br>The Receipt Manager Team</p>
        </div>
        <div class="footer">
          <p>Need help? Contact us at <a href="mailto:${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}">${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}</a></p>
          <p>© ${new Date().getFullYear()} Receipt Manager. All rights reserved.</p>
        </div>
      </body>
      </html>
    `;

    // Plain text version
    const textContent = `
Hi ${userName},

Thank you for subscribing to ${planName}! We're thrilled to have you on board.

Your subscription is now active, and you can start enjoying all the amazing features:
- AI-powered receipt scanning
- Advanced spending analytics
- Personalized financial insights
- Easy expense tracking

Get started by visiting your dashboard at ${process.env.FRONTEND_URL}/dashboard

If you have any questions or need assistance, our support team is here to help.

Best regards,
The Receipt Manager Team

Need help? Contact us at ${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}
    `;

    // Send email
    const info = await transporter.sendMail({
      from: `"Receipt Manager" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "Welcome to Receipt Manager! 🎉",
      text: textContent,
      html: htmlContent,
    });

    console.log(`✅ Subscription email sent to ${toEmail} - Message ID: ${info.messageId}`);

    return {
      success: true,
      messageId: info.messageId,
      email: toEmail,
    };
  } catch (error) {
    console.error(`❌ Failed to send subscription email to ${toEmail}:`, error.message);
    throw new Error(`Email sending failed: ${error.message}`);
  }
}

/**
 * Send payment failure notification
 * @param {String} toEmail - Recipient email address
 * @param {String} userName - User's name
 * @returns {Promise<Object>} Email send result
 */
async function sendPaymentFailureEmail(toEmail, userName) {
  try {
    const transporter = createTransporter();

    const htmlContent = `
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
            background: #dc3545;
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
            background: #dc3545;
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
          <h1>⚠️ Payment Issue</h1>
        </div>
        <div class="content">
          <h2>Hi ${userName},</h2>
          <p>We were unable to process your subscription payment.</p>
          
          <p>To continue enjoying Receipt Manager without interruption, please update your payment method.</p>
          
          <a href="${process.env.FRONTEND_URL}/subscription/billing" class="button">Update Payment Method</a>
          
          <p>If you have any questions, please contact our support team.</p>
          
          <p>Best regards,<br>The Receipt Manager Team</p>
        </div>
      </body>
      </html>
    `;

    const info = await transporter.sendMail({
      from: `"Receipt Manager" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "Payment Issue - Action Required",
      html: htmlContent,
    });

    console.log(`✅ Payment failure email sent to ${toEmail}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ Failed to send payment failure email:`, error.message);
    throw new Error(`Email sending failed: ${error.message}`);
  }
}

/**
 * Send subscription cancellation confirmation
 * @param {String} toEmail - Recipient email address
 * @param {String} userName - User's name
 * @param {Date} endDate - Subscription end date
 * @returns {Promise<Object>} Email send result
 */
async function sendCancellationEmail(toEmail, userName, endDate) {
  try {
    const transporter = createTransporter();

    const formattedDate = new Date(endDate).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const htmlContent = `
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
            background: #6c757d;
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
            background: #667eea;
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
          <h1>Subscription Cancelled</h1>
        </div>
        <div class="content">
          <h2>Hi ${userName},</h2>
          <p>We've processed your cancellation request.</p>
          
          <p>Your subscription will remain active until <strong>${formattedDate}</strong>. You'll continue to have full access to all features until then.</p>
          
          <p>We're sorry to see you go! If you change your mind, you can reactivate your subscription anytime before it expires.</p>
          
          <a href="${process.env.FRONTEND_URL}/subscription" class="button">Reactivate Subscription</a>
          
          <p>We'd love to hear your feedback. Please let us know how we can improve.</p>
          
          <p>Best regards,<br>The Receipt Manager Team</p>
        </div>
      </body>
      </html>
    `;

    const info = await transporter.sendMail({
      from: `"Receipt Manager" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "Subscription Cancellation Confirmed",
      html: htmlContent,
    });

    console.log(`✅ Cancellation email sent to ${toEmail}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ Failed to send cancellation email:`, error.message);
    throw new Error(`Email sending failed: ${error.message}`);
  }
}

/**
 * Send password reset email
 * @param {String} toEmail - Recipient email address
 * @param {String} userName - User's name
 * @param {String} resetURL - Password reset URL with token
 * @returns {Promise<Object>} Email send result
 */
async function sendPasswordResetEmail(toEmail, userName, resetURL) {
  try {
    const transporter = createTransporter();

    const htmlContent = `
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
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
            background: #667eea;
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
          }
          .warning {
            background: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            color: #666;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🔐 Password Reset Request</h1>
        </div>
        <div class="content">
          <h2>Hi ${userName},</h2>
          <p>We received a request to reset your password for your Receipt Manager account.</p>
          
          <p>Click the button below to reset your password:</p>
          
          <a href="${resetURL}" class="button">Reset Password</a>
          
          <div class="warning">
            <strong>⏰ Important:</strong> This link will expire in <strong>10 minutes</strong> for security reasons.
          </div>
          
          <p>If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #667eea;">${resetURL}</p>
          
          <p><strong>Didn't request a password reset?</strong> You can safely ignore this email. Your password will not be changed.</p>
          
          <p>Best regards,<br>The Receipt Manager Team</p>
        </div>
        <div class="footer">
          <p>This is an automated email. Please do not reply to this message.</p>
          <p>Need help? Contact us at <a href="mailto:${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}">${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}</a></p>
          <p>© ${new Date().getFullYear()} Receipt Manager. All rights reserved.</p>
        </div>
      </body>
      </html>
    `;

    const textContent = `
Hi ${userName},

We received a request to reset your password for your Receipt Manager account.

Click the link below to reset your password:
${resetURL}

⏰ IMPORTANT: This link will expire in 10 minutes for security reasons.

If you didn't request a password reset, you can safely ignore this email. Your password will not be changed.

Best regards,
The Receipt Manager Team

Need help? Contact us at ${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}
    `;

    const info = await transporter.sendMail({
      from: `"Receipt Manager" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "Password Reset Request - Receipt Manager",
      text: textContent,
      html: htmlContent,
    });

    console.log(`✅ Password reset email sent to ${toEmail} - Message ID: ${info.messageId}`);

    return {
      success: true,
      messageId: info.messageId,
      email: toEmail,
    };
  } catch (error) {
    console.error(`❌ Failed to send password reset email to ${toEmail}:`, error.message);
    throw new Error(`Email sending failed: ${error.message}`);
  }
}

/**
 * Send payment success confirmation email
 * @param {String} toEmail - Recipient email address
 * @param {String} userName - User's name
 * @param {String} planName - Name of the subscription plan
 * @param {Number} amount - Payment amount
 * @param {Date} nextBillingDate - Next billing date
 * @returns {Promise<Object>} Email send result
 */
async function sendPaymentSuccessEmail(toEmail, userName, planName, amount, nextBillingDate) {
  try {
    const transporter = createTransporter();

    const formattedDate = new Date(nextBillingDate).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const htmlContent = `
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
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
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
          .payment-details {
            background: white;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            padding: 20px;
            margin: 20px 0;
          }
          .detail-row {
            display: flex;
            justify-content: space-between;
            padding: 10px 0;
            border-bottom: 1px solid #f3f4f6;
          }
          .detail-row:last-child {
            border-bottom: none;
          }
          .label {
            font-weight: 600;
            color: #6b7280;
          }
          .value {
            font-weight: 600;
            color: #111827;
          }
          .button {
            display: inline-block;
            background: #10b981;
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            color: #666;
            font-size: 12px;
          }
          .success-icon {
            font-size: 48px;
            margin-bottom: 10px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="success-icon">✅</div>
          <h1>Payment Successful!</h1>
        </div>
        <div class="content">
          <h2>Hi ${userName},</h2>
          <p>Thank you for your payment! Your transaction has been processed successfully.</p>
          
          <div class="payment-details">
            <h3 style="margin-top: 0;">Payment Details</h3>
            <div class="detail-row">
              <span class="label">Plan:</span>
              <span class="value">${planName}</span>
            </div>
            <div class="detail-row">
              <span class="label">Amount Paid:</span>
              <span class="value">$${amount.toFixed(2)}</span>
            </div>
            <div class="detail-row">
              <span class="label">Payment Date:</span>
              <span class="value">${new Date().toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}</span>
            </div>
            <div class="detail-row">
              <span class="label">Next Billing Date:</span>
              <span class="value">${formattedDate}</span>
            </div>
          </div>
          
          <p>Your subscription is now active and you have full access to all premium features!</p>
          
          <a href="${process.env.FRONTEND_URL}/dashboard" class="button">Go to Dashboard</a>
          
          <p>You can manage your subscription, view invoices, and update payment methods anytime from your account settings.</p>
          
          <p>If you have any questions or concerns, please don't hesitate to contact our support team.</p>
          
          <p>Best regards,<br>The Receipt Manager Team</p>
        </div>
        <div class="footer">
          <p>Need help? Contact us at <a href="mailto:${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}">${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}</a></p>
          <p>© ${new Date().getFullYear()} Receipt Manager. All rights reserved.</p>
        </div>
      </body>
      </html>
    `;

    const textContent = `
Hi ${userName},

Thank you for your payment! Your transaction has been processed successfully.

Payment Details:
- Plan: ${planName}
- Amount Paid: $${amount.toFixed(2)}
- Payment Date: ${new Date().toLocaleDateString("en-US")}
- Next Billing Date: ${formattedDate}

Your subscription is now active and you have full access to all premium features!

Visit your dashboard: ${process.env.FRONTEND_URL}/dashboard

You can manage your subscription, view invoices, and update payment methods anytime from your account settings.

If you have any questions or concerns, please contact us at ${process.env.SUPPORT_EMAIL || "support@receiptmanager.com"}

Best regards,
The Receipt Manager Team
    `;

    const info = await transporter.sendMail({
      from: `"Receipt Manager" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "Payment Successful - Receipt Manager 💳✅",
      text: textContent,
      html: htmlContent,
    });

    console.log(`✅ Payment success email sent to ${toEmail} - Message ID: ${info.messageId}`);

    return {
      success: true,
      messageId: info.messageId,
      email: toEmail,
    };
  } catch (error) {
    console.error(`❌ Failed to send payment success email to ${toEmail}:`, error.message);
    throw new Error(`Email sending failed: ${error.message}`);
  }
}

/**
 * Test email configuration
 * @returns {Promise<Boolean>} True if email service is configured correctly
 */
async function testEmailService() {
  try {
    const transporter = createTransporter();
    await transporter.verify();
    console.log("✅ Email service is ready");
    return true;
  } catch (error) {
    console.error("❌ Email service configuration error:", error.message);
    return false;
  }
}

module.exports = {
  sendSubscriptionEmail,
  sendPaymentSuccessEmail,
  sendPaymentFailureEmail,
  sendCancellationEmail,
  sendPasswordResetEmail,
  testEmailService,
};