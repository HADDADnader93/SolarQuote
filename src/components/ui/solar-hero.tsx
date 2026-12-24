// Bandeau illustré (SVG, aucune image externe) : soleil animé, nuages, toit avec panneaux.
export function SolarHero({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <section className="fade-up relative overflow-hidden rounded-2xl bg-gradient-to-br from-solar via-solar to-solar-dark p-6 text-white shadow-md sm:p-8">
      <svg className="pointer-events-none absolute inset-y-0 right-0 h-full w-[60%] min-w-[320px] opacity-30 sm:opacity-100" viewBox="0 0 420 220" preserveAspectRatio="xMaxYMid slice" aria-hidden>
        <g className="spin-slow" opacity="0.9">
          <circle cx="330" cy="62" r="26" fill="#fde68a" />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="328" y="14" width="4" height="12" rx="2" fill="#fde68a" transform={`rotate(${i * 30} 330 62)`} />
          ))}
        </g>
        <g className="drift-x" fill="white" opacity="0.35">
          <ellipse cx="170" cy="50" rx="38" ry="11" />
          <ellipse cx="195" cy="42" rx="24" ry="10" />
        </g>
        <g className="drift-x" fill="white" opacity="0.22" style={{ animationDelay: "-4s" }}>
          <ellipse cx="260" cy="110" rx="30" ry="9" />
        </g>
        <g className="float-y">
          <polygon points="150,200 290,200 270,120 170,120" fill="#0f172a" opacity="0.28" />
          <polygon points="170,120 270,120 250,84 190,84" fill="#0f172a" opacity="0.2" />
          {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (
            <rect key={`${r}${c}`} x={178 + c * 22 + r * 3} y={128 + r * 22} width="19" height="18" rx="2" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" opacity="0.95" />
          )))}
        </g>
        <rect x="0" y="200" width="420" height="20" fill="#000" opacity="0.12" />
      </svg>
      <div className="relative max-w-xl">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-white/85">{subtitle}</p>}
        {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </section>
  );
}
