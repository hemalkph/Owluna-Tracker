"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Coming back to the tab fetches fresh data, so a request she just sent is already there. */
export function RefreshOnFocus() {
  const router = useRouter();
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [router]);
  return null;
}
