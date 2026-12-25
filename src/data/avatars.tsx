import React, { useEffect, useState } from 'react';
import { apiFetch } from '../utils/authClient';

export interface AvatarPreset {
  id: string;
  labelFa: string;
  bg: string;
  accent: string;
  skin: string;
  hair: string;
  shirt: string;
  glasses?: boolean;
  hijab?: boolean;
  beard?: boolean;
  collar?: 'tie' | 'scarf' | 'hood' | 'classic';
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'avatar-1',
    labelFa: 'استاد کلاسیک',
    bg: '#DDF3F1',
    accent: '#167974',
    skin: '#F3C9A8',
    hair: '#1E293B',
    shirt: '#167974',
    glasses: true,
    beard: true,
    collar: 'tie',
  },
  {
    id: 'avatar-2',
    labelFa: 'دبیر فیروزه‌ای',
    bg: '#E0F2FE',
    accent: '#0369A1',
    skin: '#F5D0B5',
    hair: '#3B2820',
    shirt: '#0284C7',
    hijab: true,
    collar: 'scarf',
  },
  {
    id: 'avatar-3',
    labelFa: 'پژوهشگر سرمه‌ای',
    bg: '#E8ECF8',
    accent: '#1B2F6B',
    skin: '#EBB994',
    hair: '#0F172A',
    shirt: '#1B2F6B',
    glasses: true,
    collar: 'classic',
  },
  {
    id: 'avatar-4',
    labelFa: 'مدرس بهاری',
    bg: '#E6F7EE',
    accent: '#047857',
    skin: '#F6D3B8',
    hair: '#4A3123',
    shirt: '#059669',
    hijab: true,
    glasses: true,
    collar: 'scarf',
  },
  {
    id: 'avatar-5',
    labelFa: 'هنرآموز مهندسی',
    bg: '#FEF3C7',
    accent: '#B45309',
    skin: '#E6B38A',
    hair: '#1C1917',
    shirt: '#334155',
    beard: true,
    collar: 'classic',
  },
  {
    id: 'avatar-6',
    labelFa: 'دبیر ادبیات',
    bg: '#FCE7F3',
    accent: '#BE185D',
    skin: '#F4CEB3',
    hair: '#3F2721',
    shirt: '#9D174D',
    hijab: true,
    collar: 'scarf',
  },
  {
    id: 'avatar-7',
    labelFa: 'مدرس ریاضی',
    bg: '#EEF2FF',
    accent: '#4338CA',
    skin: '#F2C6A4',
    hair: '#334155',
    shirt: '#4338CA',
    glasses: true,
    collar: 'tie',
  },
  {
    id: 'avatar-8',
    labelFa: 'دبیر زبان',
    bg: '#F3E8FF',
    accent: '#7E22CE',
    skin: '#F6D5BE',
    hair: '#2E1F1A',
    shirt: '#6B21A8',
    hijab: true,
    collar: 'scarf',
  },
  {
    id: 'avatar-9',
    labelFa: 'استاد شیمی',
    bg: '#ECFCCB',
    accent: '#3F6212',
    skin: '#E9BA94',
    hair: '#27272A',
    shirt: '#15803D',
    glasses: true,
    beard: true,
    collar: 'classic',
  },
  {
    id: 'avatar-10',
    labelFa: 'مشاور آموزشی',
    bg: '#FFEDD5',
    accent: '#C2410C',
    skin: '#F3C8A6',
    hair: '#451A03',
    shirt: '#C2410C',
    hijab: true,
    glasses: true,
    collar: 'scarf',
  },
  {
    id: 'avatar-11',
    labelFa: 'برنامه‌نویس',
    bg: '#E2E8F0',
    accent: '#0F172A',
    skin: '#EFC3A0',
    hair: '#1E293B',
    shirt: '#0F172A',
    collar: 'hood',
  },
  {
    id: 'avatar-12',
    labelFa: 'دبیر علوم',
    bg: '#CCFBF1',
    accent: '#0F766E',
    skin: '#F4CCB0',
    hair: '#2D201B',
    shirt: '#0F766E',
    hijab: true,
    collar: 'scarf',
  },
  {
    id: 'avatar-13',
    labelFa: 'معاون آموزشی',
    bg: '#FEE2E2',
    accent: '#B91C1C',
    skin: '#E4AF86',
    hair: '#475569',
    shirt: '#7F1D1D',
    glasses: true,
    beard: true,
    collar: 'tie',
  },
  {
    id: 'avatar-14',
    labelFa: 'طراح گرافیک',
    bg: '#E0E7FF',
    accent: '#1D4ED8',
    skin: '#F5CFB5',
    hair: '#3E2723',
    shirt: '#1D4ED8',
    collar: 'hood',
  },
  {
    id: 'avatar-15',
    labelFa: 'استاد تاریخ',
    bg: '#FEF9C3',
    accent: '#854D0E',
    skin: '#EAB892',
    hair: '#64748B',
    shirt: '#713F12',
    glasses: true,
    collar: 'classic',
  },
];

