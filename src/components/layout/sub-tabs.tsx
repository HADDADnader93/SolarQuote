"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SubTabs({ tabs, label }: { tabs: string[][]; label: string }) {
  const pathname = usePathname();
  return (
    <nav className="scroll-shadow no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 text-sm sm:mx-0 sm:px-0" aria-label={label}>
      {tabs.map(([href, text]) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 transition ${active ? "border-solar font-medium text-solar-dark" : "border-transparent text-gray-500 hover:text-gray-800"}`}>{text}</Link>
        );
      })}
    </nav>
  );
}
