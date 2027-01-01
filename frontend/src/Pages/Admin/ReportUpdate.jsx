import React, { useState, useEffect } from 'react';
import Sidebar from './Components/AdminSidebar';
import { useNavigate } from 'react-router-dom';
import AdminGlobalSearch, { AdminNotificationBell } from './Components/AdminGlobalSearch';
import { Flag, CheckCircle, Eye, Ban, Trash2 } from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000';

const ReportUpdate = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  // Fetch all reports from backend
  const fetchReports = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/admin/reports`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!res.ok) {
        setReports([]);
        return;
      }

      const data = await res.json();
      setReports(Array.isArray(data) ? data : data.reports || []);
    } catch (error) {
      console.error('Error fetching reports:', error);
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // Update report status and execute moderation action
  const handleAction = async (reportId, status, actionType) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/admin/reports/${reportId}/action`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status, actionType })
      });

      if (res.ok) {
        fetchReports();
        // Trigger immediate badge refresh in AdminNotificationBell
        window.dispatchEvent(new Event('admin-reports-updated'));
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'Failed to update report');
      }
    } catch (error) {
      console.error('Error updating report:', error);
    }
  };

  const query = searchTerm.trim().toLowerCase();

  // Filter reports by status and search input 
  const filteredReports = reports.filter((rep) => {
    const reporterName =
      rep.reporter?.fullName || rep.reporter?.username || rep.reporter?.email || '';
    const itemId =
      typeof rep.reportedItem === 'string'
        ? rep.reportedItem
        : rep.reportedItem?._id || '';

    const matchesStatus = filterStatus === 'All' || rep.status === filterStatus;
    if (!matchesStatus) return false;
    if (!query) return true;

    return (
      rep.reason?.toLowerCase().includes(query) ||
      reporterName.toLowerCase().includes(query) ||
      rep.itemType?.toLowerCase().includes(query) ||
      rep.status?.toLowerCase().includes(query) ||
      rep.adminAction?.toLowerCase().includes(query) ||
      itemId.toLowerCase().includes(query)
    );
  });

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F9FAFB] font-sans relative">
      {/* Locked Admin Sidebar */}
      
        <Sidebar />

      <main className="flex-1 flex flex-col h-screen overflow-y-auto min-w-0">
        {/* Top Header Section */}
        <header className="relative z-30 shrink-0 bg-white px-4 pt-16 pb-5 md:px-8 md:py-6 flex flex-col md:flex-row md:justify-between md:items-start gap-4 border-b border-gray-100">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">Report update</h1>
            <p className="text-gray-500 text-sm mt-1">Review user reports and take moderation actions.</p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto md:mt-2"></div>
          <div className="flex-1 md:flex-none">
            <AdminGlobalSearch
              placeholder="Global search..."
              onSearchChange={setSearchTerm}
            />
           <div/> 
            <AdminNotificationBell />
          </div>
        </header>

        {/* Main Content Container */}
        <div className="p-4 md:p-8">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex flex-wrap gap-2">
              {['All', 'Pending', 'Reviewed', 'Resolved'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterStatus(tab)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    filterStatus === tab
                      ? 'bg-[#22c55e] text-white'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {query && (
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {filteredReports.length} of {reports.length}{' '}
                {reports.length === 1 ? 'report' : 'reports'} matching search
              </p>
            )}
          </div>

          {/* Reports List Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-2 shadow-sm">
            {loading ? (
              <div className="p-8 text-center text-gray-500 text-sm">Loading reports...</div>
            ) : filteredReports.length === 0 ? (
              <div className="p-8 text-center text-gray-500 text-sm">
                {query
                  ? 'No reports match your search.'
                  : filterStatus !== 'All'
                  ? `No ${filterStatus.toLowerCase()} reports found.`
                  : 'No reports found in the database.'}
              </div>
            ) : (
              <div className="flex flex-col">
                {filteredReports.map((report, index) => {
                  const itemId =
                    typeof report.reportedItem === 'string'
                      ? report.reportedItem
                      : report.reportedItem?._id || 'N/A';

                  return (
                    <div
                      key={report._id || index}
                      onClick={() => report._id && navigate(`/reports/${report._id}`)}
                      className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 ${
                        index !== filteredReports.length - 1 ? 'border-b border-gray-100' : ''
                      } hover:bg-gray-50 transition-colors rounded-lg cursor-pointer`}
                    >
                      {/* Left Side: Report Details */}
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Flag size={15} className="text-red-500 shrink-0" />
                          <span className="text-sm font-semibold text-gray-800">{report.reason}</span>
                          <span className="px-2.5 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                            {report.itemType}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-3 py-0.5 rounded-full border ${
                              report.status === 'Pending'
                                ? 'bg-orange-50 text-orange-600 border-orange-100'
                                : report.status === 'Reviewed'
                                ? 'bg-blue-50 text-blue-600 border-blue-100'
                                : 'bg-green-50 text-green-600 border-green-100'
                            }`}
                          >
                            {report.status}
                          </span>
                        </div>

                        <p className="text-xs text-gray-500">
                          Reported by:{' '}
                          <span className="font-medium text-gray-700">
                            {report.reporter?.fullName ||
                              report.reporter?.username ||
                              report.reporter?.email ||
                              'User'}
                          </span>{' '}
                          - Item ID: <span className="font-mono">{itemId}</span>
                        </p>
                        <p className="text-xs text-gray-400">
                          Action taken: {report.adminAction || 'None'}
                        </p>
                      </div>

                      {/* Right Side Action Buttons */}
                      {report.status !== 'Resolved' ? (
                        <div 
                          onClick={(e) => e.stopPropagation()}
                          className="flex flex-wrap items-center gap-2 shrink-0">
                          {report.itemType === 'Advertisement' && (
                            <button
                              type="button"
                              onClick={() => handleAction(report._id, 'Resolved', 'REMOVE_AD')}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Trash2 size={14} /> Remove Ad
                            </button>
                          )}
                          {report.itemType === 'User' && (
                            <button
                              type="button"
                              onClick={() => handleAction(report._id, 'Resolved', 'BLOCK_USER')}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Ban size={14} /> Block User
                            </button>
                          )}
                          {report.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleAction(report._id, 'Reviewed', 'REVIEWED')}
                              className="flex items-center gap-1.5 px-3 py-1.5 border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Eye size={14} /> Mark Reviewed
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleAction(report._id, 'Resolved', 'RESOLVED')}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CheckCircle size={14} /> Resolve
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-green-600">Resolved</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ReportUpdate;