/**
 * Logo 1minpro — marque « 1 + traits de vitesse » recréée en SVG, avec un fond
 * accordé à la couleur des boutons (teal-700 #0f766e). Net à toutes les tailles.
 */
function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="1minpro"
      className="rounded-lg"
    >
      <defs>
        <linearGradient id="lp-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f766e" />
          <stop offset="1" stopColor="#115e56" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="26" fill="url(#lp-mark)" />
      {/* Traits de vitesse */}
      <g stroke="#ffffff" strokeWidth="7" strokeLinecap="round" opacity="0.5">
        <line x1="24" y1="37" x2="49" y2="37" />
        <line x1="18" y1="51" x2="47" y2="51" />
        <line x1="24" y1="65" x2="49" y2="65" />
      </g>
      {/* Le « 1 » */}
      <g stroke="#ffffff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M58 43 L70 32 L70 73" />
        <path d="M57 73 L83 73" />
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark />
      <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
        1minpro
      </span>
    </span>
  );
}
