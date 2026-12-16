import { careLabel } from "@owluna/shared";
import { Suspense } from "react";

import { CareList } from "@/components/care-list";
import { EnableAlerts } from "@/components/enable-alerts";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAgo, formatTime } from "@/lib/format";
import { connection } from "@/lib/her";
import { createClient } from "@/lib/supabase/server";

export default function RequestsPage() {
  return (
    <Suspense fallback={<RequestsSkeleton />}>
      <Requests />
    </Suspense>
  );
}

async function Requests() {
  const supabase = await createClient();
  const [{ connected, name }, requests] = await Promise.all([
    connection(),
    supabase
      .from("care_requests")
      .select("id, kind, message, status, created_at, resolved_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const items = (requests.data ?? []).map((r) => ({
    id: r.id,
    label: careLabel(r.kind, r.message),
    status: r.status,
    when: r.resolved_at
      ? `asked ${formatTime(r.created_at)}`
      : formatAgo(r.created_at),
  }));

  return (
    <>
      <PageHeader
        title="Care requests"
        description={`When ${name === "her" ? "she" : name} asks for you, it shows here first`}
      />
      <div className="mb-6">
        <EnableAlerts />
      </div>
      {!connected ? (
        <p className="text-muted-foreground">
          Connect with her first to see her requests.
        </p>
      ) : requests.error ? (
        <p className="text-muted-foreground">
          Couldn’t load requests. Refresh to try again.
        </p>
      ) : items.length ? (
        <div className="max-w-3xl">
          <CareList requests={items} name={name} />
        </div>
      ) : (
        <p className="text-muted-foreground">No requests yet.</p>
      )}
    </>
  );
}

function RequestsSkeleton() {
  return (
    <>
      <div className="mb-8 grid gap-2">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid max-w-3xl gap-3">
        <Skeleton className="h-[84px] rounded-xl" />
        <Skeleton className="h-[84px] rounded-xl" />
      </div>
    </>
  );
}
