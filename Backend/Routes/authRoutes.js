const express = require('express');
const router = express.Router();
const { protect } = require('../Middleware/authMiddleware');
const {
  registerUser,
  loginUser,
  getMe,
  updateUserProfile,
  changePassword,
  forgotPassword,
  resetPassword
} = require('../Controllers/authController');


// Public routes (accessible by anonymous guests)
router.post('/register', registerUser);
router.post('/login', loginUser);

// Private route (requires token verification)
router.get('/me', protect, getMe);
router.put('/profile', protect, updateUserProfile);
router.put('/change-password', protect, changePassword);

// Forgot password and reset password routes
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:token', resetPassword);

module.exports = router;