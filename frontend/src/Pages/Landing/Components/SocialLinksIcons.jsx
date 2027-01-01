import React from 'react';
import { FaFacebook, FaInstagram, FaWhatsapp, FaYoutube, FaGlobe } from 'react-icons/fa';

export default function SocialLinksIcons({ socialLinks }) {
  if (!socialLinks) return null;

  const links = [
    { key: 'facebook', url: socialLinks.facebook, icon: <FaFacebook />, color: 'text-blue-600 hover:bg-blue-50', label: 'Facebook' },
    { key: 'instagram', url: socialLinks.instagram, icon: <FaInstagram />, color: 'text-pink-600 hover:bg-pink-50', label: 'Instagram' },
    { key: 'whatsapp', url: socialLinks.whatsapp, icon: <FaWhatsapp />, color: 'text-emerald-600 hover:bg-emerald-50', label: 'WhatsApp' },
    { key: 'youtube', url: socialLinks.youtube, icon: <FaYoutube />, color: 'text-red-600 hover:bg-red-50', label: 'YouTube' },
    { key: 'website', url: socialLinks.website, icon: <FaGlobe />, color: 'text-gray-700 hover:bg-gray-100', label: 'Website' },
  ].filter((item) => item.url && item.url.trim() !== '');

  if (links.length === 0) return null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {links.map((item) => (
        <a
          key={item.key}
          href={item.url.startsWith('http') ? item.url : `https://${item.url}`}
          target="_blank"
          rel="noopener noreferrer"
          title={item.label}
          className={`p-2 rounded-full border border-gray-200 text-lg transition-colors ${item.color}`}
        >
          {item.icon}
        </a>
      ))}
    </div>
  );
}