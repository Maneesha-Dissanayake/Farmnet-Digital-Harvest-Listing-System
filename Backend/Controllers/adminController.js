const mongoose = require('mongoose');
const User = require('../Model/userModel');
const Advertisement = require('../Model/Advertiesetment');
const Category = require('../Model/Category');
const Report = require('../Model/report');

// 1. Get Dashboard Stats (Accurately counting valid roles)
const getDashboardStats = async (req, res) => {
  try {
    const verifiedSellers = await User.countDocuments({ role: 'seller' });
    const registeredBuyers = await User.countDocuments({ role: 'buyer' });
    const totalUsers = verifiedSellers + registeredBuyers;

    const pendingAds = await Advertisement.countDocuments({ status: 'pending' });
    const activeListings = await Advertisement.countDocuments({ status: 'approved' });

    res.status(200).json({
      totalUsers,
      totalSellers: verifiedSellers,
      totalBuyers: registeredBuyers,
      verifiedSellers,
      registeredBuyers,
      activeListings,
      pendingAds
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching stats', error: error.message });
  }
};

// 2. Get All Users
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ role: { $ne: 'admin' } }).select('-password');

    const formattedUsers = users.map((u) => ({
      _id: u._id,
      name: u.fullName || u.username || 'Unknown User',
      email: u.email,
      role: u.role.charAt(0).toUpperCase() + u.role.slice(1),
      status: u.isActive ? 'Verified' : 'Blocked'
    }));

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

    // Match the same status convention used in getAllUsers (isActive -> Verified / Blocked)
    const userObj = user.toObject();
    userObj.status = userObj.status || (userObj.isActive ? 'Verified' : 'Blocked');

    // Fetch advertisements posted by this user
    const userAds = await Advertisement.find({ seller_id: id })
      .sort({ createdAt: -1 })
      .select('title category variety pricePerUnit price quantity unit district status images createdAt');

    const adStats = {
      total: userAds.length,
      approved: userAds.filter((ad) =>
        ['approved', 'active'].includes((ad.status || '').toLowerCase())
      ).length,
      pending: userAds.filter((ad) => (ad.status || '').toLowerCase() === 'pending').length,
      rejected: userAds.filter((ad) => (ad.status || '').toLowerCase() === 'rejected').length
    };

    res.status(200).json({
      user: userObj,
      ads: userAds,
      adStats
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user details', error: error.message });
  }
};

// 4. Update User Status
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

    if (targetUser.role === 'admin') {
      return res.status(403).json({ message: 'Cannot block or delete an administrator account!' });
    }

    const normalizedAction = (action || '').toLowerCase();
    let updateData = {};
    let message = '';

    if (normalizedAction === 'block') {
      updateData = { isActive: false };
      message = 'User blocked successfully';
    } else if (normalizedAction === 'unblock') {
      updateData = { isActive: true };
      message = 'User unblocked successfully';
    } else if (normalizedAction === 'verify') {
      updateData = { isActive: true };
      if (targetUser.schema.path('isVerified')) updateData.isVerified = true;
      message = 'User verified successfully';
    } else if (normalizedAction === 'delete') {
      await User.findByIdAndDelete(id);
      return res.status(200).json({ message: 'User deleted successfully' });
    } else {
      return res.status(400).json({ message: `Unsupported action: ${action}` });
    }

    const user = await User.findByIdAndUpdate(id, updateData, { new: true }).select('-password');
    const safeUser = user.toObject();
    safeUser.status = safeUser.status || (safeUser.isActive ? 'Verified' : 'Blocked');

    res.status(200).json({ message, user: safeUser });
  } catch (error) {
    res.status(500).json({ message: 'Error updating user', error: error.message });
  }
};

