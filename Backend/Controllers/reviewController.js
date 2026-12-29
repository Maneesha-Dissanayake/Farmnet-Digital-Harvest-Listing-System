const Review = require('../Model/Review');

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

if (String(sellerId) === String(finalUserId)) {
  return res
    .status(400)
    .json({ message: 'You cannot review your own profile.' });
}

    if (!sellerId || rating === undefined || !comment) {
      return res
        .status(400)
        .json({ message: 'Please provide sellerId, rating, and comment.' });
    }

    const numericRating = Number(rating);
    if (Number.isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
      return res
        .status(400)
        .json({ message: 'Rating must be a number between 1 and 5.' });
    }

    if (!finalUserId) {
      return res
        .status(401)
        .json({ message: 'Authentication required. Please log in as a buyer.' });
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

    if (!sellerId) {
      return res.status(400).json({ message: 'Seller ID is required.' });
    }

    const reviews = await Review.find({ sellerId })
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