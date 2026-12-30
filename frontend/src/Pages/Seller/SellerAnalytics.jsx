import React, { useState, useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import {
  FiEye,
  FiTrendingUp,
  FiMessageSquare,
  FiLayers,
  FiShield,
  FiCalendar,
} from 'react-icons/fi';
import Sidebar from './Components/Sidebar';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Sample analytics data
const ANALYTICS_DATA = {
  '7d': {
    totalViews: 486,
    totalChats: 78,
    dailyTrend: [
      { label: 'Dec 24', views: 18, chats: 3 },
      { label: 'Dec 25', views: 27, chats: 5 },
      { label: 'Dec 26', views: 22, chats: 4 },
      { label: 'Dec 27', views: 35, chats: 6 },
      { label: 'Dec 28', views: 41, chats: 8 },
      { label: 'Dec 29', views: 29, chats: 5 },
      { label: 'Dec 30', views: 46, chats: 9 },
    ],
    adPerformance: [
      { adId: '1', title: 'Highland Carrots (Grade A)', views: 142, chats: 24 },
      { adId: '2', title: 'Jaffna Red Onions', views: 118, chats: 19 },
      { adId: '3', title: 'Ceylon Cinnamon Quills', views: 96, chats: 15 },
      { adId: '4', title: 'Keeri Samba Rice', views: 74, chats: 11 },
      { adId: '5', title: 'Greenhouse Bell Peppers', views: 56, chats: 9 },
    ],
  },
  '30d': {
    totalViews: 1248,
    totalChats: 204,
    dailyTrend: [
      { label: 'Week 1', views: 240, chats: 38 },
      { label: 'Week 2', views: 310, chats: 51 },
      { label: 'Week 3', views: 295, chats: 47 },
      { label: 'Week 4', views: 403, chats: 68 },
    ],
    adPerformance: [
      { adId: '1', title: 'Highland Carrots (Grade A)', views: 380, chats: 64 },
      { adId: '2', title: 'Jaffna Red Onions', views: 312, chats: 52 },
      { adId: '3', title: 'Ceylon Cinnamon Quills', views: 245, chats: 39 },
      { adId: '4', title: 'Keeri Samba Rice', views: 186, chats: 28 },
      { adId: '5', title: 'Greenhouse Bell Peppers', views: 125, chats: 21 },
    ],
  },
};

function SellerAnalytics() {
  const [range, setRange] = useState('7d');
  const currentData = ANALYTICS_DATA[range];

  // Calculate summary stats
  const metrics = useMemo(() => {
    const periodViews = currentData.dailyTrend.reduce((sum, item) => sum + item.views, 0);
    const periodChats = currentData.dailyTrend.reduce((sum, item) => sum + item.chats, 0);
    const slots = currentData.dailyTrend.length;

    return {
      periodViews,
      periodChats,
      avgViewsPerSlot: slots > 0 ? (periodViews / slots).toFixed(1) : '0.0',
      avgChatsPerSlot: slots > 0 ? (periodChats / slots).toFixed(1) : '0.0',
      chatConversionRate:
        currentData.totalViews > 0
          ? ((currentData.totalChats / currentData.totalViews) * 100).toFixed(1)
          : '0.0',
      trackedAdsCount: currentData.adPerformance.length,
      sortedAds: [...currentData.adPerformance].sort((a, b) => b.chats - a.chats),
    };
  }, [currentData]);

  // Views trend chart data
  const viewsLineData = useMemo(
    () => ({
      labels: currentData.dailyTrend.map((item) => item.label),
      datasets: [
        {
          label: 'Buyer Views',
          data: currentData.dailyTrend.map((item) => item.views),
          borderColor: '#059669',
          backgroundColor: 'rgba(5, 150, 105, 0.14)',
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
          pointBackgroundColor: '#059669',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    }),
    [currentData]
  );

  // Buyer chats chart data
  const chatsBarData = useMemo(
    () => ({
      labels: currentData.dailyTrend.map((item) => item.label),
      datasets: [
        {
          label: 'Buyer Chats',
          data: currentData.dailyTrend.map((item) => item.chats),
          backgroundColor: '#0284C7',
          hoverBackgroundColor: '#0369A1',
          borderRadius: 8,
          maxBarThickness: 38,
        },
      ],
    }),
    [currentData]
  );

  // Views vs chats comparison data
  const comparisonBarData = useMemo(
    () => ({
      labels: metrics.sortedAds.map((ad) =>
        ad.title.length > 20 ? `${ad.title.slice(0, 20)}...` : ad.title
      ),
      datasets: [
        {
          label: 'Buyer Views',
          data: metrics.sortedAds.map((ad) => ad.views),
          backgroundColor: '#2D6A4F',
          hoverBackgroundColor: '#059669',
          borderRadius: 6,
          maxBarThickness: 34,
        },
        {
          label: 'Buyer Chats',
          data: metrics.sortedAds.map((ad) => ad.chats),
          backgroundColor: '#0284C7',
          hoverBackgroundColor: '#0369A1',
          borderRadius: 6,
          maxBarThickness: 34,
        },
      ],
    }),
    [metrics.sortedAds]
  );

  const singleChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#2D3133',
          titleColor: '#ffffff',
          bodyColor: '#E5E7EB',
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: '#6B7280', font: { size: 12 } },
          grid: { color: 'rgba(0, 0, 0, 0.05)' },
        },
        x: {
          ticks: { color: '#6B7280', font: { size: 12 } },
          grid: { display: false },
        },
      },
    }),
    []
  );

  const comparisonChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            padding: 16,
            color: '#374151',
            font: { size: 12, weight: 'bold' },
          },
        },
        tooltip: {
          backgroundColor: '#2D3133',
          titleColor: '#ffffff',
          bodyColor: '#E5E7EB',
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            afterBody: (items) => {
              const views = items.find((i) => i.dataset.label === 'Buyer Views')?.parsed?.y || 0;
              const chats = items.find((i) => i.dataset.label === 'Buyer Chats')?.parsed?.y || 0;
              const rate = views > 0 ? ((chats / views) * 100).toFixed(1) : '0.0';
              return `Chat Rate: ${rate}%`;
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: '#6B7280', font: { size: 12 } },
          grid: { color: 'rgba(0, 0, 0, 0.05)' },
        },
        x: {
          ticks: { color: '#6B7280', font: { size: 12 } },
          grid: { display: false },
        },
      },
    }),
    []
  );

  return (
    <div className="flex min-h-screen bg-gray-50 font-sans w-full">
      <Sidebar />

      <main className="flex-1 flex flex-col w-full overflow-hidden">
        <div className="flex-1 pt-16 md:pt-8 p-6 md:p-8 lg:p-10 overflow-y-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                Advertisement Analytics
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Track anonymous buyer views and how many buyers start chatting with you.
              </p>
            </div>

            <div className="inline-flex items-center bg-white border border-gray-200 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setRange('7d')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  range === '7d'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <FiCalendar className="text-sm" /> Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => setRange('30d')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  range === '30d'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Last 30 Days
              </button>
            </div>
          </div>

          {/* Privacy notice */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-3.5 flex items-center gap-3 text-xs text-emerald-900">
            <FiShield className="text-emerald-700 text-lg shrink-0" />
            <p>
              <span className="font-bold">Privacy Protected:</span> Only aggregated buyer
              views and chat inquiry totals are shown here. Individual buyer details remain
              private unless they initiate a chat with you.
            </p>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <FiEye className="text-xl" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  Total Buyer Views
                </p>
                <h2 className="text-2xl font-black text-gray-900 mt-0.5">
                  {currentData.totalViews}
                </h2>
                <p className="text-xs text-emerald-600 font-semibold mt-0.5">
                  Aggregated reach
                </p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <FiTrendingUp className="text-xl" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  {range === '7d' ? 'Views (Last 7 Days)' : 'Views (Last 30 Days)'}
                </p>
                <h2 className="text-2xl font-black text-gray-900 mt-0.5">
                  {metrics.periodViews}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Avg {metrics.avgViewsPerSlot} / {range === '7d' ? 'day' : 'week'}
                </p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <FiMessageSquare className="text-xl" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  Buyer Chats
                </p>
                <h2 className="text-2xl font-black text-gray-900 mt-0.5">
                  {currentData.totalChats}
                </h2>
                <p className="text-xs text-sky-600 font-semibold mt-0.5">
                  {metrics.chatConversionRate}% view-to-chat rate
                </p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gray-100 text-gray-700 flex items-center justify-center shrink-0">
                <FiLayers className="text-xl" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  Tracked Listings
                </p>
                <h2 className="text-2xl font-black text-gray-900 mt-0.5">
                  {metrics.trackedAdsCount}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">Active ads</p>
              </div>
            </div>
          </div>

          {/* Trend charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="mb-5">
                <h2 className="text-base font-bold text-gray-900">
                  Buyer Views Trend ({range === '7d' ? 'Last 7 Days' : 'Last 30 Days'})
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  How often buyers opened your harvest advertisements
                </p>
              </div>
              <div className="h-72">
                <Line data={viewsLineData} options={singleChartOptions} />
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-base font-bold text-gray-900">
                    Buyer Chats ({range === '7d' ? 'Last 7 Days' : 'Last 30 Days'})
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Number of buyers who started a chat with you
                  </p>
                </div>
                <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full shrink-0">
                  Avg {metrics.avgChatsPerSlot} / {range === '7d' ? 'day' : 'week'}
                </span>
              </div>
              <div className="h-72">
                <Bar data={chatsBarData} options={singleChartOptions} />
              </div>
            </div>
          </div>

          {/* Comparison chart */}
          <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="text-base font-bold text-gray-900">
                Views vs. Buyer Chats by Advertisement
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                See which listings turn buyer views into real chat conversations
              </p>
            </div>
            <div className="h-80">
              <Bar data={comparisonBarData} options={comparisonChartOptions} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default SellerAnalytics;