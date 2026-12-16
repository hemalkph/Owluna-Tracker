import { APP_NAME } from "@owluna/shared";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { MoonPhase } from "@/components/moon-phase";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SIGN_IN_ERRORS, type SignInError } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

import { GoogleButton } from "./google-button";
import { LoginForm } from "./login-form";

type Search = Promise<{ error?: string | string[] }>;

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <div className="flex items-center justify-center px-6 py-16">
        <div className="grid w-full max-w-sm gap-8">
          <Suspense>
            <LeaveIfSignedIn />
          </Suspense>
          <div className="grid gap-3">
            <p className="text-lg font-semibold tracking-tight">{APP_NAME}</p>
            <h1 className="text-[36px] leading-[1.1] font-medium tracking-tight">
              Loved in every phase
            </h1>
            <p className="text-muted-foreground text-[15px]">
              Your side of Owluna. See what she shares, write her notes and
              answer when she asks for you.
            </p>
          </div>
          <Suspense>
            <ReturnedError searchParams={searchParams} />
          </Suspense>
          <div className="grid gap-4">
            <GoogleButton />
            <details className="group">
              <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-center text-sm transition-colors">
                Use email instead
              </summary>
              <div className="pt-4">
                <LoginForm />
              </div>
            </details>
          </div>
        </div>
      </div>
      <Phases />
    </main>
  );
}

/** The tagline drawn: one moon for each phase of her cycle. Desktop only. */
function Phases() {
  const length = 28;
  return (
    <div className="bg-card hidden items-center justify-center border-l lg:flex">
      <div className="text-primary grid grid-cols-4 gap-10" aria-hidden="true">
        {[1, 4, 8, 11, 15, 18, 22, 25].map((day) => (
          <MoonPhase key={day} day={day} length={length} size={56} />
        ))}
      </div>
    </div>
  );
}

async function LeaveIfSignedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/");
  return null;
}

// Why the Google round trip ended back here, set by /auth/callback.
async function ReturnedError({ searchParams }: { searchParams: Search }) {
  const { error } = await searchParams;
  if (typeof error !== "string" || !(error in SIGN_IN_ERRORS)) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>
        {SIGN_IN_ERRORS[error as SignInError]}
      </AlertDescription>
    </Alert>
  );
}
