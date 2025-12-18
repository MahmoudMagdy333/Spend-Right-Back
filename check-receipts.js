require('dotenv').config();
const mongoose = require('mongoose');
const Receipt = require('./models/receiptModel');

mongoose.connect(process.env.MONGODB_CONNECTION_STRING)
  .then(async () => {
    console.log('Connected to MongoDB Atlas');
    
    const count = await Receipt.countDocuments();
    console.log('\n📊 Total receipts in database:', count);
    
    if (count > 0) {
      const receipts = await Receipt.find()
        .limit(5)
        .select('merchantName merchant total date category createdAt userId')
        .lean();
      
      console.log('\n📝 Sample receipts:');
      receipts.forEach((r, i) => {
        console.log(`\n${i + 1}. Merchant: ${r.merchantName || r.merchant || 'Unknown'}`);
        console.log(`   Total: $${r.total}`);
        console.log(`   Category: ${r.category}`);
        console.log(`   Date: ${r.createdAt || r.date}`);
        console.log(`   User ID: ${r.userId}`);
      });
    } else {
      console.log('\n⚠️ No receipts found in database!');
      console.log('💡 Upload some receipts first to see data in the dashboard.');
    }
    
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
