import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import { Filter, Ban, Trash2, Lock, BadgeCheck, Clock } from 'lucide-react';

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

const getSellerName = (ad) => {
  const seller = ad?.seller_id && typeof ad.seller_id === 'object' ? ad.seller_id : null;
  return seller?.fullName || seller?.username || seller?.email || ad?.sellerName || 'Unknown Seller';
};

const isUserBlocked = (user) => user?.isActive === false || user?.status === 'Blocked';

const getUserStatusMeta = (user) => {
  const blocked = isUserBlocked(user);
  const isSeller = (user?.role || '').toLowerCase() === 'seller';
  const isVerified = isSeller && user?.isVerified === true;

  if (blocked) {
    return {
      label: 'Blocked',
      title: isVerified ? 'Account blocked (previously verified seller)' : 'Account is blocked',
      className: 'bg-red-50 text-red-700 border-red-200',
      dotClass: 'bg-red-500',
      showVerifiedIcon: false
    };
  }

  if (isSeller) {
    return isVerified
      ? {
          label: 'Verified',
          title: 'Verified seller',
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dotClass: '',
          showVerifiedIcon: true
        }
      : {
          label: 'Not Verified',
          title: 'Seller is not verified',
          className: 'bg-gray-100 text-gray-600 border-gray-200',
          dotClass: 'bg-gray-400',
          showVerifiedIcon: false
        };
  }

  return {
    label: 'Active',
    title: 'Active buyer account',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    showVerifiedIcon: false
  };
};

