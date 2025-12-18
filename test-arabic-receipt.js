// test-arabic-receipt.js
// Test script for Arabic receipt scanning functionality

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

// Configuration
const API_URL = process.env.API_URL || 'http://localhost:3000';
const TEST_TOKEN = process.env.TEST_TOKEN; // Set your JWT token here

// Test function to upload an Arabic receipt
async function testArabicReceipt(imagePath, language = 'ar') {
  try {
    console.log('🧪 Testing Arabic Receipt Scanning...\n');
    console.log(`📁 Image: ${imagePath}`);
    console.log(`🌐 Language: ${language}`);
    console.log(`🔗 API URL: ${API_URL}/api/receipts/upload\n`);

    // Check if file exists
    if (!fs.existsSync(imagePath)) {
      throw new Error(`File not found: ${imagePath}`);
    }

    // Check if token is provided
    if (!TEST_TOKEN) {
      throw new Error('TEST_TOKEN environment variable is not set. Please provide a valid JWT token.');
    }

    // Create form data
    const formData = new FormData();
    formData.append('receiptImage', fs.createReadStream(imagePath));
    formData.append('language', language);

    console.log('📤 Uploading receipt...\n');

    // Make API request
    const response = await axios.post(
      `${API_URL}/api/receipts/upload`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Authorization': `Bearer ${TEST_TOKEN}`
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    // Display results
    console.log('✅ Success!\n');
    console.log('📊 Receipt Data:');
    console.log('═══════════════════════════════════════════════════════\n');
    
    const receipt = response.data.data;
    
    console.log(`🏪 Merchant: ${receipt.merchant.name}`);
    if (receipt.merchant.address) {
      console.log(`📍 Address: ${receipt.merchant.address}`);
    }
    if (receipt.merchant.phone) {
      console.log(`📞 Phone: ${receipt.merchant.phone}`);
    }
    console.log(`📅 Date: ${new Date(receipt.date).toLocaleDateString('ar-SA')}`);
    console.log(`💰 Total: ${receipt.total} ${receipt.currency}`);
    if (receipt.subtotal) {
      console.log(`   Subtotal: ${receipt.subtotal} ${receipt.currency}`);
    }
    if (receipt.tax) {
      console.log(`   Tax: ${receipt.tax} ${receipt.currency}`);
    }
    if (receipt.tip) {
      console.log(`   Tip: ${receipt.tip} ${receipt.currency}`);
    }
    console.log(`📂 Category: ${receipt.category}`);
    console.log(`📋 Status: ${receipt.status}`);
    
    if (receipt.items && receipt.items.length > 0) {
      console.log(`\n🛒 Items (${receipt.items.length}):`);
      receipt.items.forEach((item, index) => {
        console.log(`   ${index + 1}. ${item.description}`);
        console.log(`      Qty: ${item.quantity} × ${item.unitPrice} = ${item.totalPrice} ${receipt.currency}`);
      });
    }

    console.log('\n═══════════════════════════════════════════════════════');
    console.log(`\n🆔 Receipt ID: ${receipt._id}`);
    
    return receipt;

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Details:', JSON.stringify(error.response.data, null, 2));
    }
    
    throw error;
  }
}

// Test different language modes
async function testMultipleLanguages(imagePath) {
  const languages = ['auto', 'ar', 'en'];
  
  console.log('🧪 Testing Multiple Language Modes\n');
  console.log('═══════════════════════════════════════════════════════\n');
  
  for (const lang of languages) {
    try {
      console.log(`\n🌐 Testing with language: "${lang}"`);
      console.log('───────────────────────────────────────────────────────');
      await testArabicReceipt(imagePath, lang);
      console.log('\n');
    } catch (error) {
      console.error(`Failed with language "${lang}":`, error.message);
    }
  }
}

// Main execution
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('📋 Usage:');
  console.log('  node test-arabic-receipt.js <image-path> [language]');
  console.log('');
  console.log('Examples:');
  console.log('  node test-arabic-receipt.js ./receipts/arabic-receipt.jpg ar');
  console.log('  node test-arabic-receipt.js ./receipts/receipt.png auto');
  console.log('  node test-arabic-receipt.js ./receipts/receipt.jpg');
  console.log('');
  console.log('Supported languages:');
  console.log('  auto (default) - Auto-detect language');
  console.log('  ar - Arabic');
  console.log('  en - English');
  console.log('  zh - Chinese');
  console.log('  es - Spanish');
  console.log('  fr - French');
  console.log('  de - German');
  console.log('  it - Italian');
  console.log('  ja - Japanese');
  console.log('  ko - Korean');
  console.log('  pt - Portuguese');
  console.log('  ru - Russian');
  console.log('');
  console.log('⚠️  Make sure to set TEST_TOKEN environment variable:');
  console.log('  $env:TEST_TOKEN = "your-jwt-token"  (PowerShell)');
  console.log('  export TEST_TOKEN="your-jwt-token"  (Linux/Mac)');
  process.exit(1);
}

const imagePath = args[0];
const language = args[1] || 'ar';

// Check if testing multiple languages
if (args[1] === 'all') {
  testMultipleLanguages(imagePath);
} else {
  testArabicReceipt(imagePath, language);
}
