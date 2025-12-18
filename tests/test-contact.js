// REMOVED — archived to `archive/removed-tests/backend/test-contact.js` on 2025-12-14
// Original test moved as part of cleanup

async function testContactEndpoint() {
  try {
    const response = await axios.post((process.env.API_URL || "http://localhost:3000/api/v1") + "/contact", {
      firstName: "Test",
      lastName: "User",
      email: "test@example.com",
      message: "This is a test message from the contact form.",
    });

    console.log("✅ Success:", response.data);
  } catch (error) {
    console.error("❌ Error:", error.response?.data || error.message);
    console.error("Status:", error.response?.status);
  }
}

testContactEndpoint();
