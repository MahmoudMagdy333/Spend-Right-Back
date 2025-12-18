const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const Receipt = require("../models/receiptModel");

/**
 * Export Service
 * Handles Excel and PDF export functionality for business users
 */

/**
 * Generate Excel workbook with receipt data
 * @param {Array} receipts - Array of receipt documents
 * @param {Object} user - User object
 * @param {Object} filters - Applied filters (for report header)
 * @returns {Buffer} Excel file buffer
 */
async function generateExcelExport(receipts, user, filters = {}) {
  const workbook = new ExcelJS.Workbook();
  
  // Set workbook properties
  workbook.creator = user.name;
  workbook.created = new Date();
  workbook.modified = new Date();
  
  // Create main receipts worksheet
  const worksheet = workbook.addWorksheet("Receipts", {
    properties: { tabColor: { argb: "FF00B0F0" } },
  });

  // Define columns
  worksheet.columns = [
    { header: "Date", key: "date", width: 12 },
    { header: "Merchant", key: "merchant", width: 25 },
    { header: "Category", key: "category", width: 18 },
    { header: "Total", key: "total", width: 12 },
    { header: "Tax", key: "tax", width: 10 },
    { header: "Tip", key: "tip", width: 10 },
    { header: "Payment Method", key: "paymentMethod", width: 15 },
    { header: "Currency", key: "currency", width: 10 },
    { header: "Notes", key: "notes", width: 30 },
    { header: "Tags", key: "tags", width: 20 },
  ];

  // Style header row
  worksheet.getRow(1).font = { bold: true, size: 12 };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4472C4" },
  };
  worksheet.getRow(1).font = { color: { argb: "FFFFFFFF" }, bold: true };
  worksheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

  // Add receipt data
  receipts.forEach((receipt) => {
    worksheet.addRow({
      date: receipt.date.toISOString().split("T")[0],
      merchant: receipt.merchant.name,
      category: receipt.category,
      total: receipt.total,
      tax: receipt.tax || 0,
      tip: receipt.tip || 0,
      paymentMethod: receipt.paymentMethod || "N/A",
      currency: receipt.currency,
      notes: receipt.notes || "",
      tags: receipt.tags.join(", "),
    });
  });

  // Format currency columns
  ["total", "tax", "tip"].forEach((col) => {
    worksheet.getColumn(col).numFmt = "$#,##0.00";
  });

  // Add summary worksheet
  const summarySheet = workbook.addWorksheet("Summary");
  summarySheet.columns = [
    { header: "Metric", key: "metric", width: 30 },
    { header: "Value", key: "value", width: 20 },
  ];

  // Style summary header
  summarySheet.getRow(1).font = { bold: true, size: 12 };
  summarySheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF70AD47" },
  };
  summarySheet.getRow(1).font = { color: { argb: "FFFFFFFF" }, bold: true };

  // Calculate summaries
  const totalSpent = receipts.reduce((sum, r) => sum + r.total, 0);
  const totalReceipts = receipts.length;
  const avgReceipt = totalReceipts > 0 ? totalSpent / totalReceipts : 0;
  const totalTax = receipts.reduce((sum, r) => sum + (r.tax || 0), 0);
  const totalTip = receipts.reduce((sum, r) => sum + (r.tip || 0), 0);

  // Category breakdown
  const categoryTotals = {};
  receipts.forEach((r) => {
    categoryTotals[r.category] = (categoryTotals[r.category] || 0) + r.total;
  });

  // Add summary data
  summarySheet.addRow({ metric: "Total Receipts", value: totalReceipts });
  summarySheet.addRow({ metric: "Total Spent", value: totalSpent });
  summarySheet.addRow({ metric: "Average Receipt", value: avgReceipt });
  summarySheet.addRow({ metric: "Total Tax", value: totalTax });
  summarySheet.addRow({ metric: "Total Tips", value: totalTip });
  summarySheet.addRow({ metric: "", value: "" }); // Empty row
  summarySheet.addRow({ metric: "Spending by Category", value: "" });

  Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .forEach(([category, amount]) => {
      summarySheet.addRow({ metric: `  ${category}`, value: amount });
    });

  // Format currency in summary
  summarySheet.getColumn("value").numFmt = "$#,##0.00";

  // Add filter info if provided
  if (Object.keys(filters).length > 0) {
    summarySheet.addRow({ metric: "", value: "" }); // Empty row
    summarySheet.addRow({ metric: "Applied Filters", value: "" });
    
    if (filters.startDate) {
      summarySheet.addRow({ 
        metric: "  Start Date", 
        value: new Date(filters.startDate).toISOString().split("T")[0] 
      });
    }
    if (filters.endDate) {
      summarySheet.addRow({ 
        metric: "  End Date", 
        value: new Date(filters.endDate).toISOString().split("T")[0] 
      });
    }
    if (filters.category) {
      summarySheet.addRow({ metric: "  Category", value: filters.category });
    }
  }

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
}

