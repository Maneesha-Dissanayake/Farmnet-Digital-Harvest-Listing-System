import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
  FiFlag,
  FiUploadCloud,
  FiX,
  FiArrowLeft,
  FiSend,
  FiShoppingBag,
  FiBriefcase,
  FiCheck,
} from 'react-icons/fi';

// reasons for buyer and seller
const REPORT_REASONS = {
  buyer: [
    'Fake or Misleading Harvest Advertisement',
    'Misleading Price, Quantity, or Harvest Details',
    'Spam or Duplicate Listing',
    'Fraudulent or Suspicious Seller Account',
    'Unresponsive or Fake Contact Information',
    'Inappropriate Behavior or Harassment in Chat',
    'Other Buyer Issue',
  ],
  seller: [
    'Fake or Fraudulent Buyer Account',
    'Abusive, Threatening, or Harassing Messages in Chat',
    'Unfair, Fake, or Malicious Rating / Review',
    'Spam or Phishing Messages in Chat',
    'Time-Wasting or Misleading Inquiries',
    'Impersonation or Suspicious Profile',
    'Other Seller Issue',
  ],
};

const MAX_MESSAGE_LENGTH = 500;

const ReportPage = () => {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);

  const reportedUserId = params.get('reportedUserId') || '';
  const reportedUserName = params.get('reportedUserName') || '';
  const chatReporterRole = params.get('reporterRole') || '';
  const reportedUserRole = params.get('reportedUserRole') || '';
  const isChatReport = Boolean(reportedUserId);

  const [evidenceFile, setEvidenceFile] = useState(null);
  const [evidencePreview, setEvidencePreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // clear preview url on unmount
  useEffect(() => {
    return () => {
      if (evidencePreview) {
        URL.revokeObjectURL(evidencePreview);
      }
    };
  }, [evidencePreview]);

  // form validation
  const validationSchema = Yup.object({
    reporterRole: Yup.string()
      .oneOf(['buyer', 'seller'], 'Please choose whether you are a Buyer or a Seller')
      .required('Please select your role first'),
    reason: Yup.string().required('Please select a report reason'),
    message: Yup.string()
      .trim()
      .min(15, 'Please write at least 15 characters describing the issue')
      .max(MAX_MESSAGE_LENGTH, `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`)
      .required('Please describe what happened'),
  });

  const formik = useFormik({
    initialValues: {
    reporterRole: chatReporterRole,
    reason: '',
    message: '',
  },
    validationSchema,
    onSubmit: async (values, { resetForm }) => {
       // Chat report user details validation
        if (isChatReport && (!reportedUserId || !reportedUserRole || !chatReporterRole)) {
          Swal.fire({
            icon: 'error',
            title: 'Invalid Report',
            text: 'Chat user details are missing. Please try again.',
          });
          return;
        }

      const token = localStorage.getItem('token');
      if (!token) {
        Swal.fire({
          icon: 'warning',
          title: 'Login Required',
          text: 'Please log in before submitting a report.',
          confirmButtonColor: '#059669',
        });
        return;
      }

      setIsSubmitting(true);

      Swal.fire({
        title: 'Submitting Report...',
        text: 'Please wait while we send your report to the admin.',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      try {
        const formData = new FormData();
        formData.append('reporterRole', values.reporterRole);
        formData.append('reason', values.reason);
        formData.append('message', values.message.trim());

        formData.append('reportedUserId', reportedUserId);
        formData.append('reportedUserName', reportedUserName);
        formData.append('reportedUserRole', reportedUserRole);

        if (evidenceFile) {
          formData.append('evidenceImage', evidenceFile);
        }

        await axios.post('http://localhost:5000/api/reports', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${token}`,
          },
        });

        await Swal.fire({
          icon: 'success',
          title: 'Report Submitted!',
          text: 'Your report has been sent to the admin for review.',
          confirmButtonColor: '#059669',
        });

        resetForm();
        setEvidenceFile(null);
        setEvidencePreview(null);
        navigate(-1);
      } catch (error) {
        console.error('Report submission error:', error);
        Swal.fire({
          icon: 'error',
          title: 'Submission Failed',
          text:
            error.response?.data?.message ||
            'Could not submit your report. Please check that the backend server is running.',
          confirmButtonColor: '#ef4444',
        });
      } finally {
        setIsSubmitting(false);
      }
    },
  });

  // reset reason when switching role
  const handleRoleChange = (role) => {
    formik.setFieldValue('reporterRole', role);
    formik.setFieldValue('reason', '');
    formik.setFieldTouched('reason', false);
  };

  // validate uploaded image
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      Swal.fire({
        icon: 'warning',
        title: 'Invalid File Type',
        text: 'Please upload an image file (PNG, JPG, or JPEG).',
        confirmButtonColor: '#059669',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      Swal.fire({
        icon: 'warning',
        title: 'File Too Large',
        text: 'Image size must be under 5MB.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    setEvidenceFile(file);
    setEvidencePreview(URL.createObjectURL(file));
  };

  const removeEvidenceImage = () => {
    setEvidenceFile(null);
    setEvidencePreview(null);
  };

  const handleCancel = () => {
    formik.resetForm();
    removeEvidenceImage();
    navigate(-1);
  };

  const currentReasons = formik.values.reporterRole
    ? REPORT_REASONS[formik.values.reporterRole]
    : [];

  return (
    <div className="min-h-screen bg-gray-50/50 font-sans py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-10">
        {/* Header */}
        <div className="flex flex-col items-center text-center pb-6 border-b border-gray-100">
          <div className="w-12 h-12 rounded-full bg-red-50 border border-red-100 flex items-center justify-center mb-4">
            <FiFlag className="text-red-500 text-xl" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Report
          </h1>
          <p className="text-sm text-gray-500 mt-1.5 max-w-md">
            Help us keep FarmNet safe. Choose your role, select a category, and describe what happened.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={formik.handleSubmit} className="mt-7 space-y-6">

           {/* Reported User Details */}
          {reportedUserId && (
            <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-100">
              <p className="text-sm font-semibold text-gray-800">
                Reporting: {reportedUserName}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                User Role: {reportedUserRole}
              </p>
            </div>
          )}

          {/* Role selection */}
          <div>
            <label className="block text-sm font-bold text-gray-800 mb-2.5">
              I am reporting as a <span className="text-red-500">*</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label
                className={`relative flex items-center gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  formik.values.reporterRole === 'buyer'
                    ? 'border-emerald-600 bg-emerald-50/50 shadow-sm'
                    : 'border-gray-200 hover:border-emerald-300 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="reporterRole"
                  value="buyer"
                  checked={formik.values.reporterRole === 'buyer'}
                  onChange={() => handleRoleChange('buyer')}
                  disabled={isChatReport}
                  className="sr-only"
                />

                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${
                    formik.values.reporterRole === 'buyer'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-gray-300 bg-white'
                  }`}
                >
                  {formik.values.reporterRole === 'buyer' && (
                    <FiCheck className="text-xs" strokeWidth={3} />
                  )}
                </span>

                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100/70 text-emerald-700 flex items-center justify-center shrink-0">
                    <FiShoppingBag className="text-base" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">I am a Buyer</p>
                    <p className="text-xs text-gray-500">Report a listing or seller</p>
                  </div>
                </div>
              </label>

              <label
                className={`relative flex items-center gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  formik.values.reporterRole === 'seller'
                    ? 'border-emerald-600 bg-emerald-50/50 shadow-sm'
                    : 'border-gray-200 hover:border-emerald-300 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="reporterRole"
                  value="seller"
                  checked={formik.values.reporterRole === 'seller'}
                  onChange={() => handleRoleChange('seller')}
                  disabled={isChatReport}
                  className="sr-only"
                />

                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${
                    formik.values.reporterRole === 'seller'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-gray-300 bg-white'
                  }`}
                >
                  {formik.values.reporterRole === 'seller' && (
                    <FiCheck className="text-xs" strokeWidth={3} />
                  )}
                </span>

                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-100/70 text-amber-700 flex items-center justify-center shrink-0">
                    <FiBriefcase className="text-base" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">I am a Seller</p>
                    <p className="text-xs text-gray-500">Report a buyer or review</p>
                  </div>
                </div>
              </label>
            </div>

            {formik.touched.reporterRole && formik.errors.reporterRole && (
              <p className="text-red-500 text-xs mt-1.5 font-medium">
                {formik.errors.reporterRole}
              </p>
            )}
          </div>

          {/* Reason dropdown */}
          <div>
            <label
              htmlFor="reason"
              className="block text-sm font-bold text-gray-800 mb-1.5"
            >
              Reason <span className="text-red-500">*</span>
            </label>
            <select
              id="reason"
              name="reason"
              value={formik.values.reason}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={!formik.values.reporterRole}
              className={`w-full px-4 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 transition disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${
                formik.touched.reason && formik.errors.reason
                  ? 'border-red-500 focus:ring-red-100'
                  : 'border-gray-200 focus:border-emerald-600 focus:ring-emerald-100'
              }`}
            >
              <option value="">
                {formik.values.reporterRole
                  ? `Select a ${formik.values.reporterRole} reason ...`
                  : 'Select Buyer or Seller above first ...'}
              </option>
              {currentReasons.map((reasonText) => (
                <option key={reasonText} value={reasonText}>
                  {reasonText}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1.5">
              {formik.values.reporterRole
                ? `Showing report reasons for ${formik.values.reporterRole}s.`
                : 'Select your role above to unlock matching reasons.'}
            </p>
            {formik.touched.reason && formik.errors.reason && (
              <p className="text-red-500 text-xs mt-1 font-medium">
                {formik.errors.reason}
              </p>
            )}
          </div>

          {/* Image upload */}
          <div>
            <label className="block text-sm font-bold text-gray-800 mb-1.5">
              Upload Image{' '}
              <span className="text-xs font-normal text-gray-400">(Optional)</span>
            </label>

            {!evidencePreview ? (
              <label className="flex items-center justify-between w-full px-4 py-3 rounded-xl border border-dashed border-gray-300 hover:border-emerald-500 bg-gray-50/50 hover:bg-emerald-50/30 cursor-pointer transition">
                <div className="flex items-center gap-3">
                  <FiUploadCloud className="text-emerald-600 text-xl shrink-0" />
                  <span className="text-sm text-gray-600 font-medium">
                    Upload Image
                  </span>
                </div>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  Browse
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>
            ) : (
              <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200 bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <img
                    src={evidencePreview}
                    alt="Evidence preview"
                    className="w-12 h-12 rounded-lg object-cover border border-gray-200"
                  />
                  <div>
                    <p className="text-sm font-semibold text-gray-800 truncate max-w-[200px] sm:max-w-xs">
                      {evidenceFile?.name}
                    </p>
                    <p className="text-xs text-gray-400">
                      {(evidenceFile?.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeEvidenceImage}
                  aria-label="Remove uploaded image"
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                >
                  <FiX className="text-base" />
                </button>
              </div>
            )}
            <p className="text-xs text-gray-400 mt-1.5">
              Upload a screenshot or photo as proof (PNG/JPG, max 5MB).
            </p>
          </div>

          {/* Message */}
          <div>
            <label
              htmlFor="message"
              className="block text-sm font-bold text-gray-800 mb-1.5"
            >
              Message <span className="text-red-500">*</span>
            </label>
            <textarea
              id="message"
              name="message"
              rows="5"
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Describe the issue in as much detail as possible. Include names, listing links, or dates if relevant."
              value={formik.values.message}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 transition resize-none ${
                formik.touched.message && formik.errors.message
                  ? 'border-red-500 focus:ring-red-100'
                  : 'border-gray-200 focus:border-emerald-600 focus:ring-emerald-100'
              }`}
            />
            <div className="flex justify-between items-center mt-1">
              <div>
                {formik.touched.message && formik.errors.message && (
                  <p className="text-red-500 text-xs font-medium">
                    {formik.errors.message}
                  </p>
                )}
              </div>
              <span
                className={`text-xs font-medium ${
                  formik.values.message.length >= MAX_MESSAGE_LENGTH
                    ? 'text-red-500'
                    : 'text-gray-400'
                }`}
              >
                {formik.values.message.length} / {MAX_MESSAGE_LENGTH}
              </span>
            </div>
          </div>

          {/* Buttons */}
          <div className="pt-5 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition flex items-center gap-1.5 cursor-pointer"
            >
              <FiArrowLeft className="text-sm" /> Back
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-sm font-bold shadow-sm transition flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed active:scale-[0.98]"
            >
              <FiSend className="text-sm" />
              {isSubmitting ? 'Sending...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportPage;