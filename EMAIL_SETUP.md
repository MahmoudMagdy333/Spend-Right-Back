# 📧 Email Service Integration - Complete Setup Guide

## ✅ What Was Added

### 1. **Email Service Module** (`utils/emailService.js`)
- `sendSubscriptionEmail(toEmail, userName, planName)` - Welcome email for new subscribers
- `sendPaymentFailureEmail(toEmail, userName)` - Payment failure notifications
- `sendCancellationEmail(toEmail, userName, endDate)` - Cancellation confirmations
- `testEmailService()` - Verify SMTP configuration

### 2. **Updated Files**
- ✅ `controllers/subscriptionController.js` - Integrated email sending
- ✅ `routes/subscriptionRoute.js` - Added test endpoints
- ✅ `package.json` - Added nodemailer dependency
- ✅ `.env` - Added SMTP configuration

### 3. **New Test Endpoints**
- `POST /api/v1/subscriptions/test-email` - Send test email
- `GET /api/v1/subscriptions/check-email` - Verify email config

---

## 🚀 Quick Start

### Step 1: Configure SMTP (Gmail Example)

1. **Enable 2-Factor Authentication** on your Gmail account
2. **Generate App Password**:
   - Go to: https://myaccount.google.com/apppasswords
   - Select "Mail" and "Other (Custom name)"
   - Copy the 16-character password

3. **Update `.env` file**:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=abcd efgh ijkl mnop
SMTP_FROM=Receipt Manager <noreply@receiptmanager.com>
SUPPORT_EMAIL=support@receiptmanager.com
```

### Step 2: Restart Server
```bash
npm start
```

### Step 3: Test Email Service
```bash
node test-email.js
```

---

## 📨 Email Templates Included

### 1. **Welcome/Subscription Email**
- Sent when user completes subscription checkout
- Personalized with user's name and plan
- Includes features list and dashboard link
- Beautiful HTML template with branding

### 2. **Payment Failure Email**
- Sent when payment fails
- Action button to update payment method
- Urgent styling to encourage action

### 3. **Cancellation Confirmation**
- Sent when user cancels subscription
- Shows access end date
- Option to reactivate

---

## 🔧 Usage Examples

### In Subscription Controller (Already Integrated)

```javascript
// Automatic email on subscription
await handleCheckoutCompleted(session) {
  // ... subscription logic ...
  
  await sendSubscriptionEmail(
    user.email,
    user.name,
    "Consumer Premium Plan"
  );
}

// Payment failure notification
await handlePaymentFailed(invoice) {
  // ... update user status ...
  
  await sendPaymentFailureEmail(user.email, user.name);
}

// Cancellation email
await cancelSubscription() {
  // ... cancel logic ...
  
  await sendCancellationEmail(
    user.email,
    user.name,
    user.subscription.currentPeriodEnd
  );
}
```

### Manual Email Sending

```javascript
const { sendSubscriptionEmail } = require('./utils/emailService');

// Send welcome email
await sendSubscriptionEmail(
  'user@example.com',
  'John Doe',
  'Premium Plan'
);
```

---

## 🧪 Testing in Postman

### 1. Check Email Configuration
```
GET http://localhost:3000/api/v1/subscriptions/check-email
Authorization: Bearer YOUR_TOKEN

Response:
{
  "status": "success",
  "emailServiceReady": true
}
```

### 2. Send Test Email
```
POST http://localhost:3000/api/v1/subscriptions/test-email
Authorization: Bearer YOUR_TOKEN

Response:
{
  "status": "success",
  "message": "Test email sent successfully"
}
```

---

## 🌐 Alternative SMTP Providers

### SendGrid
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=your_sendgrid_api_key
```

### Mailgun
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@your-domain.mailgun.org
SMTP_PASSWORD=your_mailgun_password
```

### AWS SES
```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your_aws_smtp_username
SMTP_PASSWORD=your_aws_smtp_password
```

### Mailtrap (Testing Only)
```env
SMTP_HOST=smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=your_mailtrap_username
SMTP_PASSWORD=your_mailtrap_password
```

---

## 🛡️ Error Handling

The email service includes comprehensive error handling:

- ✅ Errors are logged but don't break the main flow
- ✅ Subscription/payment processing continues even if email fails
- ✅ Detailed error messages for debugging
- ✅ Success/failure logging for monitoring

```javascript
try {
  await sendSubscriptionEmail(email, name, plan);
  console.log('✅ Email sent successfully');
} catch (emailError) {
  console.error('Failed to send email:', emailError.message);
  // Continue processing - email failure is not critical
}
```

---

## 📊 Email Features

### HTML Templates Include:
- ✨ Professional gradient headers
- 🎨 Responsive design
- 📱 Mobile-friendly
- 🔗 Action buttons (Dashboard, Update Payment, etc.)
- 📋 Feature lists
- 💬 Support contact information
- 🎯 Plain text fallback

### Personalization:
- User's name in greeting
- Plan name
- Subscription dates
- Dynamic content based on context

---

## ✅ Production Checklist

- [ ] Configure production SMTP credentials
- [ ] Test email delivery
- [ ] Set up SPF/DKIM records for your domain
- [ ] Configure SMTP_FROM with your domain
- [ ] Test all email templates
- [ ] Set up email logging/monitoring
- [ ] Configure rate limiting if needed
- [ ] Add unsubscribe links (if required)
- [ ] Test spam score
- [ ] Set up email tracking (optional)

---

## 🔍 Troubleshooting

### "Invalid login" Error
- Ensure 2FA is enabled
- Use App Password, not regular password
- Check SMTP_USER is correct email

### Emails Not Sending
- Run `node test-email.js` to diagnose
- Check firewall allows port 587
- Verify SMTP credentials
- Check email service status

### Emails Going to Spam
- Set up SPF records
- Configure DKIM
- Use verified domain in SMTP_FROM
- Don't send too many emails at once

---

## 📝 Next Steps

1. **Configure your SMTP settings** in `.env`
2. **Run the test**: `node test-email.js`
3. **Test in Postman** using the provided endpoints
4. **Customize email templates** in `emailService.js`
5. **Add more email types** as needed (password reset, receipts, etc.)

---

## 🎉 Your email service is ready!

All subscription events now automatically trigger emails:
- ✅ New subscription → Welcome email
- ✅ Payment failure → Alert email
- ✅ Cancellation → Confirmation email

The integration is production-ready with proper error handling and logging!
