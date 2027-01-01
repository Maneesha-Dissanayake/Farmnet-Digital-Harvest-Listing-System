const Advertiesetment = require('../Model/Advertiesetment');
const { deleteFromCloudinary } = require('../utils/cloudinary');
const Category = require('../Model/Category');
const mongoose = require('mongoose');
const AdView = require('../Model/AdView');
const AdChat = require('../Model/AdChat');

// 1. Create new Advertisement
const createAdvertisement = async (req, res) => {
  try {
    const sellerId = req.user?.id || req.user?._id;
    if (!sellerId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Please log in to post an advertisement.',
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least 1 image is required.',
      });
    }

    const imageUrls = req.files.map((file) => file.path); // Cloudinary URLs

    const {
      title,
      category,
      variety,
      quantity,
      unit,
      pricePerUnit,
      harvestDate,
      district,
      description,
      organicLevel,
      packaging,
      isOrganic,
      acceptsBids,
    } = req.body;

    const newAd = new Advertiesetment({
      seller_id: sellerId,
      title,
      category,
      variety: typeof variety === 'string' ? variety.trim() : '',
      quantity,
      unit: unit || 'kg',
      pricePerUnit,
      harvestDate,
      district,
      description,
      organicLevel,
      packaging,
      isOrganic: isOrganic === 'true' || isOrganic === true,
      acceptsBids: acceptsBids === 'true' || acceptsBids === true,
      images: imageUrls,
      status: 'pending', // Pending for admin approval
    });

    const savedAd = await newAd.save();
    return res.status(201).json({
      success: true,
      message: 'Advertisement submitted for admin approval!',
      ad: savedAd,
    });
  } catch (error) {
    console.error('Advertisement Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Upload failed',
      error: error.message,
    });
  }
};

// 2. Get all Advertisements (For Public Marketplace)
const getAllAdvertisements = async (req, res) => {
  try {
    const listings = await Advertiesetment.find({
      status: { $in: ['approved', 'Approved', 'active', 'Active'] },
      hiddenByBlock: { $ne: true },
    }).sort({ createdAt: -1 });

    return res.status(200).json({ success: true, listings });
  } catch (error) {
    console.error('Error fetching advertisements:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch advertisements',
      error: error.message,
    });
  }
};

// 3. Get listings for the authenticated seller
const getMyAdvertisements = async (req, res) => {
  try {
    const sellerId = req.user?.id || req.user?._id;
    if (!sellerId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Session missing',
      });
    }

    const myListings = await Advertiesetment.find({ seller_id: sellerId }).sort({
      createdAt: -1,
    });
    return res.status(200).json({ success: true, myListings });
  } catch (error) {
    console.error('Error fetching seller listings:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch your listings',
      error: error.message,
    });
  }
};

// 4. Get a single advertisement by ID
const getAdvertisementById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid advertisement ID',
      });
    }

    const advertisement = await Advertiesetment.findById(id).populate(
      'seller_id',
      'fullName phone avatar experience title rating district isActive'
    );

    const isAdmin = (req.user?.role || '').toLowerCase() === 'admin';
    if (
      !advertisement ||
      (!isAdmin &&
        (advertisement.hiddenByBlock === true ||
          advertisement.seller_id?.isActive === false))
    ) {
      return res.status(404).json({
        success: false,
        message: 'Harvest advertisement not found',
      });
    }

    return res.status(200).json({
      success: true,
      advertisement,
    });
  } catch (error) {
    console.error('Error fetching advertisement by ID:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving harvest advertisement',
      error: error.message,
    });
  }
};

