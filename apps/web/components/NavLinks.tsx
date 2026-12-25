"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/studio", label: "Studio", match: "/studio" },
  { href: "/plan", label: "One-page plan", match: "/plan" },
  { href: "/modules/requirements", label: "Modules", match: "/modules" },
];

/** Main navigation; the current section is marked for screen readers and shown visually. */
export function NavLinks() {
  const path = usePathname() ?? "/";
  return (
    <div className="nav-links">
      {LINKS.map((l) => {
        const current = path.startsWith(l.match);
        return (
          <Link key={l.href} href={l.href} aria-current={current ? "page" : undefined}>
            {l.label}
          </Link>
        );
      })}
      <a href="https://github.com/enriquedcs/genqa-studio" target="_blank" rel="noreferrer">
        GitHub<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
