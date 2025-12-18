/**
 * Migration Script: Generate Embeddings for All Receipts
 * 
 * Run this script to generate embeddings for all existing receipts
 * Usage: node scripts/generate-all-embeddings.js
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const Receipt = require("../models/receiptModel");
const { generateReceiptEmbedding, testEmbeddingService } = require("../utils/embeddingService");

// Configuration
const BATCH_SIZE = 10; // Process receipts in batches
const DELAY_BETWEEN_BATCHES = 2000; // 2 seconds delay to avoid rate limits

/**
 * Sleep utility
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Main migration function
 */
async function generateAllEmbeddings() {
  try {
    console.log("🚀 Starting embedding generation migration...\n");

    // Connect to MongoDB
    console.log("📡 Connecting to MongoDB Atlas...");
    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
    console.log("✅ Connected to MongoDB Atlas\n");

    // Test embedding service
    console.log("🧪 Testing embedding service...");
    const serviceWorking = await testEmbeddingService();
    if (!serviceWorking) {
      throw new Error("Embedding service test failed. Check your API keys.");
    }
    console.log("✅ Embedding service working\n");

    // Count receipts
    const totalReceipts = await Receipt.countDocuments();
    const receiptsWithoutEmbeddings = await Receipt.countDocuments({
      $or: [
        { embedding: { $exists: false } },
        { embedding: { $size: 0 } },
      ],
    });

    console.log(`📊 Total receipts: ${totalReceipts}`);
    console.log(`📊 Receipts without embeddings: ${receiptsWithoutEmbeddings}\n`);

    if (receiptsWithoutEmbeddings === 0) {
      console.log("✅ All receipts already have embeddings!");
      process.exit(0);
    }

    // Confirm before proceeding
    console.log(`⚠️  This will generate embeddings for ${receiptsWithoutEmbeddings} receipts.`);
    console.log(`⚠️  Estimated time: ${Math.ceil((receiptsWithoutEmbeddings / BATCH_SIZE) * (DELAY_BETWEEN_BATCHES / 1000))} seconds\n`);

    // Process in batches
    let processed = 0;
    let failed = 0;
    let batchNumber = 0;

    while (true) {
      // Get next batch of receipts without embeddings
      const receipts = await Receipt.find({
        $or: [
          { embedding: { $exists: false } },
          { embedding: { $size: 0 } },
        ],
      })
        .limit(BATCH_SIZE)
        .lean();

      if (receipts.length === 0) {
        break; // No more receipts to process
      }

      batchNumber++;
      console.log(`\n📦 Processing batch ${batchNumber} (${receipts.length} receipts)...`);

      // Process each receipt in the batch
      for (const receiptData of receipts) {
        try {
          // Fetch full document (not lean) to use methods
          const receipt = await Receipt.findById(receiptData._id);
          
          if (!receipt) continue;

          console.log(`  🔄 Generating embedding for: ${receipt.merchant?.name || 'Unknown'} ($${receipt.total})`);

          // Generate embedding
          const embedding = await generateReceiptEmbedding(receipt);
          
          // Save embedding
          receipt.embedding = embedding;
          receipt.embeddingGeneratedAt = new Date();
          await receipt.save();

          processed++;
          console.log(`  ✅ Success (${processed}/${receiptsWithoutEmbeddings})`);

        } catch (error) {
          failed++;
          console.error(`  ❌ Failed: ${error.message}`);
        }
      }

      // Progress update
      const percentComplete = ((processed / receiptsWithoutEmbeddings) * 100).toFixed(1);
      console.log(`\n📈 Progress: ${percentComplete}% complete (${processed}/${receiptsWithoutEmbeddings})`);

      // Delay before next batch to avoid rate limits
      if (receipts.length === BATCH_SIZE) {
        console.log(`⏳ Waiting ${DELAY_BETWEEN_BATCHES / 1000}s before next batch...`);
        await sleep(DELAY_BETWEEN_BATCHES);
      }
    }

    // Summary
    console.log("\n" + "=".repeat(50));
    console.log("🎉 MIGRATION COMPLETE!");
    console.log("=".repeat(50));
    console.log(`✅ Successfully processed: ${processed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📊 Success rate: ${((processed / (processed + failed)) * 100).toFixed(1)}%`);
    
    // Verification
    const remainingWithoutEmbeddings = await Receipt.countDocuments({
      $or: [
        { embedding: { $exists: false } },
        { embedding: { $size: 0 } },
      ],
    });
    
    console.log(`\n🔍 Verification:`);
    console.log(`   Receipts still without embeddings: ${remainingWithoutEmbeddings}`);
    
    if (remainingWithoutEmbeddings > 0) {
      console.log(`\n⚠️  ${remainingWithoutEmbeddings} receipts still need embeddings.`);
      console.log(`   Run this script again or investigate failures.`);
    } else {
      console.log(`\n✅ All receipts now have embeddings!`);
    }

  } catch (error) {
    console.error("\n❌ Migration failed:", error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("\n👋 Disconnected from MongoDB\n");
  }
}

/**
 * Generate sample test receipts (for testing)
 */
async function generateTestReceipts(count = 10) {
  console.log(`\n🧪 Generating ${count} test receipts...`);

  const testData = [
    { merchant: "Starbucks", category: "Food & Dining", total: 5.50 },
    { merchant: "Uber", category: "Transport", total: 15.30 },
    { merchant: "Amazon", category: "Shopping", total: 89.99 },
    { merchant: "Pizza Hut", category: "Food & Dining", total: 24.50 },
    { merchant: "Shell Gas Station", category: "Transport", total: 45.00 },
    { merchant: "Target", category: "Shopping", total: 67.89 },
    { merchant: "Netflix", category: "Entertainment", total: 15.99 },
    { merchant: "Pharmacy", category: "Healthcare", total: 34.50 },
    { merchant: "Whole Foods", category: "Food & Dining", total: 123.45 },
    { merchant: "Gym Membership", category: "Other", total: 50.00 },
  ];

  for (let i = 0; i < count; i++) {
    const template = testData[i % testData.length];
    await Receipt.create({
      user: new mongoose.Types.ObjectId(), // Random user ID
      merchant: { name: template.merchant },
      date: new Date(),
      total: template.total,
      category: template.category,
      status: "processed",
      notes: `Test receipt ${i + 1}`,
    });
  }

  console.log(`✅ Created ${count} test receipts`);
}

// Run migration
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.includes("--test-receipts")) {
    const count = parseInt(args[args.indexOf("--test-receipts") + 1]) || 10;
    mongoose
      .connect(process.env.MONGODB_CONNECTION_STRING)
      .then(() => generateTestReceipts(count))
      .then(() => process.exit(0))
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  } else {
    generateAllEmbeddings()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  }
}

module.exports = { generateAllEmbeddings, generateTestReceipts };