import React, { useState, useEffect } from 'react';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import {AlertTriangle, MapPin } from 'lucide-react';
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

const AdModeration = () => {
  const navigate = useNavigate();
  const [pendingAds, setPendingAds] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [adToReject, setAdToReject] = useState(null);

  useEffect(() => {
    fetchPendingAds();
  }, []);

  const fetchPendingAds = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`${API_BASE_URL}/api/admin/ads/pending`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        setPendingAds([]);
        return;
      }

      const data = await response.json();
      setPendingAds(Array.isArray(data) ? data : data?.ads || []);
    } catch (error) {
      console.error('Error fetching pending advertisements:', error);
      setPendingAds([]);
    } finally {
      setLoading(false);
    }
  };

  // Handler for approving or rejecting ads
  const handleAdAction = async (adId, action) => {
    try {
      const token = localStorage.getItem('token');
      const endpoint = action === 'approve' ? 'approve' : 'reject';

      const response = await fetch(`${API_BASE_URL}/api/admin/ads/${adId}/${endpoint}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`Failed to ${action} ad: status ${response.status}`);
        return;
      }

      setShowConfirmModal(false);
      setAdToReject(null);
      fetchPendingAds();
    } catch (error) {
      console.error(`Error executing ${action} on ad:`, error);
    }
  };

  // Client-side filter synced with AdminGlobalSearch (avoids refetching on every keystroke)
  const query = searchTerm.trim().toLowerCase();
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
              Review listings awaiting approval. Click any listing to inspect full details.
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
          <div className="flex justify-between items-center">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {query
                ? `${filteredPendingAds.length} of ${pendingAds.length} ${pendingAds.length === 1 ? 'ad' : 'ads'} matching search`
                : `${pendingAds.length} ${pendingAds.length === 1 ? 'ad' : 'ads'} awaiting review`}
            </p>
          </div>

          <div className="space-y-4">
            {loading ? (
              <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-500 text-sm">
                Loading pending advertisements...
              </div>
            ) : filteredPendingAds.length > 0 ? (
              filteredPendingAds.map((ad) => (
                <div
                  key={ad._id}
                  onClick={() => navigate(`/listings/${ad._id}`)}
                  className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-md hover:border-emerald-400 transition-all cursor-pointer"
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
                        {ad.category && (
                          <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-md">
                            {ad.category}
                            {ad.variety ? ` • ${ad.variety}` : ''}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-gray-500 mt-1 truncate">
                        Listed by: <span className="font-medium text-gray-700">{getSellerName(ad)}</span>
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
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-3 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleAdAction(ad._id, 'approve')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdToReject(ad);
                        setShowConfirmModal(true);
                      }}
                      className="border border-red-300 text-red-500 hover:bg-red-50 px-5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-500 text-sm">
                {query
                  ? 'No pending advertisements match your search.'
                  : 'No pending advertisements found.'}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* CONFIRMATION POPUP MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1e293b] text-white w-full max-w-[380px] rounded-2xl p-6 shadow-2xl border border-gray-700 text-center">
            <h3 className="text-emerald-400 text-xl font-bold tracking-wide">Reject Advertisement</h3>

            <div className="my-6 flex flex-col items-center justify-center">
              <div className="text-amber-200 mb-2">
                <AlertTriangle size={32} />
              </div>
              <p className="text-gray-200 font-medium text-base">Are you sure?</p>
              {adToReject?.title && (
                <p className="text-xs text-gray-400 mt-1 truncate max-w-full">
                  &ldquo;{adToReject.title}&rdquo;
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => handleAdAction(adToReject._id, 'reject')}
                className="bg-[#c5221f] hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors shadow-md cursor-pointer"
              >
                Yes, Reject
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  setAdToReject(null);
                }}
                className="bg-gray-700/80 hover:bg-gray-700 text-gray-200 font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors cursor-pointer"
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

export default AdModeration;