import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { noteStatus } from "@/lib/format";
import { connection } from "@/lib/her";
import { createClient } from "@/lib/supabase/server";

import { NotesBoard, type NoteItem } from "./notes-board";

export default function NotesPage() {
  return (
    <Suspense fallback={<NotesSkeleton />}>
      <Notes />
    </Suspense>
  );
}

async function Notes() {
  const supabase = await createClient();
  const [{ connected, name }, notes] = await Promise.all([
    connection(),
    supabase
      .from("love_notes")
      .select("id, body, deliver_at, read_at, cancelled_at")
      .order("deliver_at", { ascending: false })
      .limit(100),
  ]);

  const items: NoteItem[] = (notes.data ?? []).map((n) => {
    const { group, text } = noteStatus(n);
    return { id: n.id, body: n.body, group, status: text, read: !!n.read_at };
  });

  return (
    <>
      <PageHeader
        title="Notes"
        description="Only she can read them, in her app"
      />
      {connected ? (
        <NotesBoard
          name={name}
          notes={items}
          loadError={notes.error !== null}
        />
      ) : (
        <p className="text-muted-foreground">
          Connect with her first to send notes.
        </p>
      )}
    </>
  );
}

function NotesSkeleton() {
  return (
    <>
      <div className="mb-8 grid gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[5fr_7fr]">
        <Skeleton className="h-[360px] rounded-xl" />
        <Skeleton className="h-[360px] rounded-xl" />
      </div>
    </>
  );
}
