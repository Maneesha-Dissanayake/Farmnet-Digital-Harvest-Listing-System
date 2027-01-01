import React, { useState, useMemo, useEffect } from 'react';
import axios from 'axios';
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

const EMPTY_ANALYTICS = {
  totalViews: 0,
  totalChats: 0,
  dailyTrend: [],
  adPerformance: [],
};

function SellerAnalytics() {
  const [range, setRange] = useState('7d');
  const [currentData, setCurrentData] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);

  // Fetch analytics when range changes
  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        const config = { headers: { Authorization: `Bearer ${token}` } };

        let res;
        try {
          res = await axios.get(
            `http://localhost:5000/api/advertisements/analytics/seller?range=${range}`,
            config
          );
        } catch (err) {
          if (err.response?.status === 404) {
            res = await axios.get(
              `http://localhost:5000/api/advertisement/analytics/seller?range=${range}`,
              config
            );
          } else {
            throw err;
          }
        }

        if (res.data?.success && res.data?.analytics) {
          setCurrentData(res.data.analytics);
        }
      } catch (err) {
        console.error('Failed to load analytics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [range]);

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

          {loading && (
            <div className="bg-white border border-gray-100 rounded-2xl p-6 text-sm text-gray-500 shadow-sm">
              Loading live analytics...
            </div>
          )}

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