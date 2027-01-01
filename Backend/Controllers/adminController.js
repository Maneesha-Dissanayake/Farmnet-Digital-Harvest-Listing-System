const mongoose = require('mongoose');
const User = require('../Model/userModel');
const Advertisement = require('../Model/Advertiesetment');
const Category = require('../Model/Category');
const Report = require('../Model/Report');
const VerificationRequest = require('../Model/VerificationRequest');
const Review = require('../Model/Review');
const { sendAccountStatusEmail } = require('../utils/Mailer');
const { deleteFromCloudinary } = require('../utils/cloudinary');
const {
  cascadeHideUserActivity,
  cascadeRestoreUserActivity
} = require('../utils/userBlockCascade');

const APPROVED_STATUSES = ['approved', 'Approved', 'active', 'Active'];
const PENDING_STATUSES = ['pending', 'Pending', '', null];
const HIDDEN_STATUSES = ['hidden', 'Hidden'];
const REJECTED_STATUSES = ['rejected', 'Rejected'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeNote = (value) =>
  typeof value === 'string' ? value.trim().slice(0, 500) : '';

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getAdminId = (req) => req.user?._id || req.user?.id || null;

// Build a Map of sellerId -> newest VerificationRequest (expects newest-first array)
const buildLatestRequestMap = (requests) => {
  const map = new Map();
  for (const reqDoc of requests) {
    const key = reqDoc?.sellerId ? String(reqDoc.sellerId) : '';
    if (key && !map.has(key)) {
      map.set(key, reqDoc);
    }
  }
  return map;
};

// Derive unified seller verification status from User.isVerified + latest VerificationRequest
const resolveVerificationStatus = (isVerified, latestRequest) => {
  if (isVerified === true) return 'verified';
  const reqStatus = (latestRequest?.status || '').toLowerCase();
  if (reqStatus === 'pending') return 'pending';
  if (reqStatus === 'rejected') return 'rejected';
  return 'not_verified';
};

// 1. Get Dashboard Stats (Accurately counting valid roles & real seller verifications)
const getDashboardStats = async (req, res) => {
  try {
    const [
      sellers,
      allRequests,
      registeredBuyers,
      pendingAds,
      activeListings,
      hiddenAds,
      rejectedAds
    ] = await Promise.all([
      User.find({ role: { $regex: /^seller$/i } }).select('_id isVerified').lean(),
      VerificationRequest.find()
        .sort({ createdAt: -1 })
        .select('sellerId status createdAt')
        .lean(),
      User.countDocuments({ role: { $regex: /^buyer$/i } }),
      Advertisement.countDocuments({ status: { $in: PENDING_STATUSES } }),
      Advertisement.countDocuments({ status: { $in: APPROVED_STATUSES } }),
      Advertisement.countDocuments({
        status: { $in: HIDDEN_STATUSES },
        hiddenByBlock: { $ne: true }
      }),
      Advertisement.countDocuments({ status: { $in: REJECTED_STATUSES } })
    ]);

    const latestReqMap = buildLatestRequestMap(allRequests);

    let verifiedSellers = 0;
    let pendingVerifications = 0;
    let rejectedVerifications = 0;
    let notVerifiedSellers = 0;

    for (const seller of sellers) {
      const vStatus = resolveVerificationStatus(
        seller.isVerified === true,
        latestReqMap.get(String(seller._id))
      );
      if (vStatus === 'verified') verifiedSellers += 1;
      else if (vStatus === 'pending') pendingVerifications += 1;
      else if (vStatus === 'rejected') rejectedVerifications += 1;
      else notVerifiedSellers += 1;
    }

    const totalSellers = sellers.length;
    const totalUsers = totalSellers + registeredBuyers;

    res.status(200).json({
      totalUsers,
      totalSellers,
      totalBuyers: registeredBuyers,
      verifiedSellers,
      pendingVerifications,
      notVerifiedSellers,
      rejectedVerifications,
      registeredBuyers,
      activeListings,
      pendingAds,
      hiddenAds,
      rejectedAds
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching stats', error: error.message });
  }
};

// 2. Get All Users (supports optional ?role=, ?verificationStatus=, ?search=)
const getAllUsers = async (req, res) => {
  try {
    const { role, verificationStatus, search } = req.query;
    const normalizedRole = role ? role.trim().toLowerCase() : 'all';
    const filter = { role: { $not: /^admin$/i } };

    if (normalizedRole && normalizedRole !== 'all') {
      if (normalizedRole === 'admin') {
        return res.status(200).json([]);
      }
      filter.role = { $regex: new RegExp(`^${escapeRegex(normalizedRole)}$`, 'i') };
    }

    const vFilter = (verificationStatus || '').trim().toLowerCase();
    if (vFilter && vFilter !== 'all') {
      if (!['verified', 'pending', 'rejected', 'not_verified'].includes(vFilter)) {
        return res
          .status(400)
          .json({ message: `Invalid verification status filter: ${verificationStatus}` });
      }
      if (normalizedRole !== 'all' && normalizedRole !== 'seller') {
        return res.status(200).json([]);
      }
      filter.role = { $regex: /^seller$/i };
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    const sellerIds = users
      .filter((u) => (u.role || '').toLowerCase() === 'seller')
      .map((u) => u._id);

    const sellerRequests =
      sellerIds.length > 0
        ? await VerificationRequest.find({ sellerId: { $in: sellerIds } })
            .sort({ createdAt: -1 })
            .select('sellerId status createdAt')
            .lean()
        : [];

    const latestReqMap = buildLatestRequestMap(sellerRequests);

    let formattedUsers = users.map((u) => {
      const roleLower = (u.role || 'buyer').toLowerCase();
      const isSeller = roleLower === 'seller';
      const isActive = u.isActive !== false;
      const isVerified = isSeller && u.isVerified === true;
      const vStatus = isSeller
        ? resolveVerificationStatus(isVerified, latestReqMap.get(String(u._id)))
        : null;

      return {
        _id: u._id,
        name: u.fullName || u.username || 'Unknown User',
        email: u.email,
        role: roleLower.charAt(0).toUpperCase() + roleLower.slice(1),
        status: isActive ? 'Active' : 'Blocked',
        isActive,
        isVerified,
        verificationStatus: vStatus,
        createdAt: u.createdAt
      };
    });

    if (vFilter && vFilter !== 'all') {
      formattedUsers = formattedUsers.filter((u) => u.verificationStatus === vFilter);
    }

    if (search && search.trim() !== '') {
      const keyword = search.trim().toLowerCase();
      formattedUsers = formattedUsers.filter(
        (u) =>
          u.name.toLowerCase().includes(keyword) ||
          (u.email || '').toLowerCase().includes(keyword) ||
          u.role.toLowerCase().includes(keyword) ||
          u.status.toLowerCase().includes(keyword) ||
          (u.verificationStatus || '').toLowerCase().includes(keyword)
      );
    }

    res.status(200).json(formattedUsers);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching users', error: error.message });
  }
};

// 3. Get Single User Details (Admin View)
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const user = await User.findById(id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const userObj = user.toObject();
    const isSeller = (userObj.role || '').toLowerCase() === 'seller';
    userObj.isActive = userObj.isActive !== false;
    userObj.status = userObj.isActive ? 'Active' : 'Blocked';

    // Fetch user's advertisements (plus verification request & active rating summary for sellers)
    const [userAds, latestVerificationRequest, sellerReviews] = await Promise.all([
      Advertisement.find({ seller_id: id })
        .sort({ updatedAt: -1, createdAt: -1 })
        .select(
          'title category variety pricePerUnit price quantity unit district status moderationReason hiddenByBlock previousStatus images createdAt updatedAt'
        ),
      isSeller
        ? VerificationRequest.findOne({ sellerId: id })
            .sort({ createdAt: -1 })
            .populate('reviewedBy', 'fullName username email')
            .lean()
        : Promise.resolve(null),
      isSeller
        ? Review.find({ sellerId: id, 'hiddenByUsers.0': { $exists: false } })
            .select('rating')
            .lean()
        : Promise.resolve([])
    ]);

    let ratingSummary = null;
    if (isSeller) {
      const reviewCount = sellerReviews.length;
      const avgRating =
        reviewCount > 0
          ? Number(
              (
                sellerReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
                reviewCount
              ).toFixed(1)
            )
          : 0;
      ratingSummary = { avgRating, rating: avgRating, reviewCount };
      userObj.isVerified = userObj.isVerified === true;
      userObj.verificationStatus = resolveVerificationStatus(
        userObj.isVerified,
        latestVerificationRequest
      );
    } else {
      userObj.isVerified = false;
      userObj.verificationStatus = null;
    }

    const adStats = {
      total: userAds.length,
      approved: userAds.filter((ad) =>
        ['approved', 'active'].includes((ad.status || '').trim().toLowerCase())
      ).length,
      pending: userAds.filter((ad) => {
        const st = (ad.status || '').trim().toLowerCase();
        return st === 'pending' || st === '';
      }).length,
      hidden: userAds.filter((ad) => (ad.status || '').trim().toLowerCase() === 'hidden').length,
      rejected: userAds.filter((ad) => (ad.status || '').trim().toLowerCase() === 'rejected').length
    };

    res.status(200).json({
      user: userObj,
      ads: userAds,
      adStats,
      latestVerificationRequest,
      ratingSummary
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user details', error: error.message });
  }
};

// 4. Update User Status (block / unblock / verify / unverify / revoke / delete)
const updateUserStatus = async (req, res) => {
  try {
    const { id, action } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const roleLower = (targetUser.role || '').toLowerCase();
    if (roleLower === 'admin') {
      return res.status(403).json({ message: 'Cannot block or delete an administrator account!' });
    }

    const normalizedAction = (action || '').toLowerCase();
    const isSeller = roleLower === 'seller';
    const adminId = getAdminId(req);
    const noteText = sanitizeNote(req.body?.adminNote ?? req.body?.reason);
    let updateData = {};
    let message = '';
    let user;

    if (normalizedAction === 'block') {
      const summary = await cascadeHideUserActivity(id, adminId, noteText);
      console.log('BLOCK CASCADE:', id, summary);
      user = await User.findById(id).select('-password');
      message = 'User blocked successfully';
    } else if (normalizedAction === 'unblock') {
      const summary = await cascadeRestoreUserActivity(id);
      console.log('UNBLOCK CASCADE:', id, summary);
      user = await User.findById(id).select('-password');
      message = 'User unblocked successfully';
    } else {
      if (normalizedAction === 'verify') {
        if (isSeller) {
          if (targetUser.isActive === false) {
            return res.status(400).json({
              message:
                'Cannot verify an inactive or blocked seller account. Unblock the seller first.'
            });
          }
          updateData = { isVerified: true };
          message = 'Seller verified successfully';
        } else {
          updateData = { isActive: true };
          message = 'User activated successfully';
        }
      } else if (normalizedAction === 'unverify' || normalizedAction === 'revoke') {
        if (!isSeller) {
          return res.status(400).json({
            message: 'Verification actions can only be applied to seller accounts'
          });
        }
        updateData = { isVerified: false };
        message = 'Seller verification revoked successfully';
      } else if (normalizedAction === 'delete') {
        await User.findByIdAndDelete(id);
        return res.status(200).json({ message: 'User deleted successfully' });
      } else {
        return res.status(400).json({ message: `Unsupported action: ${action}` });
      }

      user = await User.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true }
      ).select('-password');
    }

    // Keep VerificationRequest audit collection in sync without overwriting older history
    if (isSeller && normalizedAction === 'verify') {
      const reviewedAt = new Date();
      const latestReq = await VerificationRequest.findOne({ sellerId: id }).sort({
        createdAt: -1
      });
      if (
        latestReq &&
        ['pending', 'rejected'].includes((latestReq.status || '').toLowerCase())
      ) {
        latestReq.status = 'approved';
        latestReq.adminNote = noteText || 'Approved by admin.';
        latestReq.reviewedBy = adminId;
        latestReq.reviewedAt = reviewedAt;
        await latestReq.save();
      }
      await VerificationRequest.updateMany(
        { sellerId: id, status: 'pending' },
        {
          $set: {
            status: 'approved',
            adminNote: noteText || 'Approved by admin.',
            reviewedBy: adminId,
            reviewedAt
          }
        }
      );
    } else if (
      isSeller &&
      (normalizedAction === 'unverify' || normalizedAction === 'revoke')
    ) {
      const reviewedAt = new Date();
      await VerificationRequest.updateMany(
        { sellerId: id, status: 'pending' },
        {
          $set: {
            status: 'rejected',
            adminNote: noteText || 'Verification revoked by admin.',
            reviewedBy: adminId,
            reviewedAt
          }
        }
      );
      const latestApproved = await VerificationRequest.findOne({
        sellerId: id,
        status: 'approved'
      }).sort({ reviewedAt: -1, createdAt: -1 });
      if (latestApproved) {
        latestApproved.status = 'rejected';
        latestApproved.adminNote = noteText || 'Verification revoked by admin.';
        latestApproved.reviewedBy = adminId;
        latestApproved.reviewedAt = reviewedAt;
        await latestApproved.save();
      }
    }

    const safeUser = user.toObject();
    safeUser.isActive = safeUser.isActive !== false;
    safeUser.status = safeUser.isActive ? 'Active' : 'Blocked';

    if (isSeller) {
      const latestReq = await VerificationRequest.findOne({ sellerId: id })
        .sort({ createdAt: -1 })
        .select('status')
        .lean();
      safeUser.isVerified = safeUser.isVerified === true;
      safeUser.verificationStatus = resolveVerificationStatus(safeUser.isVerified, latestReq);
    } else {
      safeUser.isVerified = false;
      safeUser.verificationStatus = null;
    }
    if (normalizedAction === 'block' || normalizedAction === 'unblock') {
      sendAccountStatusEmail({
        to: safeUser.email,
        name: safeUser.fullName || safeUser.username || 'User',
        action: normalizedAction,
      });
    }
    res.status(200).json({ message, user: safeUser });
  } catch (error) {
    res.status(500).json({ message: 'Error updating user', error: error.message });
  }
};

// 5a. Get All Ads (Admin Moderation — supports optional ?status= and ?search=)
const getAllAds = async (req, res) => {
  try {
    const { status, search } = req.query;
    const normalizedStatus = (status || 'all').trim().toLowerCase();

    let queryFilter = {};
    if (normalizedStatus === 'approved' || normalizedStatus === 'active') {
      queryFilter = { status: { $in: APPROVED_STATUSES } };
    } else if (normalizedStatus === 'pending') {
      queryFilter = { status: { $in: PENDING_STATUSES } };
    } else if (normalizedStatus === 'hidden') {
      queryFilter = { status: { $in: HIDDEN_STATUSES } };
    } else if (normalizedStatus === 'rejected') {
      queryFilter = { status: { $in: REJECTED_STATUSES } };
    } else if (normalizedStatus !== 'all') {
      return res.status(400).json({ message: `Invalid status filter: ${status}` });
    }

    const ads = await Advertisement.find(queryFilter)
      .populate(
        'seller_id',
        'fullName username email contactNumber phone farmAddress district profileImage avatar isVerified isActive createdAt'
      )
      .sort({ updatedAt: -1, createdAt: -1 });

    if (search && search.trim() !== '') {
      const keyword = search.trim().toLowerCase();
      const filteredAds = ads.filter((ad) => {
        const sellerName = (
          ad.seller_id?.fullName ||
          ad.seller_id?.username ||
          ad.seller_id?.email ||
          ''
        ).toLowerCase();

        return (
          ad.title?.toLowerCase().includes(keyword) ||
          ad.category?.toLowerCase().includes(keyword) ||
          ad.variety?.toLowerCase().includes(keyword) ||
          ad.district?.toLowerCase().includes(keyword) ||
          ad.status?.toLowerCase().includes(keyword) ||
          sellerName.includes(keyword)
        );
      });

      return res.status(200).json(filteredAds);
    }

    res.status(200).json(ads);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching advertisements', error: error.message });
  }
};

// 5b. Get Pending Ads (Kept for backward compatibility)
const getPendingAds = async (req, res) => {
  try {
    const { search } = req.query;

    const ads = await Advertisement.find({ status: { $in: PENDING_STATUSES } })
      .populate(
        'seller_id',
        'fullName username email contactNumber phone farmAddress district profileImage avatar isVerified isActive createdAt'
      )
      .sort({ updatedAt: -1, createdAt: -1 });

    if (search && search.trim() !== '') {
      const keyword = search.trim().toLowerCase();
      const filteredAds = ads.filter((ad) => {
        const sellerName = (
          ad.seller_id?.fullName ||
          ad.seller_id?.username ||
          ad.seller_id?.email ||
          ''
        ).toLowerCase();

        return (
          ad.title?.toLowerCase().includes(keyword) ||
          ad.category?.toLowerCase().includes(keyword) ||
          ad.variety?.toLowerCase().includes(keyword) ||
          ad.district?.toLowerCase().includes(keyword) ||
          sellerName.includes(keyword)
        );
      });

      return res.status(200).json(filteredAds);
    }

    res.status(200).json(ads);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching ads', error: error.message });
  }
};

// 6a. Moderate Ad (approve / reject / hide / pending + optional moderationReason)
const moderateAd = async (req, res) => {
  try {
    const { id, action } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid advertisement ID' });
    }

    const existingAd = await Advertisement.findById(id).populate(
      'seller_id',
      'isActive'
    );
    if (!existingAd) {
      return res.status(404).json({ message: 'Advertisement not found' });
    }

    if (
      existingAd.hiddenByBlock === true ||
      existingAd.seller_id?.isActive === false
    ) {
      return res.status(400).json({
        message:
          'Cannot moderate an advertisement while the seller account is blocked. Unblock the seller first.'
      });
    }

    const normalizedAction = (action || '').trim().toLowerCase();
    const rawReason = req.body?.moderationReason ?? req.body?.reason;
    const reasonText = typeof rawReason === 'string' ? rawReason.trim() : '';

    let updateData = {};
    let message = '';

    if (normalizedAction === 'approve') {
      updateData = { status: 'approved', moderationReason: '' };
      message = 'Advertisement approved';
    } else if (normalizedAction === 'reject') {
      updateData = { status: 'rejected', moderationReason: reasonText };
      message = 'Advertisement rejected';
    } else if (normalizedAction === 'hide') {
      updateData = { status: 'hidden', moderationReason: reasonText };
      message = 'Advertisement hidden from marketplace';
    } else if (normalizedAction === 'pending') {
      updateData = { status: 'pending', moderationReason: '' };
      message = 'Advertisement moved back to pending review';
    } else {
      return res.status(400).json({ message: `Unsupported moderation action: ${action}` });
    }

    const ad = await Advertisement.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    res.status(200).json({ message, ad });
  } catch (error) {
    res.status(500).json({ message: 'Error moderating ad', error: error.message });
  }
};

// Normalize Cloudinary delivery URL before calling the shared deleteFromCloudinary helper
// (strips query/hash and leading/nested /v<digits>/ so Backend/utils/cloudinary.js stays untouched)
const normalizeCloudinaryUrl = (url) =>
  url
    .split('?')[0]
    .split('#')[0]
    .replace(/\/upload\/(?:[^/]+\/)*?v\d+\//, '/upload/');

// 6b. Permanently Delete Ad + Cloudinary Images (Admin)
const deleteAd = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid advertisement ID' });
    }

    const ad = await Advertisement.findById(id);
    if (!ad) {
      return res.status(404).json({ message: 'Advertisement not found' });
    }

    // Remove DB document first so an offensive listing leaves the marketplace immediately
    await Advertisement.findByIdAndDelete(id);

    // Collect unique Cloudinary image URLs (supports images[] and legacy imageUrl)
    const rawUrls = [
      ...(Array.isArray(ad.images) ? ad.images : []),
      ...(typeof ad.imageUrl === 'string' ? [ad.imageUrl] : [])
    ];
    const cloudinaryUrls = [
      ...new Set(
        rawUrls
          .map((url) => (typeof url === 'string' ? url.trim() : ''))
          .filter((url) => url && url.includes('cloudinary.com'))
      )
    ];

    let deletedImages = 0;
    let notFoundImages = 0;
    let failedImages = 0;

    if (cloudinaryUrls.length > 0) {
      const results = await Promise.allSettled(
        cloudinaryUrls.map((url) =>
          deleteFromCloudinary(normalizeCloudinaryUrl(url), 'image')
        )
      );

      results.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          const outcome = result.value?.result;
          if (outcome === 'ok') {
            deletedImages += 1;
          } else if (outcome === 'not found') {
            notFoundImages += 1;
            console.warn(`Cloudinary image not found (already removed): ${cloudinaryUrls[idx]}`);
          } else {
            failedImages += 1;
            console.warn(
              `Cloudinary delete returned "${outcome || 'unknown'}" for ${cloudinaryUrls[idx]}`
            );
          }
        } else {
          failedImages += 1;
          console.error(`Cloudinary delete failed for ${cloudinaryUrls[idx]}:`, result.reason);
        }
      });
    }

    res.status(200).json({
      message:
        failedImages > 0
          ? 'Advertisement deleted, but some images could not be removed from Cloudinary'
          : 'Advertisement and images deleted permanently',
      deletedId: id,
      imageCleanup: {
        attempted: cloudinaryUrls.length,
        deleted: deletedImages,
        notFound: notFoundImages,
        failed: failedImages
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting advertisement', error: error.message });
  }
};

// Helper: clean, trim, and deduplicate varieties (case-insensitive)
const normalizeVarieties = (input) => {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
    ? input.split(',')
    : [];

  const seen = new Set();
  const cleaned = [];

  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }

  return cleaned;
};

