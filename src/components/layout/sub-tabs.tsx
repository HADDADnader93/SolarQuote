"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SubTabs({ tabs, label }: { tabs: string[][]; label: string }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-1 border-b border-line text-sm" aria-label={label}>
      {tabs.map(([href, text]) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} className={`-mb-px border-b-2 px-4 py-2 transition ${active ? "border-solar font-medium text-solar-dark" : "border-transparent text-gray-500 hover:text-gray-800"}`}>{text}</Link>
        );
      })}
    </nav>
  );
}
