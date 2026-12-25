const express = require('express');
const router = express.Router();
const { upload } = require('../utils/cloudinary');
const { protect } = require('../Middleware/authMiddleware');
const { createReport } = require('../Controllers/reportController');

// submit report (logged-in buyer or seller)
router.post('/', protect, upload.single('evidenceImage'), createReport);

module.exports = router;