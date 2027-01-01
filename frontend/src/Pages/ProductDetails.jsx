import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  FiMapPin,
  FiMessageSquare,
  FiAlertCircle,
  FiCheckCircle,
  FiChevronRight,
  FiBox,
  FiAward,
  FiArrowLeft,
  FiPhone,
  FiEyeOff,
  FiTrash2,
  FiXCircle,
  FiStar
} from 'react-icons/fi';
import Nav from '../Components/Nav';
import Swal from 'sweetalert2';
import Sidebar from './Seller/Components/Sidebar';
import AdminSidebar from './Admin/Components/AdminSidebar';

const API_BASE_URL = 'http://localhost:5000';

const resolveImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  return `${API_BASE_URL}/${trimmed.replace(/^\/+/, '')}`;
};

const extractAvatar = (obj) => {
  if (!obj || typeof obj !== 'object') return '';
  return resolveImageUrl(
    obj.profileImage || obj.profilePicture || obj.profilePic || obj.avatar || obj.photo || ''
  );
};

const normalizeStatus = (status) => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'approved' || s === 'active') return 'approved';
  if (s === 'hidden') return 'hidden';
  if (s === 'rejected') return 'rejected';
  if (s === 'pending' || s === '') return 'pending';
  return 'other';
};

const STATUS_BADGE_META = {
  pending: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-800 border-amber-200'
  },
  approved: {
    label: 'Live',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200'
  },
  hidden: {
    label: 'Hidden',
    className: 'bg-slate-200 text-slate-800 border-slate-300'
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-red-100 text-red-700 border-red-200'
  },
  other: {
    label: 'Other',
    className: 'bg-gray-100 text-gray-700 border-gray-200'
  }
};

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [product, setProduct] = useState(null);
  const [liveSellerProfile, setLiveSellerProfile] = useState(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [adminProcessing, setAdminProcessing] = useState(false);

  // Read referring category if passed from marketplace
  const cameFromCategory = location.state?.category;

  // Extract user identity and role from token, redirect unauthorized users
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login', {
        state: { from: `/listings/${id}` },
        replace: true
      });
      return;
    }

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      setCurrentUserId(payload.id || payload._id);
      setCurrentUserRole(payload.role);

      // Only allow buyers, sellers, or admins
      if (payload.role !== 'buyer' && payload.role !== 'seller' && payload.role !== 'admin') {
        navigate('/login', {
          state: { from: `/listings/${id}` },
          replace: true
        });
      }
    } catch (err) {
      console.error('Failed to parse auth token:', err);
      navigate('/login', { replace: true });
    }
  }, [id, navigate]);

  // Fetch latest seller profile updates (avatar, verification status, rating)
  useEffect(() => {
    const sellerObj =
      product?.seller_id && typeof product.seller_id === 'object' ? product.seller_id : null;
    const sellerId = sellerObj?._id || product?.seller_id;

    // Clear stale seller data when switching between listings
    setLiveSellerProfile(null);
    setAvatarLoadError(false);

    if (!sellerId) return;

    let isCancelled = false;

    const syncSellerProfile = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/sellers/${sellerId}`);
        if (!isCancelled && res.data) {
          const baseProfile = res.data.seller || res.data.user || res.data;
          const resolvedVerified =
            res.data.isVerified !== undefined
              ? res.data.isVerified
              : res.data.seller?.isVerified !== undefined
              ? res.data.seller.isVerified
              : res.data.user?.isVerified;

          setLiveSellerProfile({
            ...baseProfile,
            ...(resolvedVerified !== undefined ? { isVerified: resolvedVerified } : {}),
            rating:
              res.data.rating ??
              res.data.avgRating ??
              baseProfile?.rating ??
              baseProfile?.avgRating ??
              0,
            reviewCount:
              res.data.reviewCount ??
              baseProfile?.reviewCount ??
              0
          });
          setAvatarLoadError(false);
        }
      } catch (err) {
        console.warn('Could not sync live seller profile:', err.message);
      }
    };

    syncSellerProfile();

    return () => {
      isCancelled = true;
    };
  }, [product]);

  // Track buyer view
  useEffect(() => {
    const trackView = async () => {
      const token = localStorage.getItem('token');
      if (!token || !id || currentUserRole !== 'buyer') return;

      try {
        await axios.post(
          `http://localhost:5000/api/advertisements/${id}/view`,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch (err) {
        console.error('View tracking failed:', err);
      }
    };

    trackView();
  }, [id, currentUserRole]);

  // Fetch advertisement details from Express backend
  useEffect(() => {
    const fetchAdvertisement = async () => {
      try {
        setLoading(true);
        let res;
        try {
          res = await axios.get(`http://localhost:5000/api/advertisement/${id}`);
        } catch (err) {
          res = await axios.get(`http://localhost:5000/api/advertisements/${id}`);
        }

        if (res.data?.success && res.data?.advertisement) {
          const ad = res.data.advertisement;
          setProduct(ad);
          if (Array.isArray(ad.images) && ad.images.length > 0) {
            setSelectedImage(ad.images[0]);
          }
        }
      } catch (error) {
        console.error('Failed to load harvest details:', error);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchAdvertisement();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col w-full font-sans">
        <header className="w-full">
          <Nav />
        </header>
        <div className="flex-1 flex flex-col items-center justify-center py-24">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-sm font-semibold text-gray-600">Loading harvest details...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-white flex flex-col w-full font-sans">
        <header className="w-full">
          <Nav />
        </header>
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-24">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Listing Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">This harvest item is no longer active or available.</p>
          <button
            onClick={() => navigate('/products')}
            className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold rounded-xl shadow-xs transition cursor-pointer"
          >
            Back to Products
          </button>
        </div>
      </div>
    );
  }

  // Check ownership and admin roles
  const sellerObj = product.seller_id && typeof product.seller_id === 'object' ? product.seller_id : null;
  const sellerId = sellerObj?._id || product.seller_id;
  const isOwner = Boolean(
    currentUserId &&
    sellerId &&
    String(currentUserId) === String(sellerId) &&
    currentUserRole === 'seller'
  );
  const isAdmin = currentUserRole === 'admin';
  const hasSidebar = isOwner || isAdmin;

  const statusKey = normalizeStatus(product.status);
  const statusMeta = STATUS_BADGE_META[statusKey] || STATUS_BADGE_META.other;

  // Process images and metadata
  const displayImages = (product.images || []).slice(0, 5);
  const activeMainImage =
    selectedImage ||
    displayImages[0] ||
    'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=800&q=80';

  const formattedDate = product.harvestDate
    ? new Date(product.harvestDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Available Now';

  // Safe fallbacks prioritizing liveSellerProfile when available
  const sellerName =
    liveSellerProfile?.fullName ||
    liveSellerProfile?.username ||
    sellerObj?.fullName ||
    sellerObj?.username ||
    sellerObj?.email ||
    'FarmNet Seller';
  const sellerLocation =
    liveSellerProfile?.farmAddress ||
    sellerObj?.farmAddress ||
    liveSellerProfile?.district ||
    sellerObj?.district ||
    product.district ||
    'Sri Lanka';
  const sellerPhone =
    liveSellerProfile?.contactNumber ||
    liveSellerProfile?.phone ||
    sellerObj?.contactNumber ||
    sellerObj?.phone ||
    '';
  const sellerAvatar = extractAvatar(liveSellerProfile) || extractAvatar(sellerObj);

  // Strict verified check: only show Verified badge when isVerified is explicitly true
  const isSellerVerified =
    liveSellerProfile?.isVerified !== undefined
      ? liveSellerProfile.isVerified === true
      : sellerObj?.isVerified === true;

  // Live seller rating & review count
  const rawRating = Number(
    liveSellerProfile?.rating ?? liveSellerProfile?.avgRating ?? sellerObj?.rating ?? 0
  );
  const rawReviewCount = Number(
    liveSellerProfile?.reviewCount ?? sellerObj?.reviewCount ?? 0
  );
  const sellerRating = Number.isFinite(rawRating) && rawRating > 0 ? rawRating : 0;
  const sellerReviewCount =
    Number.isFinite(rawReviewCount) && rawReviewCount > 0 ? Math.floor(rawReviewCount) : 0;

  // Navigate to admin user details view for admins, public seller profile for buyers/sellers
  const handleSellerCardClick = () => {
    if (isAdmin) {
      if (sellerId) {
        navigate(`/admin/users/${sellerId}`);
      } else {
        navigate('/admin/users');
      }
      return;
    }

    if (sellerId) {
      navigate(`/seller-profile/${sellerId}`);
    } else {
      navigate('/seller-profile');
    }
  };

  // Admin moderation actions synced with listing status
  const handleAdminAction = async (action) => {
    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    if (action === 'approve' || action === 'restore') {
      try {
        setAdminProcessing(true);
        await axios.put(
          `http://localhost:5000/api/admin/ads/${product._id}/approve`,
          {},
          authConfig
        );
        await Swal.fire(
          action === 'restore' ? 'Restored!' : 'Approved!',
          'The ad is now live on the marketplace.',
          'success'
        );
        navigate('/admin/ads');
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Could not approve listing.', 'error');
      } finally {
        setAdminProcessing(false);
      }
      return;
    }

    if (action === 'hide') {
      const confirm = await Swal.fire({
        title: 'Hide Advertisement?',
        text: 'This listing will be removed from public view immediately. You can restore it later.',
        input: 'textarea',
        inputLabel: 'Reason (optional)',
        inputPlaceholder: 'Enter a note explaining why this ad is hidden...',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#475569',
        cancelButtonColor: '#6b7280',
        confirmButtonText: 'Yes, Hide'
      });
      if (!confirm.isConfirmed) return;

      try {
        setAdminProcessing(true);
        await axios.put(
          `http://localhost:5000/api/admin/ads/${product._id}/hide`,
          { moderationReason: typeof confirm.value === 'string' ? confirm.value.trim() : '' },
          authConfig
        );
        await Swal.fire('Hidden', 'The ad has been hidden from the marketplace.', 'info');
        navigate('/admin/ads');
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Could not hide listing.', 'error');
      } finally {
        setAdminProcessing(false);
      }
      return;
    }

    if (action === 'reject') {
      const confirm = await Swal.fire({
        title: 'Reject Advertisement?',
        text: 'This listing will be marked as rejected and kept off the marketplace.',
        input: 'textarea',
        inputLabel: 'Reason (optional)',
        inputPlaceholder: 'Enter a note explaining why this ad is rejected...',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#6b7280',
        confirmButtonText: 'Yes, Reject'
      });
      if (!confirm.isConfirmed) return;

      try {
        setAdminProcessing(true);
        await axios.put(
          `http://localhost:5000/api/admin/ads/${product._id}/reject`,
          { moderationReason: typeof confirm.value === 'string' ? confirm.value.trim() : '' },
          authConfig
        );
        await Swal.fire('Rejected', 'The ad has been rejected.', 'info');
        navigate('/admin/ads');
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Could not reject listing.', 'error');
      } finally {
        setAdminProcessing(false);
      }
      return;
    }

    if (action === 'delete') {
      const confirm = await Swal.fire({
        title: 'Delete Permanently?',
        text: 'This will permanently delete the listing and its images. This action cannot be undone.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#6b7280',
        confirmButtonText: 'Yes, Delete'
      });
      if (!confirm.isConfirmed) return;

      try {
        setAdminProcessing(true);
        await axios.delete(
          `http://localhost:5000/api/admin/ads/${product._id}`,
          authConfig
        );
        await Swal.fire('Deleted', 'The listing has been permanently deleted.', 'success');
        navigate('/admin/ads');
      } catch (err) {
        Swal.fire('Error', err.response?.data?.message || 'Could not delete listing.', 'error');
      } finally {
        setAdminProcessing(false);
      }
    }
  };

  const handleReportListing = () => {
    const token = localStorage.getItem('token');
    const targetState = {
      itemType: 'Advertisement',
      reportedItem: product?._id || id,
      listingTitle: product?.title,
      sellerName: product?.seller?.name || product?.seller_id?.fullName,
    };

    if (!token) {
      navigate('/login', { state: { from: '/report', reportContext: targetState } });
      return;
    }

    navigate('/report', { state: targetState });
  };

  return (
    <div className={`flex w-full font-sans ${hasSidebar ? 'h-screen overflow-hidden flex-row bg-gray-50' : 'min-h-screen overflow-x-hidden flex-col bg-white'}`}>
      {/* Dynamic Navigation Shell */}
      {isAdmin ? (
        <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
          <AdminSidebar />
        </div>
      ) : isOwner ? (
        <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
          <Sidebar />
        </div>
      ) : (
        <header className="w-full">
          <Nav />
        </header>
      )}

      {/* Main Container */}
      <main className={`flex-1 w-full ${hasSidebar ? 'h-screen overflow-y-auto overflow-x-hidden min-w-0 p-6 sm:p-8 lg:p-10' : 'px-4 sm:px-8 lg:px-12 2xl:px-16 py-6 sm:py-8'}`}>
        {/* Dynamic Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6 sm:mb-8">
          <nav className="flex items-center space-x-2 text-xs sm:text-sm font-medium text-gray-500">
            {isAdmin ? (
              <Link to="/admin/ads" className="hover:text-emerald-700 transition flex items-center gap-1 font-semibold">
                <FiArrowLeft className="text-sm" /> Ad Moderation
              </Link>
            ) : isOwner ? (
              <Link to="/dashboard" className="hover:text-emerald-700 transition flex items-center gap-1 font-semibold">
                <FiArrowLeft className="text-sm" /> Dashboard
              </Link>
            ) : (
              <Link to="/products" className="hover:text-emerald-700 transition font-semibold">
                Products
              </Link>
            )}

            <FiChevronRight className="text-gray-400 text-xs shrink-0" />

            {(cameFromCategory || product.category) && (
              <>
                <Link
                  to={`/products?category=${encodeURIComponent(cameFromCategory || product.category)}`}
                  className="hover:text-emerald-700 transition"
                >
                  {cameFromCategory || product.category}
                </Link>
                <FiChevronRight className="text-gray-400 text-xs shrink-0" />
              </>
            )}

            <span className="text-gray-900 font-semibold truncate max-w-xs sm:max-w-md">
              {product.title}
            </span>
          </nav>

          {isAdmin ? (
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-3 py-1 rounded-full border ${statusMeta.className}`}>
                {statusKey === 'other' ? product.status || statusMeta.label : statusMeta.label}
              </span>
              <span className="text-xs font-bold bg-purple-100 text-purple-800 px-3 py-1 rounded-full border border-purple-200">
                Admin Moderation View
              </span>
            </div>
          ) : isOwner ? (
            <span className="text-xs font-bold bg-amber-100 text-amber-800 px-3 py-1 rounded-full border border-amber-200">
              Seller Dashboard View
            </span>
          ) : null}
        </div>

        {/* Product Showcase: 7:5 Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10 items-start mb-14 sm:mb-18">
          {/* Left Column: Proportional, Uncropped Image Frame */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative w-full h-[380px] sm:h-[440px] rounded-2xl overflow-hidden bg-slate-900/[0.03] border border-gray-200/90 shadow-xs flex items-center justify-center p-3">
              {/* Ambient blurred backdrop fill */}
              <img
                src={activeMainImage}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover blur-xl opacity-20 scale-110 pointer-events-none"
              />

              {/* Uncropped main photo */}
              <img
                src={activeMainImage}
                alt={product.title}
                className="relative z-10 max-h-full max-w-full object-contain rounded-xl drop-shadow-sm transition-all duration-300"
              />

              {product.isOrganic && (
                <div className="absolute top-4 left-4 z-20">
                  <span className="text-[10px] font-extrabold px-3 py-1 rounded-md tracking-wider text-white bg-emerald-600 shadow-md">
                    ORGANIC
                  </span>
                </div>
              )}
            </div>

            {/* Thumbnails Row */}
            {displayImages.length > 1 && (
              <div className="w-full grid grid-cols-5 gap-3">
                {displayImages.map((img, idx) => {
                  const isActive = activeMainImage === img;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImage(img)}
                      className={`aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer p-0.5 bg-gray-50 ${
                        isActive
                          ? 'border-emerald-600 scale-[1.03] shadow-xs'
                          : 'border-gray-200 hover:border-emerald-300 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover rounded-lg" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Title, Pricing, Seller Card, Action Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
                {product.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2.5 mt-3">
                <span className="bg-emerald-50 text-emerald-800 text-xs sm:text-sm font-semibold px-3 py-1 rounded-lg">
                  Variety: {product.variety || 'Standard'}
                </span>
                <span className="inline-flex items-center text-xs sm:text-sm text-gray-500 font-medium">
                  <FiMapPin className="text-emerald-600 mr-1 shrink-0" />
                  {product.district || 'Sri Lanka'}
                </span>
              </div>
            </div>

            {/* Expected Market Price Card */}
            <div className="bg-[#0b533f] text-white rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
              <div>
                <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-widest block mb-1">
                  Expected Market Price
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl sm:text-4xl font-black tracking-tight">
                    Rs. {product.pricePerUnit || product.price || 0}
                  </span>
                  <span className="text-sm sm:text-base font-semibold text-emerald-200">
                    /{product.unit || 'kg'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-emerald-700/60">
                <div>
                  <span className="text-xs text-emerald-300 block mb-0.5">Stock Available</span>
                  <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                    {product.quantity} {product.unit || 'kg'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-emerald-300 block mb-0.5">Harvest Date</span>
                  <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                    {formattedDate}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Cultivator Card */}
            <div
              onClick={handleSellerCardClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSellerCardClick();
                }
              }}
              className="bg-white hover:bg-emerald-50/30 border-2 border-gray-200 hover:border-emerald-600/70 rounded-2xl px-4 sm:px-8 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 shadow-sm hover:shadow-lg transition-all duration-300 cursor-pointer group"
            >
              <div className="flex items-center gap-4 sm:gap-5 min-w-0 flex-1">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xl ring-2 ring-emerald-600/30 group-hover:ring-emerald-600 group-hover:scale-105 transition-all duration-300 shrink-0 overflow-hidden shadow-xs">
                  {sellerAvatar && !avatarLoadError ? (
                    <img
                      src={sellerAvatar}
                      alt={sellerName}
                      onError={() => setAvatarLoadError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{sellerName.charAt(0).toUpperCase() || 'F'}</span>
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base sm:text-lg font-black text-gray-900 group-hover:text-emerald-800 transition truncate">
                      {sellerName}
                    </h3>
                    {isSellerVerified && (
                      <span
                        title="Verified Seller"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0"
                      >
                        <FiCheckCircle className="text-emerald-600 text-xs shrink-0" />
                        Verified
                      </span>
                    )}
                  </div>

                  {/* Live Seller Rating */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {sellerReviewCount > 0 ? (
                      <>
                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          aria-label={`Rated ${sellerRating.toFixed(1)} out of 5`}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <FiStar
                              key={star}
                              className={`text-xs ${
                                star <= Math.round(sellerRating)
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="font-bold text-gray-800">
                          {sellerRating.toFixed(1)}
                        </span>
                        <span className="text-gray-500 font-medium">
                          ({sellerReviewCount} {sellerReviewCount === 1 ? 'review' : 'reviews'})
                        </span>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-gray-400 font-medium">
                        <FiStar className="text-xs text-gray-300 shrink-0" />
                        No reviews yet
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-gray-500 font-medium truncate">
                    Farm: {sellerLocation}
                  </p>

                  {sellerPhone && (
                    <p className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                      <FiPhone className="text-xs shrink-0" /> {sellerPhone}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-gray-100 shrink-0">
                {/* Ad Status Badge */}
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border whitespace-nowrap ${statusMeta.className}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {statusKey === 'other' ? product.status || statusMeta.label : statusMeta.label}
                </span>

                {/* Profile Navigation Button */}
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-800 bg-emerald-100/80 group-hover:bg-emerald-700 group-hover:text-white px-3.5 py-2 rounded-xl transition duration-300 shadow-2xs whitespace-nowrap">
                  <span>View Profile</span>
                  <FiChevronRight className="text-sm shrink-0" />
                </div>
              </div>
            </div>

            {/* Admin Moderation Reason Notice (Hidden / Rejected only) */}
            {isAdmin && ['hidden', 'rejected'].includes(statusKey) && product.moderationReason && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700">
                <span className="font-bold">Moderation reason:</span> {product.moderationReason}
              </div>
            )}

            {/* Conditional Action Controls */}
            {isAdmin ? (
              <div className="space-y-3 pt-2">
                {statusKey === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('approve')}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiCheckCircle className="text-base" />
                      {adminProcessing ? 'Processing...' : 'Approve Advertisement'}
                    </button>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('reject')}
                      className="w-full py-3.5 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-600 border border-red-200 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiXCircle className="text-base" />
                      Reject Advertisement
                    </button>
                  </>
                )}

                {statusKey === 'approved' && (
                  <>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('hide')}
                      className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 border border-slate-300 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiEyeOff className="text-base" />
                      {adminProcessing ? 'Processing...' : 'Hide Advertisement'}
                    </button>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('delete')}
                      className="w-full py-3.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiTrash2 className="text-base" />
                      Delete Permanently
                    </button>
                  </>
                )}

                {statusKey === 'hidden' && (
                  <>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('restore')}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiCheckCircle className="text-base" />
                      {adminProcessing ? 'Processing...' : 'Restore Advertisement'}
                    </button>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('delete')}
                      className="w-full py-3.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiTrash2 className="text-base" />
                      Delete Permanently
                    </button>
                  </>
                )}

                {(statusKey === 'rejected' || statusKey === 'other') && (
                  <>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('approve')}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiCheckCircle className="text-base" />
                      {adminProcessing ? 'Processing...' : 'Approve Advertisement'}
                    </button>
                    <button
                      type="button"
                      disabled={adminProcessing}
                      onClick={() => handleAdminAction('delete')}
                      className="w-full py-3.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FiTrash2 className="text-base" />
                      Delete Permanently
                    </button>
                  </>
                )}
              </div>
            ) : isOwner ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="w-full py-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-base font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
              >
                <FiArrowLeft /> Back to Seller Dashboard
              </button>
            ) : (
              <>
                <div className="relative w-full">
                  <span className="absolute -inset-1 bg-emerald-500 rounded-2xl blur-md opacity-60 animate-pulse pointer-events-none"></span>

                  <button
                    type="button"
                    onClick={async () => {
                      const token = localStorage.getItem('token');

                      if (!token) {
                        navigate('/login', {
                          state: { from: `/listings/${product._id}` }
                        });
                        return;
                      }

                      if (!currentUserId || !sellerId) {
                        alert('User ID or Seller ID is missing!');
                        return;
                      }

                      try {
                        const response = await axios.post(
                          'http://localhost:5000/api/chat/conversation',
                          {
                            buyerId: currentUserId,
                            sellerId: sellerId,
                            productId: product._id
                          },
                          {
                            headers: {
                              Authorization: `Bearer ${token}`
                            }
                          }
                        );

                        if (response.data.success) {
                          if (currentUserRole === 'buyer' && id) {
                            axios
                              .post(
                                `http://localhost:5000/api/advertisements/${id}/chat-click`,
                                {},
                                { headers: { Authorization: `Bearer ${token}` } }
                              )
                              .catch(() => {});
                          }
                          const chatUrl = `/chat?recipient=${sellerId}&product=${product._id}&name=${encodeURIComponent(sellerName)}&image=${encodeURIComponent(sellerAvatar || '')}`;
                          navigate(chatUrl);
                        }
                      } catch (error) {
                        console.error(
                          'Failed to create conversation:',
                          error.response?.data || error
                        );
                      }
                    }}
                    className="relative w-full py-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-base font-bold shadow-xl shadow-emerald-900/30 transition-all duration-200 flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.98] overflow-hidden group"
                  >
                    <span className="absolute top-0 left-0 w-1/3 h-full bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-25deg] pointer-events-none animate-[shimmer_2.5s_infinite]"></span>
                    <FiMessageSquare className="text-xl animate-bounce group-hover:scale-110 transition-transform shrink-0" />
                    <span className="tracking-wide">Chat with Seller</span>
                  </button>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={handleReportListing}
                    className="inline-flex items-center text-xs font-medium text-gray-400 hover:text-gray-600 transition cursor-pointer"
                  >
                    <FiAlertCircle className="mr-1.5 text-sm" />
                    Report this listing
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Description Section */}
        <section className="mb-14">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-1.5 h-6 bg-emerald-600 rounded-full"></div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              Description
            </h2>
          </div>

          <div className="bg-gradient-to-br from-white via-emerald-50/15 to-white border border-gray-200/80 rounded-3xl p-6 sm:p-8 shadow-xs">
            <p className="text-base sm:text-[17px] text-gray-700 leading-relaxed font-normal whitespace-pre-line">
              {product.description || 'No detailed description provided by the cultivator.'}
            </p>
          </div>
        </section>

        {/* Specifications Section */}
        <section className="mb-14">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-1.5 h-6 bg-emerald-600 rounded-full"></div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              Crop Specifications
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-7 shadow-xs">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                <FiAward className="text-xl" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2">
                Organic Level
              </h3>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {product.organicLevel || (product.isOrganic ? '100% Organically grown crop with natural fertilizers.' : 'Standard conventional crop production.')}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-7 shadow-xs">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                <FiBox className="text-xl" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2">
                Packaging
              </h3>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {product.packaging || 'Standard wholesale agricultural packaging.'}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Looping Light Sweep Keyframes used for chat */}
      <style>{`
        @keyframes shimmer {
          0% {
            transform: translateX(-150%) skewX(-25deg);
          }
          100% {
            transform: translateX(450%) skewX(-25deg);
          }
        }
      `}</style>
    </div>
  );
};

export default ProductDetails;