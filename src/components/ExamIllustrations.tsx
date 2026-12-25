import React from 'react';

export function getFlashcardSvgString(id: 'iran' | 'shopping' | 'relatives' | 'study'): string {
  switch (id) {
    case 'iran':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100" width="140" height="100">
        <defs>
          <clipPath id="iranMapClip">
            <path d="M22,20 L38,16 L46,24 L62,25 L70,18 L86,20 L102,16 L112,24 L118,38 L108,52 L116,66 L108,82 L94,84 L80,76 L64,78 L52,68 L40,56 L30,44 L18,32 Z"/>
          </clipPath>
        </defs>
        <g clip-path="url(#iranMapClip)">
          <rect x="0" y="0" width="140" height="36" fill="#239f40"/>
          <rect x="0" y="36" width="140" height="28" fill="#ffffff"/>
          <rect x="0" y="64" width="140" height="36" fill="#da0000"/>
          <g transform="translate(70, 50)" stroke="#da0000" stroke-width="2" fill="none">
            <path d="M0,-8 C-4,-6 -5,2 0,7 C5,2 4,-6 0,-8 Z"/>
            <path d="M-7,-4 C-9,2 -6,7 -1,8"/>
            <path d="M7,-4 C9,2 6,7 1,8"/>
            <line x1="0" y1="-10" x2="0" y2="9"/>
          </g>
        </g>
        <path d="M22,20 L38,16 L46,24 L62,25 L70,18 L86,20 L102,16 L112,24 L118,38 L108,52 L116,66 L108,82 L94,84 L80,76 L64,78 L52,68 L40,56 L30,44 L18,32 Z" fill="none" stroke="#94a3b8" stroke-width="1.5"/>
      </svg>`;
    case 'shopping':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100" width="140" height="100">
        <path d="M22,22 L34,22 L46,66 L106,66 L114,32 L40,32" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="41,34 111,34 104,63 48,63" fill="#e2e8f0" opacity="0.5"/>
        <rect x="44" y="35" width="15" height="26" fill="#22c55e" opacity="0.8"/>
        <rect x="61" y="35" width="15" height="26" fill="#3b82f6" opacity="0.8"/>
        <rect x="78" y="35" width="15" height="26" fill="#f59e0b" opacity="0.8"/>
        <rect x="95" y="35" width="12" height="26" fill="#ef4444" opacity="0.8"/>
        <line x1="42" y1="48" x2="108" y2="48" stroke="#64748b" stroke-width="2"/>
        <line x1="46" y1="66" x2="43" y2="74" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="43" y1="74" x2="104" y2="74" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="52" cy="83" r="6" fill="#334155"/>
        <circle cx="96" cy="83" r="6" fill="#334155"/>
      </svg>`;
    case 'relatives':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100" width="140" height="100">
        <rect x="18" y="54" width="38" height="30" rx="5" fill="#94a3b8"/>
        <rect x="22" y="42" width="10" height="30" rx="3" fill="#64748b"/>
        <circle cx="38" cy="36" r="10" fill="#fed7aa"/>
        <path d="M28,34 C30,26 46,26 48,34" fill="#cbd5e1"/>
        <path d="M28,50 C28,44 48,44 48,50 L50,74 L30,74 Z" fill="#475569"/>
        <circle cx="76" cy="28" r="9" fill="#fed7aa"/>
        <path d="M67,25 C69,18 83,18 85,25" fill="#92400e"/>
        <path d="M64,42 C64,36 88,36 88,42 L90,82 L62,82 Z" fill="#7c2d12"/>
        <circle cx="104" cy="32" r="8.5" fill="#fed7aa"/>
        <path d="M95,29 C97,22 111,22 113,29" fill="#1e293b"/>
        <path d="M92,45 C92,39 116,39 116,45 L118,82 L90,82 Z" fill="#2563eb"/>
        <path d="M52,52 L66,48" stroke="#fed7aa" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
    case 'study':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100" width="140" height="100">
        <rect x="20" y="64" width="100" height="24" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="1.5"/>
        <polygon points="34,68 106,68 112,84 28,84" fill="#ffffff" stroke="#475569" stroke-width="1.5"/>
        <line x1="70" y1="68" x2="70" y2="84" stroke="#64748b" stroke-width="1.5"/>
        <line x1="42" y1="74" x2="62" y2="74" stroke="#94a3b8" stroke-width="1.5"/>
        <line x1="40" y1="79" x2="62" y2="79" stroke="#94a3b8" stroke-width="1.5"/>
        <line x1="78" y1="74" x2="98" y2="74" stroke="#94a3b8" stroke-width="1.5"/>
        <circle cx="70" cy="34" r="15" fill="#fed7aa" stroke="#475569" stroke-width="1.5"/>
        <path d="M55,32 C56,17 84,17 85,32 C80,25 60,25 55,32 Z" fill="#b45309"/>
        <circle cx="64" cy="34" r="1.8" fill="#1e293b"/>
        <circle cx="76" cy="34" r="1.8" fill="#1e293b"/>
        <path d="M50,64 C50,50 90,50 90,64 Z" fill="#38bdf8" stroke="#0284c7" stroke-width="1.5"/>
        <path d="M55,58 L59,46" stroke="#fed7aa" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
  }
}

