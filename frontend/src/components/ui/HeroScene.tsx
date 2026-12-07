// The home page picture: sunrise over a lagoon. Drawn in code, so there is no image to
// download or licence, and it uses the theme colours.
export function HeroScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1440 640" preserveAspectRatio="xMaxYMax slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A2F3C" />
          <stop offset="0.6" stopColor="#0B5262" />
          <stop offset="1" stopColor="#3A94A3" />
        </linearGradient>
      </defs>
      <rect width="1440" height="640" fill="url(#hero-sky)" />
      <circle cx="1130" cy="400" r="104" className="fill-accent-400" />
      <path d="M560 480 760 372l90 44 130-112 150 120 96-60 214 116v160H560z" className="fill-primary-600" />
      <path d="M0 500c180-60 330-30 520-14s300-64 500-34 280 60 420 20v168H0z" className="fill-primary-700" />
      <path d="M0 556c240-40 420 20 720 0s480-40 720-6v90H0z" className="fill-primary-800" />
      {/* The plane needs room beside the title, so it is for wide screens only */}
      <path d="M700 330C840 210 960 170 1172 132" fill="none" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" className="hidden stroke-primary-200 lg:block" />
      <path d="m1182 130 74-34-34 74-12-28z" className="hidden fill-white lg:block" />
    </svg>
  );
}