/**
 * Generate PDF report with receipt data
 * @param {Array} receipts - Array of receipt documents
 * @param {Object} user - User object
 * @param {Object} filters - Applied filters (for report header)
 * @returns {PDFDocument} PDF document stream
 */
function generatePDFExport(receipts, user, filters = {}) {
  const doc = new PDFDocument({ 
    margin: 50,
    size: "A4" 
  });

  // Header
  doc
    .fontSize(20)
    .font("Helvetica-Bold")
    .text("Receipt Export Report", { align: "center" })
    .moveDown(0.5);

  doc
    .fontSize(10)
    .font("Helvetica")
    .text(`Generated for: ${user.name}`, { align: "center" })
    .text(`Generated on: ${new Date().toLocaleString()}`, { align: "center" })
    .moveDown(1);

  // Add filter information if provided
  if (Object.keys(filters).length > 0) {
    doc.fontSize(11).font("Helvetica-Bold").text("Applied Filters:", { underline: true });
    doc.fontSize(10).font("Helvetica");
    
    if (filters.startDate) {
      doc.text(`Start Date: ${new Date(filters.startDate).toLocaleDateString()}`);
    }
    if (filters.endDate) {
      doc.text(`End Date: ${new Date(filters.endDate).toLocaleDateString()}`);
    }
    if (filters.category) {
      doc.text(`Category: ${filters.category}`);
    }
    doc.moveDown(1);
  }

  // Summary Section
  const totalSpent = receipts.reduce((sum, r) => sum + r.total, 0);
  const totalReceipts = receipts.length;
  const avgReceipt = totalReceipts > 0 ? totalSpent / totalReceipts : 0;

  doc
    .fontSize(14)
    .font("Helvetica-Bold")
    .text("Summary", { underline: true })
    .moveDown(0.3);

  doc.fontSize(10).font("Helvetica");
  doc.text(`Total Receipts: ${totalReceipts}`);
  doc.text(`Total Spent: $${totalSpent.toFixed(2)}`);
  doc.text(`Average Receipt: $${avgReceipt.toFixed(2)}`);
  doc.moveDown(1.5);

  // Category Breakdown
  const categoryTotals = {};
  receipts.forEach((r) => {
    categoryTotals[r.category] = (categoryTotals[r.category] || 0) + r.total;
  });

  doc
    .fontSize(14)
    .font("Helvetica-Bold")
    .text("Spending by Category", { underline: true })
    .moveDown(0.3);

  doc.fontSize(10).font("Helvetica");
  Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .forEach(([category, amount]) => {
      const percentage = ((amount / totalSpent) * 100).toFixed(1);
      doc.text(`${category}: $${amount.toFixed(2)} (${percentage}%)`);
    });

  doc.moveDown(1.5);

  // Receipts Table
  doc
    .fontSize(14)
    .font("Helvetica-Bold")
    .text("Receipt Details", { underline: true })
    .moveDown(0.5);

  // Table header
  const tableTop = doc.y;
  const dateX = 50;
  const merchantX = 120;
  const categoryX = 250;
  const amountX = 370;
  const paymentX = 450;

  doc
    .fontSize(9)
    .font("Helvetica-Bold")
    .text("Date", dateX, tableTop)
    .text("Merchant", merchantX, tableTop)
    .text("Category", categoryX, tableTop)
    .text("Amount", amountX, tableTop)
    .text("Payment", paymentX, tableTop);

  doc
    .moveTo(50, tableTop + 15)
    .lineTo(550, tableTop + 15)
    .stroke();

  // Table rows
  let y = tableTop + 25;
  doc.fontSize(8).font("Helvetica");

  receipts.forEach((receipt, index) => {
    // Check if we need a new page
    if (y > 700) {
      doc.addPage();
      y = 50;
    }

    const date = new Date(receipt.date).toLocaleDateString();
    const merchant = receipt.merchant.name.substring(0, 20); // Truncate if too long
    const category = receipt.category.substring(0, 15);
    const amount = `$${receipt.total.toFixed(2)}`;
    const payment = (receipt.paymentMethod || "N/A").substring(0, 12);

    doc.text(date, dateX, y);
    doc.text(merchant, merchantX, y);
    doc.text(category, categoryX, y);
    doc.text(amount, amountX, y);
    doc.text(payment, paymentX, y);

    y += 20;

    // Add separator line every 5 rows
    if ((index + 1) % 5 === 0) {
      doc
        .moveTo(50, y - 5)
        .lineTo(550, y - 5)
        .stroke("#CCCCCC");
    }
  });

  return doc;
}

module.exports = {
  generateExcelExport,
  generatePDFExport,
};
