import React, { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import AuthBrandPanel from './AuthBrandPanel';
import bgImage from '../../Assets/Images/banner-bg.png';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    setLoading(true);

    try {
      const response = await axios.post(
        'http://localhost:5000/api/auth/forgot-password',
        { email }
      );

      if (response.data.success) {
        setMessage({
          type: 'success',
          text: response.data.message || 'Password reset link sent to your email!',
        });
        setEmail('');
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to send reset link. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-slate-900">
      <div
        className="absolute inset-0 bg-cover bg-center filter blur-[6px] scale-110 opacity-70 pointer-events-none"
        style={{ backgroundImage: `url(${bgImage})` }}
      />
      <div className="absolute inset-0 bg-[#04190a]/50 backdrop-blur-xs pointer-events-none" />

      <div className="relative z-10 flex w-full max-w-[800px] bg-white rounded-2xl shadow-2xl overflow-hidden min-h-[480px]">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors z-20 text-sm font-bold cursor-pointer"
        >
          ✕
        </button>

        <AuthBrandPanel />

        <div className="flex-1 px-8 py-8 flex flex-col justify-center">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-gray-800 tracking-tight">
              Forgot Password?
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Enter your email address and we'll send you a reset link.
            </p>
          </div>

          {message.text && (
            <div
              className={`mb-4 p-2.5 text-[11px] rounded-md text-center border ${
                message.type === 'success'
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                  : 'text-red-600 bg-red-50 border-red-200'
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-medium text-gray-600 mb-1">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#006948] focus:border-[#006948]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2 px-4 bg-[#006948] hover:bg-[#005238] disabled:bg-gray-400 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              {loading ? 'Sending Link...' : 'Send Reset Link'}
            </button>

            <div className="text-center pt-2">
              <p className="text-[11px] text-gray-500">
                Remember your password?{' '}
                <Link className="text-[#006948] font-semibold hover:underline" to="/login">
                  Back to Log In
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}