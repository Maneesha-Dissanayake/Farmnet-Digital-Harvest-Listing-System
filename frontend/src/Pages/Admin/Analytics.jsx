import React, { useState, useEffect } from 'react';
import Sidebar from './Components/AdminSidebar';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import {
  Users,
  Package,
  Layers,
  Leaf,
  AlertTriangle,
  MapPin,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  CheckCircle,
  Clock,
  XCircle,
  Tag
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000';

const DEFAULT_ANALYTICS = {
  summary: {
    totalUsers: 0,
    activeUsers: 0,
    blockedUsers: 0,
    newUsersThisMonth: 0,
    totalAds: 0,
    approvedAds: 0,
    pendingAds: 0,
    rejectedAds: 0,
    newAdsThisMonth: 0,
    organicAds: 0,
    conventionalAds: 0,
    totalCategories: 0,
    activeCategories: 0,
    totalVarieties: 0,
    usedVarieties: 0,
    totalReports: 0,
    pendingReports: 0
  },
  users: { sellers: 0, buyers: 0, active: 0, blocked: 0, newThisMonth: 0 },
  adsByStatus: { approved: 0, pending: 0, rejected: 0, organic: 0, conventional: 0 },
  categories: [],
  topVarieties: [],
  districts: [],
  monthlyTrend: []
};

const Analytics = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [stats, setStats] = useState(DEFAULT_ANALYTICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/admin/analytics`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setError(errData?.message || 'Failed to load analytics data.');
        return;
      }

      const data = await response.json();
      if (data) {
        setStats({
          summary: { ...DEFAULT_ANALYTICS.summary, ...(data.summary || {}) },
          users: { ...DEFAULT_ANALYTICS.users, ...(data.users || {}) },
          adsByStatus: { ...DEFAULT_ANALYTICS.adsByStatus, ...(data.adsByStatus || {}) },
          categories: Array.isArray(data.categories) ? data.categories : [],
          topVarieties: Array.isArray(data.topVarieties) ? data.topVarieties : [],
          districts: Array.isArray(data.districts) ? data.districts : [],
          monthlyTrend: Array.isArray(data.monthlyTrend) ? data.monthlyTrend : []
        });
      }
    } catch (err) {
      console.error('Error fetching analytics data:', err);
      setError('Server error while fetching analytics.');
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (catId) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId]
    }));
  };

  const query = searchTerm.trim().toLowerCase();

  // Safe totals for progress bars
  const totalRoleUsers = (stats.users.sellers || 0) + (stats.users.buyers || 0) || 1;
  const totalAdsSafe =
    (stats.adsByStatus.approved || 0) +
      (stats.adsByStatus.pending || 0) +
      (stats.adsByStatus.rejected || 0) || 1;
  const totalOrganicSplit =
    (stats.adsByStatus.organic || 0) + (stats.adsByStatus.conventional || 0) || 1;

  // Live filter: Categories (matches category name OR any variety name inside it)
  const filteredCategories = stats.categories.filter((cat) => {
    if (!query) return true;
    const catMatch = (cat.name || '').toLowerCase().includes(query);
    const varMatch =
      Array.isArray(cat.varieties) &&
      cat.varieties.some((v) => (v.name || '').toLowerCase().includes(query));
    return catMatch || varMatch;
  });

  const rawMaxCategory =
    filteredCategories.length > 0
      ? Math.max(...filteredCategories.map((cat) => cat.count || 0))
      : 0;
  const maxCategoryCount = rawMaxCategory > 0 ? rawMaxCategory : 1;

  // Live filter: Top Varieties
  const filteredTopVarieties = stats.topVarieties.filter((v) => {
    if (!query) return true;
    return (
      (v.name || '').toLowerCase().includes(query) ||
      (v.category || '').toLowerCase().includes(query)
    );
  });
  const maxVarietyCount =
    filteredTopVarieties.length > 0
      ? Math.max(...filteredTopVarieties.map((v) => v.count || 0), 1)
      : 1;

  // Live filter: Districts
  const filteredDistricts = stats.districts.filter((d) => {
    if (!query) return true;
    return (d.name || '').toLowerCase().includes(query);
  });
  const maxDistrictCount =
    filteredDistricts.length > 0
      ? Math.max(...filteredDistricts.map((d) => d.count || 0), 1)
      : 1;

  // 6-Month trend scale
  const maxTrendValue =
    stats.monthlyTrend.length > 0
      ? Math.max(...stats.monthlyTrend.flatMap((m) => [m.users || 0, m.ads || 0]), 1)
      : 1;

  const { summary } = stats;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans relative">
      {/* Reusable Admin Sidebar (Locked) */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        {/* Top Header Section */}
        <header className="relative z-30 shrink-0 bg-white px-8 py-6 flex flex-wrap justify-between items-start gap-4 border-b border-gray-100">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">Analytics</h1>
            <p className="text-gray-500 text-sm mt-1">
              Platform activity, categories, varieties, and regional trends at a glance.
            </p>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
            <AdminNotificationBell />
            <button
              type="button"
              onClick={fetchAnalyticsData}
              title="Refresh analytics"
              className="p-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
            </button>          
            <AdminNotificationBell />           
          </div>
        </header>

        <div className="p-8 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-medium px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-16 text-center">
              <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm text-gray-500 font-medium">Loading platform analytics...</p>
            </div>
          ) : (
            <>
              {/* Row 1: KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Total Users
                    </p>
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <Users size={18} />
                    </div>
                  </div>
                  <h2 className="text-3xl font-bold text-gray-900 mt-2">{summary.totalUsers}</h2>
                  <p className="text-xs text-gray-500 mt-2">
                    <span className="font-semibold text-emerald-700">{summary.activeUsers} active</span>
                    {' • '}
                    <span className="font-semibold text-red-600">{summary.blockedUsers} blocked</span>
                  </p>
                  <p className="text-[11px] text-emerald-600 font-medium mt-1">
                    +{summary.newUsersThisMonth} joined this month
                  </p>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Total Listings
                    </p>
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                      <Package size={18} />
                    </div>
                  </div>
                  <h2 className="text-3xl font-bold text-gray-900 mt-2">{summary.totalAds}</h2>
                  <p className="text-xs text-gray-500 mt-2">
                    <span className="font-semibold text-emerald-700">{summary.approvedAds} live</span>
                    {' • '}
                    <span className="font-semibold text-amber-600">{summary.pendingAds} pending</span>
                  </p>
                  <p className="text-[11px] text-blue-600 font-medium mt-1">
                    +{summary.newAdsThisMonth} posted this month
                  </p>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Categories & Varieties
                    </p>
                    <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                      <Layers size={18} />
                    </div>
                  </div>
                  <h2 className="text-3xl font-bold text-gray-900 mt-2">
                    {summary.totalCategories}
                    <span className="text-base font-semibold text-gray-400 ml-2">
                      / {summary.totalVarieties} varieties
                    </span>
                  </h2>
                  <p className="text-xs text-gray-500 mt-2">
                    <span className="font-semibold text-purple-700">{summary.activeCategories} active</span>
                    {' categories'}
                  </p>
                  <p className="text-[11px] text-gray-500 font-medium mt-1">
                    {summary.usedVarieties} varieties currently listed in ads
                  </p>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Organic & Reports
                    </p>
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                      <AlertTriangle size={18} />
                    </div>
                  </div>
                  <h2 className="text-3xl font-bold text-gray-900 mt-2">{summary.pendingReports}</h2>
                  <p className="text-xs text-gray-500 mt-2">
                    Pending reports (of {summary.totalReports} total)
                  </p>
                  <p className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center gap-1">
                    <Leaf size={12} /> {summary.organicAds} organic listings live/submitted
                  </p>
                </div>
              </div>

              {/* Row 2: Users by Role + Ads Status & Organic Split */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Users by Role */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 mb-5">Users by role</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-gray-600 w-20">Sellers</span>
                      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                          style={{ width: `${((stats.users.sellers || 0) / totalRoleUsers) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-semibold text-gray-800 w-10 text-right">
                        {stats.users.sellers || 0}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-gray-600 w-20">Buyers</span>
                      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-orange-500 rounded-full transition-all duration-700"
                          style={{ width: `${((stats.users.buyers || 0) / totalRoleUsers) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-semibold text-gray-800 w-10 text-right">
                        {stats.users.buyers || 0}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-gray-100 text-center">
                    <div className="bg-emerald-50/70 rounded-xl p-2.5">
                      <p className="text-lg font-bold text-emerald-700">{stats.users.active}</p>
                      <p className="text-[11px] text-emerald-800 font-medium">Active</p>
                    </div>
                    <div className="bg-red-50/70 rounded-xl p-2.5">
                      <p className="text-lg font-bold text-red-600">{stats.users.blocked}</p>
                      <p className="text-[11px] text-red-700 font-medium">Blocked</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-2.5">
                      <p className="text-lg font-bold text-gray-800">{stats.users.newThisMonth}</p>
                      <p className="text-[11px] text-gray-600 font-medium">New (Month)</p>
                    </div>
                  </div>
                </div>

                {/* Listings by Status & Organic Split */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 mb-5">Listings by status & type</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-gray-600 w-24 flex items-center gap-1.5">
                        <CheckCircle size={14} className="text-emerald-600" /> Approved
                      </span>
                      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                          style={{ width: `${((stats.adsByStatus.approved || 0) / totalAdsSafe) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-semibold text-gray-800 w-10 text-right">
                        {stats.adsByStatus.approved || 0}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-gray-600 w-24 flex items-center gap-1.5">
                        <Clock size={14} className="text-amber-500" /> Pending
                      </span>
                      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-700"
                          style={{ width: `${((stats.adsByStatus.pending || 0) / totalAdsSafe) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-semibold text-gray-800 w-10 text-right">
                        {stats.adsByStatus.pending || 0}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-gray-600 w-24 flex items-center gap-1.5">
                        <XCircle size={14} className="text-red-500" /> Rejected
                      </span>
                      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-400 rounded-full transition-all duration-700"
                          style={{ width: `${((stats.adsByStatus.rejected || 0) / totalAdsSafe) * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-semibold text-gray-800 w-10 text-right">
                        {stats.adsByStatus.rejected || 0}
                      </span>
                    </div>
                  </div>

                  {/* Organic vs Conventional Split */}
                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <div className="flex justify-between text-xs font-medium text-gray-600 mb-2">
                      <span className="text-emerald-700 flex items-center gap-1">
                        <Leaf size={13} /> Organic ({stats.adsByStatus.organic})
                      </span>
                      <span className="text-gray-600">
                        Conventional ({stats.adsByStatus.conventional})
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full overflow-hidden bg-gray-200 flex">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-700"
                        style={{
                          width: `${
                            stats.adsByStatus.organic === 0
                              ? 0
                              : (stats.adsByStatus.organic / totalOrganicSplit) * 100
                          }%`
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 3: Categories & Varieties Breakdown (Expandable) */}
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Tag size={16} className="text-emerald-700" /> Listings by Category & Varieties
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Click any category row to inspect its configured varieties, ad counts, and average price.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {filteredCategories.length} categories
                  </span>
                </div>

                {filteredCategories.length > 0 ? (
                  <div className="divide-y divide-gray-100">
                    {filteredCategories.map((category) => {
                      const catId = category._id || category.name;
                      const varietyMatch =
                        Boolean(query) &&
                        Array.isArray(category.varieties) &&
                        category.varieties.some((v) => (v.name || '').toLowerCase().includes(query));
                      const isExpanded = Boolean(expandedCategories[catId]) || varietyMatch;
                      const varietiesList = Array.isArray(category.varieties) ? category.varieties : [];

                      return (
                        <div key={catId} className="py-3 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            onClick={() => toggleCategory(catId)}
                            className="w-full flex flex-wrap items-center justify-between gap-4 text-left hover:bg-gray-50/80 p-2 rounded-xl transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 w-48 min-w-0">
                              <span
                                className="text-sm font-semibold text-gray-800 truncate"
                                title={category.name}
                              >
                                {category.name || 'Uncategorized'}
                              </span>
                              {category.isActive === false && (
                                <span className="text-[10px] font-semibold bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded shrink-0">
                                  Hidden
                                </span>
                              )}
                            </div>

                            <div className="flex-1 min-w-[120px] h-2.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                                style={{
                                  width: `${
                                    (category.count || 0) === 0
                                      ? 0
                                      : ((category.count || 0) / maxCategoryCount) * 100
                                  }%`
                                }}
                              ></div>
                            </div>

                            <div className="flex items-center gap-3 text-xs shrink-0">
                              <span className="bg-purple-50 text-purple-700 font-semibold px-2.5 py-1 rounded-md">
                                {category.varietiesCount ?? varietiesList.length} varieties
                              </span>
                              <span className="text-gray-700 font-bold w-16 text-right">
                                {category.count || 0} ads
                              </span>
                              {isExpanded ? (
                                <ChevronUp size={16} className="text-gray-400" />
                              ) : (
                                <ChevronDown size={16} className="text-gray-400" />
                              )}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="mt-2 ml-2 mr-2 bg-gray-50/80 border border-gray-100 rounded-xl p-4 space-y-3">
                              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                                <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                  Approved: {category.approvedCount || 0}
                                </span>
                                <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                                  Pending: {category.pendingCount || 0}
                                </span>
                                <span className="text-red-600 bg-red-50 px-2 py-0.5 rounded">
                                  Rejected: {category.rejectedCount || 0}
                                </span>
                              </div>

                              {varietiesList.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                  {varietiesList.map((v) => {
                                    const isHighlighted =
                                      Boolean(query) && (v.name || '').toLowerCase().includes(query);
                                    return (
                                      <div
                                        key={`${catId}-${v.name}`}
                                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                                          isHighlighted
                                            ? 'bg-emerald-100 border-emerald-400 text-emerald-900 font-bold'
                                            : v.isConfigured
                                            ? 'bg-white border-gray-200 text-gray-800'
                                            : 'bg-amber-50 border-amber-200 text-amber-800'
                                        }`}
                                        title={
                                          v.isConfigured
                                            ? 'Configured in Category Setup'
                                            : 'Used in an ad (not yet in Category Setup)'
                                        }
                                      >
                                        <span className="font-semibold">{v.name}</span>
                                        <span className="text-[10px] font-bold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                                          {v.count} ads
                                        </span>
                                        {v.avgPrice > 0 && (
                                          <span className="text-[10px] text-emerald-700 font-semibold">
                                            ~Rs. {v.avgPrice.toLocaleString()}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <p className="text-xs text-gray-400">
                                  No varieties configured or listed under this category yet.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 text-center py-6">
                    {query
                      ? `No categories or varieties match "${searchTerm}".`
                      : 'No categories data available.'}
                  </p>
                )}
              </div>

              {/* Row 4: Top Varieties + Listings by District */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Varieties */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 mb-5 flex items-center gap-2">
                    <Layers size={16} className="text-purple-600" /> Top Varieties by Listings
                  </h3>
                  {filteredTopVarieties.length > 0 ? (
                    <div className="space-y-3.5">
                      {filteredTopVarieties.map((v) => (
                        <div key={`${v.category}-${v.name}`} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-semibold text-gray-800 truncate">{v.name}</span>
                              <span className="text-[10px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
                                {v.category}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {v.avgPrice > 0 && (
                                <span className="text-[11px] text-emerald-700 font-medium">
                                  Avg Rs. {v.avgPrice.toLocaleString()}
                                </span>
                              )}
                              <span className="font-bold text-gray-800 w-12 text-right">
                                {v.count} ads
                              </span>
                            </div>
                          </div>
                          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-purple-500 rounded-full transition-all duration-700"
                              style={{ width: `${(v.count / maxVarietyCount) * 100}%` }}
                            ></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 text-center py-6">
                      {query
                        ? 'No listed varieties match your search.'
                        : 'No ads with variety data yet.'}
                    </p>
                  )}
                </div>

                {/* Listings by District */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-gray-900 mb-5 flex items-center gap-2">
                    <MapPin size={16} className="text-emerald-600" /> Listings by District
                  </h3>
                  {filteredDistricts.length > 0 ? (
                    <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                      {filteredDistricts.map((d) => (
                        <div key={d.name} className="flex items-center justify-between gap-4">
                          <span className="text-sm text-gray-600 w-28 truncate" title={d.name}>
                            {d.name}
                          </span>
                          <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-teal-500 rounded-full transition-all duration-700"
                              style={{ width: `${(d.count / maxDistrictCount) * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-semibold text-gray-800 w-10 text-right">
                            {d.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 text-center py-6">
                      {query ? 'No districts match your search.' : 'No district data available yet.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Row 5: 6-Month Growth Trend */}
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <TrendingUp size={16} className="text-emerald-700" /> 6-Month Activity Trend
                  </h3>
                  <div className="flex items-center gap-4 text-xs font-medium text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 inline-block"></span>
                      New Users
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>
                      New Listings
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-4 items-end">
                  {stats.monthlyTrend.map((month) => (
                    <div key={month.key || month.label} className="flex flex-col items-center">
                      <div className="w-full h-36 flex items-end justify-center gap-1.5 border-b border-gray-100 pb-1">
                        <div
                          title={`${month.label}: ${month.users} users`}
                          className="w-5 sm:w-7 bg-orange-500 rounded-t-md transition-all duration-700"
                          style={{
                            height:
                              month.users === 0
                                ? '4px'
                                : `${Math.max((month.users / maxTrendValue) * 100, 10)}%`
                          }}
                        ></div>
                        <div
                          title={`${month.label}: ${month.ads} listings`}
                          className="w-5 sm:w-7 bg-emerald-500 rounded-t-md transition-all duration-700"
                          style={{
                            height:
                              month.ads === 0
                                ? '4px'
                                : `${Math.max((month.ads / maxTrendValue) * 100, 10)}%`
                          }}
                        ></div>
                      </div>
                      <span className="text-xs font-semibold text-gray-600 mt-2">{month.label}</span>
                      <span className="text-[10px] text-gray-400">
                        {month.users}u / {month.ads}a
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Analytics;