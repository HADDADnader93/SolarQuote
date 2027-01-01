import { Suspense } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="fade-up flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[1.7rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

export function Card({ title, children, raised }: { title?: string; children: React.ReactNode; raised?: boolean }) {
  return (
    <section className={`fade-up rounded-xl border border-line bg-white shadow-xs ${raised ? "relative z-20" : ""}`}>
      {title && <h2 className="border-b border-line px-5 py-3.5 text-[0.95rem] font-semibold text-slate-900">{title}</h2>}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-300 bg-white/60 py-12 text-center text-sm text-slate-500">{children}</p>;
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="fade-up">
      <p className="mb-1.5 flex items-center justify-end gap-1 text-xs text-slate-400 md:hidden" aria-hidden>Faire glisser pour voir la suite →</p>
      <div className="scroll-shadow overflow-x-auto rounded-xl border border-line bg-white shadow-xs">
      <table className="w-full min-w-[40rem] whitespace-nowrap text-left text-sm">
        <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-line [&>tr]:transition-colors [&>tr:hover]:bg-slate-50 [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
      </div>
    </div>
  );
}

export function Loading({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>{children}</Suspense>;
}

export function Dl({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-medium text-slate-500">{k}</dt>
          <dd className="mt-0.5 text-sm text-slate-900">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
