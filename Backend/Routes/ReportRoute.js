const express = require('express');
const router = express.Router();
const { upload } = require('../utils/cloudinary');
const { protect } = require('../Middleware/authMiddleware');
const {
  createReport,
  getReportById,
} = require('../Controllers/ReportController');

// Submit a new buyer or seller report with optional evidence image
router.post('/', protect, upload.single('evidenceImage'), createReport);

// Fetch a single report by ID for detail view
router.get('/:id', protect, getReportById);

module.exports = router;