// Express router for handling review endpoints
const express = require('express');
const router = express.Router();
const {
  createReview,
  getSellerReviews,
} = require('../Controllers/reviewController');

const { protect, authorizeRoles } = require('../Middleware/authMiddleware');

// GET route: /api/reviews/:sellerId
router.get('/:sellerId', getSellerReviews);

// POST route: /api/reviews
router.post('/', protect, authorizeRoles('buyer'), createReview);

module.exports = router;