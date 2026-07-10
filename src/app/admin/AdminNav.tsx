"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Directors" },
  { href: "/admin/productions", label: "Productions" },
];

export default function AdminNav() {
  const path = usePathname();
  return (
    <div className="flex rounded-sm border border-line overflow-hidden shrink-0">
      {LINKS.map((l) => {
        const active =
          l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`px-3 sm:px-5 py-2 text-[0.6rem] sm:text-[0.65rem] uppercase tracking-[0.18em] transition-colors ${
              active ? "bg-gold text-ink font-bold" : "text-muted hover:text-ivory"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}
