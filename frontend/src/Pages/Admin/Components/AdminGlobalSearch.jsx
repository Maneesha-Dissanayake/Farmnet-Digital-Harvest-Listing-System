import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, X } from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000';

const getSellerName = (ad) => {
  const seller = ad?.seller_id && typeof ad.seller_id === 'object' ? ad.seller_id : null;
  return seller?.fullName || seller?.username || seller?.email || ad?.sellerName || 'Unknown Seller';
};

const getUserName = (user) =>
  user?.name || user?.fullName || user?.username || 'Unnamed User';

// Standalone Report Notification Bell: shows pending count badge & redirects to /admin/report-update
export const AdminNotificationBell = () => {
  const navigate = useNavigate();
  const mountedRef = useRef(true);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchPendingCount = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/reports`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) return;

      const json = await res.json().catch(() => []);
      const list = Array.isArray(json)
        ? json
        : Array.isArray(json?.reports)
        ? json.reports
        : [];

      const count = list.filter(
        (r) => (r?.status || '').toLowerCase() === 'pending'
      ).length;

      if (mountedRef.current) {
        setPendingCount(count);
      }
    } catch (err) {
      console.error('Report notification fetch error:', err);
    }
  }, []);

  // Poll every 30s while tab is visible + listen for instant updates from ReportUpdate.jsx
  useEffect(() => {
    fetchPendingCount();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchPendingCount();
      }
    }, 30000);

    const handleReportsUpdated = () => fetchPendingCount();
    window.addEventListener('admin-reports-updated', handleReportsUpdated);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('admin-reports-updated', handleReportsUpdated);
    };
  }, [fetchPendingCount]);

  const handleClick = () => {
    fetchPendingCount();
    navigate('/admin/report-update');
  };

  const badgeLabel = pendingCount > 9 ? '9+' : String(pendingCount);

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={
        pendingCount > 0
          ? `${pendingCount} pending report notifications`
          : 'Go to Report Updates'
      }
      title={
        pendingCount > 0
          ? `${pendingCount} pending report${pendingCount === 1 ? '' : 's'} - Click to review`
          : 'No pending reports - Open Report Updates'
      }
      className={`relative shrink-0 p-2 border rounded-lg transition-colors cursor-pointer ${
        pendingCount > 0
          ? 'bg-white border-red-200 text-gray-800 hover:bg-red-50/60'
          : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
      }`}
    >
      <Bell size={20} />
      {pendingCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center leading-none ring-2 ring-white shadow-sm">
          {badgeLabel}
        </span>
      )}
    </button>
  );
};

// Pure Global Search Bar (suggestions appear only when typing; no sidebar page links)
const AdminGlobalSearch = ({
  placeholder = 'Global search...',
  onSearchChange,
}) => {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const mountedRef = useRef(true);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [data, setData] = useState({
    users: [],
    ads: [],
    categories: [],
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const loadSearchIndex = async () => {
    if (hasLoaded || loading) return;
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const [usersRes, adsRes, catsRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/admin/users`, { headers }),
        fetch(`${API_BASE_URL}/api/admin/ads/pending`, { headers }),
        fetch(`${API_BASE_URL}/api/admin/categories`, { headers }),
      ]);

      const parseJson = async (result, key) => {
        if (result.status !== 'fulfilled' || !result.value.ok) return [];
        try {
          const json = await result.value.json();
          if (Array.isArray(json)) return json;
          return Array.isArray(json?.[key]) ? json[key] : [];
        } catch {
          return [];
        }
      };

      const [users, ads, categories] = await Promise.all([
        parseJson(usersRes, 'users'),
        parseJson(adsRes, 'ads'),
        parseJson(catsRes, 'categories'),
      ]);

      if (mountedRef.current) {
        setData({ users, ads, categories });
        setHasLoaded(true);
      }
    } catch (err) {
      console.error('Global search index error:', err);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    const hasText = val.trim().length > 0;
    setIsOpen(hasText);
    onSearchChange?.(val);
    if (hasText) {
      loadSearchIndex();
    }
  };

  const handleClear = () => {
    setQuery('');
    setIsOpen(false);
    onSearchChange?.('');
  };

  const handleSelect = (path) => {
    setIsOpen(false);
    setQuery('');
    onSearchChange?.('');
    navigate(path);
  };

  const q = query.trim().toLowerCase();

  const matchedUsers = q
    ? data.users
        .filter((u) => {
          const displayName = getUserName(u).toLowerCase();
          return (
            displayName.includes(q) ||
            u.email?.toLowerCase().includes(q) ||
            u.role?.toLowerCase().includes(q) ||
            u.status?.toLowerCase().includes(q)
          );
        })
        .slice(0, 4)
    : [];

  const matchedAds = q
    ? data.ads
        .filter(
          (ad) =>
            ad.title?.toLowerCase().includes(q) ||
            ad.category?.toLowerCase().includes(q) ||
            ad.variety?.toLowerCase().includes(q) ||
            ad.district?.toLowerCase().includes(q) ||
            getSellerName(ad).toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];

  const matchedCategories = q
    ? data.categories
        .filter((cat) => {
          const varietiesText = Array.isArray(cat.varieties)
            ? cat.varieties.join(' ').toLowerCase()
            : '';
          return (
            cat.name?.toLowerCase().includes(q) ||
            cat.description?.toLowerCase().includes(q) ||
            varietiesText.includes(q)
          );
        })
        .slice(0, 4)
    : [];

  const hasResults =
    matchedUsers.length > 0 ||
    matchedAds.length > 0 ||
    matchedCategories.length > 0;

  return (
    <div ref={wrapperRef} className="relative w-[300px]">
      <Search className="absolute left-3 top-2.5 text-gray-400 pointer-events-none" size={18} />
      <input
        type="text"
        value={query}
        onFocus={() => {
          loadSearchIndex();
          if (query.trim().length > 0) {
            setIsOpen(true);
          }
        }}
        onChange={handleChange}
        placeholder={placeholder}
        className="pl-10 pr-8 py-2 w-full border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
      />
      {query && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
          title="Clear search"
        >
          <X size={16} />
        </button>
      )}

      {isOpen && q.length > 0 && (
        <div className="absolute right-0 mt-2 w-full min-w-[320px] bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-[420px] overflow-y-auto divide-y divide-gray-100">
          {loading && !hasLoaded && (
            <div className="p-4 text-xs text-gray-400 text-center">Loading search data...</div>
          )}

          {!hasResults && !loading && (
            <div className="p-5 text-xs text-gray-400 text-center">
              No results found for &ldquo;{query.trim()}&rdquo;.
            </div>
          )}

          {matchedUsers.length > 0 && (
            <div className="p-2">
              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Users
              </p>
              {matchedUsers.map((user) => (
                <button
                  key={user._id}
                  type="button"
                  onClick={() => handleSelect(`/admin/users/${user._id}`)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-emerald-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {getUserName(user)}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">{user.email}</p>
                  </div>
                  <span className="text-[10px] font-semibold bg-gray-100 text-gray-600 px-2 py-0.5 rounded shrink-0">
                    {user.role}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedAds.length > 0 && (
            <div className="p-2">
              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Pending Ads
              </p>
              {matchedAds.map((ad) => (
                <button
                  key={ad._id}
                  type="button"
                  onClick={() => handleSelect(`/listings/${ad._id}`)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-emerald-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {ad.title || 'Untitled Listing'}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {getSellerName(ad)}
                      {ad.variety ? ` • ${ad.variety}` : ''}
                      {ad.district ? ` • ${ad.district}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold bg-amber-50 text-amber-700 px-2 py-0.5 rounded shrink-0">
                    Pending
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedCategories.length > 0 && (
            <div className="p-2">
              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Categories
              </p>
              {matchedCategories.map((cat) => (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => handleSelect('/admin/category-setup')}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-emerald-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{cat.name}</p>
                    {Array.isArray(cat.varieties) && cat.varieties.length > 0 && (
                      <p className="text-[11px] text-gray-500 truncate">
                        {cat.varieties.join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded shrink-0">
                    {cat.count ?? 0} ads
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminGlobalSearch;