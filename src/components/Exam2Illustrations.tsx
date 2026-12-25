import React from 'react';

export type Exam2SvgId =
  | 'q1_pack'
  | 'q1_upset'
  | 'q1_passport'
  | 'q1_funny'
  | 'q3_train'
  | 'q3_kind';

export function getExam2SvgString(id: Exam2SvgId): string {
  switch (id) {
    case 'q1_pack':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110" width="160" height="110">
        <rect x="20" y="34" width="120" height="62" rx="8" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/>
        <rect x="26" y="40" width="108" height="50" rx="5" fill="#dbeafe"/>
        <path d="M62,34 L62,22 C62,18 98,18 98,22 L98,34" fill="none" stroke="#1e3a8a" stroke-width="4" stroke-linecap="round"/>
        <rect x="34" y="48" width="42" height="32" rx="4" fill="#f97316"/>
        <rect x="38" y="54" width="34" height="6" rx="2" fill="#fdba74"/>
        <rect x="38" y="64" width="34" height="6" rx="2" fill="#fdba74"/>
        <rect x="84" y="46" width="42" height="16" rx="3" fill="#22c55e"/>
        <rect x="84" y="66" width="42" height="16" rx="3" fill="#eab308"/>
        <path d="M20,62 L140,62" stroke="#1e3a8a" stroke-width="2" stroke-dasharray="4 3"/>
        <rect x="38" y="96" width="12" height="6" rx="2" fill="#334155"/>
        <rect x="110" y="96" width="12" height="6" rx="2" fill="#334155"/>
      </svg>`;

    case 'q1_upset':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110" width="160" height="110">
        <circle cx="80" cy="46" r="26" fill="#fed7aa" stroke="#9a3412" stroke-width="1.8"/>
        <path d="M54,42 C56,20 104,20 106,42 C98,32 62,32 54,42 Z" fill="#334155"/>
        <path d="M64,38 L73,42" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M96,38 L87,42" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="69" cy="45" r="2.2" fill="#1e293b"/>
        <circle cx="91" cy="45" r="2.2" fill="#1e293b"/>
        <path d="M68,61 C74,54 86,54 92,61" fill="none" stroke="#9a3412" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M62,50 C60,54 62,57 64,55 C65,53 63,50 62,50 Z" fill="#38bdf8"/>
        <path d="M48,100 C48,76 112,76 112,100 Z" fill="#64748b" stroke="#334155" stroke-width="1.8"/>
        <path d="M114,22 C110,16 122,12 126,18 C132,16 136,24 130,28 L116,28 C110,28 110,22 114,22 Z" fill="#cbd5e1" stroke="#64748b" stroke-width="1.4"/>
      </svg>`;

    case 'q1_passport':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110" width="160" height="110">
        <rect x="14" y="74" width="132" height="24" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.6"/>
        <circle cx="46" cy="34" r="14" fill="#fed7aa" stroke="#475569" stroke-width="1.5"/>
        <path d="M32,26 L60,26 L56,16 L36,16 Z" fill="#1e3a8a"/>
        <rect x="30" y="25" width="32" height="4" rx="1.5" fill="#0f172a"/>
        <path d="M26,74 C26,52 66,52 66,74 Z" fill="#1d4ed8"/>
        <g transform="translate(80, 32)">
          <rect x="0" y="0" width="54" height="40" rx="4" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
          <line x1="27" y1="0" x2="27" y2="40" stroke="#94a3b8" stroke-width="1.5"/>
          <rect x="6" y="7" width="14" height="18" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/>
          <circle cx="13" cy="14" r="4" fill="#64748b"/>
          <line x1="6" y1="30" x2="21" y2="30" stroke="#64748b" stroke-width="1.5"/>
          <line x1="33" y1="10" x2="48" y2="10" stroke="#64748b" stroke-width="1.8"/>
          <line x1="33" y1="17" x2="48" y2="17" stroke="#64748b" stroke-width="1.8"/>
          <circle cx="40" cy="29" r="6" fill="none" stroke="#dc2626" stroke-width="1.5"/>
        </g>
        <circle cx="118" cy="56" r="11" fill="none" stroke="#0f172a" stroke-width="2.2"/>
        <line x1="126" y1="64" x2="136" y2="74" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      </svg>`;

    case 'q1_funny':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110" width="160" height="110">
        <circle cx="52" cy="50" r="22" fill="#fed7aa" stroke="#9a3412" stroke-width="1.6"/>
        <polygon points="34,32 52,8 70,32" fill="#ec4899" stroke="#9d174d" stroke-width="1.5"/>
        <circle cx="52" cy="8" r="4" fill="#facc15"/>
        <circle cx="44" cy="46" r="2.2" fill="#1e293b"/>
        <circle cx="60" cy="46" r="2.2" fill="#1e293b"/>
        <circle cx="52" cy="52" r="4.5" fill="#ef4444"/>
        <path d="M41,58 C46,66 58,66 63,58" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M28,100 C28,74 76,74 76,100 Z" fill="#f59e0b"/>
        <circle cx="114" cy="48" r="18" fill="#fed7aa" stroke="#9a3412" stroke-width="1.5"/>
        <path d="M96,44 C98,28 130,28 132,44 Z" fill="#475569"/>
        <path d="M104,45 C106,42 109,42 111,45" fill="none" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>
        <path d="M117,45 C119,42 122,42 124,45" fill="none" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>
        <path d="M104,54 C109,62 119,62 124,54 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.5"/>
        <path d="M94,100 C94,74 134,74 134,100 Z" fill="#3b82f6"/>
        <text x="84" y="24" font-family="sans-serif" font-size="11" font-weight="700" fill="#0369a1">HaHa!</text>
      </svg>`;

    case 'q3_train':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 110" width="220" height="110">
        <rect x="0" y="0" width="220" height="110" rx="6" fill="#f0f9ff"/>
        <line x1="8" y1="92" x2="212" y2="92" stroke="#475569" stroke-width="3"/>
        <line x1="16" y1="97" x2="204" y2="97" stroke="#64748b" stroke-width="2" stroke-dasharray="10 8"/>
        <path d="M24,32 L176,32 C196,32 206,52 206,76 L24,76 C18,76 16,72 16,66 L16,42 C16,36 18,32 24,32 Z" fill="#0284c7" stroke="#0c4a6e" stroke-width="2"/>
        <rect x="16" y="64" width="190" height="7" fill="#facc15"/>
        <rect x="30" y="40" width="32" height="20" rx="3" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.5"/>
        <rect x="72" y="40" width="32" height="20" rx="3" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.5"/>
        <rect x="114" y="40" width="32" height="20" rx="3" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.5"/>
        <path d="M160,40 L186,40 C193,40 198,50 198,60 L160,60 Z" fill="#bae6fd" stroke="#0c4a6e" stroke-width="1.5"/>
        <circle cx="88" cy="50" r="6.5" fill="#fed7aa"/>
        <path d="M82,47 C84,42 92,42 94,47" fill="#78350f"/>
        <path d="M85,53 C87,55 89,55 91,53" fill="none" stroke="#1e293b" stroke-width="1.3"/>
        <circle cx="44" cy="83" r="8" fill="#334155" stroke="#0f172a" stroke-width="2"/>
        <circle cx="90" cy="83" r="8" fill="#334155" stroke="#0f172a" stroke-width="2"/>
        <circle cx="144" cy="83" r="8" fill="#334155" stroke="#0f172a" stroke-width="2"/>
        <circle cx="182" cy="83" r="8" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      </svg>`;

    case 'q3_kind':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 110" width="220" height="110">
        <rect x="0" y="0" width="220" height="110" rx="6" fill="#f8fafc"/>
        <circle cx="72" cy="30" r="13" fill="#fed7aa" stroke="#9a3412" stroke-width="1.4"/>
        <path d="M59,28 C61,16 83,16 85,28" fill="#334155"/>
        <circle cx="67" cy="29" r="1.6" fill="#1e293b"/>
        <circle cx="77" cy="29" r="1.6" fill="#1e293b"/>
        <path d="M67,35 C70,38 74,38 77,35" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M54,48 C54,42 90,42 90,48 L92,94 L52,94 Z" fill="#10b981"/>
        <path d="M88,52 L114,62" stroke="#fed7aa" stroke-width="5" stroke-linecap="round"/>
        <circle cx="144" cy="34" r="13" fill="#fed7aa" stroke="#9a3412" stroke-width="1.4"/>
        <path d="M131,31 C134,20 154,20 157,31" fill="#cbd5e1"/>
        <circle cx="139" cy="33" r="1.6" fill="#1e293b"/>
        <circle cx="149" cy="33" r="1.6" fill="#1e293b"/>
        <path d="M139,39 C142,42 146,42 149,39" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M126,52 C126,46 162,46 162,52 L164,94 L124,94 Z" fill="#64748b"/>
        <line x1="168" y1="62" x2="174" y2="96" stroke="#78350f" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M168,62 C168,56 176,56 176,62" fill="none" stroke="#78350f" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="98" y="60" width="22" height="24" rx="2" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>
        <path d="M104,60 C104,53 114,53 114,60" fill="none" stroke="#b45309" stroke-width="1.8"/>
      </svg>`;
  }
}

export const Exam2Illustration: React.FC<{ id: Exam2SvgId; className?: string }> = ({
  id,
  className = 'w-32 h-22 mx-auto',
}) => {
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: getExam2SvgString(id) }}
    />
  );
};
