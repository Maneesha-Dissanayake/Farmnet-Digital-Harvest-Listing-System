const express = require('express');
const router = express.Router();
const { protect } = require('../Middleware/authMiddleware');
const {
  registerUser,
  loginUser,
  getMe,
  updateUserProfile,
  changePassword,
} = require('../Controllers/authController');

// Public routes (accessible by anonymous guests)
router.post('/register', registerUser);
router.post('/login', loginUser);

// Private route (requires token verification)
router.get('/me', protect, getMe);
router.put('/profile', protect, updateUserProfile);
router.put('/change-password', protect, changePassword);

module.exports = router;