// 7. Category Setup Functions
const getCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });

    const categoriesWithCount = await Promise.all(
      categories.map(async (cat) => {
        const count = await Advertisement.countDocuments({
          category: cat.name,
          hiddenByBlock: { $ne: true }
        });
        return {
          _id: cat._id,
          name: cat.name,
          description: cat.description || '',
          varieties: Array.isArray(cat.varieties) ? cat.varieties : [],
          isActive: cat.isActive,
          count
        };
      })
    );

    res.status(200).json(categoriesWithCount);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching categories', error: error.message });
  }
};

const addCategory = async (req, res) => {
  try {
    const { name, description, varieties, isActive } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const newCategory = new Category({
      name: name.trim(),
      description: typeof description === 'string' ? description.trim() : '',
      varieties: normalizeVarieties(varieties),
      ...(isActive !== undefined && { isActive: Boolean(isActive) })
    });

    await newCategory.save();
    res.status(201).json(newCategory);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'A category with this name already exists' });
    }
    res.status(500).json({ message: 'Error adding category', error: error.message });
  }
};

const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid category ID' });
    }

    const existing = await Category.findById(id);
    if (!existing) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const { name, description, varieties, isActive } = req.body;
    const updateData = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Category name cannot be empty' });
      }
      updateData.name = name.trim();
    }
    if (description !== undefined) {
      updateData.description = typeof description === 'string' ? description.trim() : '';
    }
    if (varieties !== undefined) updateData.varieties = normalizeVarieties(varieties);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);

    const updatedCategory = await Category.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    // Keep existing advertisements synced if the category was renamed
    if (updateData.name && updateData.name !== existing.name) {
      await Advertisement.updateMany(
        { category: existing.name },
        { $set: { category: updateData.name } }
      );
    }

    res.status(200).json({ message: 'Category updated successfully', updatedCategory });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'A category with this name already exists' });
    }
    res.status(500).json({ message: 'Error updating category', error: error.message });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid category ID' });
    }

    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.status(200).json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting category', error: error.message });
  }
};

