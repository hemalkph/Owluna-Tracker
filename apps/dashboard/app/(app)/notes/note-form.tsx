"use client";

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
} from "react";

import { createNote, type FormState } from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initial: FormState = { error: null };

export function NoteForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(createNote, initial);
  // A fresh form after each saved note; otherwise everything stays as typed.
  return (
    <Fields
      key={state.saved ?? 0}
      name={name}
      state={state}
      action={action}
      pending={pending}
    />
  );
}

function Fields({
  name,
  state,
  action,
  pending,
}: {
  name: string;
  state: FormState;
  action: (form: FormData) => void;
  pending: boolean;
}) {
  const [when, setWhen] = useState<"now" | "later">("now");

  // Submit without React's automatic form reset, which would clear the note and flip
  // the radio back to "Send now" while this component still thinks "Schedule".
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(() => action(form));
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="body">Note</Label>
        <Textarea
          id="body"
          name="body"
          maxLength={5000}
          rows={4}
          required
          placeholder={`Something for ${name}…`}
        />
        <p className="text-muted-foreground text-xs">
          Up to 5,000 characters. Only she can read it.
        </p>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">When</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="when"
            value="now"
            checked={when === "now"}
            onChange={() => setWhen("now")}
          />
          Send now
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="when"
            value="later"
            checked={when === "later"}
            onChange={() => setWhen("later")}
          />
          Schedule
        </label>
        {when === "later" && (
          <div className="grid gap-2 pl-6">
            <Label htmlFor="deliver_at">Date and time (Sri Lanka time)</Label>
            <Input
              id="deliver_at"
              name="deliver_at"
              type="datetime-local"
              required
              className="w-fit"
            />
          </div>
        )}
      </fieldset>

      {state.error && (
        <Alert variant="destructive" aria-live="polite">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Saving…" : when === "now" ? "Send note" : "Schedule note"}
      </Button>
    </form>
  );
}
