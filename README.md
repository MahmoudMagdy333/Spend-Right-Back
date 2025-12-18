# 🧾 SpendRight - AI-Powered Receipt Management Platform

<div align="center">
  <img src="https://img.shields.io/badge/Version-10.0-purple" alt="Version">
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License">
  <img src="https://img.shields.io/badge/Node.js-18+-green" alt="Node.js">
  <img src="https://img.shields.io/badge/React-18-blue" alt="React">
  <img src="https://img.shields.io/badge/MongoDB-6+-green" alt="MongoDB">
  
  <h3>Transform Receipt Chaos Into Financial Clarity</h3>
  <p>A comprehensive full-stack web application for intelligent receipt management with AI-powered insights, OCR scanning, budget tracking, and financial analytics.</p>
</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Screenshots](#-screenshots)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Subscription Plans](#-subscription-plans)
- [Installation](#-installation)
- [Environment Setup](#-environment-setup)
- [API Documentation](#-api-documentation)
- [Project Structure](#-project-structure)
- [Deployment](#-deployment)
- [Team](#-team)
- [License](#-license)

---

## 🌟 Overview

**SpendRight** is an AI-powered financial management platform that transforms receipt chaos into actionable financial insights. Our mission is to simplify expense tracking for individuals and small businesses by automating the tedious process of manual data entry.

Users simply upload receipt images, and our advanced OCR technology extracts merchant names, dates, amounts, and categories instantly. What sets us apart is our **Smart Financial Advisor**—an AI system powered by Google Gemini that analyzes spending patterns and delivers personalized recommendations to help users save money, identify wasteful subscriptions, and optimize their budgets.

### Why SpendRight?

- 📸 **Instant Receipt Scanning** - Upload a photo, get structured data in seconds
- 🤖 **AI-Powered Insights** - Personalized weekly financial advice
- 📊 **Visual Analytics** - Beautiful charts and spending breakdowns
- 🌍 **Multi-language Support** - Full Arabic and English support with RTL
- 💼 **For Everyone** - Personal users, families, and businesses
- 🔒 **Secure & Private** - Your financial data stays protected

---

## ✨ Key Features

### 📸 Receipt Management
- **AI-Powered OCR Scanning**: Upload receipt images and automatically extract:
  - Merchant name and address
  - Date and time of purchase
  - Total amount and itemized breakdown
  - Tax and tip amounts
  - Payment method
- **Smart Categorization**: Automatic category assignment (Food & Dining, Transport, Shopping, Entertainment, Utilities, Healthcare, Groceries, Other)
- **CRUD Operations**: Create, read, update, and delete receipts
- **Search & Filter**: Find receipts by merchant, category, date range, or amount
- **Semantic Search**: AI-powered natural language receipt search
- **Similar Receipts**: Find similar past purchases

### 🤖 Smart Financial Advisor (AI Insights)
- **Weekly Financial Reports**: AI-generated personalized spending summaries
- **Spending Pattern Analysis**: Identify trends and anomalies
- **Budget Recommendations**: Actionable tips to save money
- **Category Breakdown**: Visual representation of spending by category
- **Comparison Analytics**: Compare current week vs. previous weeks
- **Powered by Google Gemini 2.5 Flash-Lite**: Advanced AI language model

### 💰 Budget Management
- **Monthly Budget Goals**: Set overall monthly spending limits
- **Category Budgets**: Define budgets for each spending category
- **Progress Tracking**: Visual progress bars showing budget utilization
- **Budget Alerts**: Get notified when approaching or exceeding limits
- **Budget vs. Actual Reports**: Detailed comparison in financial reports

### 📊 Analytics & Reports
- **Dashboard Overview**: At-a-glance view of financial health
- **Spending Charts**: Interactive pie charts and bar graphs
- **Trend Analysis**: Month-over-month spending trends
- **Detailed Financial Reports**: Comprehensive breakdown with:
  - Total spent and receipt count
  - Category breakdown with budget comparison
  - Top merchants analysis
  - Monthly trend visualization
- **Export Capabilities** (Premium):
  - Excel export with formatted spreadsheets
  - PDF export with professional reports

### 🔐 Authentication & Security
- **Email/Password Registration**: Secure local authentication
- **Google OAuth 2.0**: One-click sign-in with Google
- **JWT Token Authentication**: Secure API access
- **Password Reset**: Email-based password recovery
- **Role-Based Access Control**: User, Business, and Admin roles

### 💳 Subscription System
- **Stripe Integration**: Secure payment processing
- **Multiple Plan Tiers**: Free to Business plans
- **Trial Periods**: 7-day free trial for premium features
- **Subscription Management**: Upgrade, downgrade, cancel, reactivate
- **Webhook Integration**: Real-time subscription status updates

### 🔔 Notification System
- **In-App Notifications**: Real-time updates and alerts
- **Email Notifications**: Important updates delivered to inbox
- **Budget Alerts**: Warnings when approaching budget limits
- **Receipt Processing Updates**: Status notifications for OCR processing
- **Mark as Read/Unread**: Manage notification status

### 🌐 Internationalization
- **Multi-Language Support**: 
  - English (LTR)
  - Arabic (RTL with full RTL layout support)
- **Localized Content**: All UI elements, messages, and reports
- **Date/Currency Formatting**: Region-appropriate formatting

### 🎨 User Experience
- **Responsive Design**: Optimized for desktop, tablet, and mobile
- **Dark/Light Mode**: User-selectable theme preference
- **Modern UI**: Clean interface with smooth animations
- **Accessibility**: WCAG-compliant design elements

### 👥 Role-Based Dashboards

#### User Dashboard
- Personal expense overview
- Recent receipts list
- Quick actions (upload, view reports)
- Spending analytics charts
- Budget progress indicators

#### Business Dashboard
- Enhanced analytics for business expenses
- Team expense tracking (coming soon)
- Tax-ready reports
- Multi-currency support
- Priority customer support

#### Admin Dashboard
- User management and statistics
- Platform-wide analytics
- Subscription overview
- System health monitoring
- User role management

---

## 📸 Screenshots

### Home Page
<img width="100%" alt="SpendRight Home" src="https://github.com/user-attachments/assets/da017f85-7d0f-4368-8780-02d69e9f2f40" />

### Dashboard
<img width="100%" alt="User Dashboard" src="https://github.com/user-attachments/assets/9599c45a-7863-451c-87db-1501e9ba0362" />

### Receipt Management
<img width="100%" alt="Organize Money" src="https://github.com/user-attachments/assets/b1d63ab9-dbd8-4c44-8244-bce4eda50a63" />

---

## 🛠 Tech Stack

### Backend
| Technology | Purpose |
|------------|---------|
| **Node.js** | Runtime environment |
| **Express.js** | Web application framework |
| **MongoDB** | NoSQL database |
| **Mongoose** | MongoDB ODM |
| **JWT** | Token-based authentication |
| **Google OAuth 2.0** | Social authentication |
| **Stripe** | Payment processing |
| **Tabscanner API** | Receipt OCR scanning |
| **Google Gemini AI** | AI-powered insights |
| **Nodemailer** | Email service |
| **Multer** | File upload handling |
| **Cloudinary** | Image storage |

### Frontend
| Technology | Purpose |
|------------|---------|
| **React 18** | UI framework |
| **Vite** | Build tool & dev server |
| **Tailwind CSS** | Utility-first CSS |
| **shadcn/ui** | UI component library |
| **Material-UI** | Additional components |
| **Recharts** | Data visualization |
| **react-i18next** | Internationalization |
| **React Router v6** | Client-side routing |
| **Axios** | HTTP client |
| **Framer Motion** | Animations |
| **React Hook Form** | Form management |
| **Zod** | Schema validation |

---

## 🏗 System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT (React)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Pages     │  │ Components  │  │     Services/API        │ │
│  │  - Home     │  │  - UI       │  │  - authService          │ │
│  │  - Dashboard│  │  - Forms    │  │  - receiptService       │ │
│  │  - Receipts │  │  - Charts   │  │  - subscriptionService  │ │
│  │  - Profile  │  │  - Dialogs  │  │  - insightsService      │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS/REST API
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       SERVER (Express.js)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Routes    │  │ Controllers │  │      Middleware         │ │
│  │  - /auth    │  │  - auth     │  │  - authMiddleware       │ │
│  │  - /receipts│  │  - receipts │  │  - premiumMiddleware    │ │
│  │  - /insights│  │  - insights │  │  - errorHandler         │ │
│  │  - /users   │  │  - users    │  │  - rateLimiter          │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│    MongoDB      │  │  External APIs  │  │    Services     │
│  - Users        │  │  - Tabscanner   │  │  - Cloudinary   │
│  - Receipts     │  │  - Gemini AI    │  │  - Nodemailer   │
│  - Notifications│  │  - Stripe       │  │                 │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

---

## 💎 Subscription Plans

| Feature | Free | Classic | Premium | Business |
|---------|------|---------|---------|----------|
| **Price** | $0/mo | $9.99/mo | $19.99/mo | $69.99/mo |
| **Receipts/Month** | 10 | 100 | 500 | Unlimited |
| **Manual Entry** | ✅ | ✅ | ✅ | ✅ |
| **AI OCR Scanning** | ❌ | ✅ | ✅ | ✅ |
| **Basic Analytics** | ✅ | ✅ | ✅ | ✅ |
| **Advanced Analytics** | ❌ | ❌ | ✅ | ✅ |
| **AI Weekly Insights** | ❌ | ✅ | ✅ | ✅ |
| **Budget Goals** | ❌ | ❌ | ✅ | ✅ |
| **Export (Excel/PDF)** | ❌ | ❌ | ✅ | ✅ |
| **Multi-Currency** | ❌ | ❌ | ❌ | ✅ |
| **Priority Support** | ❌ | ❌ | ❌ | ✅ |
| **Account Manager** | ❌ | ❌ | ❌ | ✅ |

---

## 🚀 Installation

### Prerequisites
- Node.js >= 18.x
- MongoDB >= 6.x (local or Atlas)
- npm or yarn
- Stripe Account
- Google Cloud Console Project (for OAuth)
- Tabscanner API Key
- Google Gemini API Key

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/spend-right.git
cd spend-right
```

### 2. Install Backend Dependencies
```bash
cd "Backend v10"
npm install
```

### 3. Install Frontend Dependencies
```bash
cd ../Frontenderz
npm install
```

---

## ⚙️ Environment Setup

### Backend (.env)
Create a `.env` file in the `Backend v10` directory:

```env
# Server Configuration
NODE_ENV=development
PORT=3000

# MongoDB
MONGODB_URI=mongodb://localhost:27017/spend-right

# JWT
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d

# Frontend URL
FRONTEND_URL=http://localhost:5173

# Stripe
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_CONSUMER_PRICE_ID=price_xxx
STRIPE_CONSUMER_PREMIUM_PRICE_ID=price_xxx
STRIPE_BUSINESS_PREMIUM_PRICE_ID=price_xxx

# Google OAuth
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxx

# Tabscanner API
TABSCANNER_API_KEY=xxx

# Gemini AI
GEMINI_API_KEY=xxx

# Email (Gmail)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=SpendRight <your_email@gmail.com>
```

### Frontend (.env)
Create a `.env` file in the `Frontenderz` directory:

```env
# Set BACKEND_URL and API_URL for deployment
# BACKEND_URL = http://localhost:3000 (change to your deployed backend URL in production)
# API_URL = http://localhost:3000/api/v1 (used by some local tests)
VITE_GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
```

### Running the Application

**Start Backend:**
```bash
cd "Backend v10"
npm run dev
```

**Start Frontend:**
```bash
cd Frontenderz
npm run dev
```

Open your browser: `http://localhost:5173`

---

## 📚 API Documentation

### Base URL
```
http://localhost:3000/api/v1
```

### Authentication Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register new user |
| POST | `/auth/login` | Login with email/password |
| POST | `/auth/google` | Login/Register with Google |
| GET | `/auth/me` | Get current user |
| POST | `/auth/logout` | Logout user |
| POST | `/auth/forgot-password` | Request password reset |
| PATCH | `/auth/reset-password/:token` | Reset password |

### Receipt Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/receipts` | Get all user receipts |
| GET | `/receipts/:id` | Get single receipt |
| POST | `/receipts/upload` | Upload & process receipt |
| PATCH | `/receipts/:id` | Update receipt |
| DELETE | `/receipts/:id` | Delete receipt |
| GET | `/receipts/analytics/stats` | Get spending analytics |
| GET | `/receipts/analytics/detailed-report` | Get detailed report |
| GET | `/receipts/export/excel` | Export to Excel (Premium) |
| GET | `/receipts/export/pdf` | Export to PDF (Premium) |
| POST | `/receipts/search/semantic` | AI semantic search |
| GET | `/receipts/:id/similar` | Find similar receipts |

### Insights Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/insights/weekly` | Generate AI weekly insights |
| GET | `/insights/history` | Get insights history |

### Subscription Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/subscriptions/plans` | Get available plans |
| GET | `/subscriptions/current` | Get current subscription |
| POST | `/subscriptions/create-checkout-session` | Create Stripe checkout |
| POST | `/subscriptions/cancel` | Cancel subscription |
| POST | `/subscriptions/reactivate` | Reactivate subscription |
| POST | `/subscriptions/webhook` | Stripe webhook handler |

### User Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/users/me` | Get current user profile |
| PATCH | `/users/me` | Update profile |
| GET | `/users/budget-goals` | Get budget goals |
| PATCH | `/users/budget-goals` | Update budget goals |
| GET | `/users` | Get all users (Admin) |
| PATCH | `/users/:id` | Update user (Admin) |

### Notification Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/notifications` | Get user notifications |
| GET | `/notifications/unread-count` | Get unread count |
| PATCH | `/notifications/mark-seen` | Mark as seen |
| PATCH | `/notifications/mark-all-seen` | Mark all as seen |
| DELETE | `/notifications/clear-seen` | Clear seen notifications |
| DELETE | `/notifications/:id` | Delete notification |

### Contact Endpoint
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/contact` | Submit contact form |

---

## 📁 Project Structure

```
SpendRight/
├── Backend v10/
│   ├── controllers/          # Route handlers
│   │   ├── authController.js
│   │   ├── receiptController.js
│   │   ├── insightsController.js
│   │   ├── subscriptionController.js
│   │   ├── usersController.js
│   │   ├── notificationsController.js
│   │   └── contactController.js
│   ├── models/               # Mongoose schemas
│   │   ├── usersModel.js
│   │   ├── receiptModel.js
│   │   ├── notificationModel.js
│   │   └── contactModel.js
│   ├── routes/               # Express routes
│   ├── middleware/           # Custom middleware
│   ├── utils/                # Utility services
│   │   ├── aiInsightsService.js
│   │   ├── emailService.js
│   │   ├── exportService.js
│   │   ├── tabscannerService.js
│   │   └── notificationService.js
│   ├── app.js               # Express app setup
│   └── server.js            # Server entry point
│
├── Frontenderz/
│   ├── public/              # Static assets
│   ├── src/
│   │   ├── components/      # Reusable components
│   │   │   ├── ui/          # shadcn/ui components
│   │   │   └── ...
│   │   ├── pages/           # Page components
│   │   │   ├── Home.jsx
│   │   │   ├── dashboard.jsx
│   │   │   ├── Receipts.jsx
│   │   │   ├── Profile.jsx
│   │   │   └── ...
│   │   ├── services/        # API service functions
│   │   ├── contexts/        # React contexts
│   │   ├── hooks/           # Custom hooks
│   │   ├── locales/         # i18n translations
│   │   │   ├── en/
│   │   │   └── ar/
│   │   ├── styles/          # Global styles
│   │   └── utils/           # Helper functions
│   ├── index.html
│   └── vite.config.js
│
├── README.md                # This file
├── API_DOCUMENTATION.md     # Detailed API docs
└── DEPLOYMENT_CHECKLIST.md  # Deployment guide
```

---

## 🌐 Deployment

### Backend Deployment (Railway/Render)
1. Connect your GitHub repository
2. Set environment variables from `.env`
3. Deploy with `npm start` command
4. Configure custom domain (optional)

### Frontend Deployment (Vercel/Netlify)
1. Connect your GitHub repository
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Configure environment variables
5. Deploy

### Production Checklist
- [ ] Set `NODE_ENV=production`
- [ ] Use production MongoDB URI (Atlas)
- [ ] Configure Stripe live keys
- [ ] Set up SSL/HTTPS
- [ ] Configure CORS for production domain
- [ ] Set up monitoring and logging
- [ ] Configure backup strategy

---

## 👥 Team

**SpendRight** was built with ❤️ by our dedicated development team.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📞 Contact & Support

- **Issues**: Open a GitHub issue for bug reports
- **Contact Form**: Use the in-app contact form
- **Email**: Contact us through the platform

---

<div align="center">
  <p>Made with ❤️ for better financial management</p>
  <p><strong>SpendRight</strong> - Your Smart Financial Companion</p>
</div>
