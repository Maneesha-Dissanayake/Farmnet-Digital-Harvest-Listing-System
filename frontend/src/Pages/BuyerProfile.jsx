import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function ProfileDrawer({ user, setUser, onClose, onLogout }) {
  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    contactNumber: user?.contactNumber || '',
    profileImage: user?.profileImage || '',
  });

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' });

  // 1. Fetch live user details directly from database via /api/auth/me
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;

        const res = await axios.get('http://localhost:5000/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.data?.user) {
          const u = res.data.user;
          setFormData({
            username: u.username || '',
            email: u.email || '',
            contactNumber: u.contactNumber || '',
            profileImage: u.profileImage || '',
          });
          setUser(u);
          localStorage.setItem('user', JSON.stringify(u));
        }
      } catch (err) {
        console.error('Error loading profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [setUser]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setMessage({ type: '', text: '' });
  };

  // Direct upload to Cloudinary
  const handleImageUpload = (e) => {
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

    setUploading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({ ...prev, profileImage: reader.result }));
      setMessage({ type: '', text: '' });
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!formData.username.trim()) {
      setMessage({ type: 'error', text: 'Username cannot be empty.' });
      return;
    }

    setSaving(true);

    try {
      const token = localStorage.getItem('token');

      // Only send allowed fields (email is intentionally excluded & locked)
      const payload = {
        username: formData.username.trim(),
        contactNumber: formData.contactNumber.trim(),
        profileImage: formData.profileImage,
      };

      const response = await axios.put(
        'http://localhost:5000/api/auth/profile',
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        const updatedUser = response.data.user;
        setFormData({
          username: updatedUser.username || '',
          email: updatedUser.email || '',
          contactNumber: updatedUser.contactNumber || '',
          profileImage: updatedUser.profileImage || '',
        });
        localStorage.setItem('user', JSON.stringify(response.data.user));
        setUser(updatedUser);
        setMessage({ type: 'success', text: 'Profile updated successfully!' });
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to update profile.',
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

  return (
    <div className="absolute right-6 top-20 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 p-6 flex flex-col font-sans animate-fadeIn">
      {/* Top Header */}
      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
        <h3 className="text-base font-bold text-slate-800">My Profile</h3>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
        >
          ✕
        </button>
      </div>

      {message.text && (
        <div
          className={`mt-3 p-2 text-xs rounded-lg text-center ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-red-50 text-red-600 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading details...</div>
      ) : (
        <>
      {/* Form Area */}
      <form onSubmit={handleSave} className="space-y-4 mt-4">
        {/* Avatar with Click-to-Edit Overlay */}
        <div className="flex flex-col items-center">
          <div className="relative group">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-emerald-700 text-white flex items-center justify-center font-bold text-2xl shadow-md border-2 border-slate-100">
              {formData.profileImage ? (
                <img
                  src={formData.profileImage}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                (formData.username || 'U')[0].toUpperCase()
              )}
            </div>

            <label
              htmlFor="avatar-input"
              className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              {uploading ? '...' : 'Edit'}
            </label>
            <input
              id="avatar-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleImageUpload}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1 capitalize font-medium">
            {user?.role} Account
          </p>
        </div>

        {/* Input Fields */}

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Username
          </label>
          <input
            type="text"
            name="username"
            value={formData.username}
            onChange={handleInputChange}
            placeholder="Enter your username"
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:bg-white"
            required
          />
        </div>

        <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Email <span className="font-normal text-slate-400">(Cannot be changed)</span>
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              disabled
              readOnly
              className="w-full px-3 py-1.5 text-xs text-slate-500 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed select-none"
            />
          </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Phone Number
          </label>
          <input
            type="text"
            name="contactNumber"
            value={formData.contactNumber}
            onChange={handleInputChange}
            placeholder="+94 7X XXX XXXX"
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:bg-white"
          />
        </div>

        {/* Save Button */}
        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full py-2 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
        </form>

        {/* Toggleable Change Password Section */}
          <div className="border-t border-gray-100 pt-4 mt-4">
            <button
              type="button"
              onClick={() => {
                setShowChangePassword((prev) => !prev);
                setPasswordMessage({ type: '', text: '' });
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl transition-colors cursor-pointer"
            >
              <span>Change Password</span>
              <span className="text-gray-400">
                {showChangePassword ? '−' : '+'}
              </span>
            </button>

            {showChangePassword && (
              <form
                onSubmit={handleChangePassword}
                className="mt-3 p-3 bg-gray-50/70 border border-gray-200 rounded-xl space-y-2.5"
              >
                {passwordMessage.text && (
                  <div
                    className={`p-2 rounded-lg text-[11px] font-medium ${
                      passwordMessage.type === 'success'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-600 border border-red-200'
                    }`}
                  >
                    {passwordMessage.text}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                    value={passwordData.currentPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Enter current password"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    name="newPassword"
                    autoComplete="new-password"
                    value={passwordData.newPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-gray-600 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Re-enter new password"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#006948]/20 focus:border-[#006948]"
                    required
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowChangePassword(false);
                      setPasswordData({
                        currentPassword: '',
                        newPassword: '',
                        confirmPassword: '',
                      });
                      setPasswordMessage({ type: '', text: '' });
                    }}
                    className="px-3 py-1.5 text-[11px] font-medium text-gray-600 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="px-3.5 py-1.5 text-[11px] font-semibold text-white bg-[#006948] hover:bg-[#005238] disabled:bg-gray-300 rounded-lg transition-colors cursor-pointer"
                  >
                    {changingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>

        {/* Log Out Button */}
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Log Out
          </button>
        </div>
      </>
      )}
    </div>
  );
}