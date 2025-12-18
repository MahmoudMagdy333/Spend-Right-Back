// Script to make a user an admin by email
const mongoose = require("mongoose");
require("dotenv").config({ path: `${__dirname}/.env` });

const User = require("./models/usersModel");

async function makeAdmin() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
    console.log("✅ Connected to MongoDB");

    // Get email from command line argument
    const email = process.argv[2];
    
    if (!email) {
      console.log("❌ Please provide an email address:");
      console.log("   node make-admin.js your-email@example.com");
      process.exit(1);
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      console.log(`❌ User with email "${email}" not found`);
      
      // Show all users
      const allUsers = await User.find().select('email name role');
      console.log('\n📋 Available users:');
      allUsers.forEach(u => {
        console.log(`   - ${u.email} (${u.name}) - Current role: ${u.role || 'user'}`);
      });
      
      await mongoose.connection.close();
      process.exit(1);
    }

    // Update user role to admin
    user.role = "admin";
    await user.save();

    console.log(`\n✅ Successfully made ${user.name} (${user.email}) an admin!`);
    console.log(`   You can now access the admin dashboard at /admindashboard`);

    await mongoose.connection.close();
  } catch (error) {
    console.error("❌ Error:", error.message);
    process.exit(1);
  }
}

makeAdmin();
