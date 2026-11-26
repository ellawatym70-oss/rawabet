import { clsx } from "clsx";

export interface BrandMarkProps {
  /** Pixel width/height of the square 64x64 mark. Defaults to 32. */
  size?: number;
  /** "color" uses semantic --logo-ink and --logo-fracture; "mono" uses currentColor. */
  variant?: "color" | "mono";
  /** Renders the horizontal RTL lockup with the «روابط» wordmark to the end (left) of the mark. */
  withWordmark?: boolean;
  /** Enables the subtle 180ms header hover/focus motion on the fractured link. */
  interactive?: boolean;
  /** Marks the SVG decorative when paired with adjacent text or an explicit label. */
  decorative?: boolean;
  className?: string;
}

/**
 * Approved orthogonal (0° / 90°) Rawabet broken-link vector mark.
 * Source of truth: design-system/logo/rawabet-mark.svg & rawabet-mark-mono.svg.
 */
export function BrandMark({
  size = 32,
  variant = "color",
  withWordmark = false,
  interactive = false,
  decorative = false,
  className,
}: BrandMarkProps) {
  const isDecorative = decorative || withWordmark;
  const wordmarkSize = Math.max(18, Math.round(size * 0.68));

  const svg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={clsx("shrink-0", !withWordmark && className)}
      role={isDecorative ? undefined : "img"}
      aria-label={isDecorative ? undefined : "شعار روابط"}
      aria-hidden={isDecorative ? true : undefined}
    >
      {!isDecorative && <title>روابط — الرابط المكسور</title>}
      {variant === "mono" ? (
        <>
          <path
            d="M 38.40 28.85 A 9 9 0 0 1 29.5 36.5 H 18.5 A 9 9 0 0 1 18.5 18.5 H 25.95"
            stroke="currentColor"
            strokeWidth={6.8}
            strokeLinecap="round"
          />
          <path
            className={interactive ? "rawabet-brand-fracture" : undefined}
            d="M 34.5 21.2 V 20 A 10 10 0 0 1 54.5 20 V 44 A 10 10 0 0 1 34.5 44"
            stroke="currentColor"
            strokeWidth={6.8}
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <rect
            x={9.5}
            y={18.5}
            width={29}
            height={18}
            rx={9}
            stroke="var(--logo-ink)"
            strokeWidth={6.8}
          />
          <path
            className={interactive ? "rawabet-brand-fracture" : undefined}
            d="M 34.5 21.2 V 20 A 10 10 0 0 1 54.5 20 V 44 A 10 10 0 0 1 34.5 44"
            stroke="var(--logo-fracture)"
            strokeWidth={6.8}
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );

  if (!withWordmark) {
    return svg;
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-3",
        interactive && "group",
        className
      )}
    >
      {svg}
      <span
        className="font-bold text-ink-primary"
        style={{ fontSize: `${wordmarkSize}px`, lineHeight: 1.2 }}
      >
        روابط
      </span>
    </span>
  );
}
