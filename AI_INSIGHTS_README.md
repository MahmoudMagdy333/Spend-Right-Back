# AI Weekly Insights Feature - Setup Guide

## Overview
This feature generates personalized weekly financial insights using Google's Gemini 2.0 Flash model.

## Files Created
1. **`utils/aiInsightsService.js`** - Core AI service with Gemini integration
2. **`controllers/insightsController.js`** - Request handlers for insights endpoints
3. **`routes/insightsRoute.js`** - Express routes for insights API

## Setup Instructions

### 1. Install Dependencies
The service uses axios for HTTP requests (already included in package.json):
```bash
npm install axios
```

### 2. Add Environment Variable
Add your Gemini API key to your `.env` file:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

To get an API key:
- Sign up at https://aistudio.google.com/
- Navigate to API keys section
- Create a new API key

### 3. Test the API

#### Generate Weekly Insights
**Endpoint:** `POST /api/v1/insights/weekly`

**Headers:**
```
Authorization: Bearer <your_jwt_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "userId": "user_mongo_id_here",
  "userName": "John"
}
```

**Success Response (200):**
```json
{
  "status": "success",
  "insights": "Hey John! 👋 Let's dive into your week...\n\n[AI-generated personalized insights here]",
  "data": {
    "currentWeekSummary": {
      "totalSpent": 245.50,
      "receiptCount": 12,
      "dateRange": {
        "start": "2025-11-11T00:00:00.000Z",
        "end": "2025-11-17T12:34:56.789Z"
      }
    },
    "previousWeeksCount": 4
  }
}
```

#### Get Insights History
**Endpoint:** `GET /api/v1/insights/history?userId=<user_id>`

**Headers:**
```
Authorization: Bearer <your_jwt_token>
```

**Success Response (200):**
```json
{
  "status": "success",
  "data": {
    "history": [
      {
        "weekNumber": 1,
        "dateRange": {
          "start": "2025-11-04T00:00:00.000Z",
          "end": "2025-11-10T23:59:59.999Z"
        },
        "totalSpent": 320.75,
        "receiptCount": 15,
        "topCategory": "Food & Dining"
      }
    ],
    "totalWeeks": 8
  }
}
```

## API Documentation

### generateWeeklyAiInsights()
Located in `utils/aiInsightsService.js`

**Parameters:**
- `weeklyData` (Array): Current week's receipts
- `previousWeeks` (Array): Previous weeks' aggregate data
- `userName` (String, optional): User's name for personalization

**Returns:** 
- `Promise<String>`: AI-generated insights

**Example Usage:**
```javascript
const { generateWeeklyAiInsights } = require('./utils/aiInsightsService');

const insights = await generateWeeklyAiInsights({
  weeklyData: receiptsArray,
  previousWeeks: previousWeeksArray,
  userName: 'Sarah'
});

console.log(insights);
```

## Data Structure

### Receipt Object (weeklyData)
```javascript
{
  total: 45.50,
  date: Date,
  category: "Food & Dining",
  merchant: {
    name: "Whole Foods"
  },
  items: [...],
  // ... other receipt fields
}
```

### Previous Week Object (previousWeeks)
```javascript
{
  dateRange: {
    start: Date,
    end: Date
  },
  totalSpent: 320.75,
  receiptCount: 15,
  categoryBreakdown: {
    "Food & Dining": 150.00,
    "Transport": 80.50,
    "Shopping": 90.25
  },
  topCategory: "Food & Dining"
}
```

## Error Handling

The service handles various error scenarios:
- Invalid API key
- Quota exceeded
- Network failures
- Missing data
- Invalid input parameters

**Example Error Response:**
```json
{
  "status": "error",
  "message": "AI service temporarily unavailable. Please try again in a moment.",
  "error": "Gemini API quota exceeded..."
}
```

## Cost Considerations

- Model: Gemini 2.0 Flash
- Estimated cost: Free tier available, then ~$0.00001-0.00003 per insight
- Max tokens per request: 1000
- Typical response: 300-400 words

## Security Notes

1. All routes require authentication (JWT token)
2. API key stored in environment variables
3. Input validation on all endpoints
4. User data filtered by userId

## Production Checklist

- [ ] Add Gemini API key to production environment
- [ ] Set up rate limiting for insights endpoints
- [ ] Monitor Gemini API usage and costs
- [ ] Add logging for AI requests
- [ ] Cache insights to reduce API calls
- [ ] Add unit tests for AI service
- [ ] Set up error alerting

## Future Enhancements

1. **Caching:** Store generated insights for 24 hours
2. **Scheduling:** Auto-generate insights weekly via cron job
3. **Notifications:** Email/push insights to users
4. **Customization:** Let users adjust insight verbosity
5. **Multi-language:** Support insights in different languages
6. **Comparison:** Compare with similar users (anonymized)
