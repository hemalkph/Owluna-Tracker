"use client";

import { ChartLine, HeartHandshake, House, Mail } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Overview", icon: House },
  { href: "/history", label: "History", icon: ChartLine },
  { href: "/notes", label: "Notes", icon: Mail },
  { href: "/requests", label: "Requests", icon: HeartHandshake },
] as const;

const slide = { type: "spring", stiffness: 520, damping: 42 } as const;

/** Desktop sidebar list. The selection slides between rows instead of jumping. */
export function SideNav({ openRequests }: { openRequests: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="grid gap-1">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-[15px] transition-colors duration-150",
              active
                ? "text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId="side-nav"
                transition={slide}
                className="bg-card shadow-card absolute inset-0 rounded-lg border"
              />
            )}
            <Icon className="relative size-[18px]" strokeWidth={1.5} />
            <span className="relative">{label}</span>
            {href === "/requests" && openRequests > 0 && (
              <span className="text-primary relative ml-auto text-[13px] font-semibold tabular-nums">
                {openRequests}
                <span className="sr-only"> open</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: a frosted pill floating above the page, like the tab bar in her app. */
export function PhoneNav({ openRequests }: { openRequests: number }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="glass fixed inset-x-4 bottom-4 z-40 mx-auto grid max-w-md grid-cols-4 rounded-[28px] p-1.5 lg:hidden"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative grid h-14 place-items-center content-center gap-0.5 rounded-[22px] text-xs transition-colors duration-150",
              active ? "text-primary font-semibold" : "text-muted-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId="phone-nav"
                transition={slide}
                className="bg-card absolute inset-0 rounded-[22px] shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
              />
            )}
            <span className="relative">
              <Icon className="size-5" strokeWidth={1.75} />
              {href === "/requests" && openRequests > 0 && (
                <span className="bg-primary ring-card absolute -top-0.5 -right-1 size-2 rounded-full ring-2">
                  <span className="sr-only">{openRequests} open</span>
                </span>
              )}
            </span>
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
