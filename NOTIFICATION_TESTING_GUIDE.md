# 🔔 Notification System Testing Guide

## Overview
Your backend now has a complete notification system that sends **both email and in-app notifications** whenever users perform CRUD operations on receipts via the Tabscanner OCR API.

---

## 🎯 Features Implemented

### 1. **Dual Notification System**
- ✅ Email notifications with beautiful HTML templates
- ✅ In-app notifications stored in MongoDB
- ✅ Automatic notifications on CREATE, UPDATE, DELETE operations

### 2. **Notification Types**
- **Create**: Green-themed email when new receipt is uploaded
- **Update**: Yellow-themed email when receipt is modified (tracks changes)
- **Delete**: Red-themed email when receipt is removed

### 3. **Notification Management**
- Get all notifications (paginated)
- Get unread count
- Mark notifications as read
- Delete individual notifications
- Clear all read notifications

---

## 📋 API Endpoints

### Authentication Required
All notification endpoints require a valid JWT token in the Authorization header:
```
Authorization: Bearer YOUR_TOKEN
```

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/notifications` | Get all notifications (paginated) |
| `GET` | `/api/v1/notifications/unread-count` | Get count of unread notifications |
| `PATCH` | `/api/v1/notifications/mark-seen` | Mark specific notifications as read |
| `PATCH` | `/api/v1/notifications/mark-all-seen` | Mark all notifications as read |
| `DELETE` | `/api/v1/notifications/:id` | Delete a specific notification |
| `DELETE` | `/api/v1/notifications/clear-seen` | Delete all read notifications |

---

## 🧪 Postman Testing Steps

### Step 1: Register/Login
1. **POST** `http://localhost:5000/api/v1/auth/signup`
   ```json
   {
     "name": "Test User",
     "email": "testuser@example.com",
     "password": "password123",
     "passwordConfirm": "password123"
   }
   ```
2. Copy the `token` from the response
3. Set up Authorization header for all subsequent requests

---

### Step 2: Upload a Receipt (Triggers CREATE Notification)
1. **POST** `http://localhost:5000/api/v1/receipts`
2. Set Headers:
   ```
   Authorization: Bearer YOUR_TOKEN
   ```
3. Body (form-data):
   - `receipt`: Select an image file (JPG/PNG/PDF)
   - `category`: "Food" (optional)
   - `notes`: "Lunch meeting" (optional)
   - `tags`: ["business", "meal"] (optional)

4. **Expected Result**:
   - Receipt created in database
   - ✅ Email sent with receipt details
   - ✅ In-app notification created
   - Check your email inbox for notification!

---

### Step 3: Check Notifications
1. **GET** `http://localhost:5000/api/v1/notifications`
   - Query params (optional):
     - `page=1`
     - `limit=10`
     - `seen=false` (only unread)

2. **Response Example**:
   ```json
   {
     "status": "success",
     "data": {
       "notifications": [
         {
           "_id": "...",
           "user": "...",
           "type": "create",
           "title": "New Receipt Added",
           "message": "You successfully uploaded a receipt from Starbucks",
           "metadata": {
             "receiptId": "...",
             "merchantName": "Starbucks",
             "amount": 15.99,
             "category": "Food"
           },
           "seen": false,
           "createdAt": "2024-01-19T10:30:00.000Z"
         }
       ],
       "total": 1,
       "unreadCount": 1,
       "page": 1,
       "totalPages": 1
     }
   }
   ```

---

### Step 4: Check Unread Count
1. **GET** `http://localhost:5000/api/v1/notifications/unread-count`

2. **Response**:
   ```json
   {
     "status": "success",
     "data": {
       "unreadCount": 1
     }
   }
   ```

---

### Step 5: Update a Receipt (Triggers UPDATE Notification)
1. **PATCH** `http://localhost:5000/api/v1/receipts/:receiptId`
   ```json
   {
     "category": "Entertainment",
     "notes": "Updated notes",
     "tags": ["personal"]
   }
   ```

2. **Expected Result**:
   - Receipt updated
   - ✅ Email sent showing what changed
   - ✅ New notification created with change details

---

### Step 6: Mark Notifications as Read
1. **PATCH** `http://localhost:5000/api/v1/notifications/mark-seen`
   ```json
   {
     "notificationIds": ["notification_id_1", "notification_id_2"]
   }
   ```

