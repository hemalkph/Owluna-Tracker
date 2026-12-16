import { APP_NAME } from "@owluna/shared";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SIGN_IN_ERRORS, type SignInError } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

import { GoogleButton } from "./google-button";
import { LoginForm } from "./login-form";

type Search = Promise<{ error?: string | string[] }>;

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="font-display text-3xl">{APP_NAME}</CardTitle>
          <CardDescription>Loved in every phase.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense>
            <LeaveIfSignedIn />
          </Suspense>
          <Suspense>
            <ReturnedError searchParams={searchParams} />
          </Suspense>
          <div className="grid gap-4">
            <GoogleButton />
            <p className="text-center text-sm text-muted-foreground">or</p>
            <LoginForm />
          </div>
        </CardContent>
      </Card>
    </main>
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
    <Alert variant="destructive" className="mb-4">
      <AlertDescription>{SIGN_IN_ERRORS[error as SignInError]}</AlertDescription>
    </Alert>
  );
}