// 8. Report Update Functions (Get reports & execute moderation actions)
const getAllReports = async (req, res) => {
  try {
    const reports = await Report.find()
      .populate('reporter', 'fullName username email role')
      .sort({ createdAt: -1 });

    res.status(200).json(reports);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching reports', error: error.message });
  }
};

const handleReportAction = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, actionType } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid report ID' });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    // Reject mismatched moderation actions instead of silently falling through
    if (actionType === 'BLOCK_USER' && report.itemType !== 'User') {
      return res.status(400).json({
        message: 'BLOCK_USER can only be applied to User reports.'
      });
    }
    if (actionType === 'REMOVE_AD' && report.itemType !== 'Advertisement') {
      return res.status(400).json({
        message: 'REMOVE_AD can only be applied to Advertisement reports.'
      });
    }

    // Execute moderation action matching User and Advertisement schemas
    if (actionType === 'BLOCK_USER' && report.itemType === 'User') {
      if (!report.reportedItem || !mongoose.Types.ObjectId.isValid(report.reportedItem)) {
        return res.status(400).json({
          message: 'This report has no valid user ID attached. Use Mark Reviewed or Resolve instead.'
        });
      }
      const targetUser = await User.findById(report.reportedItem);
      if (!targetUser) {
        return res.status(404).json({ message: 'Reported user no longer exists.' });
      }
      if ((targetUser.role || '').toLowerCase() === 'admin') {
        return res.status(403).json({ message: 'Cannot block an administrator account!' });
      }
      const summary = await cascadeHideUserActivity(
        targetUser._id,
        getAdminId(req),
        sanitizeNote(req.body?.adminNote ?? report.reason)
      );
      console.log('REPORT BLOCK CASCADE:', targetUser._id, summary);
      report.adminAction = 'User Blocked';
    } else if (actionType === 'REMOVE_AD' && report.itemType === 'Advertisement') {
      if (!report.reportedItem || !mongoose.Types.ObjectId.isValid(report.reportedItem)) {
        return res.status(400).json({
          message:
            'This report has no valid advertisement ID attached. Use Mark Reviewed or Resolve instead.'
        });
      }
      // Clear block-hide metadata so unblocking the seller won't resurrect a rejected ad
      const removedAd = await Advertisement.findByIdAndUpdate(
        report.reportedItem,
        {
          status: 'rejected',
          hiddenByBlock: false,
          previousStatus: null,
          previousModerationReason: ''
        },
        { new: true }
      );
      if (!removedAd) {
        return res.status(404).json({ message: 'Reported advertisement no longer exists.' });
      }
      report.adminAction = 'Advertisement Rejected';
    } else if (actionType === 'REVIEWED') {
      report.adminAction = 'Marked as Reviewed';
    } else {
      report.adminAction = 'Resolved without penalty';
    }

    report.status = status || 'Resolved';
    await report.save();

    res.status(200).json({ message: 'Report updated successfully', report });
  } catch (error) {
    res.status(500).json({ message: 'Error updating report', error: error.message });
  }
};

