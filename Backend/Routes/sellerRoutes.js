const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const User = require('../Model/userModel');
const Review = require('../Model/Review');

// GET /api/sellers/:id — Public seller profile + reviews
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid seller ID' });
    }

    const seller = await User.findById(id).select('-password');
    if (
      !seller ||
      seller.isActive === false ||
      (seller.role || '').toLowerCase() !== 'seller'
    ) {
      return res.status(404).json({ message: 'Seller not found' });
    }

    // Fetch only visible reviews for this seller (excludes blocked buyers)
    const rawReviews = await Review.find({
      sellerId: id,
      'hiddenByUsers.0': { $exists: false },
    })
      .sort({ createdAt: -1 })
      .populate('userId', 'username fullName name isActive');

    // Defense-in-depth: also skip any buyer marked inactive prior to cascade tracking
    const visibleReviews = rawReviews.filter((r) => r.userId?.isActive !== false);

    const reviewCount = visibleReviews.length;
    const avgRating =
      reviewCount > 0
        ? Number(
            (
              visibleReviews.reduce(
                (sum, r) => sum + (Number(r.rating) || 0),
                0
              ) / reviewCount
            ).toFixed(1)
          )
        : 0;

    const reviews = visibleReviews.map((r) => {
      const ratingNum = Number(r.rating) || 5;
      const clampedRating = Math.min(5, Math.max(1, ratingNum));
      return {
        name:
          r.userId?.fullName ||
          r.userId?.username ||
          r.userId?.name ||
          'Verified Buyer',
        badge: r.badge || 'Verified Purchase',
        time: r.createdAt
          ? new Date(r.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : 'Recently',
        rating: '★'.repeat(clampedRating) + '☆'.repeat(5 - clampedRating),
        comment: r.comment || '',
      };
    });

    const joinedDate = seller.createdAt
      ? new Date(seller.createdAt).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        })
      : 'Recently Joined';

    res.json({
      _id: seller._id,
      name: seller.fullName || seller.name || seller.username || 'FarmNet Seller',
      badge: seller.isVerified === true ? 'VERIFIED SELLER' : 'SELLER',
      rating: avgRating,
      reviewCount,
      joinedDate,
      location:
        seller.farmAddress || seller.location || seller.district || 'Sri Lanka',
      avatar: seller.profileImage || seller.avatar || '',
      isVerified: seller.isVerified === true,
      certified: seller.certified ?? false,
      about: seller.about || seller.bio || 'No bio added yet.',
      reviews,
    });
  } catch (err) {
    console.error('Error fetching public seller profile:', err);
    res.status(500).json({ message: 'Server error loading seller profile' });
  }
});

module.exports = router;