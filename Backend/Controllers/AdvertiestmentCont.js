const Advertiesetment = require('../Model/Advertiesetment');
const { deleteFromCloudinary } = require('../utils/cloudinary');
const Category = require('../Model/Category');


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

    const advertisement = await Advertiesetment.findById(id).populate(
      'seller_id',
      'fullName phone avatar experience title rating district'
    );

    if (!advertisement) {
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

module.exports = {
  createAdvertisement,
  getAllAdvertisements,
  getMyAdvertisements,
  getAdvertisementById,
  updateAdvertisement,
  deleteAdvertisement,
  getPublicCategories,
};