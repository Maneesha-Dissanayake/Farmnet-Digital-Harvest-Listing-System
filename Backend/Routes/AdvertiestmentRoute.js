const express = require('express');
const router  = express.Router();
const {upload} = require('../utils/cloudinary');
const { protect } = require("../Middleware/authMiddleware");
const {
    createAdvertisement,
    getAllAdvertisements,
    getMyAdvertisements,
    getAdvertisementById,
    updateAdvertisement,
    deleteAdvertisement,
    getPublicCategories,
    recordAdView,
    recordAdChat,
    getSellerAnalytics,

} = require('../Controllers/AdvertiestmentCont');

router.post('/', protect, upload.array('images', 5), createAdvertisement);

router.get('/', getAllAdvertisements); //public accessible

router.get('/my-ads', protect, getMyAdvertisements);

router.get('/categories', getPublicCategories);

router.get('/analytics/seller', protect, getSellerAnalytics);

router.get('/:id', getAdvertisementById);

router.put('/:id', upload.array('images', 5), updateAdvertisement); // Update advertisement by ID

router.delete('/:id', deleteAdvertisement);

router.post('/:id/view', protect, recordAdView);

router.post('/:id/chat-click', protect, recordAdChat);

module.exports = router;

