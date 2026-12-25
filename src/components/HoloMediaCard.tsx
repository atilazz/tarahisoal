import React, { useCallback, useRef } from 'react';

interface HoloMediaCardProps {
  variant?: 0 | 1 | 2;
  badgeTopRight?: React.ReactNode;
  badgeTopLeft?: React.ReactNode;
  media: React.ReactNode;
  title: React.ReactNode;
  titleAttr?: string;
  subtitle?: React.ReactNode;
  subtitleAttr?: string;
  metaRow?: React.ReactNode;
  statPrimary: React.ReactNode;
  statSecondary?: React.ReactNode;
  actions: React.ReactNode;
}

/**
 * Vertical collectible-style image card inspired by React Bits Holo Card
 * with soft organic pastel stage, pointer-tracked 3D tilt, and iridescent sheen.
 */
export const HoloMediaCard: React.FC<HoloMediaCardProps> = ({
  variant = 0,
  badgeTopRight,
  badgeTopLeft,
  media,
  title,
  titleAttr,
  subtitle,
  subtitleAttr,
  metaRow,
  statPrimary,
  statSecondary,
  actions,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = cardRef.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
      const ry = (px - 0.5) * 9;
      const rx = (0.5 - py) * 9;
      el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = cardRef.current;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  }, []);

  const variantClass = variant === 1 ? 'variant-1' : variant === 2 ? 'variant-2' : '';

  return (
    <article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="holo-card"
    >
      <div className="holo-card-sheen" aria-hidden="true" />

      {/* Organic Pastel Media Showcase */}
      <div className={`holo-media-stage ${variantClass}`}>
        {badgeTopRight && (
          <div className="absolute top-2.5 right-2.5 z-10 max-w-[68%]">{badgeTopRight}</div>
        )}
        {badgeTopLeft && (
          <div className="absolute top-2.5 left-2.5 z-10">{badgeTopLeft}</div>
        )}
        {media}
      </div>

      {/* Text Content */}
      <div className="space-y-1 min-w-0 px-0.5">
        <h4
          className="text-[14.5px] font-extrabold text-[var(--ui-text)] leading-snug truncate"
          title={titleAttr}
        >
          {title}
        </h4>
        {subtitle && (
          <p
            className="text-[11.5px] text-[var(--ui-text-muted)] leading-relaxed truncate"
            title={subtitleAttr}
          >
            {subtitle}
          </p>
        )}
        {metaRow && <div className="pt-0.5 flex flex-wrap items-center gap-1.5">{metaRow}</div>}
      </div>

      {/* Bottom Stat & Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--ui-border)]/80 px-0.5">
        <div className="min-w-0 flex flex-col">
          <span className="text-[13.5px] font-black text-[var(--ui-text)] leading-tight font-mono-num">
            {statPrimary}
          </span>
          {statSecondary && (
            <span className="text-[10.5px] font-medium text-[var(--ui-text-muted)] leading-tight font-mono-num mt-0.5">
              {statSecondary}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">{actions}</div>
      </div>
    </article>
  );
};
