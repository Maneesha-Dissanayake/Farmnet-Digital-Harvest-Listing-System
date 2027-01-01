import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import Nav from '../../Components/Nav';
import Footer from '../Landing/Components/Footer';
import Sidebar from './Components/Sidebar';
import pubsellerimage from '../../Assets/pubsellerimage.png';

function PublicProfile({ showNav = true }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isSellerView = location.pathname.startsWith('/dashboard/public-profile');

  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);

  // Rating Modal States
  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Seller Verification Request States
  const [verificationStatus, setVerificationStatus] = useState(null); // 'pending' | 'approved' | 'rejected' | null
  const [requestingVerification, setRequestingVerification] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState('');

  useEffect(() => {
    const fetchSellerProfile = async () => {
      if (!id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const endpoint = `http://localhost:5000/api/sellers/${id}`;
        const response = await fetch(endpoint);

        if (response.ok) {
          const data = await response.json();
          setSeller(data);
        } else {
          setSeller(null);
        }
      } catch (err) {
        console.error('Failed to fetch seller profile:', err);
        setSeller(null);
      } finally {
        setLoading(false);
      }
    };

    fetchSellerProfile();
  }, [id]);

  useEffect(() => {
    const fetchVerificationStatus = async () => {
      if (!isSellerView) return;
      const token = localStorage.getItem('token');
      if (!token) return;

      try {
        const res = await fetch('http://localhost:5000/api/verification-requests/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const status = data?.request?.status || null;
          setVerificationStatus(status);
          if (status === 'approved') {
            setSeller((prev) => (prev ? { ...prev, isVerified: true } : prev));
          }
        }
      } catch (err) {
        console.error('Failed to load verification status:', err);
      }
    };

    fetchVerificationStatus();
  }, [isSellerView]);

  const handleRequestVerification = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please log in as a seller to request verification.');
      return;
    }

    setRequestingVerification(true);
    setVerificationFeedback('');
    try {
      const res = await fetch('http://localhost:5000/api/verification-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setVerificationStatus('pending');
        setVerificationFeedback(data.message || 'Verification request submitted for admin review.');
      } else {
        setVerificationFeedback(data.message || 'Could not submit verification request.');
      }
    } catch (err) {
      console.error('Error requesting verification:', err);
      setVerificationFeedback('Network error while submitting verification request.');
    } finally {
      setRequestingVerification(false);
    }
  };

  const handleRatingSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');

    if (!token) {
      alert('Please log in to submit a review.');
      return;
    }
    if (!id) {
      alert('Seller ID is missing from the URL. Please open a valid seller profile link.');
      return;
    }

    setSubmittingReview(true);
    try {
      const response = await fetch('http://localhost:5000/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          sellerId: id,
          rating: Number(newRating),
          comment: newComment,
        }),
      });

      if (response.ok) {
        const starString = '★'.repeat(Number(newRating)) + '☆'.repeat(5 - Number(newRating));

        const formattedReview = {
          name: 'You',
          badge: 'Verified Purchase',
          time: 'Just now',
          rating: starString,
          comment: newComment,
        };

        setSeller((prev) => {
          const prevReviews = prev?.reviews || [];
          const nextCount = (prev?.reviewCount ?? prevReviews.length) + 1;
          const prevAvg = Number(prev?.rating) || 0;
          const nextRating =
            prevReviews.length === 0
              ? Number(newRating)
              : Number(((prevAvg * prevReviews.length + Number(newRating)) / nextCount).toFixed(1));

          return {
            ...prev,
            rating: nextRating,
            reviewCount: nextCount,
            reviews: [formattedReview, ...prevReviews],
          };
        });

        setIsRatingModalOpen(false);
        setNewComment('');
        setNewRating(5);
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Failed to submit review.');
      }
    } catch (err) {
      console.error('Error submitting review:', err);
      alert('Network error while submitting review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className={isSellerView ? 'flex min-h-screen bg-slate-50 w-full' : 'min-h-screen bg-slate-50 flex flex-col'}>
        {isSellerView && <Sidebar />}
        <div className="flex-1 flex flex-col min-h-screen">
          {showNav && !isSellerView && <Nav />}
          <div className="flex-1 flex items-center justify-center text-slate-500 font-medium">
            Loading seller profile...
          </div>
          {!isSellerView && <Footer />}
        </div>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className={isSellerView ? 'flex min-h-screen bg-slate-50 w-full' : 'min-h-screen bg-slate-50 flex flex-col'}>
        {isSellerView && <Sidebar />}
        <div className="flex-1 flex flex-col min-h-screen">
          {showNav && !isSellerView && <Nav />}
          <div className="flex-1 flex items-center justify-center text-slate-600 font-medium">
            Seller profile not found.
          </div>
          {!isSellerView && <Footer />}
        </div>
      </div>
    );
  }

  const handleReportListing = () => {
    const token = localStorage.getItem('token');
    const targetState = {
      itemType: 'seller',
      reportedItem: seller?._id || id,
      listingTitle: seller?.title,
      sellerName: seller?.seller?.name || seller?.seller_id?.fullName,
    };

    if (!token) {
      navigate('/login', { state: { from: '/report', reportContext: targetState } });
      return;
    }

    navigate('/report', { state: targetState });
  };

  const isVerifiedSeller = Boolean(seller?.isVerified || verificationStatus === 'approved');

  return (
    <div className={isSellerView ? 'flex min-h-screen bg-slate-50 font-sans text-slate-900 w-full' : 'min-h-screen bg-slate-50 font-sans text-slate-900 relative'}>
      {isSellerView && <Sidebar />}

      <div className="flex-1 flex flex-col min-w-0 relative">
        {showNav && !isSellerView && <Nav />}

        <div className="w-full h-64 md:h-80 overflow-hidden relative shadow-inner bg-slate-200">
          <img
            src={pubsellerimage}
            alt="Scenic Farm Banner"
            className="w-full h-full object-cover"
          />
        </div>

        <main className="max-w-7xl mx-auto px-6 -mt-20 relative z-10 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Seller Info Card */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-[24px] p-6 shadow-md space-y-6 h-fit mt-4 lg:mt-16">
              <div className="flex flex-col items-center text-center">
                <div className="w-28 h-28 rounded-full overflow-hidden bg-slate-200 mb-4 border-4 border-white shadow-md">
                  {seller?.avatar ? (
                    <img
                      src={seller.avatar}
                      alt={seller.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-emerald-100 flex items-center justify-center text-emerald-800 font-bold text-3xl">
                      {seller?.name?.charAt(0)?.toUpperCase() || 'S'}
                    </div>
                  )}
                </div>
                <h1 className="text-xl font-bold text-slate-900">
                  {seller?.name}
                </h1>
                {isVerifiedSeller ? (
                  <div className="mt-1.5 inline-flex items-center gap-1.5">
                    <span className="text-xs tracking-wider font-semibold text-emerald-700 uppercase">
                      VERIFIED SELLER
                    </span>
                    <svg
                      className="w-6 h-6 shrink-0"
                      viewBox="0 0 64 64"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-label="Verified Seller Badge"
                    >
                      <path d="M22 40L14 58L21 55L25 62L32 45H22Z" fill="#255B99" />
                      <path d="M42 40L50 58L43 55L39 62L32 45H42Z" fill="#255B99" />
                      <circle cx="32" cy="27" r="22" fill="#1F9D55" />
                      <circle cx="32" cy="27" r="18.5" fill="#255B99" />
                      <circle cx="32" cy="27" r="16" fill="#FFFFFF" />
                      <polygon points="19.5,24.5 20.4,26.4 22.5,26.7 21,28.1 21.3,30.2 19.5,29.2 17.7,30.2 18,28.1 16.5,26.7 18.6,26.4" fill="#255B99" />
                      <polygon points="44.5,24.5 45.4,26.4 47.5,26.7 46,28.1 46.3,30.2 44.5,29.2 42.7,30.2 43,28.1 41.5,26.7 43.6,26.4" fill="#255B99" />
                      <polygon
                        points="32,12.5 34.4,15.2 37.9,14.5 38.4,18 41.8,19.3 40.5,22.7 42.7,25.5 39.8,27.8 40,31.4 36.5,32 35.1,35.3 32,33.7 28.9,35.3 27.5,32 24,31.4 24.2,27.8 21.3,25.5 23.5,22.7 22.2,19.3 25.6,18 26.1,14.5 29.6,15.2"
                        fill="#255B99"
                      />
                      <path
                        d="M27.5 24.2L30.5 27.3L37 20.8"
                        stroke="#FFFFFF"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                ) : (
                  <p className="text-xs tracking-wider font-semibold text-slate-500 uppercase mt-1">
                    {isSellerView ? 'SELLER' : (seller?.badge || 'PREMIUM ORGANIC SELLER')}
                  </p>
                )}
              </div>

              <hr className="border-slate-100" />

              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium text-xs uppercase tracking-wide">RATING</span>
                  <span className="font-bold text-slate-800 flex items-center gap-1">
                    <span className="text-amber-500">★</span> {seller?.rating}{' '}
                    <span className="text-slate-400 font-normal text-xs">
                      ({seller?.reviewCount || seller?.reviews?.length || 0} Reviews)
                    </span>
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium text-xs uppercase tracking-wide">JOINED</span>
                  <span className="font-semibold text-slate-800">{seller?.joinedDate}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium text-xs uppercase tracking-wide">LOCATION</span>
                  <span className="font-semibold text-slate-800">{seller?.location}</span>
                </div>
              </div>

              {seller?.certified !== false && (
                <div className="bg-emerald-800 text-white p-4 rounded-2xl flex items-center space-x-3 shadow-sm">
                  <div className="text-2xl">🌱</div>
                  <div>
                    <h4 className="font-bold text-sm">SL-GAP Certified</h4>
                    <p className="text-[11px] text-emerald-100 opacity-90">Validated Agricultural Standards 2024</p>
                  </div>
                </div>
              )}

              {/* Seller Verification Request Action */}
              {isSellerView && !isVerifiedSeller && (
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  {verificationStatus === 'pending' ? (
                    <div className="w-full text-center bg-amber-50 border border-amber-200 text-amber-800 py-2.5 px-3 rounded-xl text-xs font-semibold">
                      Verification Pending Admin Review
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestVerification}
                      disabled={requestingVerification}
                      className="w-full bg-emerald-700 hover:bg-emerald-600 text-white py-2.5 px-4 rounded-xl text-xs font-semibold transition shadow-sm disabled:opacity-50 cursor-pointer"
                    >
                      {requestingVerification
                        ? 'Sending Request...'
                        : 'Request to Become a Verified Seller'}
                    </button>
                  )}
                  {verificationFeedback && (
                    <p className="text-xs text-slate-600 text-center">{verificationFeedback}</p>
                  )}
                </div>
              )}

              {!isSellerView && (
                <button
                  onClick={handleReportListing}
                  className="w-full border border-red-200 text-red-600 hover:bg-red-50 py-2.5 rounded-xl text-xs font-semibold transition"
                >
                  ⚠ Report Profile
                </button>
              )}
            </div>

            {/* Right column: About and reviews section */}
            <div className="lg:col-span-8 space-y-6 pt-4 lg:pt-16">
              <div className="bg-white border border-slate-200 rounded-[24px] p-8 shadow-sm">
                <h2 className="text-xl font-bold text-slate-900 mb-3">
                  About {(seller?.fullName || seller?.name) ? `${seller.fullName || seller.name}'s Harvest` : 'Seller'}
                </h2>
                <p className="text-slate-600 text-sm md:text-base leading-relaxed whitespace-pre-line">
                  {seller?.about || "This seller hasn't added a description about their farm yet."}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-[24px] p-8 shadow-sm space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-slate-900">Buyer Reviews</h2>
                  <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-full font-semibold">
                    Most Recent
                  </span>
                </div>
                {loading && <p className="text-xs text-slate-500">Loading reviews...</p>}
                <div className="space-y-6 divide-y divide-slate-100">
                  {seller?.reviews?.length > 0 ? (
                    seller.reviews.map((rev, index) => (
                      <div key={index} className="pt-6 first:pt-0">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-700 border border-slate-200">
                              {rev.name ? rev.name.charAt(0) : 'U'}
                            </div>
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm">{rev.name}</h4>
                              <span className="text-[11px] text-emerald-600 font-medium">
                                ✔ {rev.badge} • {rev.time}
                              </span>
                            </div>
                          </div>
                          <div className="text-amber-500 text-sm tracking-tighter">{rev.rating}</div>
                        </div>
                        <p className="text-slate-600 text-sm pl-13 mt-2 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500 py-4">No buyer reviews yet.</p>
                  )}
                </div>

                {!isSellerView && (
                  <div className="pt-4 border-t border-slate-100">
                    <button
                      onClick={() => setIsRatingModalOpen(true)}
                      className="bg-emerald-700 hover:bg-emerald-600 text-white px-6 py-3 rounded-xl font-semibold transition text-sm shadow-sm flex items-center gap-2"
                    >
                      Give Seller Rating →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        {isRatingModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-[24px] max-w-md w-full p-6 shadow-xl border border-slate-100 animate-fadeIn">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-900">Rate {seller?.name}</h3>
                <button
                  onClick={() => setIsRatingModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold text-lg"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleRatingSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
                    Star Rating (1 to 5)
                  </label>
                  <select
                    value={newRating}
                    onChange={(e) => setNewRating(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-sm focus:outline-emerald-600 bg-slate-50 font-medium"
                  >
                    <option value="5">★★★★★ (5 Stars - Excellent)</option>
                    <option value="4">★★★★☆ (4 Stars - Good)</option>
                    <option value="3">★★★☆☆ (3 Stars - Average)</option>
                    <option value="2">★★☆☆☆ (2 Stars - Poor)</option>
                    <option value="1">★☆☆☆☆ (1 Star - Terrible)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
                    Your Review / Message
                  </label>
                  <textarea
                    rows="4"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Share details of your experience with this seller's harvest..."
                    required
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:outline-emerald-600 bg-slate-50 resize-none"
                  ></textarea>
                </div>

                <div className="flex space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRatingModalOpen(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl text-sm font-semibold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="flex-1 bg-emerald-700 hover:bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-semibold transition shadow-sm disabled:opacity-50"
                  >
                    {submittingReview ? 'Submitting...' : 'Post Review'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {!isSellerView && <Footer />}
      </div>
    </div>
  );
}

export default PublicProfile;