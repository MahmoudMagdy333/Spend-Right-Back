// REMOVED — archived to `archive/removed-tests/backend/test-email.js` on 2025-12-14
// Original test moved as part of cleanup

const baseUrl = process.env.HOSTNAME || "localhost";
const port = process.env.PORT || 3000;

console.log("🧪 Testing Email Service Integration...\n");
console.log("=" .repeat(60));

// Helper function to make HTTP requests
function makeRequest(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: baseUrl,
      port: port,
      path: path,
      method: method,
      headers: {
        "Content-Type": "application/json",
      },
    };

    if (token) {
      options.headers["Authorization"] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on("error", reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function testEmailService() {
  let authToken = "";

  console.log("Step 1: Register a test user");
  try {
    const email = `emailtest${Date.now()}@example.com`;
    const result = await makeRequest("POST", "/api/v1/auth/signup", {
      name: "Email Test User",
      email: email,
      password: "password123",
      passwordConfirm: "password123",
    });

    if (result.status === 201 && result.data.status === "success") {
      authToken = result.data.token;
      console.log("✅ User registered successfully");
      console.log(`   Email: ${email}\n`);
    } else {
      console.log("❌ Registration failed\n");
      return;
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}\n`);
    return;
  }

  console.log("Step 2: Check email service configuration");
  try {
    const result = await makeRequest(
      "GET",
      "/api/v1/subscriptions/check-email",
      null,
      authToken
    );

    if (result.status === 200 && result.data.emailServiceReady) {
      console.log("✅ Email service is configured and ready");
      console.log(`   Status: ${result.data.status}\n`);
    } else if (result.status === 200 && !result.data.emailServiceReady) {
      console.log("⚠️  Email service is NOT configured properly");
      console.log("   Please check your SMTP settings in .env file\n");
    } else {
      console.log("❌ Failed to check email service");
      console.log(`   Status: ${result.status}\n`);
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}\n`);
  }

  console.log("Step 3: Send test subscription email");
  try {
    const result = await makeRequest(
      "POST",
      "/api/v1/subscriptions/test-email",
      null,
      authToken
    );

    if (result.status === 200 && result.data.status === "success") {
      console.log("✅ Test email sent successfully!");
      console.log(`   Message: ${result.data.message}`);
      console.log("\n📧 Check your inbox for the welcome email\n");
    } else {
      console.log("❌ Failed to send test email");
      console.log(`   Status: ${result.status}`);
      console.log(`   Error: ${result.data.message || JSON.stringify(result.data)}\n`);
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}\n`);
  }

  console.log("=" .repeat(60));
  console.log("\n📋 Email Service Configuration:");
  console.log("   To configure Gmail SMTP:");
  console.log("   1. Enable 2-factor authentication on your Gmail account");
  console.log("   2. Generate an App Password: https://myaccount.google.com/apppasswords");
  console.log("   3. Update .env file with:");
  console.log("      SMTP_HOST=smtp.gmail.com");
  console.log("      SMTP_PORT=587");
  console.log("      SMTP_SECURE=false");
  console.log("      SMTP_USER=your_email@gmail.com");
  console.log("      SMTP_PASSWORD=your_16_char_app_password");
  console.log("\n   Alternative SMTP providers:");
  console.log("   - SendGrid: smtp.sendgrid.net");
  console.log("   - Mailgun: smtp.mailgun.org");
  console.log("   - AWS SES: email-smtp.region.amazonaws.com\n");
}

testEmailService().catch((error) => {
  console.error("\n❌ Test suite crashed:", error.message);
  process.exit(1);
});
