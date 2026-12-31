import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Components/Sidebar';
import { FiBold, FiItalic, FiList, FiEye, FiEdit3 } from 'react-icons/fi';

const API_BASE = 'http://localhost:5000/api';

export default function EditSellerProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [aboutTab, setAboutTab] = useState('write');
  const aboutTextareaRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' });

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
    socialLinks: {
      facebook: '',
      instagram: '',
      whatsapp: '',
      youtube: '',
      website: '',
    },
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
          socialLinks: {
            facebook: u.socialLinks?.facebook || '',
            instagram: u.socialLinks?.instagram || '',
            whatsapp: u.socialLinks?.whatsapp || '',
            youtube: u.socialLinks?.youtube || '',
            website: u.socialLinks?.website || '',
          },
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

  // Handle social links input changes
  const handleSocialChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      socialLinks: {
        ...prev.socialLinks,
        [name]: value,
      },
    }));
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

  // Apply formatting for bold, italic, and bullet points in About field
  const applyAboutFormatting = (prefix, suffix = '') => {
    const textarea = aboutTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = formData.about || '';
    const selected = currentText.substring(start, end);
    let replacement = '';

    if (prefix === 'bullet') {
      if (selected) {
        replacement = selected
          .split('\n')
          .map((line) => (line.trim().startsWith('• ') ? line : `• ${line}`))
          .join('\n');
      } else {
        replacement = '\n• ';
      }
    } else {
      replacement = `${prefix}${selected || 'text'}${suffix}`;
    }

    const updatedText =
      currentText.substring(0, start) + replacement + currentText.substring(end);

    setFormData((prev) => ({ ...prev, about: updatedText }));
    setMessage({ type: '', text: '' });

    setTimeout(() => {
      textarea.focus();
      const newCursor = start + replacement.length;
      textarea.setSelectionRange(newCursor, newCursor);
    }, 0);
  };

  // Safe preview renderer matching PostAdvertisement
  const renderFormattedPreview = (text) => {
    if (!text || !text.trim()) {
      return (
        <p className="text-gray-400 italic text-xs leading-relaxed">
          Nothing to preview yet / පෙරදසුනක් නොමැත...
        </p>
      );
    }

    const lines = text.split('\n');

    return (
      <div className="space-y-1.5 text-sm text-gray-800 leading-relaxed font-sans">
        {lines.map((line, lineIndex) => {
          const parts = line.split(/(\*\*.*?\*\*|\*.*?\*)/g);
          const isBullet = line.trim().startsWith('•');

          return (
            <div key={lineIndex} className={`${isBullet ? 'pl-2.5' : ''}`}>
              {parts.map((part, partIndex) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                  return (
                    <strong key={partIndex} className="font-bold text-gray-900">
                      {part.slice(2, -2)}
                    </strong>
                  );
                }
                if (part.startsWith('*') && part.endsWith('*')) {
                  return (
                    <em key={partIndex} className="italic text-gray-800">
                      {part.slice(1, -1)}
                    </em>
                  );
                }
                return <span key={partIndex}>{part}</span>;
              })}
            </div>
          );
        })}
      </div>
    );
  };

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
        socialLinks: {
          facebook: formData.socialLinks?.facebook || '',
          instagram: formData.socialLinks?.instagram || '',
          whatsapp: formData.socialLinks?.whatsapp || '',
          youtube: formData.socialLinks?.youtube || '',
          website: formData.socialLinks?.website || '',
        },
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

  const handlePasswordInputChange = (e) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
    setPasswordMessage({ type: '', text: '' });
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMessage({ type: '', text: '' });

    if (passwordData.newPassword.length < 6) {
      setPasswordMessage({
        type: 'error',
        text: 'New password must be at least 6 characters long.',
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMessage({
        type: 'error',
        text: 'New password and confirm password do not match.',
      });
      return;
    }

    setChangingPassword(true);

    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(
        'http://localhost:5000/api/auth/change-password',
        {
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.data.success) {
        setPasswordMessage({
          type: 'success',
          text: 'Password updated successfully!',
        });
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
      }
    } catch (err) {
      setPasswordMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update password.',
      });
    } finally {
      setChangingPassword(false);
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

             {/* About / Farm Description with Write/Preview & Formatting */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-3">
                    <label className="block text-xs font-semibold text-gray-600">
                      About Your Farm &amp; Harvest / ගොවිපල පිළිබඳ විස්තරය
                    </label>

                    {/* Write / Preview Tab Switcher */}
                    <div className="inline-flex p-0.5 bg-gray-100 rounded-lg border border-gray-200 text-xs">
                      <button
                        type="button"
                        onClick={() => setAboutTab('write')}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                          aboutTab === 'write'
                            ? 'bg-white text-[#006948] shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <FiEdit3 className="text-xs" /> Write
                      </button>
                      <button
                        type="button"
                        onClick={() => setAboutTab('preview')}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                          aboutTab === 'preview'
                            ? 'bg-white text-[#006948] shadow-xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <FiEye className="text-xs" /> Preview / පෙරදසුන
                      </button>
                    </div>
                  </div>

                  {/* Formatting buttons */}
                  {aboutTab === 'write' && (
                    <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg border border-gray-200">
                      <button
                        type="button"
                        title="Bold (**text**)"
                        onClick={() => applyAboutFormatting('**', '**')}
                        className="p-1.5 hover:bg-white text-gray-700 rounded transition text-xs font-bold flex items-center shadow-xs cursor-pointer"
                      >
                        <FiBold />
                      </button>
                      <button
                        type="button"
                        title="Italic (*text*)"
                        onClick={() => applyAboutFormatting('*', '*')}
                        className="p-1.5 hover:bg-white text-gray-700 rounded transition text-xs italic flex items-center shadow-xs cursor-pointer"
                      >
                        <FiItalic />
                      </button>
                      <div className="h-4 w-px bg-gray-300 mx-0.5" />
                      <button
                        type="button"
                        title="Add Bullet Point"
                        onClick={() => applyAboutFormatting('bullet')}
                        className="p-1.5 hover:bg-white text-gray-700 rounded transition text-xs flex items-center shadow-xs cursor-pointer"
                      >
                        <FiList />
                      </button>
                    </div>
                  )}
                </div>

                {/* Textarea or Preview */}
                {aboutTab === 'write' ? (
                  <textarea
                    ref={aboutTextareaRef}
                    name="about"
                    rows="5"
                    maxLength={600}
                    placeholder="Tell buyers about your farm in English or Sinhala...&#10;• 100% කාබනික පොහොර යොදා වගා කරන ලදී.&#10;• Over 10 years of experience in organic farming"
                    value={formData.about}
                    onChange={handleChange}
                    className="w-full px-4 py-3 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors resize-y"
                  />
                ) : (
                  <div className="w-full min-h-[120px] p-4 rounded-xl border border-gray-200 bg-gray-50/50 shadow-inner">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#006948] block mb-2">
                      Buyer View Preview / පාරිභෝගිකයාට පෙනෙන ආකාරය
                    </span>
                    {renderFormattedPreview(formData.about)}
                  </div>
                )}

                <p className="text-[11px] text-gray-400 text-right mt-1">
                  {formData.about.length}/600 characters
                </p>
              </div>

              {/* Social Media Links */}
              <div className="pt-4 border-t border-gray-100 space-y-3">
                <h3 className="text-sm font-semibold text-gray-800">
                  Social Media Links <span className="text-[11px] font-normal text-gray-400">(Optional)</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      Facebook
                    </label>
                    <input
                      type="url"
                      name="facebook"
                      value={formData.socialLinks.facebook}
                      onChange={handleSocialChange}
                      placeholder="https://facebook.com/yourpage"
                      className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      Instagram
                    </label>
                    <input
                      type="url"
                      name="instagram"
                      value={formData.socialLinks.instagram}
                      onChange={handleSocialChange}
                      placeholder="https://instagram.com/yourhandle"
                      className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      WhatsApp
                    </label>
                    <input
                      type="url"
                      name="whatsapp"
                      value={formData.socialLinks.whatsapp}
                      onChange={handleSocialChange}
                      placeholder="https://wa.me/94771234567"
                      className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      YouTube
                    </label>
                    <input
                      type="url"
                      name="youtube"
                      value={formData.socialLinks.youtube}
                      onChange={handleSocialChange}
                      placeholder="https://youtube.com/@yourchannel"
                      className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                      Website
                    </label>
                    <input
                      type="url"
                      name="website"
                      value={formData.socialLinks.website}
                      onChange={handleSocialChange}
                      placeholder="https://yourfarm.com"
                      className="w-full px-4 py-2.5 text-sm text-gray-800 bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    />
                  </div>
                </div>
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

          {/* Security / Change Password Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8 mt-6">
            <h2 className="text-lg font-bold text-gray-800 border-b border-gray-100 pb-3 mb-5">
              Change Password
            </h2>

            {passwordMessage.text && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs font-medium ${
                  passwordMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-600 border border-red-200'
                }`}
              >
                {passwordMessage.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  name="currentPassword"
                  value={passwordData.currentPassword}
                  onChange={handlePasswordInputChange}
                  placeholder="Enter your current password"
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Minimum 6 characters"
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Re-enter new password"
                    className="w-full px-4 py-2.5 text-sm bg-gray-50 focus:bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948] transition-colors"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-6 py-2.5 bg-[#006948] hover:bg-[#005238] disabled:bg-gray-300 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
          </div>
        </div>
      </main>
    </div>
  );
}