export function PresetAvatarSvg({
  avatarId,
  className = 'w-10 h-10',
}: {
  avatarId?: string;
  className?: string;
}) {
  const preset = AVATAR_PRESETS.find((a) => a.id === avatarId) ?? AVATAR_PRESETS[0];

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="80" height="80" rx="40" fill={preset.bg} />
      <circle cx="40" cy="40" r="37" stroke={preset.accent} strokeOpacity="0.18" strokeWidth="2" />

      {/* Shoulders / outfit */}
      <path
        d="M14 78C16 61 26 54 40 54C54 54 64 61 66 78"
        fill={preset.shirt}
      />

      {/* Collar details */}
      {preset.collar === 'tie' && (
        <>
          <path d="M33 54L40 64L47 54Z" fill="#FFFFFF" />
          <path d="M38.5 59L40 69L41.5 59L40 56.5Z" fill="#F59E0B" />
        </>
      )}
      {preset.collar === 'hood' && (
        <path
          d="M27 56C31 62 49 62 53 56"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}

      {/* Hijab outer drape */}
      {preset.hijab && (
        <path
          d="M20 42C20 24 28 16 40 16C52 16 60 24 60 42C60 54 56 64 40 65C24 64 20 54 20 42Z"
          fill={preset.shirt}
        />
      )}

      {/* Neck */}
      {!preset.hijab && <rect x="35" y="45" width="10" height="11" rx="4" fill={preset.skin} />}

      {/* Hair back for non-hijab */}
      {!preset.hijab && (
        <path
          d="M23 36C23 23 30 16 40 16C50 16 57 23 57 36C57 39 55 41 53 41V32C53 25 47 22 40 22C33 22 27 25 27 32V41C25 41 23 39 23 36Z"
          fill={preset.hair}
        />
      )}

      {/* Face */}
      <ellipse cx="40" cy="36" rx="13.5" ry="15" fill={preset.skin} />

      {/* Hair front bangs (non-hijab) */}
      {!preset.hijab && (
        <path
          d="M26.5 31C27.5 23 33 20 40 20C47 20 52.5 23 53.5 31C50 27 45 26 40 26C35 26 30 27 26.5 31Z"
          fill={preset.hair}
        />
      )}

      {/* Hijab inner rim */}
      {preset.hijab && (
        <path
          d="M26.5 35C26.5 25 32 21 40 21C48 21 53.5 25 53.5 35C53.5 44 48 51 40 51C32 51 26.5 44 26.5 35Z"
          stroke={preset.accent}
          strokeWidth="2.5"
          fill="none"
        />
      )}

      {/* Eyes */}
      <circle cx="34.5" cy="35" r="1.9" fill="#1E293B" />
      <circle cx="45.5" cy="35" r="1.9" fill="#1E293B" />

      {/* Glasses */}
      {preset.glasses && (
        <g stroke="#1E293B" strokeWidth="1.5">
          <rect x="29.5" y="31.5" width="9.5" height="7" rx="2.5" fill="#FFFFFF" fillOpacity="0.25" />
          <rect x="41" y="31.5" width="9.5" height="7" rx="2.5" fill="#FFFFFF" fillOpacity="0.25" />
          <line x1="39" y1="34.8" x2="41" y2="34.8" />
        </g>
      )}

      {/* Beard */}
      {preset.beard && (
        <path
          d="M28.5 40C30 48 34.5 51.5 40 51.5C45.5 51.5 50 48 51.5 40C48.5 44 45 45.5 40 45.5C35 45.5 31.5 44 28.5 40Z"
          fill={preset.hair}
          fillOpacity="0.88"
        />
      )}

      {/* Smile */}
      <path
        d="M36 42.5C37.5 44.3 42.5 44.3 44 42.5"
        stroke={preset.beard ? '#FFFFFF' : '#7C3E2A'}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function UserAvatar({
  avatarId,
  customAvatarUrl,
  alt,
  className = 'w-10 h-10',
}: {
  avatarId?: string;
  customAvatarUrl?: string;
  alt?: string;
  className?: string;
}) {
  const [blobSrc, setBlobSrc] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setBlobSrc('');
    if (!customAvatarUrl) return;
    if (customAvatarUrl.startsWith('data:')) {
      setBlobSrc(customAvatarUrl);
      return;
    }
    let cancelled = false;
    // Fetch via authenticated apiFetch so avatars work even in cookie-restricted iframes
    const dataUrlEndpoint = customAvatarUrl.replace(/\/file$/, '/data');
    apiFetch(dataUrlEndpoint)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { dataUrl?: string } | null) => {
        if (!cancelled && d?.dataUrl) {
          setBlobSrc(d.dataUrl);
        } else if (!cancelled) {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [customAvatarUrl]);

  if (customAvatarUrl && blobSrc && !failed) {
    return (
      <img
        src={blobSrc}
        alt={alt || 'آواتار کاربر'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} rounded-full object-cover border border-black/10 shrink-0`}
      />
    );
  }

  return <PresetAvatarSvg avatarId={avatarId} className={`${className} rounded-full shrink-0`} />;
}
