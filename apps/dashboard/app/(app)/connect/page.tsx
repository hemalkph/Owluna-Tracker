import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { connection } from "@/lib/her";

import { Skeleton } from "@/components/ui/skeleton";
import { ConnectForm } from "./connect-form";

export default function ConnectPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-72 max-w-md rounded-xl" />}>
      <Connect />
    </Suspense>
  );
}

async function Connect() {
  if ((await connection()).connected) redirect("/");

  return (
    <Card className="mx-auto mt-4 max-w-md lg:mt-16">
      <CardHeader>
        <CardTitle className="text-2xl">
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
