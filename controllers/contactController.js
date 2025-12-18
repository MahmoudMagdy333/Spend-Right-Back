const ContactMessage = require("../models/contactModel");
const { notifyAdminNewContact } = require("../utils/notificationService");

// Submit a contact message
exports.submitContactMessage = async (req, res) => {
  try {
    const { firstName, lastName, email, message } = req.body;

    // Validation
    if (!firstName || !lastName || !email || !message) {
      return res.status(400).json({
        status: "error",
        message: "All fields are required",
      });
    }

    // Create contact message
    const contactMessage = await ContactMessage.create({
      firstName,
      lastName,
      email,
      message,
      userId: req.user?.id || null, // Set userId if user is logged in
    });

    // Notify admin about new contact message (non-blocking)
    notifyAdminNewContact(contactMessage).catch((err) =>
      console.error("Failed to notify admin:", err)
    );

    res.status(201).json({
      status: "success",
      message: "Your message has been sent successfully. We'll get back to you soon!",
      data: {
        id: contactMessage._id,
      },
    });
  } catch (error) {
    console.error("Submit contact message error:", error);
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to send message. Please try again.",
    });
  }
};

// Get all contact messages (Admin only)
exports.getAllContactMessages = async (req, res) => {
  try {
    const { status, limit = 50, page = 1 } = req.query;

    // Build query
    const query = {};
    if (status) {
      query.status = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const messages = await ContactMessage.find(query)
      .populate("userId", "name email subscription")
      .populate("repliedBy", "name email")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    const total = await ContactMessage.countDocuments(query);

    res.status(200).json({
      status: "success",
      data: {
        messages,
        pagination: {
          total,
          page: parseInt(page),
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get contact messages error:", error);
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to fetch messages",
    });
  }
};

// Get single contact message (Admin only)
exports.getContactMessage = async (req, res) => {
  try {
    const message = await ContactMessage.findById(req.params.id)
      .populate("userId", "name email")
      .populate("repliedBy", "name email");

    if (!message) {
      return res.status(404).json({
        status: "error",
        message: "Message not found",
      });
    }

    res.status(200).json({
      status: "success",
      data: { message },
    });
  } catch (error) {
    console.error("Get contact message error:", error);
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to fetch message",
    });
  }
};

// Update message status (Admin only)
exports.updateMessageStatus = async (req, res) => {
  try {
    const { status, adminNotes } = req.body;

    const message = await ContactMessage.findById(req.params.id);

    if (!message) {
      return res.status(404).json({
        status: "error",
        message: "Message not found",
      });
    }

    if (status) {
      message.status = status;
      if (status === "replied") {
        message.repliedAt = new Date();
        message.repliedBy = req.user.id;
      }
    }

    if (adminNotes !== undefined) {
      message.adminNotes = adminNotes;
    }

    await message.save();

    res.status(200).json({
      status: "success",
      data: { message },
    });
  } catch (error) {
    console.error("Update message status error:", error);
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to update message",
    });
  }
};

// Delete contact message (Admin only)
exports.deleteContactMessage = async (req, res) => {
  try {
    const message = await ContactMessage.findByIdAndDelete(req.params.id);

    if (!message) {
      return res.status(404).json({
        status: "error",
        message: "Message not found",
      });
    }

    res.status(200).json({
      status: "success",
      message: "Message deleted successfully",
    });
  } catch (error) {
    console.error("Delete contact message error:", error);
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to delete message",
    });
  }
};

// Get contact message statistics (Admin only)
exports.getContactStats = async (req, res) => {
  try {
    const [total, unread, read, replied] = await Promise.all([
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({ status: "unread" }),
      ContactMessage.countDocuments({ status: "read" }),
      ContactMessage.countDocuments({ status: "replied" }),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        total,
        unread,
        read,
        replied,
      },
    });
  } catch (error) {
    console.error("Get contact stats error:", error);
    res.status(500).json({
      status: "error",
      message: error.message || "Failed to fetch statistics",
    });
  }
};
