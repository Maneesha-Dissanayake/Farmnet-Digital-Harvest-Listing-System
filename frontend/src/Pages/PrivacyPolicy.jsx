import React from 'react';
import { Link } from 'react-router-dom';
import Nav from '../Components/Nav';
import Footer from './Landing/Components/Footer';

const sections = [
  {
    id: 'information-we-collect',
    title: '1. Information We Collect',
    items: [
      'Account and profile details: name, email address, role (buyer, seller, or admin), profile photo, and farm or shop bio.',
      'Harvest listings and verification records: crop listings, pricing, SL-GAP or farm details, and seller verification requests.',
      'Order and fulfillment data: delivery addresses, quantities, order history, and shipment updates.',
      'Reviews and reports: ratings, buyer feedback, and moderation or profile reports submitted on the platform.',
      'Technical and session data: authentication tokens, browser/device metadata, and security audit logs.',
    ],
  },
  {
    id: 'how-we-use-data',
    title: '2. How We Use Your Information',
    items: [
      'Authenticate accounts, maintain sessions, and protect FarmNet against fraud or unauthorized access.',
      'Display harvest listings, public seller profiles, ratings, and verification badges.',
      'Coordinate direct farm-to-buyer orders, pickup/delivery details, and customer support.',
      'Send requested service updates or harvest newsletter alerts when you subscribe.',
    ],
  },
  {
    id: 'sharing-and-chat',
    title: '3. Sharing, Seller Privacy & Chat Moderation',
    items: [
      'Buyers and sellers receive only the order and delivery details needed to complete an accepted transaction.',
      'Private contact details are not exposed publicly on seller storefronts; verification status is shown via approved badges.',
      'In-platform messages may be reviewed by authorized FarmNet moderators when investigating disputes, abuse, fraud, or prohibited off-platform contact sharing.',
      'Payment receipts, payout details, and verification records are restricted to authorized operations staff.',
    ],
  },
  {
    id: 'storage-and-retention',
    title: '4. Local Storage, Cookies & Retention',
    items: [
      'FarmNet uses browser storage and session mechanisms (such as auth tokens and saved profile state) to keep you signed in and remember preferences.',
      'Security, transaction, and moderation records may be retained as needed for dispute resolution, accounting, or legal compliance.',
      'You can unsubscribe from optional harvest update emails at any time.',
    ],
  },
  {
    id: 'your-rights',
    title: '5. Your Rights & Contact',
    items: [
      'Request access to, correction of, or deletion of eligible account information by contacting our team.',
      'Note that certain historical order, audit, or compliance records cannot be immediately purged if required by law or active investigations.',
    ],
  },
];

function PrivacyPolicy({ showNav = true }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {showNav && <Nav />}

      <main className="flex-1">
        {/* Header */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-6 py-12">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800 mb-4">
              FarmNet Legal &amp; Privacy
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              Privacy Policy
            </h1>
            <p className="mt-3 text-slate-600 max-w-2xl leading-relaxed">
              How FarmNet collects, uses, protects, and retains information across our
              Sri Lankan Digital Harvest Listing System.
            </p>
            <p className="mt-4 text-xs text-slate-500">
              Effective Date: January 1, 2027 &bull; Homagama, Western Province, Sri Lanka
            </p>
          </div>
        </section>

        {/* Body */}
        <section className="max-w-5xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Quick Navigation */}
          <aside className="lg:col-span-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sticky top-24 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                On This Page
              </h2>
              <nav className="flex flex-col space-y-2 text-sm">
                {sections.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="text-slate-600 hover:text-emerald-700 transition"
                  >
                    {sec.title}
                  </a>
                ))}
              </nav>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">Privacy Inquiries</p>
                <a
                  href="mailto:support@farmnet.lk"
                  className="text-emerald-700 hover:underline block"
                >
                  support@farmnet.lk
                </a>
                <Link
                  to="/contact"
                  className="text-emerald-700 hover:underline block"
                >
                  Contact Support Page
                </Link>
              </div>
            </div>
          </aside>

          {/* Policy Sections */}
          <div className="lg:col-span-8 space-y-6">
            {sections.map((sec) => (
              <article
                key={sec.id}
                id={sec.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-xs scroll-mt-24"
              >
                <h2 className="text-xl font-bold text-slate-900 mb-4">
                  {sec.title}
                </h2>
                <ul className="space-y-3 text-sm md:text-base text-slate-600 leading-relaxed list-disc pl-5">
                  {sec.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default PrivacyPolicy;