import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Sidebar from './Components/AdminSidebar';
import {
  Download,
  FileSpreadsheet,
  RefreshCw,
  Leaf,
  AlertCircle,
  FileText,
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
    hiddenAds: 0,
    rejectedAds: 0,
    newAdsThisMonth: 0,
    approvalRate: 0,
    organicAds: 0,
    organicRate: 0,
    conventionalAds: 0,
    totalCategories: 0,
    activeCategories: 0,
    totalVarieties: 0,
    usedVarieties: 0,
    unconfiguredVarieties: 0,
    totalReports: 0,
    pendingReports: 0,
    resolvedReports: 0,
    verifiedSellers: 0,
    pendingVerifications: 0,
    revokedVerifications: 0,
    verificationRate: 0,
    totalReviews: 0,
    avgRating: 0,
  },
  users: {
    sellers: 0,
    buyers: 0,
    active: 0,
    blocked: 0,
    blockedSellers: 0,
    blockedBuyers: 0,
    newThisMonth: 0,
  },
  sellerVerification: {
    totalSellers: 0,
    verified: 0,
    pending: 0,
    revoked: 0,
    rejected: 0,
    notVerified: 0,
    totalRequests: 0,
    verificationRate: 0,
  },
  adsByStatus: {
    approved: 0,
    pending: 0,
    hidden: 0,
    rejected: 0,
    organic: 0,
    conventional: 0,
  },
  reportsBreakdown: {
    total: 0,
    pending: 0,
    resolved: 0,
    userReports: 0,
    adReports: 0,
    chatReports: 0,
    bySource: [],
    blockedFromReports: 0,
    adsRejectedFromReports: 0,
    markedReviewedReports: 0,
    noPenaltyReports: 0,
  },
  reviewsSummary: {
    totalReviews: 0,
    avgRating: 0,
    distribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0 })),
    topRatedSellers: [],
  },
  categories: [],
  topVarieties: [],
  districts: [],
  monthlyTrend: [],
};

