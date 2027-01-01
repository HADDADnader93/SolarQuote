"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Carrousel : lecture automatique (pause au survol), flèches, pastilles, glisser au doigt.
export function Carousel({ slides, interval = 6000, label }: { slides: React.ReactNode[]; interval?: number; label: string }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const n = slides.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);

  useEffect(() => {
    if (paused || n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((v) => (v + 1) % n), interval);
    return () => clearInterval(id);
  }, [paused, n, interval]);

  if (!n) return null;
  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="fade-up relative overflow-hidden rounded-xl border border-line bg-white shadow-xs"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <div key={i} className="slide-in min-h-[7.5rem] px-11 py-5 pb-10 sm:px-5" aria-live={paused ? "polite" : "off"}>{slides[i % n]}</div>
      {n > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Précédent" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full border border-line bg-white/90 p-1.5 text-slate-600 shadow-sm transition hover:bg-white hover:text-solar-dark"><ChevronLeft className="h-4 w-4" aria-hidden /></button>
          <button type="button" onClick={() => go(1)} aria-label="Suivant" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-line bg-white/90 p-1.5 text-slate-600 shadow-sm transition hover:bg-white hover:text-solar-dark"><ChevronRight className="h-4 w-4" aria-hidden /></button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {slides.map((_, k) => (
              <button key={k} type="button" onClick={() => setI(k)} aria-label={`Diapositive ${k + 1}`} aria-current={k === i} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-solar" : "w-1.5 bg-gray-300 hover:bg-gray-400"}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
