// utils/tabscannerService.js
const FormData = require("form-data");
const axios = require("axios");

// Tabscanner API Configuration
const TABSCANNER_PROCESS_URL = "https://api.tabscanner.com/api/2/process";
const TABSCANNER_RESULT_URL = "https://api.tabscanner.com/api/result";
const TABSCANNER_API_KEY = process.env.TABSCANNER_API_KEY;

// Category mapping based on merchant names (supports English and Arabic)
const categorizeMerchant = (merchantName) => {
  const name = merchantName?.toLowerCase() || "";

  if (
    name.includes("starbucks") ||
    name.includes("pizza") ||
    name.includes("restaurant") ||
    name.includes("cafe") ||
    name.includes("food") ||
    name.includes("مطعم") || // restaurant in Arabic
    name.includes("مقهى") || // cafe in Arabic
    name.includes("كافيه") || // cafe in Arabic
    name.includes("طعام") || // food in Arabic
    name.includes("بيتزا") // pizza in Arabic
  ) {
    return "Food & Dining";
  }
  if (
    name.includes("uber") ||
    name.includes("lyft") ||
    name.includes("gas") ||
    name.includes("shell") ||
    name.includes("transport") ||
    name.includes("نقل") || // transport in Arabic
    name.includes("مواصلات") || // transportation in Arabic
    name.includes("بنزين") || // gas in Arabic
    name.includes("وقود") // fuel in Arabic
  ) {
    return "Transport";
  }
  if (
    name.includes("amazon") ||
    name.includes("walmart") ||
    name.includes("target") ||
    name.includes("تسوق") || // shopping in Arabic
    name.includes("سوبر ماركت") || // supermarket in Arabic
    name.includes("هايبر ماركت") // hypermarket in Arabic
  ) {
    return "Shopping";
  }
  if (
    name.includes("netflix") ||
    name.includes("spotify") ||
    name.includes("cinema") ||
    name.includes("theater") ||
    name.includes("سينما") || // cinema in Arabic
    name.includes("مسرح") || // theater in Arabic
    name.includes("ترفيه") // entertainment in Arabic
  ) {
    return "Entertainment";
  }
  if (
    name.includes("electric") ||
    name.includes("water") ||
    name.includes("utility") ||
    name.includes("internet") ||
    name.includes("كهرباء") || // electricity in Arabic
    name.includes("ماء") || // water in Arabic
    name.includes("مياه") || // water in Arabic
    name.includes("إنترنت") || // internet in Arabic
    name.includes("انترنت") // internet in Arabic (alternative spelling)
  ) {
    return "Utilities";
  }
  if (
    name.includes("pharmacy") ||
    name.includes("hospital") ||
    name.includes("clinic") ||
    name.includes("medical") ||
    name.includes("صيدلية") || // pharmacy in Arabic
    name.includes("مستشفى") || // hospital in Arabic
    name.includes("عيادة") || // clinic in Arabic
    name.includes("طبي") // medical in Arabic
  ) {
    return "Healthcare";
  }

  return "Other";
};

