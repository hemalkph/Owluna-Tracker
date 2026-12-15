"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const LINKS = [
  ["/", "Overview"],
  ["/history", "History"],
  ["/notes", "Notes"],
  ["/requests", "Requests"],
] as const;

export function NavLinks() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="flex flex-1 gap-4 overflow-x-auto text-sm"
    >
      {LINKS.map(([href, label]) => {
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "py-2 whitespace-nowrap",
              active
                ? "text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
