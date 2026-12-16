import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getConnection } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

import { Loading } from "@/components/loading";
import { ConnectForm } from "./connect-form";

export default function ConnectPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Connect />
    </Suspense>
  );
}

async function Connect() {
  const supabase = await createClient();
  if ((await getConnection(supabase)).connected) redirect("/");

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle className="font-display text-2xl">
          Connect with her
        </CardTitle>
        <CardDescription>
          She makes a code in the Owluna app under Settings, then Invite
          partner. It works once, for 24 hours.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ConnectForm />
      </CardContent>
    </Card>
  );
}
