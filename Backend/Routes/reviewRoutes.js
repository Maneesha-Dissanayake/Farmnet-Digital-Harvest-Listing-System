// Express router for handling review endpoints
const express = require('express');
const router = express.Router();
const {
  createReview,
  getSellerReviews,
} = require('../Controllers/reviewController');

// Optional: If you use authentication middleware to check the token, import it here:
// const { protect } = require('../Middleware/authMiddleware');

// GET route: /api/reviews/:sellerId
router.get('/:sellerId', getSellerReviews);

// POST route: /api/reviews
router.post('/', createReview);
// If using auth middleware: router.post('/', protect, createReview);

module.exports = router;