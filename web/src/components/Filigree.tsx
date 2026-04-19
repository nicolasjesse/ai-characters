/**
 * SVG corner filigree — a piece of gilded metal hardware painted on.
 * Default orientation is the top-left corner. Use the `corner` prop to flip
 * it into the other three positions (top-right, bottom-left, bottom-right).
 */

type Corner = "tl" | "tr" | "bl" | "br";

const transforms: Record<Corner, string> = {
  tl: "scale(1, 1)",
  tr: "scale(-1, 1)",
  bl: "scale(1, -1)",
  br: "scale(-1, -1)",
};

export function CornerFiligree({
  corner = "tl",
  size = 64,
  className,
}: {
  corner?: Corner;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      style={{ transform: transforms[corner] }}
    >
      <defs>
        <linearGradient id="fg-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f5dc8d" />
          <stop offset="0.45" stopColor="#c49a3e" />
          <stop offset="0.9" stopColor="#6a4f1f" />
          <stop offset="1" stopColor="#3a2a11" />
        </linearGradient>
        <linearGradient id="fg-gold-bright" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a0" />
          <stop offset="1" stopColor="#b88b30" />
        </linearGradient>
      </defs>
      <g
        fill="none"
        stroke="url(#fg-gold)"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Outer scroll — forms the visible corner of the frame */}
        <path
          d="M100 3 L 30 3 C 14 3, 3 14, 3 30 L 3 100"
          strokeWidth="2.6"
        />
        {/* Inner scroll — parallel rail */}
        <path
          d="M100 11 L 33 11 C 23 11, 11 23, 11 33 L 11 100"
          strokeWidth="1.1"
          opacity="0.85"
        />

        {/* Trefoil knot at the true corner */}
        <circle cx="13.5" cy="13.5" r="5.5" fill="url(#fg-gold-bright)" stroke="#3a2a11" strokeWidth="0.6" />
        <circle cx="13.5" cy="13.5" r="2" fill="#0e0905" stroke="none" />

        {/* Leaf scrollwork along the top edge */}
        <path d="M40 3 Q 46 -2, 54 3 Q 58 6, 62 3" strokeWidth="1.1" />
        <path d="M70 3 Q 74 7, 80 3" strokeWidth="0.9" opacity="0.7" />
        <circle cx="66" cy="5" r="1.2" fill="url(#fg-gold-bright)" stroke="none" />

        {/* Leaf scrollwork along the side edge */}
        <path d="M3 40 Q -2 46, 3 54 Q 6 58, 3 62" strokeWidth="1.1" />
        <path d="M3 70 Q 7 74, 3 80" strokeWidth="0.9" opacity="0.7" />
        <circle cx="5" cy="66" r="1.2" fill="url(#fg-gold-bright)" stroke="none" />

        {/* Inner corner flourish — a small fleur shape */}
        <path
          d="M22 22 Q 30 19, 34 26 Q 38 33, 31 37 Q 24 41, 21 34 Q 19 27, 22 22 Z"
          fill="url(#fg-gold)"
          fillOpacity="0.35"
          strokeWidth="0.9"
        />
        <path d="M26 30 L 30 30 M 28 27 L 28 33" strokeWidth="0.7" />

        {/* Tiny accent dots */}
        <circle cx="50" cy="7" r="0.9" fill="url(#fg-gold-bright)" stroke="none" />
        <circle cx="7" cy="50" r="0.9" fill="url(#fg-gold-bright)" stroke="none" />
      </g>
    </svg>
  );
}

/**
 * Decorative horizontal divider — fleur-de-lis center with trailing scrollwork
 * on both sides. Used under the main title and between sections.
 */
export function OrnamentDivider({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="360"
      height="24"
      viewBox="0 0 360 24"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="od-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6a4f1f" stopOpacity="0" />
          <stop offset="0.5" stopColor="#c49a3e" />
          <stop offset="1" stopColor="#6a4f1f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="od-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5dc8d" />
          <stop offset="1" stopColor="#8a6a2a" />
        </linearGradient>
      </defs>
      <line x1="0" y1="12" x2="150" y2="12" stroke="url(#od-line)" strokeWidth="1" />
      <line x1="210" y1="12" x2="360" y2="12" stroke="url(#od-line)" strokeWidth="1" />

      {/* Left tapered flourish */}
      <path
        d="M120 12 Q 140 6, 150 12 Q 140 18, 120 12 Z"
        fill="url(#od-gold)"
        opacity="0.85"
      />
      <path
        d="M210 12 Q 220 6, 240 12 Q 220 18, 210 12 Z"
        fill="url(#od-gold)"
        opacity="0.85"
      />

      {/* Fleur-de-lis center */}
      <g transform="translate(180,12)" fill="url(#od-gold)" stroke="#3a2a11" strokeWidth="0.4">
        <path d="M0 -10 L 3 -4 Q 6 0, 3 6 L 0 8 L -3 6 Q -6 0, -3 -4 Z" />
        <path d="M-8 0 Q -10 4, -6 6 Q -3 6, -2 3 Z" />
        <path d="M8 0 Q 10 4, 6 6 Q 3 6, 2 3 Z" />
        <ellipse cx="0" cy="8" rx="6" ry="1.5" />
      </g>
    </svg>
  );
}

/**
 * Small star/sigil used as a stat glyph in the card footer.
 */
export function StatSigil({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <defs>
        <radialGradient id="ss-gold" cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#ffe9a0" />
          <stop offset="1" stopColor="#8a6a2a" />
        </radialGradient>
      </defs>
      <path
        d="M10 1 L 12 7 L 19 8 L 13.5 12 L 16 19 L 10 15 L 4 19 L 6.5 12 L 1 8 L 8 7 Z"
        fill="url(#ss-gold)"
        stroke="#3a2a11"
        strokeWidth="0.4"
      />
    </svg>
  );
}
