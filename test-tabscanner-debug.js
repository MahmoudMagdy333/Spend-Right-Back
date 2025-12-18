// test-tabscanner-debug.js
// Debug script to see exact Tabscanner API response

const FormData = require("form-data");
const axios = require("axios");
const fs = require("fs");

const TABSCANNER_PROCESS_URL = "https://api.tabscanner.com/api/2/process";
const TABSCANNER_RESULT_URL = "https://api.tabscanner.com/api/result";
const TABSCANNER_API_KEY = process.env.TABSCANNER_API_KEY;

async function debugTabscanner(imagePath, language = "auto") {
  try {
    console.log("🔍 Tabscanner Debug Test");
    console.log("═══════════════════════════════════════════════════════\n");
    
    if (!TABSCANNER_API_KEY) {
      throw new Error("TABSCANNER_API_KEY environment variable not set");
    }

    if (!fs.existsSync(imagePath)) {
      throw new Error(`File not found: ${imagePath}`);
    }

    console.log(`📁 Image: ${imagePath}`);
    console.log(`🌐 Language: ${language}`);
    console.log(`🔑 API Key: ${TABSCANNER_API_KEY.substring(0, 10)}...`);
    console.log("");

    // Step 1: Submit for processing
    console.log("📤 Step 1: Submitting image for processing...");
    
    const formData = new FormData();
    formData.append("file", fs.createReadStream(imagePath));
    formData.append("language", language);

    const processResponse = await axios.post(TABSCANNER_PROCESS_URL, formData, {
      headers: {
        ...formData.getHeaders(),
        apikey: TABSCANNER_API_KEY,
      },
      timeout: 30000,
    });

    console.log("✅ Process response:");
    console.log(JSON.stringify(processResponse.data, null, 2));
    console.log("");

    const token = processResponse.data.token;
    if (!token) {
      throw new Error("No token received");
    }

    console.log(`🎫 Token: ${token}\n`);

    // Step 2: Poll for results
    console.log("⏳ Step 2: Waiting 5 seconds before polling...");
    await new Promise((resolve) => setTimeout(resolve, 5000));

    let attempts = 0;
    const maxAttempts = 15;
    let result = null;

    while (attempts < maxAttempts) {
      console.log(`🔄 Polling attempt ${attempts + 1}/${maxAttempts}...`);

      const resultResponse = await axios.get(`${TABSCANNER_RESULT_URL}/${token}`, {
        headers: {
          apikey: TABSCANNER_API_KEY,
        },
        timeout: 10000,
      });

      console.log(`   Status: ${resultResponse.data.status}`);

      if (resultResponse.data.status === "done") {
        result = resultResponse.data.result;
        console.log("✅ Processing complete!\n");
        break;
      } else if (resultResponse.data.status === "failed") {
        console.log("❌ Processing failed");
        console.log(JSON.stringify(resultResponse.data, null, 2));
        throw new Error("Receipt processing failed");
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
      attempts++;
    }

    if (!result) {
      throw new Error("Processing timed out");
    }

    // Display full result
    console.log("📦 FULL TABSCANNER RESULT:");
    console.log("═══════════════════════════════════════════════════════");
    console.log(JSON.stringify(result, null, 2));
    console.log("═══════════════════════════════════════════════════════\n");

    // Display parsed fields
    console.log("🔍 FIELD ANALYSIS:");
    console.log("═══════════════════════════════════════════════════════");
    
    const fields = [
      { name: "Establishment", value: result.establishment },
      { name: "Merchant", value: result.merchant },
      { name: "Vendor", value: result.vendor },
      { name: "Date", value: result.date },
      { name: "Total", value: result.total },
      { name: "totalAmount", value: result.totalAmount },
      { name: "grandTotal", value: result.grandTotal },
      { name: "totalPrice", value: result.totalPrice },
      { name: "Tax", value: result.tax },
      { name: "taxAmount", value: result.taxAmount },
      { name: "vatAmount", value: result.vatAmount },
      { name: "Tip", value: result.tip },
      { name: "tipAmount", value: result.tipAmount },
      { name: "SubTotal", value: result.subTotal },
      { name: "subtotal", value: result.subtotal },
      { name: "Currency", value: result.currency },
      { name: "currencyCode", value: result.currencyCode },
      { name: "Payment Method", value: result.paymentMethod },
      { name: "Address", value: result.address },
      { name: "Phone", value: result.phoneNumber },
    ];

    fields.forEach(field => {
      if (field.value !== undefined && field.value !== null) {
        console.log(`✓ ${field.name}: ${field.value}`);
      } else {
        console.log(`✗ ${field.name}: (not found)`);
      }
    });

    console.log("\n🛒 LINE ITEMS:");
    if (result.lineItems && result.lineItems.length > 0) {
      console.log(`   Found ${result.lineItems.length} items:`);
      result.lineItems.forEach((item, index) => {
        console.log(`   ${index + 1}. ${item.descClean || item.desc || '(no description)'}`);
        console.log(`      - qty: ${item.qty}`);
        console.log(`      - price: ${item.price}`);
        console.log(`      - lineTotal: ${item.lineTotal}`);
      });
    } else if (result.items && result.items.length > 0) {
      console.log(`   Found ${result.items.length} items (in 'items' field):`);
      result.items.forEach((item, index) => {
        console.log(`   ${index + 1}.`, JSON.stringify(item, null, 2));
      });
    } else {
      console.log("   No line items found");
    }

    console.log("\n═══════════════════════════════════════════════════════");
    console.log("\n✅ Debug complete! Check the output above to see what fields are available.");

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    
    if (error.response) {
      console.error("\n📋 Response Status:", error.response.status);
      console.error("📋 Response Data:", JSON.stringify(error.response.data, null, 2));
    }
    
    throw error;
  }
}

// Main execution
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log("📋 Usage:");
  console.log("  node test-tabscanner-debug.js <image-path> [language]\n");
  console.log("Examples:");
  console.log("  node test-tabscanner-debug.js receipt.jpg");
  console.log("  node test-tabscanner-debug.js arabic-receipt.jpg ar");
  console.log("  node test-tabscanner-debug.js receipt.png auto\n");
  console.log("⚠️  Make sure to set TABSCANNER_API_KEY environment variable:");
  console.log("  $env:TABSCANNER_API_KEY = \"your-api-key\"  (PowerShell)");
  console.log("  export TABSCANNER_API_KEY=\"your-api-key\"  (Linux/Mac)");
  process.exit(1);
}

const imagePath = args[0];
const language = args[1] || "auto";

debugTabscanner(imagePath, language);