// 5. Edit Advertisement
const updateAdvertisement = async (req, res) => {
  try {
    const { id } = req.params;
    const existingAd = await Advertiesetment.findById(id);

    if (!existingAd) {
      return res.status(404).json({ success: false, message: 'Advertisement not found' });
    }

    if (existingAd.hiddenByBlock === true) {
      return res.status(403).json({
        success: false,
        message: 'Cannot edit an advertisement hidden due to an account block.',
      });
    }

    // Ownership guard (runs when auth middleware attaches req.user)
    const userId = req.user?.id || req.user?._id;
    if (
      userId &&
      existingAd.seller_id &&
      String(existingAd.seller_id) !== String(userId) &&
      req.user?.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only edit your own advertisements.',
      });
    }

    // 1. Safely gather kept images sent from the frontend
    let keptImages = [];
    if (req.body.existingImages) {
      keptImages = Array.isArray(req.body.existingImages)
        ? req.body.existingImages
        : [req.body.existingImages];
    }

    // 2. Identify removed images and delete them from Cloudinary
    const previousImages = Array.isArray(existingAd.images) ? existingAd.images : [];
    const imagesToDelete = previousImages.filter((img) => !keptImages.includes(img));

    console.log('Images to remove from Cloudinary:', imagesToDelete);
    await Promise.all(imagesToDelete.map((imgUrl) => deleteFromCloudinary(imgUrl)));

    // 3. Collect new image paths uploaded through Multer Cloudinary
    const newImageUrls =
      req.files && req.files.length > 0 ? req.files.map((file) => file.path) : [];
    const finalImages = [...keptImages, ...newImageUrls];

    if (finalImages.length === 0) {
      return res.status(400).json({ success: false, message: 'At least 1 image is required.' });
    }

    const {
      title,
      category,
      variety,
      quantity,
      unit,
      pricePerUnit,
      harvestDate,
      district,
      description,
      organicLevel,
      packaging,
      isOrganic,
      acceptsBids,
    } = req.body;

    // 4. Update document explicitly and route back to admin for re-approval
    const updatedAd = await Advertiesetment.findByIdAndUpdate(
      id,
      {
        title,
        category,
        variety: typeof variety === 'string' ? variety.trim() : '',
        quantity,
        unit: unit || 'kg',
        pricePerUnit,
        harvestDate,
        district,
        description,
        organicLevel,
        packaging,
        isOrganic: isOrganic === 'true' || isOrganic === true,
        acceptsBids: acceptsBids === 'true' || acceptsBids === true,
        images: finalImages,
        status: 'pending', // Re-routes to Admin Review queue
        moderationReason: '', // Clear previous hide/reject reason on resubmission
      },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Advertisement updated and submitted for admin review!',
      ad: updatedAd,
    });
  } catch (error) {
    console.error('Error updating advertisement:', error);
    return res.status(500).json({ success: false, message: 'Update failed', error: error.message });
  }
};

// 6. Delete entire advertisement
const deleteAdvertisement = async (req, res) => {
  try {
    const { id } = req.params;
    const ad = await Advertiesetment.findById(id);

    if (!ad) {
      return res.status(404).json({ success: false, message: 'Advertisement not found' });
    }

    // Ownership guard (runs when auth middleware attaches req.user)
    const userId = req.user?.id || req.user?._id;
    if (
      userId &&
      ad.seller_id &&
      String(ad.seller_id) !== String(userId) &&
      req.user?.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only delete your own advertisements.',
      });
    }

    if (Array.isArray(ad.images) && ad.images.length > 0) {
      await Promise.all(ad.images.map((imgUrl) => deleteFromCloudinary(imgUrl)));
    }

    await Advertiesetment.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: 'Advertisement and Cloudinary images deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting advertisement:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 7. Get active categories & varieties (for Seller Ad Form & Marketplace filters)
const getPublicCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: { $ne: false } })
      .select('_id name description varieties')
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch categories',
      error: error.message,
    });
  }
};

// Record a buyer view
const recordAdView = async (req, res) => {
  try {
    const role = req.user?.role?.toLowerCase();
    const buyerId = req.user?.id || req.user?._id;

    if (role !== 'buyer' || !buyerId) {
      return res.status(200).json({ success: true, counted: false });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid advertisement ID' });
    }

    const ad = await Advertiesetment.findById(id).select('seller_id hiddenByBlock');
    if (!ad?.seller_id || ad.hiddenByBlock === true) {
      return res.status(404).json({ success: false, message: 'Advertisement not found' });
    }

    const today = new Date().toISOString().split('T')[0];

    await AdView.updateOne(
      { ad_id: ad._id, buyer_id: buyerId, viewDate: today },
      { $setOnInsert: { seller_id: ad.seller_id } },
      { upsert: true }
    );

    return res.status(200).json({ success: true, counted: true });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(200).json({ success: true, counted: false });
    }
    return res.status(500).json({ success: false, message: 'Failed to record view' });
  }
};

// Record a buyer chat click
const recordAdChat = async (req, res) => {
  try {
    const role = req.user?.role?.toLowerCase();
    const buyerId = req.user?.id || req.user?._id;

    if (role !== 'buyer' || !buyerId) {
      return res.status(200).json({ success: true, counted: false });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid advertisement ID' });
    }

    const ad = await Advertiesetment.findById(id).select('seller_id hiddenByBlock');
    if (!ad?.seller_id || ad.hiddenByBlock === true) {
      return res.status(404).json({ success: false, message: 'Advertisement not found' });
    }

    const today = new Date().toISOString().split('T')[0];

    await AdChat.updateOne(
      { ad_id: ad._id, buyer_id: buyerId, chatDate: today },
      { $setOnInsert: { seller_id: ad.seller_id } },
      { upsert: true }
    );

    return res.status(200).json({ success: true, counted: true });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(200).json({ success: true, counted: false });
    }
    return res.status(500).json({ success: false, message: 'Failed to record chat' });
  }
};