const AdminDashboard = () => {
  const navigate = useNavigate();

  // State for storing dashboard statistics
  const [dashboardStats, setDashboardStats] = useState({
    totalUsers: 0,
    totalSellers: 0,
    verifiedSellers: 0,
    pendingVerifications: 0,
    registeredBuyers: 0,
    activeListings: 0,
    pendingAds: 0
  });

  // State for storing recent users and pending advertisements
  const [recentUsers, setRecentUsers] = useState([]);
  const [pendingAds, setPendingAds] = useState([]);

  // Filter & Search States
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('All');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Fetch initial data when the component mounts
  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      };

      const [statsRes, usersRes, adsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/stats`, { headers }),
        fetch(`${API_BASE_URL}/api/admin/users`, { headers }),
        fetch(`${API_BASE_URL}/api/admin/ads/pending`, { headers })
      ]);

      // 1. Stats from Backend
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setDashboardStats({
          totalUsers: Number(statsData.totalUsers ?? statsData.totalCount ?? 0),
          totalSellers: Number(statsData.totalSellers ?? 0),
          verifiedSellers: Number(
            statsData.verifiedSellers ?? statsData.sellersCount ?? statsData.verifiedCount ?? 0
          ),
          pendingVerifications: Number(statsData.pendingVerifications ?? 0),
          registeredBuyers: Number(statsData.registeredBuyers ?? statsData.buyersCount ?? 0),
          activeListings: Number(statsData.activeListings ?? statsData.listingsCount ?? 0),
          pendingAds: Number(statsData.pendingAds ?? 0)
        });
      }

      // 2. Recent Users from Backend
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setRecentUsers(Array.isArray(usersData) ? usersData : usersData?.users || []);
      }

      // 3. Pending Ads from Backend
      if (adsRes.ok) {
        const adsData = await adsRes.json();
        setPendingAds(Array.isArray(adsData) ? adsData : adsData?.ads || []);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  // Handler for user management actions (block, unblock, delete)
  const handleUserAction = async (e, userId, action, userName = 'this user') => {
    e.stopPropagation(); // Keep Block/Unblock/Delete click from opening /admin/users/:id

    if (action === 'delete' && !window.confirm(`Are you sure you want to delete ${userName}?`)) {
      return;
    }
    if (action === 'block' && !window.confirm(`Are you sure you want to block ${userName}?`)) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/${action}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.message || `Could not ${action} user.`);
        return;
      }

      fetchDashboardData();
    } catch (error) {
      console.error(`Error executing ${action} on user:`, error);
      alert(`Server error while trying to ${action} user.`);
    }
  };

  // Handler for ad moderation actions (approve, reject)
  const handleAdAction = async (e, adId, action) => {
    e.stopPropagation(); // Keep Approve/Reject click from opening /listings/:id
    if (action === 'reject' && !window.confirm('Are you sure you want to reject this advertisement?')) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/ads/${adId}/${action}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.message || `Could not ${action} advertisement.`);
        return;
      }

      fetchDashboardData();
    } catch (error) {
      console.error(`Error executing ${action} on ad:`, error);
      alert(`Server error while trying to ${action} advertisement.`);
    }
  };

  const query = searchTerm.trim().toLowerCase();

  // Filter Logic for Users Table (Role + Global Search)
  const filteredUsers = Array.isArray(recentUsers)
    ? recentUsers.filter((user) => {
        const matchesRole =
          filterRole === 'All' || user.role?.toLowerCase() === filterRole.toLowerCase();
        if (!matchesRole) return false;
        if (!query) return true;

        const statusLabel = getUserStatusMeta(user).label.toLowerCase();

        return (
          user.name?.toLowerCase().includes(query) ||
          user.email?.toLowerCase().includes(query) ||
          user.role?.toLowerCase().includes(query) ||
          statusLabel.includes(query)
        );
      })
    : [];

  // Filter Logic for Moderation Queue (Global Search)
  const filteredPendingAds = Array.isArray(pendingAds)
    ? pendingAds.filter((ad) => {
        if (!query) return true;
        return (
          ad.title?.toLowerCase().includes(query) ||
          ad.category?.toLowerCase().includes(query) ||
          ad.variety?.toLowerCase().includes(query) ||
          ad.district?.toLowerCase().includes(query) ||
          getSellerName(ad).toLowerCase().includes(query)
        );
      })
    : [];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans">
      {/* Reusable Sidebar Component (Locked) */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        {/* Header Section */}
        <header className="relative z-30 shrink-0 bg-white px-8 py-6 flex justify-between items-start border-b border-gray-100">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">Admin Stewardship</h1>
            <p className="text-gray-500 text-sm mt-1">Real-time marketplace oversight and control center.</p>
          </div>
          <div className="flex items-center gap-4 mt-2">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
            <AdminNotificationBell />
          </div>
        </header>

        <div className="p-8 space-y-6">
          {/* Top Statistics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            <Link
              to="/admin/users"
              className="block bg-white p-6 rounded-xl border border-gray-200 hover:border-green-400 shadow-sm transition-colors"
            >
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Total Users</p>
              <h2 className="text-3xl font-bold text-green-700">{dashboardStats.totalUsers}</h2>
              <p className="text-xs text-green-600 mt-2 font-medium">
                {dashboardStats.totalSellers} sellers • {dashboardStats.registeredBuyers} buyers
              </p>
            </Link>

            <Link
              to="/admin/users?tab=verifications"
              className="block bg-white p-6 rounded-xl border border-gray-200 hover:border-emerald-400 shadow-sm transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Verified Sellers
                </p>
                {dashboardStats.pendingVerifications > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                    <Clock size={12} />
                    {dashboardStats.pendingVerifications} pending
                  </span>
                )}
              </div>
              <h2 className="text-3xl font-bold text-gray-900">{dashboardStats.verifiedSellers}</h2>
              <p className="text-xs text-gray-500 mt-2 font-medium">
                Of {dashboardStats.totalSellers} registered sellers
              </p>
            </Link>

            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Registered Buyers</p>
              <h2 className="text-3xl font-bold text-gray-900">{dashboardStats.registeredBuyers}</h2>
              <p className="text-xs text-green-600 mt-2 font-medium">
                Platform reach
              </p>
            </div>

            <Link
              to="/admin/ads"
              className="block bg-white p-6 rounded-xl border border-gray-200 hover:border-green-400 shadow-sm transition-colors"
            >
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Active Listings</p>
              <h2 className="text-3xl font-bold text-green-700">{dashboardStats.activeListings}</h2>
              <p
                className={`text-xs mt-2 font-medium ${
                  dashboardStats.pendingAds > 0 ? 'text-amber-600' : 'text-gray-400'
                }`}
              >
                {dashboardStats.pendingAds > 0
                  ? `${dashboardStats.pendingAds} awaiting review`
                  : 'Live on marketplace'}
              </p>
            </Link>
          </div>

          {/* Main Dashboard Content Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* User Moderation Table Section */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col h-[500px]">
              <div className="p-5 flex flex-wrap justify-between items-center gap-3 border-b border-gray-200 relative">
                <div>
                  <h3 className="font-bold text-gray-900 text-lg">User Moderation</h3>
                  <p className="text-xs text-gray-500">Monitor and manage platform participants</p>
                </div>

                <div className="flex items-center gap-2">
                  {dashboardStats.pendingVerifications > 0 && (
                    <Link
                      to="/admin/users?tab=verifications"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors whitespace-nowrap"
                    >
                      <Clock size={14} />
                      Review Verifications ({dashboardStats.pendingVerifications})
                    </Link>
                  )}

                  {/* Working Filter Button & Dropdown Menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsFilterOpen(!isFilterOpen)}
                      className="flex items-center gap-2 border border-gray-200 px-3 py-1.5 rounded-lg text-sm text-gray-600 hover:bg-gray-50 font-medium transition-colors cursor-pointer"
                    >
                      <Filter size={16} /> Filter: {filterRole}
                    </button>

                    {isFilterOpen && (
                      <div className="absolute right-0 mt-2 w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setFilterRole('All');
                            setIsFilterOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 font-medium cursor-pointer"
                        >
                          All Users
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterRole('Seller');
                            setIsFilterOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 font-medium cursor-pointer"
                        >
                          Sellers
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterRole('Buyer');
                            setIsFilterOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 font-medium cursor-pointer"
                        >
                          Buyers
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 text-[11px] text-gray-500 uppercase tracking-wider bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-5 py-3 font-semibold">User</th>
                      <th className="px-5 py-3 font-semibold">Role</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredUsers.length > 0 ? (
                      filteredUsers.map((user) => {
                        const blocked = isUserBlocked(user);
                        const isSeller = (user.role || '').toLowerCase() === 'seller';
                        const statusMeta = getUserStatusMeta(user);

                        return (
                          <tr
                            key={user._id}
                            onClick={() => navigate(`/admin/users/${user._id}`)}
                            className="hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#1e293b] text-white flex items-center justify-center font-semibold text-sm shrink-0">
                                  {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-gray-900 truncate">{user.name}</p>
                                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`px-2 py-1 rounded-md text-xs font-semibold ${
                                  isSeller ? 'bg-[#d1fae5] text-green-800' : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                {user.role}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                title={statusMeta.title}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${statusMeta.className}`}
                              >
                                {statusMeta.showVerifiedIcon ? (
                                  <BadgeCheck size={13} />
                                ) : (
                                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                                )}
                                {statusMeta.label}
                              </span>
                            </td>
                            <td
                              className="px-5 py-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex justify-end gap-3 text-gray-400">
                                {!blocked ? (
                                  <button
                                    type="button"
                                    onClick={(e) => handleUserAction(e, user._id, 'block', user.name)}
                                    className="hover:text-orange-500 transition-colors cursor-pointer"
                                    title="Block User"
                                  >
                                    <Ban size={18} />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => handleUserAction(e, user._id, 'unblock', user.name)}
                                    className="hover:text-green-600 transition-colors cursor-pointer"
                                    title="Unblock User"
                                  >
                                    <Lock size={18} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => handleUserAction(e, user._id, 'delete', user.name)}
                                  className="hover:text-red-600 transition-colors cursor-pointer"
                                  title="Delete User"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="4" className="text-center py-8 text-gray-400 text-sm">
                          {query ? 'No users match your search.' : 'No users found for this filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {recentUsers.length > 0 && (
                <div className="p-4 border-t border-gray-200 text-center">
                  <Link to="/admin/users" className="text-sm font-semibold text-green-700 hover:text-green-800">
                    View All Users
                  </Link>
                </div>
              )}
            </div>

            {/* Ad Moderation Queue Section */}
            <div className="lg:col-span-1 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col h-[500px]">
              <div className="p-5 border-b border-gray-200">
                <h3 className="font-bold text-gray-900 text-lg">Moderation Queue</h3>
                <p className="text-xs text-gray-500 mt-1">
                  {query
                    ? `${filteredPendingAds.length} of ${pendingAds.length} Ads matching search`
                    : `${pendingAds.length} Ads awaiting review`}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {filteredPendingAds.length > 0 ? (
                  filteredPendingAds.map((ad) => (
                    <div
                      key={ad._id}
                      onClick={() => navigate(`/listings/${ad._id}`)}
                      className="border border-gray-200 rounded-lg p-3 shadow-sm hover:shadow-md hover:border-green-400 transition-all bg-white cursor-pointer"
                    >
                      <div className="flex gap-3 mb-3">
                        <img
                          src={getAdThumbnail(ad)}
                          alt={ad.title || 'Harvest'}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_AD_IMAGE;
                          }}
                          className="w-14 h-14 rounded-md object-cover bg-gray-100 border border-gray-100 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-gray-900 text-sm leading-tight truncate">
                            {ad.title || 'Untitled Listing'}
                          </h4>
                          <p className="text-xs text-gray-500 mt-1 truncate">
                            Listed by: <span className="font-medium text-gray-700">{getSellerName(ad)}</span>
                          </p>
                          <p className="text-[11px] text-emerald-700 font-semibold mt-0.5 truncate">
                            Rs. {ad.pricePerUnit ?? ad.price ?? 0} / {ad.unit || 'kg'}
                            {ad.quantity ? ` • ${ad.quantity} ${ad.unit || 'kg'}` : ''}
                            {ad.district ? ` • ${ad.district}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleAdAction(e, ad._id, 'approve')}
                          className="flex-1 bg-green-700 hover:bg-green-800 text-white py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleAdAction(e, ad._id, 'reject')}
                          className="flex-1 border border-red-500 text-red-600 hover:bg-red-50 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400 text-center py-8">
                    {query ? 'No ads match your search.' : 'No ads awaiting review.'}
                  </p>
                )}
              </div>

              {pendingAds.length > 0 && (
                <div className="p-4 border-t border-gray-200 text-center">
                  <Link to="/admin/ads" className="text-sm font-semibold text-green-700 hover:text-green-800">
                    View Queue Details
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Copyright/Footer Info */}
          <div className="pt-6 text-center text-[11px] text-gray-400 font-medium">
            © 2026 FarmNet Agricultural Marketplace. Internal Administrative Use Only. Version 4.2.0-Stewardship
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;