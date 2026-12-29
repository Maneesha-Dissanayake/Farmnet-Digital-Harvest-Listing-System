import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
  FiArrowLeft,
  FiMail,
  FiClock,
  FiPaperclip,
  FiCheckCircle,
  FiEye,
  FiX,
  FiExternalLink,
  FiFlag,
} from 'react-icons/fi';

const API_BASE_URL = 'http://localhost:5000';

const ReportDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Decode JWT role to show admin moderation controls only to admins
  const isAdmin = (() => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return false;
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.role?.toLowerCase() === 'admin';
    } catch {
      return false;
    }
  })();

  const fetchReportDetails = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const token = localStorage.getItem('token');

      const res = await axios.get(`${API_BASE_URL}/api/reports/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const fetchedReport = res.data?.report || (res.data?._id ? res.data : null);
      if (fetchedReport) {
        setReport(fetchedReport);
      } else {
        setErrorMsg('Report data came back empty from the server.');
      }
    } catch (error) {
      console.error('Error loading report details:', error);
      const message = error.response?.data?.message || 'Could not load this report.';
      setErrorMsg(message);
      Swal.fire({
        icon: 'error',
        title: 'Report Not Found',
        text: message,
        confirmButtonColor: '#059669',
      });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchReportDetails();
  }, [id, fetchReportDetails]);

  // Trigger existing admin status action endpoint
  const handleAdminAction = async (status, actionType) => {
    try {
      setUpdating(true);
      const token = localStorage.getItem('token');

      await axios.put(
        `${API_BASE_URL}/api/admin/reports/${id}/action`,
        { status, actionType },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      window.dispatchEvent(new Event('admin-reports-updated'));
      await fetchReportDetails();

      Swal.fire({
        icon: 'success',
        title: status === 'Resolved' ? 'Report Resolved' : 'Marked as Reviewed',
        text: `Report status updated to ${status}.`,
        confirmButtonColor: '#059669',
      });
    } catch (error) {
      console.error('Failed to update report status:', error);
      Swal.fire({
        icon: 'error',
        title: 'Update Failed',
        text: error.response?.data?.message || 'Could not update report status.',
        confirmButtonColor: '#ef4444',
      });
    } finally {
      setUpdating(false);
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'Just now';
    return new Date(dateValue).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusClasses = (status) => {
    if (status === 'Pending') return 'bg-orange-50 text-orange-600 border-orange-200';
    if (status === 'Reviewed') return 'bg-blue-50 text-blue-600 border-blue-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-gray-600">Loading report message...</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-xl font-bold text-gray-900">Report Could Not Be Loaded</h2>
        <p className="text-sm text-gray-500 mt-1.5 max-w-md">
          {errorMsg || 'Please check that the backend server is running and try again.'}
        </p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition"
        >
          Go Back
        </button>
      </div>
    );
  }

  const reporterName =
    report.reporter?.fullName ||
    report.reporter?.username ||
    report.reporterUsername ||
    'FarmNet User';
  const reporterEmail =
    report.reporter?.email || report.reporterEmail || 'Email not available';
  const reporterRole = (report.reporterRole || report.reporter?.role || 'user').toLowerCase();

  // Support both a single evidenceImage string and an evidenceImages array
  const attachedPhotos = [
    ...(Array.isArray(report.evidenceImages) ? report.evidenceImages : []),
    ...(report.evidenceImage ? [report.evidenceImage] : []),
  ];

  // Clean subject line for any older records that merged reason and message
  const displaySubject =
    report.message && report.reason?.includes(' — ')
      ? report.reason.split(' — ')[0]
      : report.reason;

  return (
    <div className="min-h-screen bg-gray-50/60 font-sans py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Back Button */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer shadow-sm"
        >
          <FiArrowLeft className="text-base" /> Back to Reports
        </button>

        {/* Email-Style Report Card */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          {/* Email Subject Bar */}
          <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold uppercase bg-red-50 text-red-600 border border-red-100">
                  <FiFlag className="text-xs" /> Report
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-bold uppercase border ${
                    reporterRole === 'buyer'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {reporterRole}
                </span>
                <span
                  className={`text-xs font-bold px-3 py-0.5 rounded-full border ${getStatusClasses(
                    report.status
                  )}`}
                >
                  {report.status}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">
                {displaySubject}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400 shrink-0">
              <FiClock className="text-sm" />
              <span>{formatDate(report.createdAt)}</span>
            </div>
          </div>

          {/* Sender Row (Name & Gmail) */}
          <div className="px-6 py-4 bg-gray-50/70 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-base shrink-0 ${
                  reporterRole === 'buyer'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {reporterName.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">{reporterName}</p>
                <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                  <FiMail className="text-gray-400" />
                  <span>{reporterEmail}</span>
                </p>
              </div>
            </div>

            <div className="text-xs text-gray-500">
              <span className="font-semibold text-gray-700">Action taken:</span>{' '}
              {report.adminAction || 'None'}
            </div>
          </div>

          {/* Email Message Body and Uploaded Photos */}
          <div className="p-6 space-y-6">
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                Message
              </p>
              <div className="bg-gray-50/70 border border-gray-100 rounded-xl p-5 text-sm sm:text-base text-gray-800 leading-relaxed whitespace-pre-line">
                {report.message || report.reason}
              </div>
            </div>

            {/* Attached Evidence Photos */}
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <FiPaperclip className="text-emerald-600 text-sm" />
                Attached Photos ({attachedPhotos.length})
              </p>

              {attachedPhotos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {attachedPhotos.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      onClick={() => setPreviewImage(imgUrl)}
                      className="group relative h-48 rounded-xl overflow-hidden border border-gray-200 hover:border-emerald-500 cursor-pointer shadow-sm transition"
                    >
                      <img
                        src={imgUrl}
                        alt={`Report evidence ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 bg-black/75 text-white text-xs font-semibold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition">
                          <FiExternalLink /> View full photo
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic">
                  No photo was attached to this report.
                </p>
              )}
            </div>
          </div>

          {/* Footer & Admin Action Buttons */}
          <div className="px-6 py-4 bg-gray-50/70 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-gray-400 font-mono">
              Report ID: {report._id}
            </span>

            {isAdmin && report.status !== 'Resolved' ? (
              <div className="flex flex-wrap items-center gap-2.5">
                {report.status === 'Pending' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleAdminAction('Reviewed', 'REVIEWED')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-blue-200 bg-white text-blue-600 hover:bg-blue-50 disabled:opacity-50 rounded-xl text-xs font-semibold transition cursor-pointer"
                  >
                    <FiEye className="text-sm" /> Mark Reviewed
                  </button>
                )}
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleAdminAction('Resolved', 'RESOLVED')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  <FiCheckCircle className="text-sm" /> Resolve Report
                </button>
              </div>
            ) : (
              report.status === 'Resolved' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <FiCheckCircle className="text-sm" /> Resolved
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Full Screen Photo Lightbox Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white rounded-2xl p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label="Close photo preview"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-gray-900 text-white flex items-center justify-center shadow-lg hover:bg-gray-800 cursor-pointer"
            >
              <FiX className="text-lg" />
            </button>
            <img
              src={previewImage}
              alt="Full evidence"
              className="w-full max-h-[82vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportDetails;