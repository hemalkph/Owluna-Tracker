"use client";

import { useState, useTransition } from "react";

import { cancelNote } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function CancelButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid justify-items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            if (!window.confirm("Cancel this note? She won’t receive it."))
              return;
            setError((await cancelNote(id)).error);
          })
        }
      >
        {pending ? "Cancelling…" : "Cancel"}
      </Button>
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
