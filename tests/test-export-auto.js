// REMOVED — archived to `archive/removed-tests/backend/test-export-auto.js` on 2025-12-14
// Original test moved as part of cleanup

const axios = require("axios");
const fs = require("fs");
const FormData = require("form-data");

const BASE_URL = process.env.API_URL || "http://localhost:3000/api/v1";

let userToken = null;
let businessUserToken = null;

// Helper function to login
async function login(email, password) {
  try {
    const response = await axios.post(`${BASE_URL}/auth/login`, {
      email,
      password,
    });
    return response.data.token;
  } catch (error) {
    console.error(`Login failed for ${email}:`, error.response?.data || error.message);
    return null;
  }
}

// Helper function to register a user
async function register(name, email, password) {
  try {
    const response = await axios.post(`${BASE_URL}/auth/signup`, {
      name,
      email,
      password,
      passwordConfirm: password,
    });
    return response.data.token;
  } catch (error) {
    if (error.response?.status === 400 && error.response?.data?.message?.includes("already exists")) {
      console.log(`User ${email} already exists, logging in...`);
      return await login(email, password);
    }
    console.error(`Registration failed for ${email}:`, error.response?.data || error.message);
    return null;
  }
}

// Helper function to update user subscription plan
async function updateUserPlan(token, plan) {
  try {
    // This requires direct DB access or admin endpoint
    // For testing, we'll just check current plan
    const response = await axios.get(`${BASE_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log(`Current plan: ${response.data.data.user.subscription.plan}`);
    return response.data.data.user;
  } catch (error) {
    console.error("Failed to get user info:", error.response?.data || error.message);
    return null;
  }
}

// Test Excel export
async function testExcelExport(token, testName, shouldFail = false) {
  console.log(`\n📊 Testing Excel Export: ${testName}`);
  
  try {
    const response = await axios({
      method: "GET",
      url: `${BASE_URL}/receipts/export/excel`,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      params: {
        startDate: "2024-01-01",
      },
      responseType: "arraybuffer",
    });

    if (shouldFail) {
      console.log("❌ FAILED: Expected this to fail but it succeeded");
      return false;
    }

    const filename = `export_${testName.replace(/\s/g, "_")}_${Date.now()}.xlsx`;
    fs.writeFileSync(filename, response.data);
    console.log(`✅ SUCCESS: File saved as ${filename} (${(response.data.length / 1024).toFixed(2)} KB)`);
    return true;

  } catch (error) {
    if (shouldFail && error.response?.status === 403) {
      console.log(`✅ EXPECTED FAILURE: ${error.response.data.message || "Access denied"}`);
      return true;
    }
    
    if (error.response?.status === 404) {
      console.log(`⚠️  No receipts found (${Buffer.from(error.response.data).toString()})`);
      return true; // Not a failure, just no data
    }

    console.log(`❌ FAILED: ${error.response?.status} - ${Buffer.from(error.response?.data || "").toString() || error.message}`);
    return false;
  }
}

// Test PDF export
async function testPDFExport(token, testName, shouldFail = false) {
  console.log(`\n📄 Testing PDF Export: ${testName}`);
  
  try {
    const response = await axios({
      method: "GET",
      url: `${BASE_URL}/receipts/export/pdf`,
      headers: {
        Authorization: `Bearer ${token}`,
      },
      params: {
        startDate: "2024-01-01",
      },
      responseType: "arraybuffer",
    });

    if (shouldFail) {
      console.log("❌ FAILED: Expected this to fail but it succeeded");
      return false;
    }

    const filename = `export_${testName.replace(/\s/g, "_")}_${Date.now()}.pdf`;
    fs.writeFileSync(filename, response.data);
    console.log(`✅ SUCCESS: File saved as ${filename} (${(response.data.length / 1024).toFixed(2)} KB)`);
    return true;

  } catch (error) {
    if (shouldFail && error.response?.status === 403) {
      console.log(`✅ EXPECTED FAILURE: ${error.response.data.message || "Access denied"}`);
      return true;
    }
    
    if (error.response?.status === 404) {
      console.log(`⚠️  No receipts found (${Buffer.from(error.response.data).toString()})`);
      return true; // Not a failure, just no data
    }

    console.log(`❌ FAILED: ${error.response?.status} - ${Buffer.from(error.response?.data || "").toString() || error.message}`);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log("═══════════════════════════════════════════════════════");
  console.log("         EXPORT ENDPOINTS - AUTOMATED TEST            ");
  console.log("═══════════════════════════════════════════════════════\n");

  // Step 1: Setup users
  console.log("📝 Step 1: Setting up test users...\n");
  
  userToken = await register("Regular User", "regular@test.com", "password123");
  if (!userToken) {
    console.error("\n❌ Failed to setup regular user. Exiting.");
    return;
  }
  console.log("✅ Regular user ready");

  businessUserToken = await register("Business User", "business@test.com", "password123");
  if (!businessUserToken) {
    console.error("\n❌ Failed to setup business user. Exiting.");
    return;
  }
  console.log("✅ Business user ready");

  // Check user plans
  console.log("\n📋 Checking subscription plans...");
  const regularUser = await updateUserPlan(userToken, "free");
  const businessUser = await updateUserPlan(businessUserToken, "business");

  console.log("\n⚠️  NOTE: To properly test, you need to manually update subscription plans in MongoDB:");
  console.log("   - regular@test.com should have plan: 'free'");
  console.log("   - business@test.com should have plan: 'business'");
  console.log("\nUpdate using MongoDB Compass or mongosh:");
  console.log(`   db.users.updateOne({email: "business@test.com"}, {$set: {"subscription.plan": "business"}})`);
  console.log("\nPress Ctrl+C to stop and update, or wait 5 seconds to continue...\n");

  await new Promise(resolve => setTimeout(resolve, 5000));

  // Step 2: Test with business user (should succeed)
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("         TESTING WITH BUSINESS USER                    ");
  console.log("═══════════════════════════════════════════════════════");
  
  const results = [];
  results.push(await testExcelExport(businessUserToken, "Business User Excel", false));
  results.push(await testPDFExport(businessUserToken, "Business User PDF", false));

  // Step 3: Test with regular user (should fail)
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("         TESTING WITH REGULAR USER (Should Fail)       ");
  console.log("═══════════════════════════════════════════════════════");
  
  results.push(await testExcelExport(userToken, "Regular User Excel", true));
  results.push(await testPDFExport(userToken, "Regular User PDF", true));

  // Summary
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("                    TEST SUMMARY                       ");
  console.log("═══════════════════════════════════════════════════════");
  
  const passed = results.filter(r => r === true).length;
  const total = results.length;
  
  console.log(`\nTests Passed: ${passed}/${total}`);
  
  if (passed === total) {
    console.log("\n🎉 All tests passed!\n");
  } else {
    console.log("\n⚠️  Some tests failed. Check the output above.\n");
  }

  console.log("📁 Check the current directory for exported files.\n");
}

// Check if server is running
async function checkServer() {
  try {
    await axios.get(`${BASE_URL.replace("/api/v1", "")}/`);
    return true;
  } catch (error) {
    console.error("❌ Server is not running on http://localhost:3000");
    console.error("   Please start the server with: node server.js\n");
    return false;
  }
}

// Run
(async () => {
  if (await checkServer()) {
    await runTests();
  }
})();
