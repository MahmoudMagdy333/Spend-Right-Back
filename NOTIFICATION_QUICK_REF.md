# 🔔 Notification System - Quick Reference

## ✅ What's Implemented

Your backend now automatically sends notifications for ALL receipt operations:

1. **CREATE**: Upload a receipt → Email + in-app notification
2. **UPDATE**: Modify receipt → Email showing changes + in-app notification  
3. **DELETE**: Remove receipt → Email confirmation + in-app notification

---

## 📁 Files Added/Modified

### New Files Created:
```
models/notificationModel.js          ← Notification schema
utils/notificationService.js         ← Email + in-app notification logic
controllers/notificationsController.js   ← Notification API endpoints
routes/notificationsRoute.js         ← Notification routes
```

### Modified Files:
```
controllers/receiptController.js     ← Added notification triggers
app.js                               ← Registered notification routes
```

---

## 🎯 Quick Test

### 1. Start Server
```bash
node server.js
```

### 2. Test with Postman

**Upload Receipt:**
```
POST http://localhost:3000/api/v1/receipts
Authorization: Bearer YOUR_TOKEN
Body: form-data
  - receipt: [image file]
```

**Check Notifications:**
```
GET http://localhost:3000/api/v1/notifications
Authorization: Bearer YOUR_TOKEN
```

**Check Unread Count:**
```
GET http://localhost:3000/api/v1/notifications/unread-count
Authorization: Bearer YOUR_TOKEN
```

---

## 📧 Email Setup (Optional)

Add to `.env`:
```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=Receipt Manager <your-email@gmail.com>
```

---

## 📊 Notification Flow

```
User Action          →    Backend              →    Result
─────────────────────────────────────────────────────────────
Upload Receipt       →    notifyReceiptCreated  →    📧 Email + 💾 DB
Update Receipt       →    notifyReceiptUpdated  →    📧 Email + 💾 DB  
Delete Receipt       →    notifyReceiptDeleted  →    📧 Email + 💾 DB
```

---

## 🔗 All Endpoints

```
GET    /api/v1/notifications              ← Get all notifications
GET    /api/v1/notifications/unread-count ← Count unread
PATCH  /api/v1/notifications/mark-seen    ← Mark specific as read
PATCH  /api/v1/notifications/mark-all-seen ← Mark all as read
DELETE /api/v1/notifications/:id          ← Delete one
DELETE /api/v1/notifications/clear-seen   ← Clear all read
```

---

## ✨ Features

- ✅ Dual notification system (email + in-app)
- ✅ Beautiful HTML email templates (color-coded by operation)
- ✅ Change tracking (shows what was updated)
- ✅ Non-blocking (won't slow down receipt operations)
- ✅ Pagination support
- ✅ Read/unread status
- ✅ Bulk operations

---

## 📖 Full Documentation

See `NOTIFICATION_TESTING_GUIDE.md` for complete testing instructions.

---

**Status: ✅ READY TO TEST**
