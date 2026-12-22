import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch from './Components/AdminGlobalSearch';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Calendar,
  ShieldCheck,
  CheckCircle,
  Ban,
  Lock,
  Trash2,
  AlertTriangle,
  User as UserIcon,
  Package,
  ExternalLink,
  X
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000';

const FALLBACK_AD_IMAGE =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23f3f4f6'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-family='sans-serif' font-size='9'%3ENo Img%3C/text%3E%3C/svg%3E";

const getImageUrl = (path) => {
  if (!path || typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const cleanPath = trimmed.replace(/\\/g, '/');
  return `${API_BASE_URL}${cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`}`;
};

const getAdThumbnail = (ad) => {
  const firstImage = Array.isArray(ad?.images) && ad.images.length > 0 ? ad.images[0] : '';
  return getImageUrl(firstImage) || getImageUrl(ad?.imageUrl) || FALLBACK_AD_IMAGE;
};

const getDisplayStatus = (user) => {
  if (user?.status) return user.status;
  if (user?.isActive === false) return 'Blocked';
  if (user?.isVerified === true) return 'Verified';
  return 'Pending';
};

const getStatusBadgeClasses = (status) => {
  const lower = (status || '').toLowerCase();
  if (lower === 'verified' || lower === 'approved' || lower === 'active') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (lower === 'blocked' || lower === 'rejected') {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  return 'bg-amber-50 text-amber-700 border-amber-200';
};

const ACTION_CONFIG = {
  verify: {
    title: 'Verify User Account',
    description: 'Mark this account as verified so they have full marketplace access.',
    confirmText: 'Yes, Verify',
    confirmClass: 'bg-emerald-600 hover:bg-emerald-700',
  },
  block: {
    title: 'Block User Account',
    description: 'This user will be restricted from accessing marketplace actions until unblocked.',
    confirmText: 'Yes, Block',
    confirmClass: 'bg-amber-600 hover:bg-amber-700',
  },
  unblock: {
    title: 'Unblock User Account',
    description: 'Restore access and mark this user account as verified.',
    confirmText: 'Yes, Unblock',
    confirmClass: 'bg-emerald-600 hover:bg-emerald-700',
  },
  delete: {
    title: 'Delete User Account',
    description: 'This action permanently removes the user account and cannot be undone.',
    confirmText: 'Yes, Delete',
    confirmClass: 'bg-red-600 hover:bg-red-700',
  },
};

const AdminUserDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [userAds, setUserAds] = useState([]);
  const [adStats, setAdStats] = useState({ total: 0, approved: 0, pending: 0, rejected: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }
  const [actionLoading, setActionLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // 'verify' | 'block' | 'unblock' | 'delete'
  const [currentAdminId, setCurrentAdminId] = useState(null);

  useEffect(() => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setCurrentAdminId(payload.id || payload._id || null);
      }
    } catch (err) {
      console.error('Failed to decode token:', err);
    }
  }, []);

  const fetchUserDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      const res = await fetch(`${API_BASE_URL}/api/admin/users/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || 'Failed to load user account details.');
        setUser(null);
        return;
      }

      const loadedUser = data.user || data;
      setUser(loadedUser);
      setUserAds(Array.isArray(data.ads) ? data.ads : []);
      setAdStats(
        data.adStats || {
          total: Array.isArray(data.ads) ? data.ads.length : 0,
          approved: 0,
          pending: 0,
          rejected: 0,
        }
      );
    } catch (err) {
      console.error('Error loading user profile:', err);
      setError('Server error while fetching user details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      // Clear stale UI state when navigating directly to another user via global search
      setFeedback(null);
      setPendingAction(null);
      setSearchTerm('');
      fetchUserDetails();
    }
  }, [id, fetchUserDetails]);

  const executeAdminAction = async (action) => {
    try {
      setActionLoading(true);
      setFeedback(null);
      const token = localStorage.getItem('token');

      const res = await fetch(`${API_BASE_URL}/api/admin/users/${id}/${action}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json().catch(() => ({}));
      setPendingAction(null);

      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data?.message || `Could not ${action} this user.`,
        });
        return;
      }

      if (action === 'delete') {
        navigate('/admin/users', { replace: true });
        return;
      }

      setFeedback({
        type: 'success',
        text: data?.message || `Action "${action}" completed successfully.`,
      });
      await fetchUserDetails();
    } catch (err) {
      console.error(`Error running ${action}:`, err);
      setPendingAction(null);
      setFeedback({
        type: 'error',
        text: `Server error while trying to ${action} user.`,
      });
    } finally {
      setActionLoading(false);
    }
  };

  const query = searchTerm.trim().toLowerCase();
  const filteredUserAds = Array.isArray(userAds)
    ? userAds.filter((ad) => {
        if (!query) return true;
        return (
          ad.title?.toLowerCase().includes(query) ||
          ad.category?.toLowerCase().includes(query) ||
          ad.variety?.toLowerCase().includes(query) ||
          ad.district?.toLowerCase().includes(query) ||
          ad.status?.toLowerCase().includes(query)
        );
      })
    : [];

  const displayName = user?.fullName || user?.name || user?.username || 'Unnamed User';
  const displayStatus = getDisplayStatus(user);
  const displayRole = user?.role || 'User';
  const displayPhone = user?.contactNumber || user?.phone || 'Not provided';
  const displayAddress = user?.farmAddress || user?.address || 'Not provided';
  const displayDistrict = user?.district || 'Not specified';
  const avatarUrl = getImageUrl(user?.profileImage || user?.avatar);
  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Not available';
  const isSelf = Boolean(currentAdminId && user?._id && String(currentAdminId) === String(user._id));
  const isBlocked = displayStatus.toLowerCase() === 'blocked';
  const isVerified = displayStatus.toLowerCase() === 'verified';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans relative">
      {/* Locked Admin Sidebar */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        {/* Top Header */}
        <header className="relative z-30 shrink-0 bg-white px-8 py-5 flex flex-wrap justify-between items-center gap-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/admin/users'))}
              className="flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-emerald-700 bg-gray-50 hover:bg-emerald-50 border border-gray-200 px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 leading-tight">User Account Oversight</h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Inspect account details, seller listings, and perform admin actions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
            <span className="text-xs font-bold bg-purple-100 text-purple-800 px-3 py-1.5 rounded-full border border-purple-200 flex items-center gap-1.5 shrink-0">
              <ShieldCheck size={14} /> Admin User View
            </span>
          </div>
        </header>

        <div className="p-8 space-y-6">
          {/* Action Feedback Banner */}
          {feedback && (
            <div
              className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-medium ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-1 hover:opacity-75 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-gray-200 rounded-xl p-16 text-center">
              <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm text-gray-500 font-medium">Loading user profile...</p>
            </div>
          ) : error || !user ? (
            <div className="bg-white border border-gray-200 rounded-xl p-12 text-center space-y-4">
              <p className="text-base font-bold text-gray-800">{error || 'User not found.'}</p>
              <button
                type="button"
                onClick={() => navigate('/admin/users')}
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                Go to User Management
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Profile, Details, and Listings */}
              <div className="lg:col-span-8 space-y-6">
                {/* Profile Summary Card */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-16 rounded-full bg-[#1e293b] text-white flex items-center justify-center text-2xl font-bold shrink-0 overflow-hidden border border-gray-200">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                      ) : (
                        <span>{displayName.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-gray-900 truncate">{displayName}</h2>
                      <p className="text-sm text-gray-500 truncate">{user.email}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-semibold capitalize ${
                            displayRole.toLowerCase() === 'seller'
                              ? 'bg-emerald-100 text-emerald-800'
                              : displayRole.toLowerCase() === 'admin'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {displayRole}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${getStatusBadgeClasses(
                            displayStatus
                          )}`}
                        >
                          {displayStatus}
                        </span>
                        {isSelf && (
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            Your Account
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-left sm:text-right text-xs text-gray-400 shrink-0">
                    <p className="uppercase font-semibold tracking-wider">User ID</p>
                    <p className="font-mono text-gray-600 mt-0.5 break-all">{user._id}</p>
                  </div>
                </div>

                {/* Account & Contact Information */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                  <h3 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <UserIcon size={18} className="text-emerald-700" /> Account & Contact Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <Mail size={12} /> Email Address
                      </p>
                      <p className="font-semibold text-gray-800 mt-1 break-all">{user.email || 'Not provided'}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <Phone size={12} /> Contact Number
                      </p>
                      <p className="font-semibold text-gray-800 mt-1">{displayPhone}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <MapPin size={12} /> District
                      </p>
                      <p className="font-semibold text-gray-800 mt-1">{displayDistrict}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-100">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <Calendar size={12} /> Joined Date
                      </p>
                      <p className="font-semibold text-gray-800 mt-1">{joinedDate}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-100 sm:col-span-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <MapPin size={12} /> Farm / Street Address
                      </p>
                      <p className="font-semibold text-gray-800 mt-1">{displayAddress}</p>
                    </div>
                  </div>
                </div>

                {/* User's Advertisements Section (Seller Activity) */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3">
                    <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Package size={18} className="text-emerald-700" /> Marketplace Listings (
                      {query ? `${filteredUserAds.length} of ${adStats.total}` : adStats.total})
                    </h3>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-md">
                        Approved: {adStats.approved}
                      </span>
                      <span className="bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md">
                        Pending: {adStats.pending}
                      </span>
                      <span className="bg-red-50 text-red-700 px-2.5 py-1 rounded-md">
                        Rejected: {adStats.rejected}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    {filteredUserAds.length > 0 ? (
                      filteredUserAds.map((ad) => (
                        <div
                          key={ad._id}
                          onClick={() => navigate(`/listings/${ad._id}`)}
                          className="border border-gray-200 rounded-lg p-3.5 flex items-center justify-between gap-4 hover:border-emerald-400 hover:bg-gray-50 transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={getAdThumbnail(ad)}
                              alt={ad.title || 'Harvest'}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = FALLBACK_AD_IMAGE;
                              }}
                              className="w-12 h-12 rounded-md object-cover bg-gray-100 border border-gray-100 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-gray-900 truncate">
                                {ad.title || 'Untitled Listing'}
                              </p>
                              <p className="text-xs text-gray-500 mt-0.5 truncate">
                                Rs. {ad.pricePerUnit ?? ad.price ?? 0} / {ad.unit || 'kg'}
                                {ad.quantity ? ` • ${ad.quantity} ${ad.unit || 'kg'}` : ''}
                                {ad.district ? ` • ${ad.district}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border capitalize ${getStatusBadgeClasses(
                                ad.status
                              )}`}
                            >
                              {ad.status || 'pending'}
                            </span>
                            <ExternalLink size={15} className="text-gray-400" />
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-400 text-center py-6">
                        {query
                          ? 'No listings match your search.'
                          : 'No advertisements posted by this account.'}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Admin Actions Panel */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Admin Actions</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Manage account standing and moderation status directly.
                    </p>
                  </div>

                  {isSelf && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800 font-medium">
                      You are viewing your own admin account. Block and Delete actions are disabled for safety.
                    </div>
                  )}

                  <div className="space-y-3 pt-1">
                    {/* Verify Account (visible if not verified and not blocked) */}
                    {!isVerified && !isBlocked && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setPendingAction('verify')}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                      >
                        <CheckCircle size={17} /> Verify Account
                      </button>
                    )}

                    {/* Block or Unblock Account */}
                    {!isBlocked ? (
                      <button
                        type="button"
                        disabled={actionLoading || isSelf}
                        onClick={() => setPendingAction('block')}
                        className="w-full py-3 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed text-amber-700 border border-amber-300 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Ban size={17} /> Block User
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setPendingAction('unblock')}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                      >
                        <Lock size={17} /> Unblock User
                      </button>
                    )}

                    {/* Delete Account */}
                    <div className="pt-3 border-t border-gray-100">
                      <button
                        type="button"
                        disabled={actionLoading || isSelf}
                        onClick={() => setPendingAction('delete')}
                        className="w-full py-3 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-600 border border-red-200 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Trash2 size={17} /> Delete Account
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Confirmation Modal */}
      {pendingAction && ACTION_CONFIG[pendingAction] && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1e293b] text-white w-full max-w-[400px] rounded-2xl p-6 shadow-2xl border border-gray-700 text-center">
            <h3 className="text-emerald-400 text-lg font-bold">
              {ACTION_CONFIG[pendingAction].title}
            </h3>

            <div className="my-5 flex flex-col items-center">
              <AlertTriangle size={32} className="text-amber-300 mb-2" />
              <p className="text-sm text-gray-200 font-medium">
                {ACTION_CONFIG[pendingAction].description}
              </p>
              <p className="text-xs text-gray-400 mt-2 truncate max-w-full">
                User: {displayName}
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => executeAdminAction(pendingAction)}
                className={`${ACTION_CONFIG[pendingAction].confirmClass} disabled:opacity-60 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors cursor-pointer`}
              >
                {actionLoading ? 'Processing...' : ACTION_CONFIG[pendingAction].confirmText}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setPendingAction(null)}
                className="bg-gray-700 hover:bg-gray-600 text-gray-200 font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUserDetails;