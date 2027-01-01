"use client";

import { useState } from "react";

export type TabItem = { id: string; label: string; count?: number; content: React.ReactNode };

// Onglets côté client : évite les longues pages à faire défiler.
export function Tabs({ items }: { items: TabItem[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const current = items.find((t) => t.id === active) ?? items[0];
  return (
    <section className="fade-up rounded-2xl border border-line bg-white shadow-sm">
      <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-3 pt-2">
        {items.map((t) => {
          const on = t.id === current?.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(t.id)}
              className={`-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition ${on ? "border-solar font-semibold text-solar-dark" : "border-transparent text-gray-500 hover:text-gray-800"}`}
            >
              {t.label}
              {t.count !== undefined && <span className={`rounded-full px-2 py-0.5 text-xs ${on ? "bg-solar-soft text-solar-dark" : "bg-gray-100 text-gray-600"}`}>{t.count}</span>}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="p-4">{current?.content}</div>
    </section>
  );
}