2. Or mark ALL as read:
   **PATCH** `http://localhost:5000/api/v1/notifications/mark-all-seen`

---

### Step 7: Delete a Receipt (Triggers DELETE Notification)
1. **DELETE** `http://localhost:5000/api/v1/receipts/:receiptId`

2. **Expected Result**:
   - Receipt deleted
   - ✅ Email sent confirming deletion
   - ✅ Notification created

---

### Step 8: Delete Notifications
1. Delete a specific notification:
   **DELETE** `http://localhost:5000/api/v1/notifications/:notificationId`

2. Clear all read notifications:
   **DELETE** `http://localhost:5000/api/v1/notifications/clear-seen`

---

## 📧 Email Configuration

To receive email notifications, configure your `.env` file:

```env
# Email Configuration (Choose one provider)

# Option 1: Gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=Receipt Manager <your-email@gmail.com>

# Option 2: SendGrid
EMAIL_HOST=smtp.sendgrid.net
EMAIL_PORT=587
EMAIL_USER=apikey
EMAIL_PASS=your-sendgrid-api-key
EMAIL_FROM=Receipt Manager <noreply@yourdomain.com>

# Option 3: Mailgun
EMAIL_HOST=smtp.mailgun.org
EMAIL_PORT=587
EMAIL_USER=postmaster@your-domain.mailgun.org
EMAIL_PASS=your-mailgun-password
EMAIL_FROM=Receipt Manager <noreply@yourdomain.com>
```

### Gmail Setup
1. Enable 2-Factor Authentication
2. Generate App Password: https://myaccount.google.com/apppasswords
3. Use the app password in `EMAIL_PASS`

---

## 🎨 Email Templates

### CREATE Notification (Green Theme)
- Subject: "New Receipt Added - [Merchant Name]"
- Includes: Amount, category, date, merchant
- Color: Green gradient (#22c55e to #16a34a)

### UPDATE Notification (Yellow Theme)
- Subject: "Receipt Updated - [Merchant Name]"
- Includes: List of changes made
- Color: Yellow gradient (#eab308 to #ca8a04)

### DELETE Notification (Red Theme)
- Subject: "Receipt Deleted - [Merchant Name]"
- Includes: Receipt details before deletion
- Color: Red gradient (#ef4444 to #dc2626)

---

## 🔍 Testing Checklist

- [ ] Register a new user
- [ ] Upload a receipt → Check email & in-app notification
- [ ] Update receipt → Check email shows changes
- [ ] Delete receipt → Check email confirmation
- [ ] GET all notifications
- [ ] GET unread count
- [ ] Mark notifications as read
- [ ] Mark all as read
- [ ] Delete specific notification
- [ ] Clear all read notifications

---

## 🐛 Troubleshooting

### No email received?
1. Check `.env` configuration
2. Verify SMTP credentials
3. Check spam folder
4. Test with `POST /api/v1/subscriptions/test-email`

### Notifications not created?
1. Check server logs for errors
2. Verify MongoDB connection
3. Check receipt CRUD operations complete successfully

### 404 on notification routes?
1. Restart server: `node server.js`
2. Verify `app.js` has notification routes registered
3. Check `routes/notificationsRoute.js` exists

---

## 📊 Database Schema

```javascript
{
  user: ObjectId,              // Reference to user
  type: String,                // 'create' | 'update' | 'delete' | 'info' | 'warning' | 'error'
  title: String,               // "New Receipt Added"
  message: String,             // "You successfully uploaded a receipt from Starbucks"
  metadata: {
    receiptId: ObjectId,
    merchantName: String,
    amount: Number,
    category: String,
    operation: String,
    changes: Array            // For update notifications
  },
  seen: Boolean,              // Default: false
  createdAt: Date
}
```

---

## 🚀 Next Steps

1. Test all endpoints in Postman
2. Configure email settings in `.env`
3. Upload/update/delete receipts and watch notifications flow!
4. Check your email for beautiful HTML notifications
5. Query the notifications API to see in-app alerts

---

## 💡 Tips

- Use Postman Collections to save all requests
- Set up environment variables in Postman for the token
- Keep your email inbox open while testing
- Check MongoDB Compass to see notifications in database
- Notifications are created asynchronously (won't block receipt operations)

---

**Happy Testing! 🎉**