// 9. Admin Password Update
const updateAdminPassword = async (req, res) => {
  try {
    const adminId = getAdminId(req);
    if (!adminId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({ message: 'Current password is required' });
    }
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      return res
        .status(400)
        .json({ message: 'New password must be at least 6 characters' });
    }
    if (newPassword === currentPassword) {
      return res
        .status(400)
        .json({ message: 'New password must be different from the current password' });
    }

    const admin = await User.findById(adminId).select('+password');
    if (!admin) {
      return res.status(404).json({ message: 'Admin user not found' });
    }

    const isMatch = await admin.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    admin.password = newPassword;
    await admin.save();

    res.status(200).json({ message: 'Password updated successfully!' });
  } catch (error) {
    res.status(500).json({ message: 'Error updating password', error: error.message });
  }
};

// 10. Platform Summary Report Data (excludes admins & block-hidden ads to match dashboard & analytics)
const getPlatformSummaryReport = async (req, res) => {
  try {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      totalSellers,
      totalBuyers,
      activeAds,
      pendingAds,
      hiddenAds,
      rejectedAds,
      totalCategories,
      newUsersThisMonth,
      newAdsThisMonth
    ] = await Promise.all([
      User.countDocuments({ role: { $regex: /^seller$/i } }),
      User.countDocuments({ role: { $regex: /^buyer$/i } }),
      Advertisement.countDocuments({ status: { $in: APPROVED_STATUSES } }),
      Advertisement.countDocuments({ status: { $in: PENDING_STATUSES } }),
      Advertisement.countDocuments({
        status: { $in: HIDDEN_STATUSES },
        hiddenByBlock: { $ne: true }
      }),
      Advertisement.countDocuments({ status: { $in: REJECTED_STATUSES } }),
      Category.countDocuments(),
      User.countDocuments({
        role: { $not: /^admin$/i },
        createdAt: { $gte: startOfMonth }
      }),
      Advertisement.countDocuments({
        createdAt: { $gte: startOfMonth },
        hiddenByBlock: { $ne: true }
      })
    ]);

    const totalUsers = totalSellers + totalBuyers;

    res.status(200).json({
      success: true,
      generatedAt: new Date(),
      stats: {
        totalUsers,
        totalSellers,
        totalBuyers,
        activeAds,
        pendingAds,
        hiddenAds,
        rejectedAds,
        totalCategories,
        newUsersThisMonth,
        newAdsThisMonth
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error generating report summary', error: error.message });
  }
};

// 11. Get Analytics Data (Users, Seller Verification, Ads + Hidden, Categories + Varieties, Reviews, Reports, Districts, 6-Month Trend)
const getAnalytics = async (req, res) => {
  try {
    const [
      users,
      ads,
      categories,
      reports,
      verificationRequests,
      reviews
    ] = await Promise.all([
      User.find({ role: { $not: /^admin$/i } })
        .select('role isActive isVerified fullName username email createdAt')
        .lean(),
      Advertisement.find({ hiddenByBlock: { $ne: true } })
        .select('category variety status district pricePerUnit price isOrganic createdAt')
        .lean(),
      Category.find().sort({ name: 1 }).lean(),
      Report.find().select('status itemType adminAction createdAt').lean(),
      VerificationRequest.find()
        .sort({ createdAt: -1 })
        .select('sellerId status reviewedAt createdAt')
        .lean(),
      Review.find({ 'hiddenByUsers.0': { $exists: false } })
        .select('sellerId rating createdAt')
        .lean()
    ]);

    const norm = (str) => (typeof str === 'string' ? str.trim().toLowerCase() : '');

    // Start of current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    // 1. User Metrics
    const sellers = users.filter((u) => norm(u.role) === 'seller');
    const buyers = users.filter((u) => norm(u.role) === 'buyer');
    const managedUsers = [...sellers, ...buyers];
    const activeUsers = managedUsers.filter((u) => u.isActive !== false).length;
    const blockedUsers = managedUsers.length - activeUsers;
    const blockedSellers = sellers.filter((u) => u.isActive === false).length;
    const blockedBuyers = buyers.filter((u) => u.isActive === false).length;
    const newUsersThisMonth = managedUsers.filter(
      (u) => u.createdAt && new Date(u.createdAt) >= startOfMonth
    ).length;

    // 1b. Seller Verification Metrics (uses same effective 'revoked' rule as UserManagement.jsx)
    const latestReqMap = buildLatestRequestMap(verificationRequests);
    let verifiedSellers = 0;
    let pendingVerifications = 0;
    let revokedVerifications = 0;
    let rejectedVerifications = 0;
    let notVerifiedSellers = 0;

    for (const seller of sellers) {
      const latestReq = latestReqMap.get(String(seller._id));
      const reqStatus = norm(latestReq?.status);

      if (seller.isVerified === true) {
        verifiedSellers += 1;
      } else if (reqStatus === 'pending') {
        pendingVerifications += 1;
      } else if (reqStatus === 'revoked' || reqStatus === 'approved') {
        revokedVerifications += 1;
      } else if (reqStatus === 'rejected') {
        rejectedVerifications += 1;
      } else {
        notVerifiedSellers += 1;
      }
    }

    const verificationRate =
      sellers.length > 0 ? Math.round((verifiedSellers / sellers.length) * 100) : 0;

    // 2. Advertisement Status & Organic Metrics
    let approvedAds = 0;
    let pendingAds = 0;
    let hiddenAds = 0;
    let rejectedAds = 0;
    let organicAds = 0;
    let newAdsThisMonth = 0;

    const districtMap = new Map();
    const overallVarietyMap = new Map();
    const categoryAdsMap = new Map();

    for (const ad of ads) {
      const status = norm(ad.status);
      if (status === 'approved' || status === 'active') approvedAds += 1;
      else if (status === 'pending' || status === '') pendingAds += 1;
      else if (status === 'hidden') hiddenAds += 1;
      else if (status === 'rejected') rejectedAds += 1;

      if (ad.isOrganic) organicAds += 1;
      if (ad.createdAt && new Date(ad.createdAt) >= startOfMonth) newAdsThisMonth += 1;

      const districtLabel = (ad.district || '').trim();
      if (districtLabel) {
        const dKey = districtLabel.toLowerCase();
        const existingD = districtMap.get(dKey) || { name: districtLabel, count: 0 };
        existingD.count += 1;
        districtMap.set(dKey, existingD);
      }

      const catKey = norm(ad.category);
      if (!categoryAdsMap.has(catKey)) categoryAdsMap.set(catKey, []);
      categoryAdsMap.get(catKey).push(ad);

      const varietyLabel = (ad.variety || '').trim();
      if (varietyLabel) {
        const vKey = `${catKey}::${varietyLabel.toLowerCase()}`;
        const existingV = overallVarietyMap.get(vKey) || {
          name: varietyLabel,
          category: (ad.category || 'Uncategorized').trim(),
          count: 0,
          priceSum: 0,
          priceCount: 0
        };
        existingV.count += 1;

        const price = Number(ad.pricePerUnit ?? ad.price);
        if (Number.isFinite(price) && price > 0) {
          existingV.priceSum += price;
          existingV.priceCount += 1;
        }
        overallVarietyMap.set(vKey, existingV);
      }
    }

    const approvalRate = ads.length > 0 ? Math.round((approvedAds / ads.length) * 100) : 0;
    const organicRate = ads.length > 0 ? Math.round((organicAds / ads.length) * 100) : 0;

    // 3. Categories + Configured & Used Varieties Breakdown
    let totalConfiguredVarieties = 0;
    let unconfiguredVarietiesCount = 0;
    let activeCategories = 0;
    const matchedCatKeys = new Set();

    const categoriesAnalytics = categories.map((cat) => {
      if (cat.isActive !== false) activeCategories += 1;

      const catKey = norm(cat.name);
      matchedCatKeys.add(catKey);
      const catAds = categoryAdsMap.get(catKey) || [];

      const configuredList = Array.isArray(cat.varieties)
        ? cat.varieties.map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean)
        : [];
      totalConfiguredVarieties += configuredList.length;

      const varMap = new Map();
      for (const vName of configuredList) {
        const vKey = vName.toLowerCase();
        if (!varMap.has(vKey)) {
          varMap.set(vKey, {
            name: vName,
            count: 0,
            isConfigured: true,
            priceSum: 0,
            priceCount: 0
          });
        }
      }

      let catApproved = 0;
      let catPending = 0;
      let catHidden = 0;
      let catRejected = 0;

      for (const ad of catAds) {
        const st = norm(ad.status);
        if (st === 'approved' || st === 'active') catApproved += 1;
        else if (st === 'pending' || st === '') catPending += 1;
        else if (st === 'hidden') catHidden += 1;
        else if (st === 'rejected') catRejected += 1;

        const adVar = (ad.variety || '').trim();
        if (!adVar) continue;

        const vKey = adVar.toLowerCase();
        const entry = varMap.get(vKey) || {
          name: adVar,
          count: 0,
          isConfigured: false,
          priceSum: 0,
          priceCount: 0
        };
        entry.count += 1;

        const price = Number(ad.pricePerUnit ?? ad.price);
        if (Number.isFinite(price) && price > 0) {
          entry.priceSum += price;
          entry.priceCount += 1;
        }
        varMap.set(vKey, entry);
      }

      const varietiesBreakdown = Array.from(varMap.values())
        .map((v) => {
          if (!v.isConfigured) unconfiguredVarietiesCount += 1;
          return {
            name: v.name,
            count: v.count,
            isConfigured: v.isConfigured,
            avgPrice: v.priceCount > 0 ? Math.round(v.priceSum / v.priceCount) : 0
          };
        })
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      return {
        _id: cat._id,
        name: cat.name,
        isActive: cat.isActive !== false,
        count: catAds.length,
        approvedCount: catApproved,
        pendingCount: catPending,
        hiddenCount: catHidden,
        rejectedCount: catRejected,
        varietiesCount: configuredList.length,
        varieties: varietiesBreakdown
      };
    });

    const orphanAds = [];
    for (const [key, list] of categoryAdsMap.entries()) {
      if (!matchedCatKeys.has(key)) orphanAds.push(...list);
    }
    if (orphanAds.length > 0) {
      const orphanVarMap = new Map();
      for (const ad of orphanAds) {
        const adVar = (ad.variety || '').trim();
        if (!adVar) continue;
        const vKey = adVar.toLowerCase();
        const entry = orphanVarMap.get(vKey) || {
          name: adVar,
          count: 0,
          isConfigured: false,
          priceSum: 0,
          priceCount: 0
        };
        entry.count += 1;
        const price = Number(ad.pricePerUnit ?? ad.price);
        if (Number.isFinite(price) && price > 0) {
          entry.priceSum += price;
          entry.priceCount += 1;
        }
        orphanVarMap.set(vKey, entry);
      }

      unconfiguredVarietiesCount += orphanVarMap.size;

      categoriesAnalytics.push({
        _id: 'uncategorized',
        name: 'Other / Unlisted',
        isActive: true,
        count: orphanAds.length,
        approvedCount: orphanAds.filter((a) => ['approved', 'active'].includes(norm(a.status))).length,
        pendingCount: orphanAds.filter((a) => {
          const st = norm(a.status);
          return st === 'pending' || st === '';
        }).length,
        hiddenCount: orphanAds.filter((a) => norm(a.status) === 'hidden').length,
        rejectedCount: orphanAds.filter((a) => norm(a.status) === 'rejected').length,
        varietiesCount: 0,
        varieties: Array.from(orphanVarMap.values()).map((v) => ({
          name: v.name,
          count: v.count,
          isConfigured: false,
          avgPrice: v.priceCount > 0 ? Math.round(v.priceSum / v.priceCount) : 0
        }))
      });
    }

    // 4. Reports & Moderation Breakdown (auto-groups EVERY report source dynamically)
    const REPORT_SOURCE_ALIASES = {
      user: 'user',
      users: 'user',
      account: 'user',
      profile: 'user',
      advertisement: 'advertisement',
      advertisements: 'advertisement',
      ad: 'advertisement',
      ads: 'advertisement',
      listing: 'advertisement',
      listings: 'advertisement',
      chat: 'chat',
      chats: 'chat',
      message: 'chat',
      messages: 'chat',
      conversation: 'chat',
      conversations: 'chat',
      chat_message: 'chat',
      chatmessage: 'chat',
      review: 'review',
      reviews: 'review'
    };

    const REPORT_SOURCE_LABELS = {
      user: 'User Reports',
      advertisement: 'Ad Reports',
      chat: 'Chat Reports',
      review: 'Review Reports',
      seller: 'Seller Reports',
      buyer: 'Buyer Reports',
      other: 'Other / Unspecified'
    };

    const normalizeSourceKey = (val) =>
      val
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .toLowerCase()
        .replace(/\s+/g, '_');

    const formatSourceLabel = (key) => {
      if (REPORT_SOURCE_LABELS[key]) return REPORT_SOURCE_LABELS[key];
      const words = key.replace(/[_-]+/g, ' ').trim();
      if (!words) return 'Other / Unspecified';
      const title = words.replace(/\b\w/g, (ch) => ch.toUpperCase());
      return /report/i.test(title) ? title : `${title} Reports`;
    };

    const detectReportSource = (r) => {
      const explicitType =
        r.itemType ??
        r.targetType ??
        r.entityType ??
        r.onModel ??
        r.refModel ??
        r.itemModel ??
        r.reportSource ??
        r.source ??
        r.module ??
        r.reportType ??
        r.reportedType;

      if (typeof explicitType === 'string' && explicitType.trim()) {
        const cleaned = normalizeSourceKey(explicitType);
        return REPORT_SOURCE_ALIASES[cleaned] || cleaned;
      }

      // Fallback: detect source from linked document IDs if type field is missing
      if (r.chatId || r.conversationId || r.messageId || r.reportedChatId) return 'chat';
      if (r.reviewId || r.reportedReviewId) return 'review';
      if (r.advertisementId || r.adId || r.listingId || r.reportedAdId || r.productId) {
        return 'advertisement';
      }
      if (r.reportedUserId || r.targetUserId || r.sellerId) return 'user';

      if (typeof r.type === 'string' && r.type.trim()) {
        const cleaned = normalizeSourceKey(r.type);
        return REPORT_SOURCE_ALIASES[cleaned] || cleaned;
      }

      return 'other';
    };

    const totalReports = reports.length;
    let pendingReports = 0;
    let resolvedReports = 0;
    let blockedFromReports = 0;
    let adsRejectedFromReports = 0;
    let markedReviewedReports = 0;
    let noPenaltyReports = 0;

    const reportSourceMap = new Map();

    for (const r of reports) {
      const isPendingReport = norm(r.status) === 'pending';
      if (isPendingReport) pendingReports += 1;
      else resolvedReports += 1;

      const sourceKey = detectReportSource(r);
      const entry = reportSourceMap.get(sourceKey) || {
        key: sourceKey,
        label: formatSourceLabel(sourceKey),
        count: 0,
        pending: 0
      };
      entry.count += 1;
      if (isPendingReport) entry.pending += 1;
      reportSourceMap.set(sourceKey, entry);

      const action = norm(r.adminAction);
      if (action === 'user blocked') blockedFromReports += 1;
      else if (action === 'advertisement rejected') adsRejectedFromReports += 1;
      else if (action === 'marked as reviewed') markedReviewedReports += 1;
      else if (action === 'resolved without penalty') noPenaltyReports += 1;
    }

    const bySource = Array.from(reportSourceMap.values()).sort((a, b) => {
      if (a.key === 'other' && b.key !== 'other') return 1;
      if (b.key === 'other' && a.key !== 'other') return -1;
      return b.count - a.count || a.label.localeCompare(b.label);
    });

    const userReports = reportSourceMap.get('user')?.count || 0;
    const adReports = reportSourceMap.get('advertisement')?.count || 0;
    const chatReports = reportSourceMap.get('chat')?.count || 0;

    // 5. Seller Ratings & Reviews Summary (excludes blocked sellers & blocked buyers)
    const sellerById = new Map(sellers.map((s) => [String(s._id), s]));
    const ratingBuckets = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const sellerRatingMap = new Map();
    let ratingSum = 0;
    let totalReviews = 0;

    for (const rev of reviews) {
      const value = Number(rev.rating);
      if (!Number.isFinite(value) || value < 1 || value > 5) continue;

      const sKey = rev.sellerId ? String(rev.sellerId) : '';
      const seller = sKey ? sellerById.get(sKey) : null;
      if (!seller || seller.isActive === false) continue;

      totalReviews += 1;
      ratingSum += value;
      const starKey = Math.min(5, Math.max(1, Math.round(value)));
      ratingBuckets[starKey] += 1;

      const entry = sellerRatingMap.get(sKey) || {
        _id: seller._id,
        name: seller.fullName || seller.username || seller.email || 'Unknown Seller',
        isVerified: seller.isVerified === true,
        isActive: seller.isActive !== false,
        sum: 0,
        count: 0
      };
      entry.sum += value;
      entry.count += 1;
      sellerRatingMap.set(sKey, entry);
    }

    const avgRating = totalReviews > 0 ? Number((ratingSum / totalReviews).toFixed(1)) : 0;
    const topRatedSellers = Array.from(sellerRatingMap.values())
      .filter((s) => s.isActive !== false)
      .map((s) => ({
        _id: s._id,
        name: s.name,
        isVerified: s.isVerified,
        isActive: s.isActive,
        avgRating: Number((s.sum / s.count).toFixed(1)),
        reviewCount: s.count
      }))
      .sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount)
      .slice(0, 5);

    // 6. Top Varieties across platform
    const topVarieties = Array.from(overallVarietyMap.values())
      .map((v) => ({
        name: v.name,
        category: v.category,
        count: v.count,
        avgPrice: v.priceCount > 0 ? Math.round(v.priceSum / v.priceCount) : 0
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 10);

    // 7. Listings by District
    const districts = Array.from(districtMap.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );

    // 8. Monthly Growth Trend (Last 6 Months)
    const now = new Date();
    const monthBuckets = [];
    const monthIndexMap = new Map();

    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const bucket = {
        key,
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        users: 0,
        ads: 0
      };
      monthBuckets.push(bucket);
      monthIndexMap.set(key, bucket);
    }

    for (const u of managedUsers) {
      if (!u.createdAt) continue;
      const d = new Date(u.createdAt);
      const bucket = monthIndexMap.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (bucket) bucket.users += 1;
    }

    for (const ad of ads) {
      if (!ad.createdAt) continue;
      const d = new Date(ad.createdAt);
      const bucket = monthIndexMap.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (bucket) bucket.ads += 1;
    }

    res.status(200).json({
      summary: {
        totalUsers: managedUsers.length,
        activeUsers,
        blockedUsers,
        newUsersThisMonth,
        totalAds: ads.length,
        approvedAds,
        pendingAds,
        hiddenAds,
        rejectedAds,
        newAdsThisMonth,
        approvalRate,
        organicAds,
        organicRate,
        conventionalAds: Math.max(0, ads.length - organicAds),
        totalCategories: categories.length,
        activeCategories,
        totalVarieties: totalConfiguredVarieties,
        usedVarieties: overallVarietyMap.size,
        unconfiguredVarieties: unconfiguredVarietiesCount,
        totalReports,
        pendingReports,
        resolvedReports,
        verifiedSellers,
        pendingVerifications,
        revokedVerifications,
        verificationRate,
        totalReviews,
        avgRating
      },
      users: {
        sellers: sellers.length,
        buyers: buyers.length,
        active: activeUsers,
        blocked: blockedUsers,
        blockedSellers,
        blockedBuyers,
        newThisMonth: newUsersThisMonth
      },
      sellerVerification: {
        totalSellers: sellers.length,
        verified: verifiedSellers,
        pending: pendingVerifications,
        revoked: revokedVerifications,
        rejected: rejectedVerifications,
        notVerified: notVerifiedSellers,
        totalRequests: verificationRequests.length,
        verificationRate
      },
      adsByStatus: {
        approved: approvedAds,
        pending: pendingAds,
        hidden: hiddenAds,
        rejected: rejectedAds,
        organic: organicAds,
        conventional: Math.max(0, ads.length - organicAds)
      },
      reportsBreakdown: {
        total: totalReports,
        pending: pendingReports,
        resolved: resolvedReports,
        userReports,
        adReports,
        chatReports,
        bySource,
        blockedFromReports,
        adsRejectedFromReports,
        markedReviewedReports,
        noPenaltyReports
      },
      reviewsSummary: {
        totalReviews,
        avgRating,
        distribution: [5, 4, 3, 2, 1].map((star) => ({
          star,
          count: ratingBuckets[star]
        })),
        topRatedSellers
      },
      categories: categoriesAnalytics,
      topVarieties,
      districts,
      monthlyTrend: monthBuckets.map(({ label, users: uCount, ads: aCount }) => ({
        label,
        users: uCount,
        ads: aCount
      }))
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching analytics data', error: error.message });
  }
};

// 12. Get Admin Settings / Profile
const getAdminSettings = async (req, res) => {
  try {
    const adminId = getAdminId(req);
    if (!adminId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const admin = await User.findById(adminId).select('-password');
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found' });
    }
    res.status(200).json({
      displayName: admin.fullName || admin.username || '',
      notificationEmail: admin.email || ''
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching settings', error: error.message });
  }
};

// 13. Update Admin Settings / Profile
const updateAdminSettings = async (req, res) => {
  try {
    const adminId = getAdminId(req);
    if (!adminId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { displayName, notificationEmail } = req.body || {};
    const admin = await User.findById(adminId);
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    if (typeof displayName === 'string' && displayName.trim()) {
      admin.fullName = displayName.trim();
    }
    if (notificationEmail !== undefined) {
      if (typeof notificationEmail !== 'string' || !notificationEmail.trim()) {
        return res.status(400).json({ message: 'Notification email cannot be empty' });
      }
      const trimmedEmail = notificationEmail.trim().toLowerCase();
      if (!EMAIL_REGEX.test(trimmedEmail)) {
        return res.status(400).json({ message: 'Please enter a valid email address' });
      }
      admin.email = trimmedEmail;
    }

    await admin.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      displayName: admin.fullName || admin.username || '',
      notificationEmail: admin.email || ''
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email address is already in use' });
    }
    res.status(500).json({ message: 'Error updating settings', error: error.message });
  }
};

module.exports = {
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
  updateAdminSettings
};