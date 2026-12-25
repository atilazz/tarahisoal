import React from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * Bespoke modern vector emblem for "طراح سوال" (Question Designer / Architect):
 * Precision fountain pen nib sculpting a bold Persian question mark (؟) inside a drafting frame.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tarrah-bg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ui-header-accent, #2A78D6)" />
          <stop offset="48%" stopColor="var(--ui-primary, #1B2F6B)" />
          <stop offset="100%" stopColor="var(--ui-primary-hover, #13224F)" />
        </linearGradient>
        <linearGradient id="tarrah-nib" x1="34" y1="30" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="52%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EB6834" />
        </linearGradient>
        <linearGradient id="tarrah-q" x1="16" y1="12" x2="36" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F8" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#tarrah-bg)" />
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />

      {/* Architectural Drafting Corner Hairlines */}
      <path
        d="M12 18V12H18"
        stroke="#FFFFFF"
        strokeOpacity="0.24"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M46 12H52V18"
        stroke="#FFFFFF"
        strokeOpacity="0.24"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 46V52H18"
        stroke="#FFFFFF"
        strokeOpacity="0.24"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Sculpted Persian Question Mark (؟) */}
      <path
        d="M34.2 21.8C34.2 17 30.8 14 26 14C21.1 14 17.8 17.2 17.8 21.7C17.8 25.9 20.8 28.2 23.8 30.1C25.5 31.2 26.2 32.5 26.2 35.6"
        stroke="url(#tarrah-q)"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M26.2 41.2L30 45L26.2 48.8L22.4 45L26.2 41.2Z" fill="#EB6834" />
      <path d="M26.2 42.4L28.8 45L26.2 47.6L23.6 45L26.2 42.4Z" fill="#FBBF24" fillOpacity="0.7" />

      {/* Precision Fountain Pen Nib */}
      <g transform="translate(45.2 42.8) rotate(-42)">
        <path
          d="M0 -16.5L8.2 -2.2L5.6 10.2C5.2 11.8 3.8 12.8 2.2 12.8H-2.2C-3.8 12.8 -5.2 11.8 -5.6 10.2L-8.2 -2.2L0 -16.5Z"
          fill="url(#tarrah-nib)"
          stroke="#101D44"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="-5.5" y="7.8" width="11" height="3.2" rx="1.2" fill="#FFFFFF" fillOpacity="0.92" />
        <line
          x1="0"
          y1="-14.6"
          x2="0"
          y2="-2.2"
          stroke="#13224F"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="0" cy="-1.2" r="2.3" fill="#13224F" />
      </g>
    </svg>
  );
};
