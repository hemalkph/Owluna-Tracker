"use client";

import { useEffect, useState, useTransition } from "react";

import { removePushSubscription, savePushSubscription } from "@/app/actions";
import { Button } from "@/components/ui/button";

type Status = "checking" | "unsupported" | "off" | "on" | "blocked";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function canPush() {
  return (
    !!VAPID_PUBLIC_KEY &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// The push service wants the raw key bytes, not the base64url text.
function keyBytes(base64url: string) {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/** Lets him get a browser notification when she sends a care request. */
export function EnableAlerts() {
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    const check = async () => {
      if (!canPush()) return "unsupported";
      const reg = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      if (await reg.pushManager.getSubscription()) return "on";
      return Notification.permission === "denied" ? "blocked" : "off";
    };
    check()
      .catch((): Status => "unsupported")
      .then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = () =>
    start(async () => {
      setError(null);
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(VAPID_PUBLIC_KEY!),
        });
        const saved = await savePushSubscription(sub.toJSON());
        if (saved.error) {
          await sub.unsubscribe();
          setError(saved.error);
          return;
        }
        setStatus("on");
      } catch {
        // Saying no to the browser's prompt lands here too.
        if (Notification.permission === "denied") setStatus("blocked");
        else setError("Couldn’t turn on alerts. Please try again.");
      }
    });

  const turnOff = () =>
    start(async () => {
      setError(null);
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const removed = await removePushSubscription(sub.endpoint);
        if (removed.error) {
          setError(removed.error);
          return;
        }
        await sub.unsubscribe();
      }
      setStatus("off");
    });

  if (status === "checking") return null;

  return (
    <div className="grid gap-2" aria-live="polite">
      {status === "unsupported" && (
        <p className="text-muted-foreground text-sm">
          This browser can’t show Owluna alerts.
        </p>
      )}
      {status === "blocked" && (
        <p className="text-muted-foreground text-sm">
          Notifications are blocked for this site. Allow them in your browser’s
          site settings to get alerts.
        </p>
      )}
      {status === "off" && (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={turnOn} disabled={pending}>
            {pending ? "Turning on…" : "Turn on alerts"}
          </Button>
          <p className="text-muted-foreground text-sm">
            Get a notification on this device when she sends a care request.
          </p>
        </div>
      )}
      {status === "on" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">Alerts are on for this device.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={turnOff}
            disabled={pending}
          >
            {pending ? "Turning off…" : "Turn off"}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