// Extract receipt data using Tabscanner API
exports.extractReceiptData = async (fileBuffer, mimetype = "image/jpeg", originalname = "receipt.jpg", language = "auto") => {
  try {
    // Validate API key
    if (!TABSCANNER_API_KEY) {
      throw new Error("Tabscanner API key is not configured");
    }

    console.log("🔍 Tabscanner extractReceiptData called:");
    console.log("  - mimetype:", mimetype);
    console.log("  - originalname:", originalname);
    console.log("  - buffer size:", fileBuffer.length);
    console.log("  - language:", language);

    // Validate mimetype - Tabscanner only supports JPG and PNG
    const supportedMimetypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!supportedMimetypes.includes(mimetype.toLowerCase())) {
      throw new Error(`Unsupported file type: ${mimetype}. Tabscanner only supports JPG and PNG images.`);
    }

    // Determine file extension from mimetype
    let filename = originalname || "receipt.jpg";
    if (!filename.match(/\.(jpg|jpeg|png)$/i)) {
      // If filename doesn't have extension, add it based on mimetype
      const ext = mimetype.split('/')[1] || 'jpg';
      filename = `receipt.${ext}`;
    }
    
    console.log("  - filename to send:", filename);

    // Step 1: Submit image for processing
    const formData = new FormData();
    formData.append("file", fileBuffer, {
      filename: filename,
      contentType: mimetype,
    });
    
    // Add language parameter for multilingual OCR support
    // Supported languages: auto, en, ar, zh, es, fr, de, it, ja, ko, pt, ru, and more
    // 'auto' - automatic language detection (default)
    // 'ar' - Arabic
    // 'en' - English
    formData.append("language", language);

    // Submit to process endpoint
    const processResponse = await axios.post(TABSCANNER_PROCESS_URL, formData, {
      headers: {
        ...formData.getHeaders(),
        apikey: TABSCANNER_API_KEY,
      },
      timeout: 30000,
    });

    // Check if process request was successful
    if (!processResponse.data || !processResponse.data.success) {
      throw new Error(
        processResponse.data?.message || "Failed to submit receipt for processing"
      );
    }

    const token = processResponse.data.token;
    if (!token) {
      throw new Error("No token received from Tabscanner");
    }

    // Step 2: Poll for results (Tabscanner recommends waiting ~5 seconds, then poll every 1 second)
    await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5 seconds

    let attempts = 0;
    const maxAttempts = 10; // Poll for up to 10 seconds
    let result = null;

    while (attempts < maxAttempts) {
      const resultResponse = await axios.get(`${TABSCANNER_RESULT_URL}/${token}`, {
        headers: {
          apikey: TABSCANNER_API_KEY,
        },
        timeout: 10000,
      });

      if (resultResponse.data.status === "done") {
        result = resultResponse.data.result;
        break;
      } else if (resultResponse.data.status === "failed") {
        throw new Error("Receipt processing failed");
      }

      // Status is "pending", wait 1 second and try again
      await new Promise((resolve) => setTimeout(resolve, 1000));
      attempts++;
    }

    if (!result) {
      throw new Error("Receipt processing timed out");
    }

    // Log raw result for debugging
    console.log("📦 Raw Tabscanner result:", JSON.stringify(result, null, 2));

    // Extract relevant fields from Tabscanner response
    const merchantName = result.establishment || result.merchant || result.vendor || "Unknown";
    
    // Parse date - Tabscanner returns date as "YYYY-MM-DD hh:mm:ss"
    let receiptDate = new Date();
    if (result.date) {
      const parsedDate = new Date(result.date);
      if (!isNaN(parsedDate.getTime())) {
        receiptDate = parsedDate;
      }
    }

    // Get financial amounts - try multiple field names
    // Tabscanner API can return: total, totalAmount, grandTotal, etc.
    const total = parseFloat(result.total) || 
                  parseFloat(result.totalAmount) || 
                  parseFloat(result.grandTotal) || 
                  parseFloat(result.totalPrice) || 
                  0;
    
    const tax = parseFloat(result.tax) || 
                parseFloat(result.taxAmount) || 
                parseFloat(result.vatAmount) || 
                null;
    
    const tip = parseFloat(result.tip) || 
                parseFloat(result.tipAmount) || 
                null;
    
    const subtotal = parseFloat(result.subTotal) || 
                     parseFloat(result.subtotal) || 
                     parseFloat(result.subtotalAmount) || 
                     null;
    
    console.log("💰 Extracted amounts:", { total, subtotal, tax, tip });

    // Extract line items from Tabscanner response
    const items = (result.lineItems || result.items || []).map((item) => ({
      description: item.descClean || item.desc || item.description || item.name || "Item",
      quantity: parseFloat(item.qty) || parseFloat(item.quantity) || 1,
      unitPrice: parseFloat(item.price) || parseFloat(item.unitPrice) || 0,
      totalPrice: parseFloat(item.lineTotal) || parseFloat(item.totalPrice) || parseFloat(item.total) || 0,
    }));

    // If total is 0 but we have line items, calculate from items
    let finalTotal = total;
    if (finalTotal === 0 && items.length > 0) {
      const itemsTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
      if (itemsTotal > 0) {
        finalTotal = itemsTotal;
        if (tax) finalTotal += tax;
        if (tip) finalTotal += tip;
        console.log("⚠️  Total was 0, calculated from line items:", finalTotal);
      }
    }

    // Get payment method
    const paymentMethod = result.paymentMethod || result.payment || result.paymentType || null;

    // Get currency
    const currency = result.currency || result.currencyCode || "USD";

    // Get merchant details
    const merchantAddress = result.address || result.addressNorm?.street || result.location || null;
    const merchantPhone = result.phoneNumber || result.phone || result.telephone || null;

    // Suggest category based on merchant name
    const suggestedCategory = categorizeMerchant(merchantName);

    return {
      merchant: merchantName,
      merchantAddress,
      merchantPhone,
      date: receiptDate,
      total: finalTotal,
      subtotal,
      tax,
      tip,
      items,
      paymentMethod,
      currency,
      suggestedCategory,
      raw: result, // Store raw Tabscanner response
    };
  } catch (error) {
    console.error("Tabscanner extraction error:", error);
    
    // Handle specific error types
    if (error.response) {
      // The request was made and the server responded with a status code
      const statusCode = error.response.data?.code || error.response.status;
      let errorMessage = error.response.data?.message || error.response.statusText;

      // Map Tabscanner error codes to meaningful messages
      switch (statusCode) {
        case 400:
          errorMessage = "Invalid API key";
          break;
        case 401:
          errorMessage = "Not enough credits in Tabscanner account";
          break;
        case 403:
          errorMessage = "No file detected in request";
          break;
        case 405:
          errorMessage = "Unsupported file format (use JPG or PNG)";
          break;
        case 500:
          errorMessage = "OCR processing failed";
          break;
      }

      throw new Error(`Tabscanner API error: ${errorMessage}`);
    } else if (error.request) {
      // The request was made but no response was received
      throw new Error("No response from Tabscanner API - please check your connection");
    } else {
      // Something happened in setting up the request
      throw new Error("Failed to extract receipt data: " + error.message);
    }
  }
};

// Alternative: Manual extraction fallback if Tabscanner fails
exports.manualExtraction = (data) => {
  return {
    merchant: data.merchant || "Unknown Merchant",
    date: data.date || new Date(),
    total: parseFloat(data.total) || 0,
    subtotal: data.subtotal ? parseFloat(data.subtotal) : null,
    tax: data.tax ? parseFloat(data.tax) : null,
    tip: data.tip ? parseFloat(data.tip) : null,
    items: data.items || [],
    paymentMethod: data.paymentMethod || null,
    currency: data.currency || "USD",
    suggestedCategory: "Other",
  };
};
