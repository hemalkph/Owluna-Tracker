import { careLabel } from "@owluna/shared";
import { Suspense } from "react";

import { EnableAlerts } from "@/components/enable-alerts";
import { Loading } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import { getConnection } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

import { StatusButtons } from "./status-buttons";

const ORDER: Record<string, number> = { open: 0, acknowledged: 1, resolved: 2 };
const LABEL: Record<string, string> = {
  open: "New",
  acknowledged: "On my way",
  resolved: "Resolved",
};

export default function RequestsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Requests />
    </Suspense>
  );
}

async function Requests() {
  const supabase = await createClient();
  const [{ connected }, requests] = await Promise.all([
    getConnection(supabase),
    supabase
      .from("care_requests")
      .select("id, kind, message, status, created_at, resolved_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  // Open first, then on my way, then resolved; newest first within each.
  const list = [...(requests.data ?? [])].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status],
  );

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl font-semibold">Care requests</h1>
      <EnableAlerts />
      <Card>
        <CardHeader>
          <CardTitle>From her</CardTitle>
        </CardHeader>
        <CardContent>
          {!connected ? (
            <p className="text-muted-foreground">
              Connect with her first to see her requests.
            </p>
          ) : requests.error ? (
            <p className="text-muted-foreground">
              Couldn’t load requests. Refresh to try again.
            </p>
          ) : list.length ? (
            <ul className="divide-y">
              {list.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div className="grid gap-1">
                    <p
                      className={
                        r.status === "resolved"
                          ? "text-muted-foreground"
                          : "font-semibold"
                      }
                    >
                      {careLabel(r.kind, r.message)}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {formatTime(r.created_at)}
                      {r.resolved_at &&
                        ` · resolved ${formatTime(r.resolved_at)}`}
                    </p>
                  </div>
                  {r.status === "resolved" ? (
                    <Badge variant="secondary">{LABEL.resolved}</Badge>
                  ) : (
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={r.status === "open" ? "default" : "secondary"}
                      >
                        {LABEL[r.status]}
                      </Badge>
                      <StatusButtons id={r.id} status={r.status} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No requests yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
