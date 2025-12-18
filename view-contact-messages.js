// Script to view contact messages from the database
const mongoose = require("mongoose");
require("dotenv").config({ path: `${__dirname}/.env` });

const ContactMessage = require("./models/contactModel");

async function viewMessages() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
    console.log("✅ Connected to MongoDB");

    // Get all contact messages
    const messages = await ContactMessage.find()
      .sort({ createdAt: -1 })
      .limit(10);

    console.log(`\n📬 Found ${messages.length} contact messages:\n`);

    messages.forEach((msg, index) => {
      console.log(`${index + 1}. From: ${msg.firstName} ${msg.lastName}`);
      console.log(`   Email: ${msg.email}`);
      console.log(`   Status: ${msg.status}`);
      console.log(`   Message: ${msg.message.substring(0, 100)}${msg.message.length > 100 ? '...' : ''}`);
      console.log(`   Sent: ${msg.createdAt.toLocaleString()}`);
      console.log(`   ID: ${msg._id}`);
      console.log('');
    });

    await mongoose.connection.close();
  } catch (error) {
    console.error("❌ Error:", error.message);
    process.exit(1);
  }
}

viewMessages();
