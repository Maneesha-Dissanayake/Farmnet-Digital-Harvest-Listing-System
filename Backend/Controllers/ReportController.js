const Report = require('../Model/Report');

// save buyer or seller report message for admin review
const createReport = async (req, res) => {
  try {
    const reporterId = req.user?.id || req.user?._id;
    if (!reporterId) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    const { reporterRole, reason, message } = req.body;

    if (!reporterRole || !reason || !message) {
      return res.status(400).json({
        success: false,
        message: 'Role, reason, and message are required.',
      });
    }

    if (!['buyer', 'seller'].includes(reporterRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reporter role.',
      });
    }

    const cleanReason = reason.trim();
    const cleanMessage = message.trim();

    const newReport = new Report({
      reporter: reporterId,
      reportedItem: null,
      itemType: 'Chat',
      reporterRole,
      reason: `${cleanReason} — ${cleanMessage}`,
      message: cleanMessage,
      evidenceImage: req.file ? req.file.path : null,
      status: 'Pending',
      adminAction: 'None',
    });

    await newReport.save();

    return res.status(201).json({
      success: true,
      message: 'Report submitted successfully.',
      report: newReport,
    });
  } catch (error) {
    console.error('Error creating report:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit report.',
      error: error.message,
    });
  }
};

module.exports = { createReport };