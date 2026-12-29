const Report = require('../Model/Report');
const mongoose = require('mongoose');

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
//fetch single report by ID detail for admin review
const getReportById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid report ID.',
      });
    }

    const report = await Report.findById(id).populate(
      'reporter',
      'fullName username email role'
    );

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found.',
      });
    }

    // Restrict access to admins or the user who submitted this report
    const currentUserId = String(req.user?.id || req.user?._id || '');
    const ownerId = String(report.reporter?._id || report.reporter || '');
    if (req.user?.role !== 'admin' && currentUserId !== ownerId) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this report.',
      });
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    console.error('Error fetching report details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load report details.',
      error: error.message,
    });
  }
};

module.exports = { createReport, getReportById };