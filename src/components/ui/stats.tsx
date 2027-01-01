import Link from "next/link";
import { CountUp } from "./count-up";

const TONES = {
  green: { bar: "bg-emerald-500", chip: "bg-emerald-100 text-emerald-700" },
  blue: { bar: "bg-sky-500", chip: "bg-sky-100 text-sky-700" },
  amber: { bar: "bg-amber-500", chip: "bg-amber-100 text-amber-700" },
  red: { bar: "bg-rose-500", chip: "bg-rose-100 text-rose-700" },
  gray: { bar: "bg-slate-400", chip: "bg-slate-100 text-slate-700" },
} as const;
export type Tone = keyof typeof TONES;

export type Stat = {
  label: string;
  value: number | string;
  suffix?: string;
  hint?: string;
  tone?: Tone;
  href?: string;
};

export function StatGrid({ items, compact }: { items: Stat[]; compact?: boolean }) {
  return (
    <section className={compact ? "grid h-full gap-3 sm:grid-cols-2" : `grid gap-4 sm:grid-cols-2 ${items.length >= 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
      {items.map((s, i) => {
        const tone = TONES[s.tone ?? "green"];
        const inner = (
          <>
            <span className={`absolute inset-x-0 top-0 h-1.5 ${tone.bar}`} /><span className={`pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-[0.12] blur-xl ${tone.bar}`} />
            <p className="text-sm text-gray-500">{s.label}</p>
            <p className={`font-semibold tracking-tight ${compact ? "mt-1 text-2xl" : "mt-2 text-3xl"}`}>
              {typeof s.value === "number" ? <CountUp value={s.value} suffix={s.suffix} /> : s.value}
            </p>
            {s.hint && <p className="mt-1 text-xs text-gray-400">{s.hint}</p>}
          </>
        );
        const cls = `fade-up relative block overflow-hidden rounded-2xl border border-line bg-white shadow-sm ${compact ? "px-4 py-3" : "p-5"}`;
        const style = { animationDelay: `${i * 70}ms` };
        return s.href ? (
          <Link key={s.label} href={s.href} style={style} className={`${cls} transition duration-200 hover:-translate-y-1.5 hover:shadow-xl`}>{inner}</Link>
        ) : (
          <div key={s.label} style={style} className={cls}>{inner}</div>
        );
      })}
    </section>
  );
}

export type Slice = { label: string; value: number };

const PALETTE = ["#16a34a", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444", "#14b8a6", "#64748b", "#ec4899"];

// Anneau SVG animé + légende.
export function Donut({ title, data, centerLabel }: { title: string; data: Slice[]; centerLabel?: string }) {
  const rows = data.filter((d) => d.value > 0);
  const total = rows.reduce((a, d) => a + d.value, 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  const starts = rows.map((_, i) => rows.slice(0, i).reduce((a, d) => a + (d.value / total) * c, 0));
  return (
    <div className="fade-up h-full rounded-2xl border border-line bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-gray-800">{title}</h2>
      {!total ? (
        <p className="py-6 text-center text-sm text-gray-500">Aucune donnée pour le moment.</p>
      ) : (
        <div className="flex items-center gap-5">
          <div className="relative h-28 w-28 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={title}>
              <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="12" />
              {rows.map((d, i) => {
                const len = (d.value / total) * c;
                return (
                  <circle
                    key={d.label}
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke={PALETTE[i % PALETTE.length]}
                    strokeWidth="12"
                    strokeDasharray={`${len} ${c - len}`}
                    strokeDashoffset={-starts[i]}
                    className="donut-seg"
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold"><CountUp value={total} /></span>
              {centerLabel && <span className="text-[10px] uppercase tracking-wide text-gray-400">{centerLabel}</span>}
            </div>
          </div>
          <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
            {rows.map((d, i) => (
              <li key={d.label} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                <span className="min-w-0 flex-1 truncate text-gray-600">{d.label}</span>
                <span className="font-medium tabular-nums">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Barres horizontales animées.
export function BarList({ title, data, unit = "" }: { title: string; data: Slice[]; unit?: string }) {
  const rows = data.filter((d) => d.value > 0);
  const max = Math.max(1, ...rows.map((d) => d.value));
  return (
    <div className="fade-up rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="mb-4 font-semibold text-gray-800">{title}</h2>
      {!rows.length ? (
        <p className="py-8 text-center text-sm text-gray-500">Aucune donnée pour le moment.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((d, i) => (
            <li key={d.label}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="truncate text-gray-600">{d.label}</span>
                <span className="font-medium tabular-nums">{d.value.toLocaleString("fr-FR")}{unit}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="bar-grow h-full rounded-full bg-solar" style={{ width: `${(d.value / max) * 100}%`, animationDelay: `${i * 100}ms` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// KPI compacts à gauche, graphique à droite : tout tient dans l'écran.
export function Overview({ items, chart }: { items: Stat[]; chart: React.ReactNode }) {
  return (
    <section className="grid gap-3 lg:grid-cols-5">
      <div className="lg:col-span-3"><StatGrid items={items} compact /></div>
      <div className="lg:col-span-2">{chart}</div>
    </section>
  );
}

export function ChartRow({ children }: { children: React.ReactNode }) {
  return <section className="grid gap-4 lg:grid-cols-2">{children}</section>;
}

export function count<T>(rows: T[], key: (r: T) => string | null | undefined, labels?: Record<string, string>): Slice[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = key(r) ?? "—";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([k, value]) => ({ label: labels?.[k] ?? k, value })).sort((a, b) => b.value - a.value);
}
