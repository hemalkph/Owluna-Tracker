"use client";

import { REGEXP_ONLY_DIGITS_AND_CHARS } from "input-otp";
import { useActionState, useState } from "react";

import { connect, type FormState } from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";

const initial: FormState = { error: null };
const GROUPS = [0, 4, 8];

export function ConnectForm() {
  const [state, action, pending] = useActionState(connect, initial);
  const [code, setCode] = useState(state.value ?? "");
  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="code">Invite code</Label>
        <InputOTP
          id="code"
          name="code"
          maxLength={12}
          value={code}
          onChange={(v) => setCode(v.toUpperCase())}
          pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
          inputMode="text"
          autoComplete="off"
          containerClassName="flex-wrap gap-y-2"
          aria-invalid={state.error ? true : undefined}
        >
          {GROUPS.map((start, g) => (
            <div key={start} className="flex items-center">
              {g > 0 && <InputOTPSeparator className="text-muted-foreground mx-1" />}
              <InputOTPGroup>
                {[0, 1, 2, 3].map((i) => (
                  <InputOTPSlot key={i} index={start + i} />
                ))}
              </InputOTPGroup>
            </div>
          ))}
        </InputOTP>
        <p className="text-muted-foreground text-[13px]">
          12 letters and numbers. Paste it or type it.
        </p>
      </div>
      {state.error && (
        <Alert variant="destructive" aria-live="polite">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={pending || code.length < 12}
        className="w-fit"
      >
        {pending ? "Connecting…" : "Connect"}
      </Button>
    </form>
  );
}
