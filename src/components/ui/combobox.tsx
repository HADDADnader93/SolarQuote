"use client";

import { useId, useMemo, useState } from "react";

type Opt = { value: string; label: string };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Champ de recherche avec liste filtrée ; la valeur retenue est envoyée via un input caché.
export function Combobox({ label, name, options, value, onChange, error, placeholder = "Rechercher…", required }: {
  label: string; name: string; options: Opt[]; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; required?: boolean;
}) {
  const id = useId();
  const selected = options.find((o) => o.value === value);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    const q = norm(query.trim());
    return (q ? options.filter((o) => norm(o.label).includes(q)) : options).slice(0, 8);
  }, [options, query]);

  const pick = (o: Opt) => {
    onChange(o.value);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="relative z-30 text-sm font-medium text-slate-700">
      <label htmlFor={id}>{label}</label>
      <input type="hidden" name={name} value={value} required={required} />
      <div className="relative">
        <input
          id={id}
          type="text"
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-invalid={!!error}
          value={open ? query : selected?.label ?? query}
          placeholder={placeholder}
          onFocus={() => { setOpen(true); setQuery(""); }}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); if (value) onChange(""); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && open && matches[active]) { e.preventDefault(); pick(matches[active]); }
            else if (e.key === "Escape") setOpen(false);
          }}
          className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal shadow-sm transition placeholder:text-slate-400 focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25"
        />
        {open && (
          <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-line bg-white p-1 shadow-lg">
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-sm font-normal text-slate-500">Aucun résultat</li>
            ) : matches.map((o, i) => (
              <li key={o.value} role="option" aria-selected={o.value === value}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setActive(i)}
                  className={`block w-full rounded-md px-3 py-2 text-left text-sm font-normal ${i === active ? "bg-solar-soft text-solar-dark" : ""} ${o.value === value ? "font-medium" : ""}`}>
                  {o.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{error}</span>}
    </div>
  );
}
