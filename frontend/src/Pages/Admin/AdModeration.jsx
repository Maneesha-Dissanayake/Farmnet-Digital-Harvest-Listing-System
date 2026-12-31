import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import {
  AlertTriangle,
  MapPin,
  EyeOff,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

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

// Normalize legacy casing/values so approved/active ads appear cleanly in the Live tab
const normalizeStatus = (status) => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'approved' || s === 'active') return 'approved';
  if (s === 'hidden') return 'hidden';
  if (s === 'rejected') return 'rejected';
  if (s === 'pending' || s === '') return 'pending';
  return 'other';
};

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const STATUS_TABS = [
  { key: 'pending', label: 'Pending Review' },
  { key: 'approved', label: 'Live / Approved' },
  { key: 'hidden', label: 'Hidden' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' }
];

const STATUS_META = {
  pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-700 border-amber-200'
  },
  approved: {
    label: 'Live',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  hidden: {
    label: 'Hidden',
    className: 'bg-slate-100 text-slate-700 border-slate-300'
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-red-50 text-red-700 border-red-200'
  },
  other: {
    label: 'Other',
    className: 'bg-gray-100 text-gray-600 border-gray-200'
  }
};

const MODAL_CONFIG = {
  reject: {
    title: 'Reject Advertisement',
    description: 'This listing will be marked as rejected and kept off the marketplace.',
    confirmText: 'Yes, Reject',
    confirmClass: 'bg-[#c5221f] hover:bg-red-700',
    iconClass: 'text-amber-200'
  },
  hide: {
    title: 'Hide Advertisement',
    description: 'This listing will be removed from public view immediately. You can restore it later.',
    confirmText: 'Yes, Hide',
    confirmClass: 'bg-slate-600 hover:bg-slate-500',
    iconClass: 'text-amber-200'
  },
  delete: {
    title: 'Delete Permanently',
    description: 'This will permanently delete the listing and its images. This action cannot be undone.',
    confirmText: 'Yes, Delete',
    confirmClass: 'bg-[#c5221f] hover:bg-red-700',
    iconClass: 'text-red-400'
  }
};

const AdModeration = () => {
  const navigate = useNavigate();
  const [allAds, setAllAds] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [confirmModal, setConfirmModal] = useState({ type: null, ad: null });

  const fetchAllAds = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      setActionError('');
      const token = localStorage.getItem('token');

      const response = await fetch(`${API_BASE_URL}/api/admin/ads`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setAllAds([]);
        setActionError(
          errData.message || `Could not load advertisements (HTTP ${response.status}).`
        );
        return;
      }

      const data = await response.json();
      setAllAds(Array.isArray(data) ? data : data?.ads || []);
    } catch (error) {
      console.error('Error fetching advertisements:', error);
      setAllAds([]);
      setActionError('Network error while loading advertisements.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllAds(true);
  }, [fetchAllAds]);

  // Execute approve, reject, hide, or permanent delete
  const handleAdAction = async (adId, action) => {
    try {
      setProcessingId(adId);
      setActionError('');
      const token = localStorage.getItem('token');

      let url = `${API_BASE_URL}/api/admin/ads/${adId}`;
      let method = 'PUT';

      if (action === 'approve') {
        url = `${API_BASE_URL}/api/admin/ads/${adId}/approve`;
      } else if (action === 'reject') {
        url = `${API_BASE_URL}/api/admin/ads/${adId}/reject`;
      } else if (action === 'hide') {
        url = `${API_BASE_URL}/api/admin/ads/${adId}/hide`;
      } else if (action === 'delete') {
        method = 'DELETE';
      } else {
        return;
      }

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setActionError(
          errData.message || `Failed to ${action} advertisement (HTTP ${response.status}).`
        );
        return;
      }

      setConfirmModal({ type: null, ad: null });
      await fetchAllAds(false);
    } catch (error) {
      console.error(`Error executing ${action} on ad:`, error);
      setActionError(`Network error while trying to ${action} advertisement.`);
    } finally {
      setProcessingId(null);
    }
  };

  // Compute badge counts per tab
  const tabCounts = useMemo(() => {
    const counts = { pending: 0, approved: 0, hidden: 0, rejected: 0, all: allAds.length };
    allAds.forEach((ad) => {
      const normalized = normalizeStatus(ad.status);
      if (counts[normalized] !== undefined) {
        counts[normalized] += 1;
      }
    });
    return counts;
  }, [allAds]);

  // Filter by selected status tab and global search query
  const query = searchTerm.trim().toLowerCase();
  const adsInTab = useMemo(() => {
    if (activeTab === 'all') return allAds;
    return allAds.filter((ad) => normalizeStatus(ad.status) === activeTab);
  }, [allAds, activeTab]);

  const filteredAds = useMemo(() => {
    if (!query) return adsInTab;
    return adsInTab.filter((ad) => {
      return (
        ad.title?.toLowerCase().includes(query) ||
        ad.category?.toLowerCase().includes(query) ||
        ad.variety?.toLowerCase().includes(query) ||
        ad.district?.toLowerCase().includes(query) ||
        ad.status?.toLowerCase().includes(query) ||
        getSellerName(ad).toLowerCase().includes(query)
      );
    });
  }, [adsInTab, query]);

  const activeModalMeta = confirmModal.type ? MODAL_CONFIG[confirmModal.type] : null;
  const activeTabLabel = STATUS_TABS.find((t) => t.key === activeTab)?.label || 'Ads';

  const getSummaryText = () => {
    const noun = adsInTab.length === 1 ? 'ad' : 'ads';
    if (query) {
      return `${filteredAds.length} of ${adsInTab.length} ${noun} matching search`;
    }
    if (activeTab === 'pending') return `${adsInTab.length} ${noun} awaiting review`;
    if (activeTab === 'approved') return `${adsInTab.length} live ${noun} on marketplace`;
    if (activeTab === 'hidden') return `${adsInTab.length} hidden ${noun}`;
    if (activeTab === 'rejected') return `${adsInTab.length} rejected ${noun}`;
    return `${adsInTab.length} total ${noun}`;
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans relative">
      {/* Reusable Admin Sidebar (Locked) */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        {/* Top Header Section */}
        <header className="relative z-30 shrink-0 bg-white px-8 py-6 flex justify-between items-start border-b border-gray-100">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">Ad moderation</h1>
            <p className="text-gray-500 text-sm mt-1">
              Review pending listings and manage live, hidden, or rejected ads. Click any listing to inspect details.
            </p>
          </div>
          <div className="flex items-center gap-4 mt-2">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
            <AdminNotificationBell />
          </div>
        </header>

        {/* Main Content Container */}
        <div className="p-8 space-y-6">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {STATUS_TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {tabCounts[tab.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {getSummaryText()}
            </p>
          </div>

          {/* Error Banner */}
          {actionError && (
            <div className="flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError('')}
                className="text-red-500 hover:text-red-700 cursor-pointer shrink-0"
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Listings */}
          <div className="space-y-4">
            {loading ? (
              <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-500 text-sm">
                Loading advertisements...
              </div>
            ) : filteredAds.length > 0 ? (
              filteredAds.map((ad) => {
                const statusKey = normalizeStatus(ad.status);
                const statusInfo = STATUS_META[statusKey] || STATUS_META.other;
                const isBusy = processingId === ad._id;
                const updatedLabel = formatDate(ad.updatedAt || ad.createdAt);
                const wasUpdated =
                  ad.updatedAt &&
                  ad.createdAt &&
                  new Date(ad.updatedAt).getTime() - new Date(ad.createdAt).getTime() > 60000;

                return (
                  <div
                    key={ad._id}
                    onClick={() => navigate(`/listings/${ad._id}`)}
                    className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:shadow-md hover:border-emerald-400 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <img
                        src={getAdThumbnail(ad)}
                        alt={ad.title || 'Harvest'}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_AD_IMAGE;
                        }}
                        className="w-16 h-16 rounded-lg object-cover bg-gray-100 border border-gray-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-gray-900 text-base truncate">
                            {ad.title || 'Untitled Listing'}
                          </h3>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusInfo.className}`}
                          >
                            {statusKey === 'other' ? ad.status || statusInfo.label : statusInfo.label}
                          </span>
                          {ad.category && (
                            <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-md">
                              {ad.category}
                              {ad.variety ? ` • ${ad.variety}` : ''}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-gray-500 mt-1 truncate">
                          Listed by:{' '}
                          <span className="font-medium text-gray-700">{getSellerName(ad)}</span>
                        </p>

                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                          <span className="font-semibold text-emerald-700">
                            Rs. {ad.pricePerUnit ?? ad.price ?? 0} / {ad.unit || 'kg'}
                            {ad.quantity ? ` • ${ad.quantity} ${ad.unit || 'kg'}` : ''}
                          </span>
                          {ad.district && (
                            <span className="text-gray-500 inline-flex items-center gap-1">
                              <MapPin size={12} className="text-gray-400" />
                              {ad.district}
                            </span>
                          )}
                          {updatedLabel && (
                            <span className="text-gray-400 inline-flex items-center gap-1">
                              <Clock size={12} />
                              {wasUpdated ? `Updated ${updatedLabel}` : `Posted ${updatedLabel}`}
                            </span>
                          )}
                        </div>

                        {['hidden', 'rejected'].includes(statusKey) && ad.moderationReason && (
                          <p className="text-xs text-red-600 mt-1.5">
                            Reason: {ad.moderationReason}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons based on current ad status */}
                    <div
                      className="flex flex-wrap items-center gap-2.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {statusKey === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdAction(ad._id, 'approve')}
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <CheckCircle size={15} />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmModal({ type: 'reject', ad })}
                            className="inline-flex items-center gap-1.5 border border-red-300 text-red-500 hover:bg-red-50 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            <XCircle size={15} />
                            Reject
                          </button>
                        </>
                      )}

                      {statusKey === 'approved' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmModal({ type: 'hide', ad })}
                            className="inline-flex items-center gap-1.5 border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            <EyeOff size={15} />
                            Hide
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmModal({ type: 'delete', ad })}
                            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Trash2 size={15} />
                            Delete
                          </button>
                        </>
                      )}

                      {statusKey === 'hidden' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdAction(ad._id, 'approve')}
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <CheckCircle size={15} />
                            Restore
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmModal({ type: 'delete', ad })}
                            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Trash2 size={15} />
                            Delete
                          </button>
                        </>
                      )}

                      {statusKey === 'rejected' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdAction(ad._id, 'approve')}
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <CheckCircle size={15} />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmModal({ type: 'delete', ad })}
                            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Trash2 size={15} />
                            Delete
                          </button>
                        </>
                      )}

                      {statusKey === 'other' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdAction(ad._id, 'approve')}
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <CheckCircle size={15} />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmModal({ type: 'delete', ad })}
                            className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Trash2 size={15} />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
                <p className="text-gray-600 font-medium text-sm">
                  {query
                    ? `No listings in "${activeTabLabel}" match "${searchTerm.trim()}".`
                    : `No advertisements in "${activeTabLabel}".`}
                </p>
                {query && (
                  <p className="text-gray-400 text-xs mt-1">
                    Try another search term or switch status tabs.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Confirmation Modal (Reject / Hide / Delete) */}
      {confirmModal.type && confirmModal.ad && activeModalMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4"
          onClick={() => {
            if (!processingId) setConfirmModal({ type: null, ad: null });
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#1f2937] text-white shadow-2xl border border-slate-700 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                <AlertTriangle size={22} className={activeModalMeta.iconClass} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-white">{activeModalMeta.title}</h2>
                <p className="text-sm text-slate-300 mt-1">{activeModalMeta.description}</p>
                <p className="text-xs text-slate-400 mt-3 truncate">
                  Listing:{' '}
                  <span className="font-semibold text-white">
                    {confirmModal.ad.title || 'Untitled Listing'}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                disabled={processingId === confirmModal.ad._id}
                onClick={() => setConfirmModal({ type: null, ad: null })}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-600 text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === confirmModal.ad._id}
                onClick={() => handleAdAction(confirmModal.ad._id, confirmModal.type)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${activeModalMeta.confirmClass}`}
              >
                {processingId === confirmModal.ad._id ? 'Processing...' : activeModalMeta.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdModeration;