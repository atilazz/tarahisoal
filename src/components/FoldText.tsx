import React, { useState } from 'react';

interface FoldTextProps {
  text: string;
  className?: string;
  staggerMs?: number;
  replayOnHover?: boolean;
}

/**
 * Lightweight 3D word-by-word paper fold text effect (inspired by React Bits Fold Text).
 * Splits strictly by word so Persian cursive letter joining remains 100% intact.
 */
export const FoldText: React.FC<FoldTextProps> = ({
  text,
  className = '',
  staggerMs = 95,
  replayOnHover = true,
}) => {
  const [cycle, setCycle] = useState(0);
  const words = text.trim().split(/\s+/).filter(Boolean);

  return (
    <span
      key={cycle}
      className={`fold-text-root ${className}`}
      aria-label={text}
      onMouseEnter={replayOnHover ? () => setCycle((c) => c + 1) : undefined}
    >
      {words.map((word, idx) => (
        <span
          key={`${idx}-${word}`}
          className="fold-text-word"
          aria-hidden="true"
          style={{ animationDelay: `${idx * staggerMs}ms` }}
        >
          {word}
        </span>
      ))}
    </span>
  );
};