// Return aggregated views and chats for the logged-in seller
const getSellerAnalytics = async (req, res) => {
  try {
    const role = req.user?.role?.toLowerCase();
    const sellerId = req.user?.id || req.user?._id;

    if (role !== 'seller' || !sellerId) {
      return res.status(403).json({ success: false, message: 'Access restricted to sellers' });
    }

    const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
    const range = req.query.range === '30d' ? '30d' : '7d';
    const totalDays = range === '30d' ? 28 : 7;

    const dates = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split('T')[0]);
    }
    const startDate = dates[0];

    // Fetch only active/approved listings for this seller (excluding block-hidden ads)
    const activeStatuses = ['approved', 'Approved', 'active', 'Active'];
    const sellerAds = await Advertiesetment.find({
      seller_id: sellerObjectId,
      status: { $in: activeStatuses },
      hiddenByBlock: { $ne: true },
    })
      .select('_id title')
      .sort({ createdAt: -1 });

    const activeAdIds = sellerAds.map((ad) => ad._id);

    const [
      totalViews,
      totalChats,
      dailyViewsAgg,
      dailyChatsAgg,
      viewsPerAdAgg,
      chatsPerAdAgg,
    ] = await Promise.all([
      AdView.countDocuments({
        seller_id: sellerObjectId,
        ad_id: { $in: activeAdIds },
        'hiddenByUsers.0': { $exists: false },
      }),
      AdChat.countDocuments({
        seller_id: sellerObjectId,
        ad_id: { $in: activeAdIds },
        'hiddenByUsers.0': { $exists: false },
      }),
      AdView.aggregate([
        {
          $match: {
            seller_id: sellerObjectId,
            ad_id: { $in: activeAdIds },
            viewDate: { $gte: startDate },
            'hiddenByUsers.0': { $exists: false },
          },
        },
        { $group: { _id: '$viewDate', count: { $sum: 1 } } },
      ]),
      AdChat.aggregate([
        {
          $match: {
            seller_id: sellerObjectId,
            ad_id: { $in: activeAdIds },
            chatDate: { $gte: startDate },
            'hiddenByUsers.0': { $exists: false },
          },
        },
        { $group: { _id: '$chatDate', count: { $sum: 1 } } },
      ]),
      AdView.aggregate([
        {
          $match: {
            seller_id: sellerObjectId,
            ad_id: { $in: activeAdIds },
            'hiddenByUsers.0': { $exists: false },
          },
        },
        { $group: { _id: '$ad_id', count: { $sum: 1 } } },
      ]),
      AdChat.aggregate([
        {
          $match: {
            seller_id: sellerObjectId,
            ad_id: { $in: activeAdIds },
            'hiddenByUsers.0': { $exists: false },
          },
        },
        { $group: { _id: '$ad_id', count: { $sum: 1 } } },
      ]),
    ]);

    const dailyViewsMap = new Map(dailyViewsAgg.map((item) => [item._id, item.count]));
    const dailyChatsMap = new Map(dailyChatsAgg.map((item) => [item._id, item.count]));

    let dailyTrend = [];
    if (range === '7d') {
      dailyTrend = dates.map((date) => ({
        label: new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        views: dailyViewsMap.get(date) || 0,
        chats: dailyChatsMap.get(date) || 0,
      }));
    } else {
      for (let w = 0; w < 4; w++) {
        const weekDates = dates.slice(w * 7, (w + 1) * 7);
        const views = weekDates.reduce((sum, date) => sum + (dailyViewsMap.get(date) || 0), 0);
        const chats = weekDates.reduce((sum, date) => sum + (dailyChatsMap.get(date) || 0), 0);
        dailyTrend.push({ label: `Week ${w + 1}`, views, chats });
      }
    }

    const viewsByAd = new Map(viewsPerAdAgg.map((item) => [item._id.toString(), item.count]));
    const chatsByAd = new Map(chatsPerAdAgg.map((item) => [item._id.toString(), item.count]));

    const adPerformance = sellerAds.map((ad) => ({
      adId: ad._id.toString(),
      title: ad.title,
      views: viewsByAd.get(ad._id.toString()) || 0,
      chats: chatsByAd.get(ad._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      analytics: {
        totalViews,
        totalChats,
        dailyTrend,
        adPerformance,
      },
    });
  } catch (error) {
    console.error('Error loading seller analytics:', error);
    return res.status(500).json({ success: false, message: 'Failed to load analytics' });
  }
};

module.exports = {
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
};