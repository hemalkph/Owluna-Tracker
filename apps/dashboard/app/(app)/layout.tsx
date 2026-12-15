import { APP_NAME } from "@owluna/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { signOut } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-4xl items-center gap-6 px-6 py-4">
          <Link href="/" className="font-display text-xl font-semibold">
            {APP_NAME}
          </Link>
          {/* History, Notes and Requests join in Task 9. */}
          <nav aria-label="Main" className="flex flex-1 gap-4 text-sm">
            <Link
              href="/"
              className="text-muted-foreground hover:text-foreground"
            >
              Overview
            </Link>
          </nav>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8">
        {/* The session is read per request, so everything that needs it streams in here. */}
        <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
          <PartnerOnly>{children}</PartnerOnly>
        </Suspense>
      </main>
    </div>
  );
}

async function PartnerOnly({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (profile?.role !== "partner") {
    return (
      <Card className="mx-auto w-full max-w-sm">
        <CardHeader>
          <CardTitle className="font-display text-2xl">Wrong place</CardTitle>
          <CardDescription>
            {profile
              ? "This account is for the Owluna app."
              : "This account isn’t set up for Owluna yet."}
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <form action={signOut}>
            <Button type="submit">Sign out</Button>
          </form>
        </CardFooter>
      </Card>
    );
  }
  return children;
}
