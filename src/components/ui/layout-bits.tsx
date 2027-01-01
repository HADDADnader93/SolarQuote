import { Suspense } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="fade-up flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
      <div>
        <h1 className="bg-gradient-to-r from-solar-dark to-solar bg-clip-text text-2xl font-semibold tracking-tight text-transparent">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

export function Card({ title, children, raised }: { title?: string; children: React.ReactNode; raised?: boolean }) {
  return (
    <section className={`fade-up rounded-2xl border border-line bg-white shadow-sm ${raised ? "relative z-20" : ""}`}>
      {title && <h2 className="flex items-center gap-2 border-b border-line px-5 py-3.5 font-semibold text-gray-800"><span className="h-4 w-1 rounded-full bg-solar" />{title}</h2>}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line py-10 text-center text-sm text-gray-500">{children}</p>;
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="fade-up">
      <p className="mb-1.5 flex items-center justify-end gap-1 text-xs text-gray-400 md:hidden" aria-hidden>Faire glisser pour voir la suite →</p>
      <div className="scroll-shadow overflow-x-auto rounded-2xl border border-line bg-white shadow-sm">
      <table className="w-full min-w-[40rem] whitespace-nowrap text-left text-sm">
        <thead className="bg-gray-50/80 text-xs uppercase tracking-wide text-gray-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-line [&>tr]:transition-colors [&>tr:hover]:bg-solar-soft/60">{children}</tbody>
      </table>
      </div>
    </div>
  );
}

export function Loading({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p className="text-sm text-gray-500">Chargement…</p>}>{children}</Suspense>;
}

export function Dl({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">{k}</dt>
          <dd className="text-sm font-medium text-gray-800">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
