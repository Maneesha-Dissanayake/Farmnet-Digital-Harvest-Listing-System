import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Components/Sidebar';

const API_BASE = 'http://localhost:5000/api';

export default function EditSellerProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Original snapshot - used to track if anything changed
  const [originalData, setOriginalData] = useState(null);

  // Editable form state in Create Seller Account fields
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    contactNumber: '',
    nicNumber: '',
    farmAddress: '',
    about: '',
    profileImage: '',
  });

  // Preview state for newly selected image
  const [imagePreview, setImagePreview] = useState('');

  // Fetch current seller profile from GET /api/auth/me
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          navigate('/login');
          return;
        }

        const res = await axios.get(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const u = res.data.user || res.data;
        const loaded = {
          fullName: u.fullName || '',
          email: u.email || '',
          contactNumber: u.contactNumber || '',
          nicNumber: u.nicNumber || '',
          farmAddress: u.farmAddress || '',
          about: u.about || '',
          profileImage: u.profileImage || '',
        };

        setFormData(loaded);
        setOriginalData(loaded);
        setImagePreview(u.profileImage || '');
      } catch (err) {
        console.error('Failed to load profile:', err);
        setMessage({
          type: 'error',
          text: err.response?.data?.message || 'Could not load your profile details.',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  // Handle text input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setMessage({ type: '', text: '' });
  };

  // Handle profile picture selection (validates type & size client-side)
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setMessage({ type: 'error', text: 'Only JPG, PNG, or WEBP images are allowed.' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Image size must be less than 5MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
      setFormData((prev) => ({ ...prev, profileImage: reader.result }));
      setMessage({ type: '', text: '' });
    };
    reader.readAsDataURL(file);
  };

  // Check if any field has actually changed
  const hasChanges =
    originalData && JSON.stringify(formData) !== JSON.stringify(originalData);

  // Save changes to PUT /api/auth/profile
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!formData.fullName.trim()) {
      setMessage({ type: 'error', text: 'Full name cannot be empty.' });
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');

      // Only send explicitly allowed profile fields (never role, password, isActive)
      const payload = {
        fullName: formData.fullName.trim(),
        contactNumber: formData.contactNumber.trim(),
        farmAddress: formData.farmAddress.trim(),
        about: formData.about.trim(),
        profileImage: formData.profileImage,
      };

      const res = await axios.put(`${API_BASE}/auth/profile`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const updatedUser = res.data.user || res.data;
      const saved = {
        fullName: updatedUser.fullName || '',
        email: updatedUser.email || '',
        contactNumber: updatedUser.contactNumber || '',
        nicNumber: updatedUser.nicNumber || '',
        farmAddress: updatedUser.farmAddress || '',
        about: updatedUser.about || '',
        profileImage: updatedUser.profileImage || '',
      };

      setFormData(saved);
      setOriginalData(saved);
      setImagePreview(saved.profileImage);

      // Keep localStorage user object in sync
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...storedUser, ...saved }));

      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
      console.error('Update failed:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-50/50 font-sans w-full">
        <Sidebar />
        <main className="flex-1 flex items-center justify-center p-8">
        <p className="text-sm text-gray-500">Loading profile...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50/50 font-sans w-full">
      <Sidebar />

      <main className="flex-1 flex flex-col w-full overflow-hidden">
        <div className="flex-1 p-6 md:p-8 lg:p-10 overflow-y-auto">
          <div className="max-w-4xl mx-auto">
            {/* Page Header */}
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-gray-900">Edit My Profile</h1>
              <p className="text-sm text-gray-500 mt-1">
                Click any field below to edit your account information, then save your changes.
              </p>
            </div>

            {/* Status Alert */}
            {message.text && (
              <div
                className={`mb-5 px-4 py-3 rounded-xl text-sm font-medium border ${
                  message.type === 'success'
                    ? 'bg-emerald-50 text-[#006948] border-emerald-200'
                    : 'bg-red-50 text-red-600 border-red-200'
                }`}
              >
                {message.text}
              </div>
            )}

            {/* Main Card */}
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 md:p-8 space-y-6"
            >
              {/* Profile Picture Row (Current Cloudinary Image) */}
              <div className="flex items-center gap-5 pb-6 border-b border-gray-100">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-20 h-20 rounded-full border-2 border-dashed border-gray-300 hover:border-[#006948] overflow-hidden bg-gray-50 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Seller Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <svg
                      className="w-7 h-7 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.6"
                        d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.6"
                        d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-gray-800">Profile Picture</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    JPG, PNG, or WEBP up to 5MB.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 px-3 py-1.5 text-xs font-semibold text-[#006948] bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                  >
                    Change Photo
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageChange}
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                  />
                </div>
              </div>

              {/* Editable Form Rows */}
              <div className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                  />
                </div>

                {/* Email Address (Locked) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Email Address <span className="text-[11px] font-normal text-gray-400">(Cannot be changed)</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    disabled
                    readOnly
                    className="w-full px-4 py-2.5 text-sm text-gray-500 bg-gray-100 border border-gray-200 rounded-xl cursor-not-allowed select-none"
                  />
                </div>

                {/* Contact Number & NIC Number (Side by Side) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      Contact Number
                    </label>
                    <input
                      type="text"
                      name="contactNumber"
                      value={formData.contactNumber}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    />
                  </div>

                  {/* NIC Number (Locked) */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                        NIC Number <span className="text-[11px] font-normal text-gray-400">(Cannot be changed)</span>
                      </label>
                      <input
                        type="text"
                        name="nicNumber"
                        value={formData.nicNumber}
                        disabled
                        readOnly
                        className="w-full px-4 py-2.5 text-sm text-gray-500 bg-gray-100 border border-gray-200 rounded-xl cursor-not-allowed select-none"
                      />
                    </div>
                </div>

                {/* Farm Address */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Farm Address
                  </label>
                  <input
                    type="text"
                    name="farmAddress"
                    value={formData.farmAddress}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                  />
                </div>
              </div>

              {/* About / Farm Description */}
                <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    About Your Farm &amp; Harvest
                </label>
                <textarea
                    name="about"
                    rows="4"
                    maxLength={600}
                    value={formData.about}
                    onChange={handleChange}
                    placeholder="Tell buyers about your farm, experience, and how you grow your produce..."
                    className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors resize-y"
                />
                <p className="text-[11px] text-gray-400 text-right mt-1">
                    {formData.about.length}/600 characters
                </p>
                </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={!hasChanges || saving}
                  onClick={() => {
                    setFormData(originalData);
                    setImagePreview(originalData.profileImage);
                    setMessage({ type: '', text: '' });
                  }}
                  className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!hasChanges || saving}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#006948] hover:bg-[#005238] disabled:bg-gray-300 disabled:cursor-not-allowed rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  {saving ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}