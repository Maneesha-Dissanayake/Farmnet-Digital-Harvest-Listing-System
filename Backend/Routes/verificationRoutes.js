const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const VerificationRequest = require('../Model/VerificationRequest');
const User = require('../Model/userModel');

// Inline JWT guard so it works regardless of Middleware export names
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded._id || decoded.userId;
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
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
    if (req.user.isVerified) {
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

// GET /api/verification-requests — Admin lists all requests
router.get('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const requests = await VerificationRequest.find()
      .populate('sellerId', 'fullName username email farmAddress isVerified')
      .sort({ createdAt: -1 });
    res.json({ requests });
  } catch (err) {
    console.error('Error listing verification requests:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /api/verification-requests/:id/approve — Admin approves
router.patch('/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  try {
    const request = await VerificationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Verification request not found' });
    }

    request.status = 'approved';
    request.adminNote = req.body?.adminNote || '';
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

// PATCH /api/verification-requests/:id/reject — Admin rejects
router.patch('/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  try {
    const request = await VerificationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Verification request not found' });
    }

    request.status = 'rejected';
    request.adminNote = req.body?.adminNote || '';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    await request.save();

    res.json({ message: 'Seller verification rejected.', request });
  } catch (err) {
    console.error('Error rejecting verification request:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;