import React from 'react';
import { Link } from 'react-router-dom';

function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="w-full font-sans bg-white text-slate-700 border-t-2 border-emerald-600/20">
      <div className="max-w-7xl mx-auto px-6 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Column 1: Brand & Contact */}
          <div className="lg:col-span-2 space-y-4">
            <span className="inline-flex items-center text-[22px] font-medium tracking-tight leading-none text-[#173a2c] group-hover:opacity-90 transition">
                <span>Farm</span>
                <svg
                  className="h-[18px] w-[17px] translate-y-[0.5px] -mr-[1px]"
                  viewBox="2 2 19 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-label="N"
                >
                  <path d="M4 20V4L17 20V4" />
                  <path d="M8 4L19.5 19" />
                </svg>
                <span>et</span>
              </span>
            <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
              Digital Harvest Listing System empowering Sri Lankan farmers and
              buyers with direct trade, verified seller profiles, real-time chat,
              and transparent reviews.
            </p>

            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
              Direct Farm-to-Buyer Marketplace
            </div>

            <div className="pt-2 space-y-1.5 text-sm text-slate-600">
              <p>Homagama, Western Province, Sri Lanka</p>
              <a
                href="mailto:support@farmnet.lk"
                className="inline-block font-medium text-emerald-700 hover:text-emerald-600 transition"
              >
                support@farmnet.lk
              </a>
            </div>
          </div>

          {/* Column 2: Marketplace */}
          <div className="space-y-3.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Marketplace
            </h5>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/products" className="hover:text-emerald-700 transition">
                  Browse All Harvests
                </Link>
              </li>
              <li>
                <Link to="/products?category=vegetables" className="hover:text-emerald-700 transition">
                  Vegetables
                </Link>
              </li>
              <li>
                <Link to="/products?category=fruits" className="hover:text-emerald-700 transition">
                  Fruits
                </Link>
              </li>
              <li>
                <Link to="/products?category=rice" className="hover:text-emerald-700 transition">
                  Rice Varieties
                </Link>
              </li>
              <li>
                <Link to="/products?category=spices" className="hover:text-emerald-700 transition">
                  Spices &amp; Others
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Account & Platform */}
          <div className="space-y-3.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Platform
            </h5>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/dashboard" className="hover:text-emerald-700 transition">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link to="/chat" className="hover:text-emerald-700 transition">
                  Messages &amp; Chat
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-emerald-700 transition">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-emerald-700 transition">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-emerald-700 transition">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Support & Legal */}
          <div className="space-y-3.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Legal &amp; Support
            </h5>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/contact" className="hover:text-emerald-700 transition">
                  Contact &amp; Support
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-emerald-700 transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-emerald-700 transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/buyer-agreement" className="hover:text-emerald-700 transition">
                  Buyer Agreement
                </Link>
              </li>
              <li>
                <Link to="/seller-agreement" className="hover:text-emerald-700 transition">
                  Seller Agreement
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-emerald-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} FarmNet Agricultural Marketplace. All rights reserved.</p>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 font-medium text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
          >
            Back to top
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}

export default Footer;