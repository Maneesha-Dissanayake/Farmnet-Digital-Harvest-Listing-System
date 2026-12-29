import React, { useEffect, useState } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Imports React library
function SubscribeSection() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
      if (storedUser?.email) {
        setEmail(storedUser.email);
      }
    } catch (_) {
      // Ignore invalid localStorage JSON
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setStatus({ type: 'error', message: 'Please enter your email address.' });
      return;
    }

    setSubmitting(true);
    setStatus({ type: '', message: '' });

    try {
      let role = 'buyer';
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
        if (storedUser?.role === 'seller') role = 'seller';
      } catch (_) {}

      const res = await fetch(`${API_BASE}/api/subscribers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, role }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setStatus({
          type: 'error',
          message: data.message || 'Subscription failed. Please try again.',
        });
        return;
      }

      setStatus({ type: 'success', message: data.message });
      if (!data.alreadySubscribed) {
        setEmail('');
      }
    } catch (err) {
      setStatus({
        type: 'error',
        message: 'Network error while subscribing. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // Subscribe section container
    <div className="bg-[#047857] text-white py-20 px-6 text-center font-sans">
      <div className="max-w-3xl mx-auto flex flex-col items-center">
        
        {/* Section Heading */}
        <h3 className="text-[30px] font-black leading-[38px] tracking-[-0.3px] mb-3 text-white">
          Stay Rooted in the Marketplace
        </h3>
        
        {/* Subtitle description */}
        <p className="text-emerald-100 mb-10 text-sm md:text-base max-w-lg font-normal">
          Get weekly updates on seasonal harvests, price fluctuations, and new verified farmers in your region.
        </p>
        
        {/* Email Form with Separate Subscribe Button */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row w-full max-w-xl gap-4 items-center justify-center"
      >
        {/* Email Input Field */}
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          className="w-full sm:w-[360px] px-5 py-4 rounded-2xl bg-[#065f46]/60 border border-emerald-500/40 text-white placeholder-emerald-200/70 focus:outline-none focus:border-white transition text-sm shadow-inner"
        />

        {/* Subscribe Button */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto bg-white hover:bg-slate-100 disabled:opacity-60 text-[#047857] px-8 py-4 rounded-2xl font-bold transition shadow-md text-sm whitespace-nowrap cursor-pointer"
        >
          {submitting ? 'Subscribing...' : 'Subscribe'}
        </button>
      </form>

      {status.message && (
        <p
          className={`mt-4 text-sm font-medium ${
            status.type === 'error' ? 'text-amber-200' : 'text-emerald-50'
          }`}
        >
          {status.message}
        </p>
      )}
      </div>
    </div>
  );
}

export default SubscribeSection;