import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

function ProductsPreview() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const fetchListings = async () => {
      try {
        setLoading(true);
        setError('');

        const res = await fetch(`${API_BASE}/api/advertisements`);
        if (!res.ok) throw new Error(`Failed to fetch (${res.status})`);

        const data = await res.json();
        const items = Array.isArray(data.listings) ? data.listings : [];

        if (isMounted) {
          setListings(items.slice(0, 4));
        }
      } catch (err) {
        if (isMounted) {
          setError('Could not load fresh listings right now.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchListings();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section className="max-w-7xl mx-auto px-6 py-12 font-sans">
      {/* Section Header */}
      <div className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Fresh Listings Preview</h2>
          <p className="text-slate-500 text-sm mt-1">Real-time updates from farms across the island</p>
        </div>
        <Link to="/products" className="text-emerald-600 hover:text-emerald-700 font-semibold text-sm transition">
          View All Marketplace →
        </Link>
      </div>

      {/* Product cards grid */}
    {loading ? (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        {[0, 1, 2, 3].map((n) => (
          <div
            key={n}
            className="bg-slate-100 border border-slate-200 rounded-[12px] animate-pulse"
            style={{ minHeight: '370px' }}
          />
        ))}
      </div>
    ) : error ? (
      <p className="text-sm text-rose-600 py-6">{error}</p>
    ) : listings.length === 0 ? (
      <p className="text-sm text-slate-500 py-6">No active harvest listings yet.</p>
    ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        {listings.map((item) => {
          const id = item._id || item.id;
          const title = item.title || item.productName || item.name || 'Fresh Harvest';
          const imageUrl =
            (Array.isArray(item.images) && item.images[0]) ||
            item.image ||
            item.imageUrl ||
            '';
          const location = item.location || item.district || item.farmAddress || 'Sri Lanka';
          const price = item.price ?? item.pricePerKg ?? '-';
          const unit = item.unit || 'kg';
          const qty = item.quantity ?? item.qty ?? '-';
          const rating = item.rating ?? item.avgRating;
          const isVerified = ['active', 'Active', 'Approved'].includes(item.status);
          const tag = isVerified ? 'VERIFIED' : 'PENDING VERIFY';
          const tagBg = isVerified
            ? 'bg-emerald-700 text-white'
            : 'bg-amber-600 text-white';

          return (
            <Link
              key={id}
              to={`/products/${id}`}
              className="bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              style={{ minHeight: '370px' }}
            >
              <div>
                {/* Product Image Box with Badge */}
                <div className="relative h-40 bg-slate-100 rounded-[12px] mb-4 overflow-hidden flex items-center justify-center text-slate-400 font-medium">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>[Product Image]</span>
                  )}
                  <span
                    className={`absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-md font-bold tracking-wider ${tagBg}`}
                  >
                    ✓ {tag}
                  </span>
                </div>

                {/* Title & Rating */}
                <div className="flex justify-between items-start gap-2">
                  <h3 className="font-bold text-slate-800 text-base leading-snug">
                    {title}
                  </h3>
                  {rating != null && (
                    <span className="text-xs font-semibold text-amber-500 flex items-center bg-amber-50 px-1.5 py-0.5 rounded shrink-0">
                      ★ {Number(rating).toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Location */}
                <p className="text-xs text-slate-500 mt-1 flex items-center">
                  📍 {location}
                </p>
              </div>

              {/* Price and Quantity Details */}
              <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between">
                <div>
                  <span className="text-emerald-700 font-bold text-lg">
                    LKR {price}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    {' '}
                    /{unit}
                  </span>
                </div>
                <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-1 rounded-md font-medium border border-slate-200">
                  Qty: {qty}
                  {unit}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    )}
    </section>
  );
}

export default ProductsPreview;