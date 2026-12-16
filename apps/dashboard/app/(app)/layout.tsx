import { APP_NAME } from "@owluna/shared";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { signOut } from "@/app/actions";
import { MoonPhase } from "@/components/moon-phase";
import { PhoneNav, SideNav } from "@/components/nav-links";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { connection, openRequestCount, sharedCycle } from "@/lib/her";
import { createClient } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1">
      <aside className="sticky top-0 hidden h-dvh w-62 shrink-0 flex-col gap-8 border-r px-4 py-6 lg:flex">
        <Link
          href="/"
          className="px-3 text-lg font-semibold tracking-tight"
        >
          {APP_NAME}
        </Link>
        <Suspense fallback={<SideNavFallback />}>
          <Her />
          <NavWithCount />
        </Suspense>
        <form action={signOut} className="mt-auto">
          <Button
            type="submit"
            variant="ghost"
            className="text-muted-foreground w-full justify-start gap-2.5 px-3 text-[15px] font-normal"
          >
            <LogOut className="size-[18px]" strokeWidth={1.5} />
            Sign out
          </Button>
        </form>
      </aside>

      <main className="min-w-0 flex-1 px-5 pt-6 pb-32 sm:px-8 lg:py-10">
        <div className="mx-auto w-full max-w-[1200px]">
          <PhoneHeader />
          {/* The session is read per request, so everything that needs it streams in here. */}
          <Suspense>
            <PartnerOnly>{children}</PartnerOnly>
          </Suspense>
        </div>
      </main>

      <RefreshOnFocus />
      <Suspense fallback={<PhoneNav openRequests={0} />}>
        <PhoneNavWithCount />
      </Suspense>
    </div>
  );
}

/** Her name, and her cycle day as the moon when she shares it. */
async function Her() {
  const [{ connected, name }, cycle] = await Promise.all([
    connection(),
    sharedCycle(),
  ]);
  if (!connected)
    return (
      <Link
        href="/connect"
        className="text-muted-foreground hover:text-foreground px-3 text-sm"
      >
        Not connected yet
      </Link>
    );
  return (
    <div className="flex items-center gap-3 px-3">
      {cycle?.day ? (
        <MoonPhase
          day={cycle.day}
          length={cycle.length}
          size={28}
          className="text-primary shrink-0"
        />
      ) : (
        <span className="bg-muted size-7 shrink-0 rounded-full" />
      )}
      <div className="grid leading-tight">
        <span className="font-medium">{name === "her" ? "Her" : name}</span>
        <span className="text-muted-foreground text-[13px] tabular-nums">
          {cycle?.day
            ? `Day ${cycle.day} of about ${cycle.length}`
            : "Cycle not shared"}
        </span>
      </div>
    </div>
  );
}

async function NavWithCount() {
  return <SideNav openRequests={await openRequestCount()} />;
}

async function PhoneNavWithCount() {
  return <PhoneNav openRequests={await openRequestCount()} />;
}

function SideNavFallback() {
  return (
    <>
      <div className="flex items-center gap-3 px-3">
        <Skeleton className="size-7 rounded-full" />
        <div className="grid gap-1.5">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <SideNav openRequests={0} />
    </>
  );
}

/** Phones have no sidebar, so the name and sign out sit at the top of the page. */
function PhoneHeader() {
  return (
    <div className="mb-6 flex items-center justify-between lg:hidden">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        {APP_NAME}
      </Link>
      <form action={signOut}>
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
        >
          Sign out
        </Button>
      </form>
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
          <CardTitle className="text-2xl">Wrong place</CardTitle>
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