export function getDayNightDiagramSvgString(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220" width="300" height="220">
    <line x1="16" y1="110" x2="284" y2="110" stroke="#94a3b8" stroke-width="1.8"/>
    <circle cx="155" cy="110" r="76" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>
    <line x1="79" y1="110" x2="231" y2="110" stroke="#475569" stroke-width="1.5"/>
    <text x="155" y="84" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="#0f172a">Day</text>
    <text x="155" y="142" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="#0f172a">Night</text>
    <g transform="translate(56, 110)">
      <circle cx="0" cy="0" r="10" fill="#3b82f6" stroke="#1d4ed8" stroke-width="1.2"/>
      <polygon points="0,-20 -3,-12 3,-12" fill="#3b82f6"/>
      <polygon points="0,20 -3,12 3,12" fill="#3b82f6"/>
      <polygon points="-20,0 -12,-3 -12,3" fill="#3b82f6"/>
      <polygon points="20,0 12,-3 12,3" fill="#3b82f6"/>
      <polygon points="-14,-14 -6,-10 -10,-6" fill="#3b82f6"/>
      <polygon points="14,-14 6,-10 10,-6" fill="#3b82f6"/>
      <polygon points="-14,14 -6,10 -10,6" fill="#3b82f6"/>
      <polygon points="14,14 6,10 10,6" fill="#3b82f6"/>
    </g>
    <path d="M164,191 A14,14 0 1,0 164,215 A11,11 0 1,1 164,191 Z" fill="#60a5fa" stroke="#1d4ed8" stroke-width="1.2"/>
    <rect x="68" y="152" width="26" height="24" fill="#ffffff" stroke="#15803d" stroke-width="1.8"/>
    <text x="81" y="169" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">A</text>
    <rect x="76" y="42" width="26" height="24" fill="#ffffff" stroke="#15803d" stroke-width="1.8"/>
    <text x="89" y="59" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">B</text>
    <rect x="142" y="10" width="26" height="24" fill="#ffffff" stroke="#15803d" stroke-width="1.8"/>
    <text x="155" y="27" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">C</text>
    <rect x="218" y="34" width="26" height="24" fill="#ffffff" stroke="#15803d" stroke-width="1.8"/>
    <text x="231" y="51" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">D</text>
  </svg>`;
}

export async function svgToPngBytes(svgString: string, width: number, height: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          reject(new Error('PNG export failed'));
          return;
        }
        pngBlob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf))).catch(reject);
      }, 'image/png');
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export const FlashcardIllustration: React.FC<{ id: 'iran' | 'shopping' | 'relatives' | 'study' }> = ({ id }) => {
  return (
    <div
      className="w-28 h-20 flex items-center justify-center mx-auto"
      dangerouslySetInnerHTML={{ __html: getFlashcardSvgString(id) }}
    />
  );
};

export const DayNightDiagram: React.FC = () => {
  return (
    <div
      className="w-64 max-w-full mx-auto"
      dangerouslySetInnerHTML={{ __html: getDayNightDiagramSvgString() }}
    />
  );
};