// Safe CSV cell formatter (handles commas, quotes, newlines & Excel formula chars)
const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const PlatformReport = () => {
  const [stats, setStats] = useState(DEFAULT_ANALYTICS);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [adminProfile, setAdminProfile] = useState({ displayName: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeActivityAndRatings, setIncludeActivityAndRatings] = useState(true);
  const [includeCatalogAndDistricts, setIncludeCatalogAndDistricts] = useState(true);

  const fetchReportData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      const [analyticsRes, settingsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/analytics`, { headers }),
        fetch(`${API_BASE_URL}/api/admin/settings`, { headers }).catch(() => null),
      ]);

      if (!analyticsRes.ok) {
        const errData = await analyticsRes.json().catch(() => ({}));
        setError(errData?.message || 'Failed to generate platform report.');
        return;
      }

      const data = await analyticsRes.json();
      if (data) {
        setStats({
          summary: { ...DEFAULT_ANALYTICS.summary, ...(data.summary || {}) },
          users: { ...DEFAULT_ANALYTICS.users, ...(data.users || {}) },
          sellerVerification: {
            ...DEFAULT_ANALYTICS.sellerVerification,
            ...(data.sellerVerification || {}),
          },
          adsByStatus: { ...DEFAULT_ANALYTICS.adsByStatus, ...(data.adsByStatus || {}) },
          reportsBreakdown: {
            ...DEFAULT_ANALYTICS.reportsBreakdown,
            ...(data.reportsBreakdown || {}),
            bySource: Array.isArray(data.reportsBreakdown?.bySource)
              ? data.reportsBreakdown.bySource
              : [],
          },
          reviewsSummary: {
            ...DEFAULT_ANALYTICS.reviewsSummary,
            ...(data.reviewsSummary || {}),
            distribution: Array.isArray(data.reviewsSummary?.distribution)
              ? data.reviewsSummary.distribution
              : DEFAULT_ANALYTICS.reviewsSummary.distribution,
            topRatedSellers: Array.isArray(data.reviewsSummary?.topRatedSellers)
              ? data.reviewsSummary.topRatedSellers
              : [],
          },
          categories: Array.isArray(data.categories) ? data.categories : [],
          topVarieties: Array.isArray(data.topVarieties) ? data.topVarieties : [],
          districts: Array.isArray(data.districts) ? data.districts : [],
          monthlyTrend: Array.isArray(data.monthlyTrend) ? data.monthlyTrend : [],
        });
      }

      if (settingsRes?.ok) {
        const settingsData = await settingsRes.json().catch(() => null);
        if (settingsData) {
          setAdminProfile({
            displayName: settingsData.displayName || '',
            email: settingsData.notificationEmail || '',
          });
        }
      }

      setGeneratedAt(new Date().toISOString());
    } catch (err) {
      console.error('Error fetching report:', err);
      setError('Server error while generating platform report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const { summary, sellerVerification, reportsBreakdown, reviewsSummary } = stats;

  // Dynamic report sources with safe fallback if backend hasn't sent bySource yet
  const reportSources = useMemo(() => {
    if (Array.isArray(reportsBreakdown.bySource) && reportsBreakdown.bySource.length > 0) {
      return reportsBreakdown.bySource;
    }
    const fallback = [
      {
        key: 'user',
        label: 'User Reports',
        count: reportsBreakdown.userReports || 0,
        pending: 0,
      },
      {
        key: 'advertisement',
        label: 'Ad Reports',
        count: reportsBreakdown.adReports || 0,
        pending: 0,
      },
    ];
    if ((reportsBreakdown.chatReports || 0) > 0) {
      fallback.push({
        key: 'chat',
        label: 'Chat Reports',
        count: reportsBreakdown.chatReports,
        pending: 0,
      });
    }
    const accounted = fallback.reduce((sum, item) => sum + item.count, 0);
    const unaccounted = (reportsBreakdown.total || 0) - accounted;
    if (unaccounted > 0) {
      fallback.push({
        key: 'other',
        label: 'Other / Unspecified',
        count: unaccounted,
        pending: 0,
      });
    }
    return fallback;
  }, [reportsBreakdown]);

  // Derived safe metrics
  const hiddenAdsCount = stats.adsByStatus.hidden ?? summary.hiddenAds ?? 0;
  const totalAdsCount =
    (stats.adsByStatus.approved || 0) +
    (stats.adsByStatus.pending || 0) +
    hiddenAdsCount +
    (stats.adsByStatus.rejected || 0);
  const totalOrganicSplit =
    (stats.adsByStatus.organic || 0) + (stats.adsByStatus.conventional || 0);

  const computedApprovalRate =
    totalAdsCount > 0
      ? Math.round(((stats.adsByStatus.approved || 0) / totalAdsCount) * 100)
      : summary.approvalRate || 0;
  const computedOrganicRate =
    totalOrganicSplit > 0
      ? Math.round(((stats.adsByStatus.organic || 0) / totalOrganicSplit) * 100)
      : summary.organicRate || 0;
  const avgRatingFormatted = Number(reviewsSummary.avgRating || 0).toFixed(1);

  const trendTotals = useMemo(
    () =>
      stats.monthlyTrend.reduce(
        (acc, m) => ({
          users: acc.users + (m.users || 0),
          ads: acc.ads + (m.ads || 0),
        }),
        { users: 0, ads: 0 }
      ),
    [stats.monthlyTrend]
  );

  // Auto-generated executive key takeaways (makes report distinct from Analytics UI)
  const keyFindings = useMemo(() => {
    const findings = [];

    const pendingParts = [];
    if (summary.pendingAds > 0) pendingParts.push(`${summary.pendingAds} ads`);
    if (sellerVerification.pending > 0) {
      pendingParts.push(`${sellerVerification.pending} verification requests`);
    }
    if (reportsBreakdown.pending > 0) {
      pendingParts.push(`${reportsBreakdown.pending} reports`);
    }

    if (pendingParts.length > 0) {
      findings.push(`Pending admin review: ${pendingParts.join(', ')} awaiting action.`);
    } else {
      findings.push('All moderation, ad approval, and seller verification queues are clear.');
    }

    findings.push(
      `User base stands at ${summary.totalUsers} (${stats.users.sellers} sellers, ${stats.users.buyers} buyers; ${stats.users.blocked} blocked) with +${summary.newUsersThisMonth} new registrations this month.`
    );

    findings.push(
      `${sellerVerification.verificationRate}% of sellers are verified (${sellerVerification.verified}/${sellerVerification.totalSellers}); average rating is ${avgRatingFormatted}/5.0 across ${reviewsSummary.totalReviews} reviews.`
    );

    const topCategory =
      stats.categories.length > 0
        ? [...stats.categories].sort((a, b) => (b.count || 0) - (a.count || 0))[0]
        : null;
    const topDistrict =
      stats.districts.length > 0
        ? [...stats.districts].sort((a, b) => (b.count || 0) - (a.count || 0))[0]
        : null;

    const marketBits = [`${computedOrganicRate}% organic listings`];
    if (topCategory && (topCategory.count || 0) > 0) {
      marketBits.push(`top category: ${topCategory.name} (${topCategory.count} ads)`);
    }
    if (topDistrict && (topDistrict.count || 0) > 0) {
      marketBits.push(`top district: ${topDistrict.name} (${topDistrict.count} ads)`);
    }
    findings.push(`Market snapshot: ${marketBits.join(' • ')}.`);

    return findings;
  }, [
    summary,
    sellerVerification,
    reportsBreakdown,
    stats.users,
    stats.categories,
    stats.districts,
    reviewsSummary.totalReviews,
    avgRatingFormatted,
    computedOrganicRate,
  ]);

  const reportDateObj = generatedAt ? new Date(generatedAt) : new Date();
  const isValidDate = !Number.isNaN(reportDateObj.getTime());
  const dateStamp = isValidDate
    ? `${reportDateObj.getFullYear()}${String(reportDateObj.getMonth() + 1).padStart(
        2,
        '0'
      )}${String(reportDateObj.getDate()).padStart(2, '0')}`
    : 'SNAPSHOT';
  const reportRefCode = `FN-AUDIT-${dateStamp}`;

  const isExecutiveOnly = !includeActivityAndRatings && !includeCatalogAndDistricts;

  const setExecutivePreset = () => {
    setIncludeActivityAndRatings(false);
    setIncludeCatalogAndDistricts(false);
  };

  const setFullPreset = () => {
    setIncludeActivityAndRatings(true);
    setIncludeCatalogAndDistricts(true);
  };

  const handlePrint = () => {
    window.print();
  };

  // Export structured UTF-8 CSV report directly in browser
  const handleExportCsv = () => {
    const rows = [
      ['FarmNet Admin Intelligence - Platform Audit Report'],
      ['Report ID', reportRefCode],
      ['Generated At', isValidDate ? reportDateObj.toLocaleString() : 'N/A'],
      ['Prepared By', adminProfile.displayName || adminProfile.email || 'Admin'],
      [],
      ['Section', 'Metric', 'Value', 'Notes'],
      ['Users', 'Total Users', summary.totalUsers, `+${summary.newUsersThisMonth} this month`],
      ['Users', 'Active Users', stats.users.active, ''],
      [
        'Users',
        'Blocked Users',
        stats.users.blocked,
        `${stats.users.blockedSellers} sellers / ${stats.users.blockedBuyers} buyers`,
      ],
      ['Users', 'Registered Sellers', stats.users.sellers, ''],
      ['Users', 'Registered Buyers', stats.users.buyers, ''],
      [
        'Verification',
        'Verified Sellers',
        sellerVerification.verified,
        `${sellerVerification.verificationRate}% verified rate`,
      ],
      ['Verification', 'Pending Requests', sellerVerification.pending, ''],
      ['Verification', 'Revoked Verifications', sellerVerification.revoked, ''],
      ['Verification', 'Rejected Requests', sellerVerification.rejected, ''],
      ['Verification', 'Not Verified Sellers', sellerVerification.notVerified, ''],
      ['Listings', 'Total Listings', summary.totalAds, `+${summary.newAdsThisMonth} this month`],
      [
        'Listings',
        'Approved (Live)',
        stats.adsByStatus.approved,
        `${computedApprovalRate}% approval rate`,
      ],
      ['Listings', 'Pending Moderation', stats.adsByStatus.pending, ''],
      ['Listings', 'Hidden Listings', hiddenAdsCount, ''],
      ['Listings', 'Rejected Listings', stats.adsByStatus.rejected, ''],
      [
        'Listings',
        'Organic Listings',
        stats.adsByStatus.organic,
        `${computedOrganicRate}% organic share`,
      ],
      ['Listings', 'Conventional Listings', stats.adsByStatus.conventional, ''],
      [
        'Catalog',
        'Total Categories',
        summary.totalCategories,
        `${summary.activeCategories} active`,
      ],
      [
        'Catalog',
        'Configured Varieties',
        summary.totalVarieties,
        `${summary.usedVarieties} listed in ads`,
      ],
      ['Catalog', 'Custom Unconfigured Varieties', summary.unconfiguredVarieties, ''],
      ['Ratings', 'Total Reviews', reviewsSummary.totalReviews, ''],
      ['Ratings', 'Average Seller Rating', avgRatingFormatted, 'Out of 5.0'],
      ['Moderation', 'Total Reports', reportsBreakdown.total, ''],
      ['Moderation', 'Pending Reports', reportsBreakdown.pending, ''],
      ['Moderation', 'Resolved Reports', reportsBreakdown.resolved, ''],
      ...reportSources.map((src) => [
        'Report Source',
        src.label,
        src.count,
        `${src.pending || 0} pending`,
      ]),
      ['Moderation', 'Users Blocked from Reports', reportsBreakdown.blockedFromReports, ''],
      ['Moderation', 'Ads Rejected from Reports', reportsBreakdown.adsRejectedFromReports, ''],
      [
        'Moderation',
        'Reviewed / No Penalty Reports',
        reportsBreakdown.markedReviewedReports + reportsBreakdown.noPenaltyReports,
        '',
      ],
    ];

    if (stats.categories.length > 0) {
      rows.push([], ['Categories Breakdown']);
      rows.push([
        'Category',
        'Status',
        'Total Ads',
        'Approved',
        'Pending',
        'Hidden',
        'Rejected',
        'Configured Varieties',
      ]);
      stats.categories.forEach((cat) => {
        rows.push([
          cat.name || 'Uncategorized',
          cat.isActive === false ? 'Hidden' : 'Active',
          cat.count || 0,
          cat.approvedCount || 0,
          cat.pendingCount || 0,
          cat.hiddenCount || 0,
          cat.rejectedCount || 0,
          cat.varietiesCount ?? (Array.isArray(cat.varieties) ? cat.varieties.length : 0),
        ]);
      });
    }

    if (stats.topVarieties.length > 0) {
      rows.push([], ['Top Varieties']);
      rows.push(['Variety', 'Category', 'Listings', 'Avg Price (Rs.)']);
      stats.topVarieties.forEach((v) => {
        rows.push([v.name || '', v.category || '', v.count || 0, v.avgPrice || 0]);
      });
    }

    if (reviewsSummary.topRatedSellers.length > 0) {
      rows.push([], ['Top Rated Sellers']);
      rows.push(['Seller', 'Verified', 'Status', 'Avg Rating', 'Review Count']);
      reviewsSummary.topRatedSellers.forEach((s) => {
        rows.push([
          s.name || '',
          s.isVerified ? 'Yes' : 'No',
          s.isActive ? 'Active' : 'Blocked',
          Number(s.avgRating || 0).toFixed(1),
          s.reviewCount || 0,
        ]);
      });
    }

    if (stats.districts.length > 0) {
      rows.push([], ['Listings by District']);
      rows.push(['District', 'Listings']);
      stats.districts.forEach((d) => {
        rows.push([d.name || '', d.count || 0]);
      });
    }

    if (stats.monthlyTrend.length > 0) {
      rows.push([], ['6-Month Activity Log']);
      rows.push(['Month', 'New Users', 'New Listings', 'Combined Total']);
      stats.monthlyTrend.forEach((m) => {
        const u = m.users || 0;
        const a = m.ads || 0;
        rows.push([m.label || '', u, a, u + a]);
      });
      rows.push(['Total (6 Months)', trendTotals.users, trendTotals.ads, trendTotals.users + trendTotals.ads]);
    }

    const csvContent =
      '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FarmNet-Platform-Report-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F9FAFB] font-sans print:block print:h-auto print:overflow-visible print:bg-white">
      {/* Dedicated A4 print styles (fixed wildcard selector * to preserve badge/border colors) */}
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 12mm;
          }
          html, body {
            background: #ffffff !important;
            height: auto !important;
            overflow: visible !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          thead {
            display: table-header-group;
          }
          tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      {/* Sidebar hidden during print */}
      <div className="h-screen shrink-0 sticky top-0 overflow-y-auto print:hidden">
        <Sidebar />
      </div>

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0 print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
        {/* Top Action Header */}
        <header className="bg-white px-8 py-6 flex flex-wrap justify-between items-center gap-4 border-b border-gray-100 print:hidden shrink-0">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">
              Platform Summary Report
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Print-ready audit document and CSV export synced with live platform data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={fetchReportData}
              disabled={loading}
              title="Refresh report data"
              className="p-2.5 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || Boolean(error)}
              className="flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet size={18} className="text-emerald-600" /> Export CSV
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={loading || Boolean(error)}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Download size={18} /> Print / Save PDF
            </button>
          </div>
        </header>

        {/* Compact Report Scope Switcher (Hidden when printing) */}
        {!loading && !error && (
          <div className="px-8 pt-6 max-w-5xl w-full mx-auto print:hidden">
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-gray-500 uppercase tracking-wider mr-1">
                  <FileText size={14} /> Format
                </span>
                <button
                  type="button"
                  onClick={setExecutivePreset}
                  className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                    isExecutiveOnly
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  1-Page Executive
                </button>
                <button
                  type="button"
                  onClick={setFullPreset}
                  className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                    includeActivityAndRatings && includeCatalogAndDistricts
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  Full Audit
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 font-medium">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeActivityAndRatings}
                    onChange={(e) => setIncludeActivityAndRatings(e.target.checked)}
                    className="accent-emerald-600 rounded"
                  />
                  Include Ratings & 6-Month Log
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeCatalogAndDistricts}
                    onChange={(e) => setIncludeCatalogAndDistricts(e.target.checked)}
                    className="accent-emerald-600 rounded"
                  />
                  Include Catalog & Districts
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Printable Document Sheet (A4 Paper Style) */}
        <div className="p-8 max-w-5xl w-full mx-auto print:p-0 print:max-w-none">
          {error ? (
            <div className="bg-white border border-red-200 rounded-2xl p-10 text-center shadow-sm">
              <AlertCircle size={32} className="text-red-500 mx-auto mb-3" />
              <p className="text-sm font-semibold text-red-700">{error}</p>
              <button
                type="button"
                onClick={fetchReportData}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          ) : loading ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-20 text-center shadow-sm">
              <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm text-gray-500 font-medium">Preparing audit document...</p>
            </div>
          ) : (
            <article className="bg-white border border-gray-200 rounded-xl p-8 md:p-10 shadow-sm space-y-6 text-gray-800 print:border-none print:shadow-none print:rounded-none print:p-1">
              {/* Official Letterhead */}
              <header className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-gray-900 pb-5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Leaf size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">
                      FarmNet Platform Audit Report
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Official System Summary • Ref:{' '}
                      <span className="font-mono font-semibold text-gray-700">{reportRefCode}</span>
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right text-xs text-gray-500 space-y-0.5">
                  <p>
                    Generated:{' '}
                    <span className="font-semibold text-gray-800">
                      {isValidDate
                        ? `${reportDateObj.toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}, ${reportDateObj.toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'N/A'}
                    </span>
                  </p>
                  {(adminProfile.displayName || adminProfile.email) && (
                    <p>
                      Prepared by:{' '}
                      <span className="font-semibold text-gray-800">
                        {adminProfile.displayName || adminProfile.email}
                      </span>
                    </p>
                  )}
                </div>
              </header>

              {/* Typographic Snapshot Strip (clean ledger, not dashboard cards) */}
              <section className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 border border-gray-300 rounded-lg divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-gray-300 break-inside-avoid">
                <div className="p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Total Users
                  </p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-0.5">
                    {summary.totalUsers}
                  </p>
                  <p className="text-[11px] text-gray-500">+{summary.newUsersThisMonth} this mo.</p>
                </div>
                <div className="p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Total Listings
                  </p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-0.5">
                    {summary.totalAds}
                  </p>
                  <p className="text-[11px] text-gray-500">{computedApprovalRate}% approved</p>
                </div>
                <div className="p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Verified Sellers
                  </p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-0.5">
                    {sellerVerification.verified}
                    <span className="text-xs font-semibold text-gray-500">
                      /{sellerVerification.totalSellers}
                    </span>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {sellerVerification.verificationRate}% rate
                  </p>
                </div>
                <div className="p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Reports / Rating
                  </p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-0.5">
                    {reportsBreakdown.pending}
                    <span className="text-xs font-semibold text-gray-500"> open</span>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {avgRatingFormatted} ★ ({reviewsSummary.totalReviews} reviews)
                  </p>
                </div>
              </section>

              {/* Executive Highlights (Auto-generated narrative summary) */}
              <section className="bg-gray-50 border-l-4 border-emerald-600 px-4 py-3.5 rounded-r-lg break-inside-avoid">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-900 mb-2">
                  Executive Summary
                </h3>
                <ul className="space-y-1 text-xs text-gray-700 list-disc pl-4 leading-relaxed">
                  {keyFindings.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </section>

              {/* Core Audit Ledger: 2-Column Compact Tables */}
              <section className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-5">
                {/* Table 1: Users & Seller Verification */}
                <div className="border border-gray-300 rounded-lg overflow-hidden break-inside-avoid">
                  <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                      1. Users & Seller Verification
                    </h3>
                  </div>
                  <table className="w-full text-xs border-collapse">
                    <tbody className="divide-y divide-gray-200">
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Registered Sellers / Buyers</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {stats.users.sellers} / {stats.users.buyers}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Active Accounts</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {stats.users.active}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Blocked Accounts</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {stats.users.blocked} ({stats.users.blockedSellers}S /{' '}
                          {stats.users.blockedBuyers}B)
                        </td>
                      </tr>
                      <tr className="bg-gray-50/70">
                        <td className="px-3.5 py-1.5 text-gray-600">Verified Sellers</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-emerald-700">
                          {sellerVerification.verified} ({sellerVerification.verificationRate}%)
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Verification Pending</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-amber-700">
                          {sellerVerification.pending}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Revoked / Rejected</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {sellerVerification.revoked} / {sellerVerification.rejected}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Unverified (No Request)</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {sellerVerification.notVerified}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Table 2: Listings & Catalog Summary */}
                <div className="border border-gray-300 rounded-lg overflow-hidden break-inside-avoid">
                  <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                      2. Listings & Catalog Summary
                    </h3>
                  </div>
                  <table className="w-full text-xs border-collapse">
                    <tbody className="divide-y divide-gray-200">
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Approved (Live)</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-emerald-700">
                          {stats.adsByStatus.approved}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Pending Moderation</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-amber-700">
                          {stats.adsByStatus.pending}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Hidden / Rejected</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {hiddenAdsCount} / {stats.adsByStatus.rejected}
                        </td>
                      </tr>
                      <tr className="bg-gray-50/70">
                        <td className="px-3.5 py-1.5 text-gray-600">Organic / Conventional</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {stats.adsByStatus.organic} ({computedOrganicRate}%) /{' '}
                          {stats.adsByStatus.conventional}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">New Listings This Month</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          +{summary.newAdsThisMonth}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Active / Total Categories</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {summary.activeCategories} / {summary.totalCategories}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Varieties (Configured / Custom)</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                          {summary.totalVarieties} / {summary.unconfiguredVarieties}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Table 3: Dynamic Reports & Moderation Ledger (Auto-includes Chat & future sources) */}
              <section className="border border-gray-300 rounded-lg overflow-hidden break-inside-avoid">
                <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300 flex flex-wrap justify-between items-center gap-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                    3. Reports & Moderation Audit (All Sources)
                  </h3>
                  <span className="text-[11px] font-semibold text-gray-600">
                    {reportsBreakdown.total} total • {reportsBreakdown.pending} pending •{' '}
                    {reportsBreakdown.resolved} resolved
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 divide-y md:divide-y-0 md:divide-x print:divide-y-0 print:divide-x divide-gray-300">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                      <tr>
                        <th className="px-3.5 py-1.5 text-left font-semibold">Report Source</th>
                        <th className="px-3.5 py-1.5 text-right font-semibold">Total</th>
                        <th className="px-3.5 py-1.5 text-right font-semibold">Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {reportsBreakdown.total > 0 ? (
                        reportSources.map((src) => (
                          <tr key={src.key}>
                            <td className="px-3.5 py-1.5 font-medium text-gray-700">{src.label}</td>
                            <td className="px-3.5 py-1.5 text-right font-bold text-gray-900">
                              {src.count}
                            </td>
                            <td
                              className={`px-3.5 py-1.5 text-right font-semibold ${
                                src.pending > 0 ? 'text-amber-700' : 'text-gray-400'
                              }`}
                            >
                              {src.pending || 0}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="px-3.5 py-3 text-center text-gray-400">
                            No reports recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                      <tr>
                        <th className="px-3.5 py-1.5 text-left font-semibold">Moderation Outcome</th>
                        <th className="px-3.5 py-1.5 text-right font-semibold">Count</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Resolved Reports</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-emerald-700">
                          {reportsBreakdown.resolved}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Users Blocked from Reports</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-red-600">
                          {reportsBreakdown.blockedFromReports}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Listings Rejected from Reports</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-amber-700">
                          {reportsBreakdown.adsRejectedFromReports}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-1.5 text-gray-600">Reviewed / No Penalty</td>
                        <td className="px-3.5 py-1.5 text-right font-semibold text-gray-800">
                          {reportsBreakdown.markedReviewedReports + reportsBreakdown.noPenaltyReports}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Optional Section A: Ratings & 6-Month Activity Log */}
              {includeActivityAndRatings && (
                <section className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-5 break-inside-avoid">
                  <div className="border border-gray-300 rounded-lg overflow-hidden">
                    <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300 flex justify-between items-center">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                        4. 6-Month Activity Log
                      </h3>
                      <span className="text-[10px] font-semibold text-gray-500">
                        New Registrations & Ads
                      </span>
                    </div>
                    {stats.monthlyTrend.length > 0 ? (
                      <table className="w-full text-xs border-collapse">
                        <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                          <tr>
                            <th className="px-3.5 py-1.5 text-left font-semibold">Month</th>
                            <th className="px-3.5 py-1.5 text-right font-semibold">New Users</th>
                            <th className="px-3.5 py-1.5 text-right font-semibold">New Listings</th>
                            <th className="px-3.5 py-1.5 text-right font-semibold">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {stats.monthlyTrend.map((m) => (
                            <tr key={m.key || m.label}>
                              <td className="px-3.5 py-1.5 font-medium text-gray-700">{m.label}</td>
                              <td className="px-3.5 py-1.5 text-right text-gray-900">
                                {m.users || 0}
                              </td>
                              <td className="px-3.5 py-1.5 text-right text-gray-900">
                                {m.ads || 0}
                              </td>
                              <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900">
                                {(m.users || 0) + (m.ads || 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-gray-50 border-t border-gray-300 font-bold text-gray-900">
                          <tr>
                            <td className="px-3.5 py-1.5">6-Month Total</td>
                            <td className="px-3.5 py-1.5 text-right">{trendTotals.users}</td>
                            <td className="px-3.5 py-1.5 text-right">{trendTotals.ads}</td>
                            <td className="px-3.5 py-1.5 text-right">
                              {trendTotals.users + trendTotals.ads}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    ) : (
                      <p className="text-xs text-gray-400 text-center py-4">
                        No monthly trend data recorded.
                      </p>
                    )}
                  </div>

                  <div className="border border-gray-300 rounded-lg overflow-hidden">
                    <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300 flex justify-between items-center">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                        5. Top Rated Sellers
                      </h3>
                      <span className="text-[10px] font-semibold text-gray-600">
                        {avgRatingFormatted} ★ avg ({reviewsSummary.totalReviews} reviews)
                      </span>
                    </div>
                    {reviewsSummary.topRatedSellers.length > 0 ? (
                      <table className="w-full text-xs border-collapse">
                        <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                          <tr>
                            <th className="px-3.5 py-1.5 text-left font-semibold">Seller</th>
                            <th className="px-3.5 py-1.5 text-center font-semibold">Badge</th>
                            <th className="px-3.5 py-1.5 text-right font-semibold">Rating</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {reviewsSummary.topRatedSellers.map((seller) => (
                            <tr key={seller._id}>
                              <td className="px-3.5 py-1.5 font-medium text-gray-800">
                                {seller.name}
                                {!seller.isActive && (
                                  <span className="text-[10px] text-red-600 ml-1">(Blocked)</span>
                                )}
                              </td>
                              <td className="px-3.5 py-1.5 text-center text-[10px] text-gray-600">
                                {seller.isVerified ? 'Verified' : 'Standard'}
                              </td>
                              <td className="px-3.5 py-1.5 text-right font-semibold text-gray-900 whitespace-nowrap">
                                {Number(seller.avgRating || 0).toFixed(1)} ★ ({seller.reviewCount})
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="text-xs text-gray-400 text-center py-4">
                        No seller reviews recorded yet.
                      </p>
                    )}
                  </div>
                </section>
              )}

              {/* Optional Section B: Catalog & Regional Distribution Annex */}
              {includeCatalogAndDistricts && (
                <section className="space-y-5">
                  <div className="border border-gray-300 rounded-lg overflow-hidden">
                    <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300 flex flex-wrap justify-between items-center gap-2">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                        6. Category Inventory & Status Breakdown
                      </h3>
                      <span className="text-[10px] font-semibold text-gray-500">
                        {stats.categories.length} categories
                      </span>
                    </div>
                    {stats.categories.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                            <tr>
                              <th className="px-3.5 py-1.5 text-left font-semibold">Category</th>
                              <th className="px-2.5 py-1.5 text-center font-semibold">Status</th>
                              <th className="px-2.5 py-1.5 text-right font-semibold">Total</th>
                              <th className="px-2.5 py-1.5 text-right font-semibold">Live</th>
                              <th className="px-2.5 py-1.5 text-right font-semibold">Pending</th>
                              <th className="px-2.5 py-1.5 text-right font-semibold">Hidden</th>
                              <th className="px-2.5 py-1.5 text-right font-semibold">Rejected</th>
                              <th className="px-3.5 py-1.5 text-right font-semibold">Varieties</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {stats.categories.map((cat) => (
                              <tr key={cat._id || cat.name}>
                                <td className="px-3.5 py-1.5 font-medium text-gray-800">
                                  {cat.name || 'Uncategorized'}
                                </td>
                                <td className="px-2.5 py-1.5 text-center text-[10px] text-gray-600">
                                  {cat.isActive === false ? 'Hidden' : 'Active'}
                                </td>
                                <td className="px-2.5 py-1.5 text-right font-bold text-gray-900">
                                  {cat.count || 0}
                                </td>
                                <td className="px-2.5 py-1.5 text-right text-emerald-700">
                                  {cat.approvedCount || 0}
                                </td>
                                <td className="px-2.5 py-1.5 text-right text-amber-700">
                                  {cat.pendingCount || 0}
                                </td>
                                <td className="px-2.5 py-1.5 text-right text-slate-600">
                                  {cat.hiddenCount || 0}
                                </td>
                                <td className="px-2.5 py-1.5 text-right text-red-600">
                                  {cat.rejectedCount || 0}
                                </td>
                                <td className="px-3.5 py-1.5 text-right text-gray-800">
                                  {cat.varietiesCount ??
                                    (Array.isArray(cat.varieties) ? cat.varieties.length : 0)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400 text-center py-4">
                        No categories recorded.
                      </p>
                    )}
                  </div>

                  {(stats.topVarieties.length > 0 || stats.districts.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-5 break-inside-avoid">
                      {stats.topVarieties.length > 0 && (
                        <div className="border border-gray-300 rounded-lg overflow-hidden">
                          <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300">
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                              7. Top Varieties & Avg Price
                            </h4>
                          </div>
                          <table className="w-full text-xs border-collapse">
                            <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                              <tr>
                                <th className="px-3.5 py-1.5 text-left font-semibold">Variety</th>
                                <th className="px-2.5 py-1.5 text-right font-semibold">Avg Price</th>
                                <th className="px-3.5 py-1.5 text-right font-semibold">Ads</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {stats.topVarieties.map((v) => (
                                <tr key={`${v.category}-${v.name}`}>
                                  <td className="px-3.5 py-1.5 text-gray-800">
                                    <span className="font-medium">{v.name}</span>
                                    <span className="text-[10px] text-gray-400 ml-1">
                                      ({v.category})
                                    </span>
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right text-gray-700 whitespace-nowrap">
                                    {v.avgPrice > 0 ? `Rs. ${v.avgPrice.toLocaleString()}` : '—'}
                                  </td>
                                  <td className="px-3.5 py-1.5 text-right font-bold text-gray-900">
                                    {v.count}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {stats.districts.length > 0 && (
                        <div className="border border-gray-300 rounded-lg overflow-hidden">
                          <div className="bg-gray-100 px-3.5 py-2 border-b border-gray-300">
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
                              8. Listings by District
                            </h4>
                          </div>
                          <table className="w-full text-xs border-collapse">
                            <thead className="bg-gray-50 border-b border-gray-200 text-[10px] uppercase text-gray-500">
                              <tr>
                                <th className="px-3.5 py-1.5 text-left font-semibold">District</th>
                                <th className="px-3.5 py-1.5 text-right font-semibold">Listings</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {stats.districts.map((d) => (
                                <tr key={d.name}>
                                  <td className="px-3.5 py-1.5 font-medium text-gray-700">
                                    {d.name}
                                  </td>
                                  <td className="px-3.5 py-1.5 text-right font-bold text-gray-900">
                                    {d.count}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Official Document Footer */}
              <footer className="border-t border-gray-300 pt-4 flex flex-wrap justify-between items-center gap-2 text-[10px] text-gray-400 break-inside-avoid">
                <p>FarmNet Admin Intelligence • Automated Platform Audit Document</p>
                <p>
                  {reportRefCode} •{' '}
                  {isValidDate ? reportDateObj.toLocaleDateString('en-US') : ''}
                </p>
              </footer>
            </article>
          )}
        </div>
      </main>
    </div>
  );
};

export default PlatformReport;