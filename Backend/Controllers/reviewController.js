const mongoose = require('mongoose');
const Review = require('../Model/Review');
const User = require('../Model/userModel');

// Create a new seller review
// POST /api/reviews
const createReview = async (req, res) => {
  try {
    const { sellerId, rating, comment, badge } = req.body;
    const finalUserId = req.user?._id || req.user?.id;

    if (!finalUserId) {
      return res
        .status(401)
        .json({ message: 'Authentication required. Please log in as a buyer.' });
    }

    if (
      !sellerId ||
      rating === undefined ||
      typeof comment !== 'string' ||
      !comment.trim()
    ) {
      return res
        .status(400)
        .json({ message: 'Please provide sellerId, rating, and comment.' });
    }

    if (!mongoose.Types.ObjectId.isValid(sellerId)) {
      return res.status(400).json({ message: 'Invalid seller ID.' });
    }

    if (String(sellerId) === String(finalUserId)) {
      return res
        .status(400)
        .json({ message: 'You cannot review your own profile.' });
    }

    const seller = await User.findById(sellerId).select('isActive role').lean();
    if (
      !seller ||
      seller.isActive === false ||
      (seller.role || '').toLowerCase() !== 'seller'
    ) {
      return res
        .status(404)
        .json({ message: 'Seller account is unavailable.' });
    }

    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res
        .status(400)
        .json({ message: 'Rating must be a number between 1 and 5.' });
    }

    const newReview = new Review({
      sellerId,
      userId: finalUserId,
      rating: numericRating,
      comment: comment.trim(),
      badge: badge || 'Verified Purchase',
    });

    const savedReview = await newReview.save();
    await savedReview.populate('userId', 'username fullName');

    return res.status(201).json({
      message: 'Review added successfully!',
      review: savedReview,
    });
  } catch (err) {
    console.error('Error saving review:', err.message);
    return res.status(500).json({ message: `Server error: ${err.message}` });
  }
};

// Get all reviews for a specific seller
// GET /api/reviews/:sellerId
const getSellerReviews = async (req, res) => {
  try {
    const { sellerId } = req.params;

    if (!sellerId || !mongoose.Types.ObjectId.isValid(sellerId)) {
      return res.status(400).json({ message: 'Valid Seller ID is required.' });
    }

    const seller = await User.findById(sellerId).select('isActive').lean();
    if (!seller || seller.isActive === false) {
      return res.status(200).json({
        reviews: [],
        reviewCount: 0,
        averageRating: 0,
      });
    }

    const reviews = await Review.find({
      sellerId,
      'hiddenByUsers.0': { $exists: false },
    })
      .populate('userId', 'username fullName')
      .sort({ createdAt: -1 });

    const reviewCount = reviews.length;
    const averageRating =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
              reviewCount
            ).toFixed(1)
          )
        : 0;

    return res.status(200).json({
      reviews,
      reviewCount,
      averageRating,
    });
  } catch (err) {
    console.error('Error fetching seller reviews:', err.message);
    return res.status(500).json({ message: `Server error: ${err.message}` });
  }
};

module.exports = {
  createReview,
  getSellerReviews,
};