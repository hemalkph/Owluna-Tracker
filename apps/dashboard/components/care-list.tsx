"use client";

import { HeartHandshake } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { setCareStatus } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CareItem = {
  id: string;
  label: string;
  status: string;
  /** Preformatted on the server, so the client never disagrees about the time. */
  when: string;
};

type Change = { id: string; status: "acknowledged" | "resolved" };

const ORDER: Record<string, number> = { open: 0, acknowledged: 1, resolved: 2 };
const STATUS: Record<string, string> = {
  open: "New",
  acknowledged: "On my way",
  resolved: "Resolved",
};

/**
 * Her care requests. Buttons change the row at once and the server catches up behind them;
 * if the server refuses, the row springs back and a toast says why.
 */
export function CareList({
  requests,
  name,
  urgentOnly = false,
}: {
  requests: CareItem[];
  name: string;
  urgentOnly?: boolean;
}) {
  const [items, apply] = useOptimistic(requests, (list, c: Change) =>
    list.map((r) => (r.id === c.id ? { ...r, status: c.status } : r)),
  );
  const [, start] = useTransition();

  const act = (change: Change) =>
    start(async () => {
      apply(change);
      const { error } = await setCareStatus(change.id, change.status);
      if (error) toast.error(error);
      else
        toast.success(
          change.status === "acknowledged"
            ? `${name === "her" ? "She" : name} will see you’re on your way`
            : "Marked resolved",
        );
    });

  const shown = [...items]
    .filter((r) => !urgentOnly || r.status !== "resolved")
    .sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  return (
    <ul className="grid gap-3">
      <AnimatePresence initial={false}>
        {shown.map((r) => {
          const open = r.status === "open";
          const done = r.status === "resolved";
          return (
            <motion.li
              key={r.id}
              layout
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.24 }}
              className={cn(
                "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border p-4 sm:p-5",
                open
                  ? "border-primary/25 bg-[color-mix(in_oklch,var(--primary)_9%,var(--card))]"
                  : "bg-card shadow-card",
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full",
                  open
                    ? "bg-card text-primary"
                    : "bg-muted text-muted-foreground",
                )}
              >
                <HeartHandshake className="size-[18px]" strokeWidth={1.5} />
              </span>
              <div className="grid min-w-48 flex-1 gap-0.5">
                <p
                  className={cn(
                    "font-medium",
                    done && "text-muted-foreground font-normal",
                  )}
                >
                  {r.label}
                </p>
                <p className="text-muted-foreground text-[13px]">
                  {STATUS[r.status]} · {r.when}
                </p>
              </div>
              {!done && (
                <div className="flex gap-2 max-sm:w-full max-sm:pl-14">
                  {open && (
                    <Button
                      onClick={() => act({ id: r.id, status: "acknowledged" })}
                    >
                      On my way
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => act({ id: r.id, status: "resolved" })}
                  >
                    Resolved
                  </Button>
                </div>
              )}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