// 5. Get Pending Ads
const getPendingAds = async (req, res) => {
  try {
    const { search } = req.query;

    const ads = await Advertisement.find({ status: 'pending' })
      .populate(
        'seller_id',
        'fullName username email contactNumber phone farmAddress district profileImage avatar createdAt'
      )
      .sort({ createdAt: -1 });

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

// 6. Moderate Ad
const moderateAd = async (req, res) => {
  try {
    const { id, action } = req.params;

    if (action === 'approve') {
      const ad = await Advertisement.findByIdAndUpdate(id, { status: 'approved' }, { new: true });
      res.status(200).json({ message: 'Advertisement approved', ad });
    } else if (action === 'reject') {
      const ad = await Advertisement.findByIdAndUpdate(id, { status: 'rejected' }, { new: true });
      res.status(200).json({ message: 'Advertisement rejected', ad });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error moderating ad', error: error.message });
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
        const count = await Advertisement.countDocuments({ category: cat.name });
        return {
          _id: cat._id,
          name: cat.name,
          description: cat.description || '',
          varieties: Array.isArray(cat.varieties) ? cat.varieties : [],
          isActive: cat.isActive,
          count: count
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

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const newCategory = new Category({
      name: name.trim(),
      description: description ? description.trim() : '',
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
    const { name, description, varieties, isActive } = req.body;

    const updateData = {};
    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: 'Category name cannot be empty' });
      }
      updateData.name = name.trim();
    }
    if (description !== undefined) updateData.description = description.trim();
    if (varieties !== undefined) updateData.varieties = normalizeVarieties(varieties);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);

    const updatedCategory = await Category.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    if (!updatedCategory) {
      return res.status(404).json({ message: 'Category not found' });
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
    await Category.findByIdAndDelete(req.params.id);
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

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    // Execute moderation action matching User and Advertisement schemas
    if (actionType === 'BLOCK_USER' && report.itemType === 'User') {
      await User.findByIdAndUpdate(report.reportedItem, { isActive: false });
      report.adminAction = 'User Blocked';
    } else if (actionType === 'REMOVE_AD' && report.itemType === 'Advertisement') {
      await Advertisement.findByIdAndUpdate(report.reportedItem, { status: 'rejected' });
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
    const { currentPassword, newPassword } = req.body;

    const admin = await User.findById(req.user.id);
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

// 10. Platform Summary Report Data
const getPlatformSummaryReport = async (req, res) => {
  try {
    const totalSellers = await User.countDocuments({ role: 'seller' });
    const totalBuyers = await User.countDocuments({ role: 'buyer' });
    const adminCount = await User.countDocuments({ role: 'admin' });

    const totalUsers = totalSellers + totalBuyers + adminCount;

    const activeAds = await Advertisement.countDocuments({ status: 'approved' });
    const pendingAds = await Advertisement.countDocuments({ status: 'pending' });
    const totalCategories = await Category.countDocuments();

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const newUsersThisMonth = await User.countDocuments({ createdAt: { $gte: startOfMonth } });
    const newAdsThisMonth = await Advertisement.countDocuments({ createdAt: { $gte: startOfMonth } });

    res.status(200).json({
      success: true,
      generatedAt: new Date(),
      stats: {
        totalUsers,
        totalSellers,
        totalBuyers,
        activeAds,
        pendingAds,
        totalCategories,
        newUsersThisMonth,
        newAdsThisMonth
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error generating report summary', error: error.message });
  }
};

// 11. Get Analytics Data (Users, Ads Status, Categories + Varieties, Districts, Reports, 6-Month Trend)
const getAnalytics = async (req, res) => {
  try {
    const [users, ads, categories, totalReports, pendingReports] = await Promise.all([
      User.find({ role: { $ne: 'admin' } }).select('role isActive createdAt').lean(),
      Advertisement.find()
        .select('category variety status district pricePerUnit price isOrganic createdAt')
        .lean(),
      Category.find().sort({ name: 1 }).lean(),
      Report.countDocuments(),
      Report.countDocuments({ status: { $regex: /^pending$/i } })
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
    const newUsersThisMonth = managedUsers.filter(
      (u) => u.createdAt && new Date(u.createdAt) >= startOfMonth
    ).length;

    // 2. Advertisement Status & Organic Metrics
    let approvedAds = 0;
    let pendingAds = 0;
    let rejectedAds = 0;
    let organicAds = 0;
    let newAdsThisMonth = 0;

    const districtMap = new Map();
    const overallVarietyMap = new Map();
    const categoryAdsMap = new Map(); // normalized category name -> ad[]

    for (const ad of ads) {
      const status = norm(ad.status);
      if (status === 'approved' || status === 'active') approvedAds += 1;
      else if (status === 'pending') pendingAds += 1;
      else if (status === 'rejected') rejectedAds += 1;

      if (ad.isOrganic) organicAds += 1;
      if (ad.createdAt && new Date(ad.createdAt) >= startOfMonth) newAdsThisMonth += 1;

      // District grouping
      const districtLabel = (ad.district || '').trim();
      if (districtLabel) {
        const dKey = districtLabel.toLowerCase();
        const existingD = districtMap.get(dKey) || { name: districtLabel, count: 0 };
        existingD.count += 1;
        districtMap.set(dKey, existingD);
      }

      // Group ads under normalized category name
      const catKey = norm(ad.category);
      if (!categoryAdsMap.has(catKey)) categoryAdsMap.set(catKey, []);
      categoryAdsMap.get(catKey).push(ad);

      // Overall top varieties (skip empty variety values)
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

    // 3. Categories + Configured & Used Varieties Breakdown
    let totalConfiguredVarieties = 0;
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

      // Seed map with all configured varieties (even if 0 ads use them yet)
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
      let catRejected = 0;

      for (const ad of catAds) {
        const st = norm(ad.status);
        if (st === 'approved' || st === 'active') catApproved += 1;
        else if (st === 'pending') catPending += 1;
        else if (st === 'rejected') catRejected += 1;

        const adVar = (ad.variety || '').trim();
        if (!adVar) continue;

        const vKey = adVar.toLowerCase();
        const entry = varMap.get(vKey) || {
          name: adVar,
          count: 0,
          isConfigured: false, // Variety typed on an ad but not in Category Setup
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
        .map((v) => ({
          name: v.name,
          count: v.count,
          isConfigured: v.isConfigured,
          avgPrice: v.priceCount > 0 ? Math.round(v.priceSum / v.priceCount) : 0
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      return {
        _id: cat._id,
        name: cat.name,
        isActive: cat.isActive !== false,
        count: catAds.length,
        approvedCount: catApproved,
        pendingCount: catPending,
        rejectedCount: catRejected,
        varietiesCount: configuredList.length,
        varieties: varietiesBreakdown
      };
    });

    // Catch any ads whose category doesn't match a Category document (e.g., deleted/renamed category)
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
        const entry = orphanVarMap.get(vKey) || { name: adVar, count: 0, isConfigured: false, priceSum: 0, priceCount: 0 };
        entry.count += 1;
        const price = Number(ad.pricePerUnit ?? ad.price);
        if (Number.isFinite(price) && price > 0) {
          entry.priceSum += price;
          entry.priceCount += 1;
        }
        orphanVarMap.set(vKey, entry);
      }

      categoriesAnalytics.push({
        _id: 'uncategorized',
        name: 'Other / Unlisted',
        isActive: true,
        count: orphanAds.length,
        approvedCount: orphanAds.filter((a) => ['approved', 'active'].includes(norm(a.status))).length,
        pendingCount: orphanAds.filter((a) => norm(a.status) === 'pending').length,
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

    // 4. Top Varieties across platform
    const topVarieties = Array.from(overallVarietyMap.values())
      .map((v) => ({
        name: v.name,
        category: v.category,
        count: v.count,
        avgPrice: v.priceCount > 0 ? Math.round(v.priceSum / v.priceCount) : 0
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 10);

    // 5. Listings by District
    const districts = Array.from(districtMap.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );

    // 6. Monthly Growth Trend (Last 6 Months)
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
        rejectedAds,
        newAdsThisMonth,
        organicAds,
        conventionalAds: Math.max(0, ads.length - organicAds),
        totalCategories: categories.length,
        activeCategories,
        totalVarieties: totalConfiguredVarieties,
        usedVarieties: overallVarietyMap.size,
        totalReports,
        pendingReports
      },
      users: {
        sellers: sellers.length,
        buyers: buyers.length,
        active: activeUsers,
        blocked: blockedUsers,
        newThisMonth: newUsersThisMonth
      },
      adsByStatus: {
        approved: approvedAds,
        pending: pendingAds,
        rejected: rejectedAds,
        organic: organicAds,
        conventional: Math.max(0, ads.length - organicAds)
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
    const admin = await User.findById(req.user.id).select('-password');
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
    const { displayName, notificationEmail } = req.body;
    const admin = await User.findById(req.user.id);
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    if (displayName) admin.fullName = displayName;
    if (notificationEmail) admin.email = notificationEmail;

    await admin.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      displayName: admin.fullName || admin.username,
      notificationEmail: admin.email
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating settings', error: error.message });
  }
};

module.exports = {
  getDashboardStats,
  getAllUsers,
  getUserById,
  updateUserStatus,
  getPendingAds,
  moderateAd,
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
};