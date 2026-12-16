"use client";

import { useState, useTransition } from "react";

import { setCareStatus } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function StatusButtons({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (next: "acknowledged" | "resolved") =>
    start(async () => setError((await setCareStatus(id, next)).error));

  return (
    <div className="grid justify-items-end gap-1">
      <div className="flex gap-2">
        {status === "open" && (
          <Button
            size="sm"
            disabled={pending}
            onClick={() => set("acknowledged")}
          >
            On my way
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => set("resolved")}
        >
          Resolved
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
