"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Bell, Search } from "lucide-react";
import { getNotices, globalSearch, type Notice, type SearchHit } from "@/server/actions/header";

function useOutside(onOut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  });
  return ref;
}

export function GlobalSearch() {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useOutside(() => setOpen(false));

  useEffect(() => {
    const t = setTimeout(() => {
      start(async () => setHits(await globalSearch(q)));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div ref={ref} className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Rechercher client, projet, devis…"
        aria-label="Recherche globale"
        className="w-full rounded-lg border border-line bg-gray-50 py-2 pl-9 pr-3 text-sm"
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute z-40 mt-1 w-full min-w-72 rounded-lg border border-line bg-white p-1 shadow-lg">
          {hits.length === 0 ? (
            <p className="p-3 text-sm text-slate-500">{pending ? "Recherche…" : "Aucun résultat."}</p>
          ) : (
            hits.map((h) => (
              <Link key={h.href} href={h.href} onClick={() => setOpen(false)} className="flex items-center justify-between gap-2 rounded px-3 py-2 text-sm hover:bg-gray-100">
                <span className="truncate">
                  {h.label}
                  {h.sub && <span className="text-slate-500"> · {h.sub}</span>}
                </span>
                <span className="shrink-0 text-xs text-slate-500">{h.kind}</span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const TONE = { warn: "bg-amber-500", info: "bg-blue-500", ok: "bg-green-600", bad: "bg-red-500" } as const;

export function Notifications() {
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useOutside(() => setOpen(false));

  useEffect(() => {
    let alive = true;
    getNotices().then((n) => alive && setNotices(n));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className="relative rounded-lg p-2 text-slate-600 hover:bg-gray-100" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {!!notices?.length && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-80 rounded-lg border border-line bg-white p-1 shadow-lg">
          {!notices?.length ? (
            <p className="p-3 text-sm text-slate-500">{notices ? "Aucune notification." : "Chargement…"}</p>
          ) : (
            notices.map((n) => (
              <Link key={n.id} href={n.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded px-3 py-2 text-sm hover:bg-gray-100">
                <span className={`h-2 w-2 shrink-0 rounded-full ${TONE[n.tone]}`} />
                {n.text}
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
