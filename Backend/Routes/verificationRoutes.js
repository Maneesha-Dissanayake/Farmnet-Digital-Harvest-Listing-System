const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const router = express.Router();
const VerificationRequest = require('../Model/VerificationRequest');
const User = require('../Model/userModel');
const Review = require('../Model/Review');

const ALLOWED_REQUEST_STATUSES = ['pending', 'approved', 'rejected'];

const sanitizeNote = (value) =>
  typeof value === 'string' ? value.trim().slice(0, 500) : '';

// Inline JWT guard (keeps compatibility with id / _id / userId token payloads)
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded._id || decoded.userId;
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(401).json({ message: 'Invalid token payload' });
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Your account is inactive' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

// GET /api/verification-requests/me — Current seller's latest request
router.get('/me', requireAuth, async (req, res) => {
  try {
    const request = await VerificationRequest.findOne({ sellerId: req.user._id }).sort({
      createdAt: -1,
    });
    res.json({ request: request || null });
  } catch (err) {
    console.error('Error fetching own verification request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/verification-requests — Seller submits verification request
router.post('/', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'seller') {
      return res.status(403).json({ message: 'Only sellers can request verification' });
    }
    if (req.user.isVerified === true) {
      return res.status(400).json({ message: 'Seller is already verified' });
    }

    const existingPending = await VerificationRequest.findOne({
      sellerId: req.user._id,
      status: 'pending',
    });
    if (existingPending) {
      return res.status(409).json({ message: 'Verification request is already pending' });
    }

    const request = await VerificationRequest.create({
      sellerId: req.user._id,
      status: 'pending',
    });

    res.status(201).json({
      message: 'Verification request submitted for admin review.',
      request,
    });
  } catch (err) {
    console.error('Error creating verification request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/verification-requests — Admin lists requests (optional ?status=pending|approved|rejected|all)
router.get('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const rawStatus =
      typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const filter = {};

    if (rawStatus && rawStatus !== 'all') {
      if (!ALLOWED_REQUEST_STATUSES.includes(rawStatus)) {
        return res.status(400).json({ message: `Invalid status filter: ${rawStatus}` });
      }
      filter.status = rawStatus;
    }

    const requests = await VerificationRequest.find(filter)
      .populate(
        'sellerId',
        'fullName username email contactNumber farmAddress profileImage isActive isVerified createdAt'
      )
      .populate('reviewedBy', 'fullName username email')
      .sort({ createdAt: -1 });

    // Attach seller rating summary in a single query (no N+1)
    const sellerIds = [
      ...new Set(
        requests
          .map((r) => r.sellerId?._id)
          .filter(Boolean)
          .map((id) => String(id))
      ),
    ];

    const ratingMap = new Map();
    if (sellerIds.length > 0) {
      const reviews = await Review.find({ sellerId: { $in: sellerIds } })
        .select('sellerId rating')
        .lean();

      for (const review of reviews) {
        const key = String(review.sellerId);
        const entry = ratingMap.get(key) || { sum: 0, count: 0 };
        entry.sum += Number(review.rating) || 0;
        entry.count += 1;
        ratingMap.set(key, entry);
      }
    }

    const enrichedRequests = requests.map((reqDoc) => {
      const obj = reqDoc.toObject();
      const sellerKey = obj.sellerId?._id ? String(obj.sellerId._id) : null;
      const stats = sellerKey ? ratingMap.get(sellerKey) : null;
      const reviewCount = stats ? stats.count : 0;
      const rating =
        reviewCount > 0 ? Number((stats.sum / reviewCount).toFixed(1)) : 0;

      obj.sellerRating = { rating, reviewCount };
      return obj;
    });

    res.json({ requests: enrichedRequests });
  } catch (err) {
    console.error('Error listing verification requests:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /api/verification-requests/:id/approve — Admin approves pending request
router.patch('/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid verification request ID' });
    }

    const request = await VerificationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Verification request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({
        message: `Verification request has already been ${request.status}.`,
      });
    }

    const seller = await User.findById(request.sellerId).select('role isActive');
    if (!seller) {
      return res.status(404).json({ message: 'Seller account not found' });
    }
    if (seller.role !== 'seller') {
      return res.status(400).json({
        message: 'Only seller accounts can be verified.',
      });
    }
    if (seller.isActive === false) {
      return res.status(400).json({
        message: 'Cannot verify an inactive or blocked seller account.',
      });
    }

    request.status = 'approved';
    request.adminNote = sanitizeNote(req.body?.adminNote);
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    await request.save();

    await User.findByIdAndUpdate(request.sellerId, { isVerified: true });

    res.json({ message: 'Seller verification approved.', request });
  } catch (err) {
    console.error('Error approving verification request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /api/verification-requests/:id/reject — Admin rejects pending request
router.patch('/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid verification request ID' });
    }

    const request = await VerificationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Verification request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({
        message: `Verification request has already been ${request.status}.`,
      });
    }

    request.status = 'rejected';
    request.adminNote = sanitizeNote(req.body?.adminNote);
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    await request.save();

    res.json({ message: 'Seller verification rejected.', request });
  } catch (err) {
    console.error('Error rejecting verification request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /api/verification-requests/:id/revoke — Admin revokes an approved verification
router.patch('/:id/revoke', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid verification request ID' });
    }

    const request = await VerificationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Verification request not found' });
    }

    const seller = await User.findById(request.sellerId).select('isVerified');
    if (!seller) {
      return res.status(404).json({ message: 'Seller account not found' });
    }
    if (request.status !== 'approved' && seller.isVerified !== true) {
      return res.status(400).json({ message: 'Seller is not currently verified.' });
    }

    // Keeps status within VerificationRequest enum ['pending', 'approved', 'rejected']
    request.status = 'rejected';
    request.adminNote =
      sanitizeNote(req.body?.adminNote) || 'Verification revoked by admin.';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    await request.save();

    await User.findByIdAndUpdate(request.sellerId, { isVerified: false });

    res.json({ message: 'Seller verification revoked.', request });
  } catch (err) {
    console.error('Error revoking seller verification:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;