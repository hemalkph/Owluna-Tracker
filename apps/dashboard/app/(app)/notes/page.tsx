import { Suspense } from "react";

import { Loading } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import { getConnection } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

import { CancelButton } from "./cancel-button";
import { NoteForm } from "./note-form";

export default function NotesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Notes />
    </Suspense>
  );
}

async function Notes() {
  const supabase = await createClient();
  const [{ connected, name }, notes] = await Promise.all([
    getConnection(supabase),
    loadNotes(supabase),
  ]);
  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl font-semibold">Notes</h1>
      <Card>
        <CardHeader>
          <CardTitle>Write a note</CardTitle>
        </CardHeader>
        <CardContent>
          {connected ? (
            <NoteForm name={name} />
          ) : (
            <p className="text-muted-foreground">
              Connect with her first to send notes.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sent and scheduled</CardTitle>
        </CardHeader>
        <CardContent>
          {notes.error ? (
            <p className="text-muted-foreground">
              Couldn’t load notes. Refresh to try again.
            </p>
          ) : notes.data.length ? (
            <ul className="divide-y">
              {notes.data.map((n) => {
                const scheduled = n.scheduled;
                const status = n.cancelled_at
                  ? "Cancelled"
                  : scheduled
                    ? `Scheduled for ${formatTime(n.deliver_at)}`
                    : n.read_at
                      ? `Read ${formatTime(n.read_at)}`
                      : `Delivered ${formatTime(n.deliver_at)}`;
                return (
                  <li
                    key={n.id}
                    className="flex items-start justify-between gap-4 py-4"
                  >
                    <div className="grid gap-2">
                      <p
                        className={
                          n.cancelled_at
                            ? "text-muted-foreground line-through"
                            : undefined
                        }
                      >
                        {n.body}
                      </p>
                      <Badge
                        variant={n.read_at ? "default" : "secondary"}
                        className="w-fit"
                      >
                        {status}
                      </Badge>
                    </div>
                    {scheduled && connected && <CancelButton id={n.id} />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground">No notes yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** His notes, newest first, each marked whether it is still waiting to be delivered. */
async function loadNotes(supabase: Client) {
  const { data, error } = await supabase
    .from("love_notes")
    .select("id, body, deliver_at, read_at, cancelled_at")
    .order("deliver_at", { ascending: false })
    .limit(100);
  const now = Date.now();
  return {
    error,
    data: (data ?? []).map((n) => ({
      ...n,
      scheduled: !n.cancelled_at && new Date(n.deliver_at).getTime() > now,
    })),
  };
}
