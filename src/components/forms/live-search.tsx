"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const field = "rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm transition focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25";

// Recherche dynamique : l'URL (donc la liste) se met à jour pendant la frappe.
export function LiveSearch({ placeholder, label, filter }: { placeholder: string; label: string; filter?: { name: string; label: string; options: string[] } }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [text, setText] = useState(sp.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (key: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value.trim()) next.set(key, value.trim());
    else next.delete(key);
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const onChange = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply("q", v), 250);
  };

  return (
    <div className="flex flex-wrap items-center gap-2" role="search">
      <div className="relative w-full max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label}
          className={`${field} w-full pl-9 pr-8`}
        />
        {text && (
          <button type="button" aria-label="Effacer la recherche" onClick={() => { setText(""); apply("q", ""); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700">
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>
      {filter && (
        <select value={sp.get(filter.name) ?? ""} onChange={(e) => apply(filter.name, e.target.value)} aria-label={filter.label} className={field}>
          <option value="">{filter.label}</option>
          {filter.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      )}
      <span className={`h-4 w-4 animate-spin rounded-full border-2 border-solar border-t-transparent ${pending ? "" : "invisible"}`} aria-hidden />
    </div>
  );
}
