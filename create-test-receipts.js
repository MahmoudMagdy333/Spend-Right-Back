// Script to create test receipts for insights testing
const dotenv = require("dotenv");
dotenv.config({ path: `${__dirname}/.env` });
const mongoose = require("mongoose");
const Receipt = require("./models/receiptModel");

// Your user ID from the error message or login response
const USER_ID = "6925ca469d86fc85e5bd5adb"; // UPDATE THIS with your actual user ID

async function createTestReceipts() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
    console.log("✅ Connected to MongoDB");

    // Get current week start (Monday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diff);
    monday.setHours(0, 0, 0, 0);

    console.log(`\n📅 Current week starts: ${monday.toDateString()}`);
    console.log(`👤 Creating receipts for user: ${USER_ID}\n`);

    // Create sample receipts for this week
    const testReceipts = [
      {
        user: USER_ID,
        merchant: { name: "Starbucks Coffee" },
        date: new Date(monday.getTime() + 1 * 24 * 60 * 60 * 1000), // Monday
        total: 15.50,
        subtotal: 14.00,
        tax: 1.50,
        category: "Food & Dining",
        items: [
          { description: "Latte", quantity: 1, unitPrice: 5.50, totalPrice: 5.50 },
          { description: "Croissant", quantity: 2, unitPrice: 4.25, totalPrice: 8.50 }
        ],
        currency: "USD",
        status: "processed",
        notes: "Morning coffee",
        tags: ["coffee", "breakfast"]
      },
      {
        user: USER_ID,
        merchant: { name: "Whole Foods Market" },
        date: new Date(monday.getTime() + 2 * 24 * 60 * 60 * 1000), // Tuesday
        total: 87.32,
        subtotal: 82.00,
        tax: 5.32,
        category: "Shopping",
        items: [
          { description: "Organic vegetables", quantity: 1, unitPrice: 25.00, totalPrice: 25.00 },
          { description: "Chicken breast", quantity: 2, unitPrice: 15.00, totalPrice: 30.00 },
          { description: "Milk & Eggs", quantity: 1, unitPrice: 27.00, totalPrice: 27.00 }
        ],
        currency: "USD",
        status: "processed",
        notes: "Weekly groceries"
      },
      {
        user: USER_ID,
        merchant: { name: "Shell Gas Station" },
        date: new Date(monday.getTime() + 3 * 24 * 60 * 60 * 1000), // Wednesday
        total: 45.00,
        category: "Transport",
        currency: "USD",
        status: "processed",
        notes: "Gas fill-up"
      },
      {
        user: USER_ID,
        merchant: { name: "Amazon.com" },
        date: new Date(monday.getTime() + 4 * 24 * 60 * 60 * 1000), // Thursday
        total: 129.99,
        subtotal: 125.00,
        tax: 4.99,
        category: "Shopping",
        items: [
          { description: "USB-C Cable", quantity: 2, unitPrice: 15.00, totalPrice: 30.00 },
          { description: "Wireless Mouse", quantity: 1, unitPrice: 45.00, totalPrice: 45.00 },
          { description: "Desk Organizer", quantity: 1, unitPrice: 50.00, totalPrice: 50.00 }
        ],
        currency: "USD",
        status: "processed",
        notes: "Office supplies",
        tags: ["electronics", "office"]
      },
      {
        user: USER_ID,
        merchant: { name: "Pizza Express" },
        date: new Date(monday.getTime() + 5 * 24 * 60 * 60 * 1000), // Friday
        total: 42.75,
        subtotal: 38.50,
        tax: 3.25,
        tip: 1.00,
        category: "Food & Dining",
        items: [
          { description: "Large Pepperoni Pizza", quantity: 1, unitPrice: 22.50, totalPrice: 22.50 },
          { description: "Caesar Salad", quantity: 1, unitPrice: 8.00, totalPrice: 8.00 },
          { description: "Soft Drinks", quantity: 2, unitPrice: 4.00, totalPrice: 8.00 }
        ],
        currency: "USD",
        status: "processed",
        notes: "Friday dinner",
        tags: ["dinner", "pizza"]
      },
      {
        user: USER_ID,
        merchant: { name: "Electric Company" },
        date: new Date(monday.getTime() + 1 * 24 * 60 * 60 * 1000),
        total: 85.00,
        category: "Utilities",
        currency: "USD",
        status: "processed",
        notes: "Monthly electricity bill"
      }
    ];

    // Insert receipts
    const created = await Receipt.insertMany(testReceipts);
    
    console.log(`✅ Successfully created ${created.length} test receipts:\n`);
    
    created.forEach((receipt, index) => {
      console.log(`${index + 1}. ${receipt.merchant.name} - $${receipt.total} (${receipt.category}) - ${receipt.date.toDateString()}`);
    });

    // Calculate totals
    const totalSpent = created.reduce((sum, r) => sum + r.total, 0);
    console.log(`\n💰 Total Spent: $${totalSpent.toFixed(2)}`);
    console.log(`📊 Receipt Count: ${created.length}`);
    
    console.log("\n🎉 Test receipts created! You can now generate insights.");
    console.log("\nNext steps:");
    console.log("1. Make a POST request to /api/v1/insights/weekly");
    console.log(`2. Body: { "userId": "${USER_ID}" }`);
    
  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    await mongoose.connection.close();
    console.log("\n🔌 Database connection closed");
  }
}

// Run the script
createTestReceipts();
