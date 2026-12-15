import { useState } from 'react';
import brandLogoImg from '../assets/images/pulsedesk_brand_logo_1797326335648.jpg';

export const BRAND_LOGO_URL = brandLogoImg;

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-7 h-7 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-14 h-14 rounded-2xl',
};

export function BrandLogo({ size = 'sm', className = '' }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={[
        'inline-flex items-center justify-center overflow-hidden bg-[#1d1d1d] border border-[#343434] shrink-0 select-none',
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
    >
      {failed ? (
        <svg
          viewBox="0 0 32 32"
          className="w-full h-full p-1"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" fill="#17963a" />
          <rect x="12.5" y="3" width="7" height="7" rx="1.5" fill="#28c244" />
          <rect x="22" y="3" width="7" height="7" rx="1.5" fill="#7fe18b" />
          <rect x="3" y="22" width="7" height="7" rx="1.5" fill="#0e5a26" />
          <rect x="12.5" y="22" width="7" height="7" rx="1.5" fill="#17963a" />
          <rect x="22" y="22" width="7" height="7" rx="1.5" fill="#28c244" />
          <path
            d="M3 16h7.5l2.5-6 4 12 2.5-6H29"
            fill="none"
            stroke="#7fe18b"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <img
          src={BRAND_LOGO_URL}
          alt="PulseDesk logo"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-[1.28]"
        />
      )}
    </span>
  );
}
