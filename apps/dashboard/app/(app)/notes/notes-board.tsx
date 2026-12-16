"use client";

import { CalendarDays } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  startTransition,
  useActionState,
  useEffect,
  useOptimistic,
  useState,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import {
  cancelNote,
  createNote,
  type FormState,
} from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type NoteItem = {
  id: string;
  body: string;
  group: "scheduled" | "sent" | "cancelled";
  status: string;
  read: boolean;
};

type Change =
  | { type: "add"; note: NoteItem }
  | { type: "cancel"; id: string };

const NOTE_MAX = 5000;
const GROUPS = [
  ["scheduled", "Scheduled"],
  ["sent", "Sent"],
  ["cancelled", "Cancelled"],
] as const;
const initial: FormState = { error: null };

/** Composer on the left, her notes on the right. New and cancelled notes show at once. */
export function NotesBoard({
  name,
  notes,
  loadError,
}: {
  name: string;
  notes: NoteItem[];
  loadError: boolean;
}) {
  const [state, action, pending] = useActionState(createNote, initial);
  const [list, change] = useOptimistic(notes, (current, c: Change) =>
    c.type === "add"
      ? [c.note, ...current]
      : current.map((n) =>
          n.id === c.id ? { ...n, group: "cancelled" as const, status: "Cancelled" } : n,
        ),
  );

  useEffect(() => {
    if (state.saved) toast.success("Note saved");
  }, [state.saved]);

  const send = (form: FormData) =>
    startTransition(() => {
      const body = String(form.get("body") ?? "").trim();
      const later = form.get("when") === "later";
      if (body)
        change({
          type: "add",
          note: {
            id: "pending",
            body,
            group: later ? "scheduled" : "sent",
            status: later ? "Scheduling…" : "Sending…",
            read: false,
          },
        });
      action(form);
    });

  const cancel = (id: string) =>
    startTransition(async () => {
      change({ type: "cancel", id });
      const { error } = await cancelNote(id);
      if (error) toast.error(error);
      else toast("Note cancelled. She won’t receive it.");
    });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr]">
      <Card className="lg:sticky lg:top-10">
        <CardContent>
          {/* A fresh form after each saved note; otherwise everything stays as typed. */}
          <Composer
            key={state.saved ?? 0}
            name={name}
            state={state}
            pending={pending}
            onSend={send}
          />
        </CardContent>
      </Card>

      <div className="grid gap-8">
        {loadError ? (
          <p className="text-muted-foreground">
            Couldn’t load notes. Refresh to try again.
          </p>
        ) : list.length === 0 ? (
          <p className="text-muted-foreground">
            No notes yet. The first one will show here.
          </p>
        ) : (
          GROUPS.map(([group, title]) => {
            const items = list.filter((n) => n.group === group);
            if (!items.length) return null;
            return (
              <section key={group} className="grid gap-3">
                <h2 className="text-muted-foreground text-[13px] font-medium">
                  {title}{" "}
                  <span className="ml-0.5 tabular-nums">{items.length}</span>
                </h2>
                <ul className="grid gap-3">
                  <AnimatePresence initial={false}>
                    {items.map((n) => (
                      <NoteRow key={n.id} note={n} onCancel={cancel} />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}

function Composer({
  name,
  state,
  pending,
  onSend,
}: {
  name: string;
  state: FormState;
  pending: boolean;
  onSend: (form: FormData) => void;
}) {
  const [body, setBody] = useState(state.value ?? "");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [day, setDay] = useState<Date | undefined>();
  const [time, setTime] = useState("20:00");

  // Submit without React's automatic form reset, which would clear the note mid-edit.
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSend(new FormData(e.currentTarget));
  };

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="body">Write to {name}</Label>
        <Textarea
          id="body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={NOTE_MAX}
          rows={6}
          required
          placeholder="Something to make her day"
          className="min-h-36 resize-none text-[15px]"
        />
        <p className="text-muted-foreground text-right text-xs tabular-nums">
          {body.length.toLocaleString("en-GB")} / 5,000
        </p>
      </div>

      <div className="grid gap-3">
        <input type="hidden" name="when" value={when} />
        <SegmentedControl
          label="When to send"
          value={when}
          onChange={setWhen}
          className="w-fit"
          options={[
            { value: "now", label: "Send now" },
            { value: "later", label: "Schedule" },
          ]}
        />
        {when === "later" && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-2">
              <Label>Day</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "w-44 justify-start font-normal",
                      !day && "text-muted-foreground",
                    )}
                  >
                    <CalendarDays className="size-4" strokeWidth={1.5} />
                    {day
                      ? day.toLocaleDateString("en-GB", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })
                      : "Pick a day"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={day}
                    onSelect={setDay}
                    disabled={{ before: new Date() }}
                    autoFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="time">Time</Label>
              <Input
                id="time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-32"
              />
            </div>
            <input
              type="hidden"
              name="deliver_at"
              value={day ? `${dateKey(day)}T${time}` : ""}
            />
            <p className="text-muted-foreground w-full text-xs">
              Sri Lanka time
            </p>
          </div>
        )}
      </div>

      {state.error && (
        <Alert variant="destructive" aria-live="polite">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" size="lg" disabled={pending} className="w-fit">
        {pending ? "Saving…" : when === "now" ? "Send note" : "Schedule note"}
      </Button>
    </form>
  );
}

function NoteRow({
  note,
  onCancel,
}: {
  note: NoteItem;
  onCancel: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const long = note.body.length > 240;
  const cancelled = note.group === "cancelled";
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      className="bg-card shadow-card grid gap-3 rounded-xl border p-5"
    >
      <p
        className={cn(
          "whitespace-pre-line",
          long && !open && "line-clamp-3",
          cancelled && "text-muted-foreground line-through",
        )}
      >
        {note.body}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground flex items-center gap-2 text-[13px]">
          {note.read && <span className="bg-success size-1.5 rounded-full" />}
          {note.status}
          {long && (
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="text-link ml-2 font-medium hover:underline"
            >
              {open ? "Show less" : "Show all"}
            </button>
          )}
        </p>
        {note.group === "scheduled" && note.id !== "pending" && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="text-muted-foreground">
                Cancel
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel this note?</AlertDialogTitle>
                <AlertDialogDescription>
                  She won’t receive it. This can’t be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction onClick={() => onCancel(note.id)}>
                  Cancel note
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </motion.li>
  );
}

/** The picked day as YYYY-MM-DD, in the calendar's own (local) terms. */
function dateKey(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
