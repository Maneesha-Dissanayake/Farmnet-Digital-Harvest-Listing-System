const express = require('express');
const router = express.Router();
const adminAuth = require('../Middleware/adminAuth');
const { protect, authorizeRoles } = require('../Middleware/authMiddleware');
const User = require('../Model/userModel');
const {
  getDashboardStats,
  getAllUsers,
  getUserById,
  updateUserStatus,
  getAllAds,
  getPendingAds,
  moderateAd,
  deleteAd,
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory,
  getAllReports,
  handleReportAction,
  updateAdminPassword,
  getPlatformSummaryReport,
  getAnalytics,
  getAdminSettings,
  updateAdminSettings,
} = require('../Controllers/adminController');

// Protect all admin routes globally with the admin authorization middleware
router.use(adminAuth);

// Dashboard Statistics Route
router.get('/stats', getDashboardStats);

// User Management Routes
router.get('/users', getAllUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id/:action', updateUserStatus);

// Kept for backward compatibility if any frontend page calls /api/admin/user-status/:id
// @route   PUT /api/admin/user-status/:id
// @desc    Activate/Deactivate user account (Admin Only)
// @access  Private/Admin
router.put('/user-status/:id', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { isActive } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Advertisement Moderation Routes
router.get('/ads', getAllAds);
router.get('/ads/pending', getPendingAds);
router.put('/ads/:id/:action', moderateAd);
router.delete('/ads/:id', deleteAd);

// Category Management Routes (Admin only - used by CategorySetup.jsx)
router.get('/categories', getCategories);
router.post('/categories', addCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);

// Reports Routes (static /summary placed above parameterized /:id route)
router.get('/reports', getAllReports);
router.get('/reports/summary', getPlatformSummaryReport);
router.put('/reports/:id/action', handleReportAction);

// Admin Settings Routes (Profile & Password)
router.get('/settings', getAdminSettings);
router.put('/settings', updateAdminSettings);
router.put('/settings/password', updateAdminPassword);

// Analytics Route
router.get('/analytics', getAnalytics);

module.exports = router;