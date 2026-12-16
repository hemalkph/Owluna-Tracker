"use server";

import { zonedTimeToUtc } from "@owluna/shared";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { HOME_TIMEZONE } from "@/lib/format";
import { getConnection, requirePartner, SIGN_IN_ERRORS } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

// value refills the form, since React clears it after each submit.
export type FormState = {
  error: string | null;
  value?: string;
  saved?: number;
};

export async function signIn(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password)
    return { error: "Enter your email and password.", value: email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    if (error.code === "invalid_credentials")
      return { error: "That email and password don’t match.", value: email };
    if (isAuthRetryableFetchError(error))
      return {
        error: "Can’t reach Owluna right now. Try again in a moment.",
        value: email,
      };
    return { error: "Couldn’t sign you in. Please try again.", value: email };
  }

  const refused = await requirePartner(supabase, data.user.id);
  if (refused) return { error: SIGN_IN_ERRORS[refused], value: email };
  redirect("/");
}

/** Sends him to Google. He comes back through /auth/callback, which runs the same account check. */
export async function signInWithGoogle(): Promise<FormState> {
  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url)
    return { error: "Google sign in isn’t available right now." };
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function connect(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const code = String(form.get("code") ?? "")
    .replace(/\s+/g, "")
    .toUpperCase();
  if (!/^[0-9A-F]{12}$/.test(code))
    return {
      error: "The code is 12 letters and numbers. Check it and try again.",
      value: code,
    };

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invite", { code });
  if (error) {
    if (error.message.includes("Already connected"))
      return { error: "You’re already connected.", value: code };
    return {
      error:
        "That code didn’t work. It may have expired or been used. Ask her for a new one.",
      value: code,
    };
  }
  redirect("/");
}

const NOTE_MAX = 5000;
const YEAR_MS = 366 * 24 * 60 * 60 * 1000;

export async function createNote(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const body = String(form.get("body") ?? "").trim();
  const when = String(form.get("when") ?? "now");
  const at = String(form.get("deliver_at") ?? "");
  if (!body) return { error: "Write something first." };
  if (body.length > NOTE_MAX)
    return { error: `Keep it under ${NOTE_MAX} characters.`, value: body };

  let deliverAt: string | undefined;
  if (when === "later") {
    let date: Date;
    try {
      date = zonedTimeToUtc(at, HOME_TIMEZONE);
    } catch {
      return { error: "Pick a date and time to send it.", value: body };
    }
    const ahead = date.getTime() - Date.now();
    if (ahead < 60_000)
      return { error: "Pick a time at least a minute from now.", value: body };
    if (ahead > YEAR_MS)
      return { error: "Pick a time within the next year.", value: body };
    deliverAt = date.toISOString();
  }

  const supabase = await createClient();
  const { connected, herId } = await getConnection(supabase);
  if (!connected || !herId)
    return { error: "You’re not connected to her right now.", value: body };

  const { error } = await supabase.from("love_notes").insert({
    recipient_id: herId,
    body,
    ...(deliverAt && { deliver_at: deliverAt }),
  });
  if (error)
    return { error: "Couldn’t save the note. Please try again.", value: body };
  refresh();
  return { error: null, saved: Date.now() };
}

export async function cancelNote(id: string): Promise<FormState> {
  const supabase = await createClient();
  // RLS only lets this through while the note is still scheduled.
  const { data, error } = await supabase
    .from("love_notes")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  refresh();
  if (error) return { error: "Couldn’t cancel it. Please try again." };
  if (!data.length)
    return { error: "Too late to cancel. It has already been delivered." };
  return { error: null };
}

export async function setCareStatus(
  id: string,
  status: "acknowledged" | "resolved",
): Promise<FormState> {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("care_requests")
    .update({
      status,
      ...(status === "acknowledged" && { acknowledged_at: now }),
      ...(status === "resolved" && { resolved_at: now }),
    })
    .eq("id", id)
    .select("id");
  refresh();
  if (error || !data.length)
    return { error: "Couldn’t update it. Please try again." };
  return { error: null };
}

type BrowserSubscription = {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
};

/** Saves this browser's push subscription so care requests can alert him here. */
export async function savePushSubscription(
  sub: BrowserSubscription,
): Promise<FormState> {
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (
    typeof endpoint !== "string" ||
    typeof p256dh !== "string" ||
    typeof auth !== "string"
  ) {
    return { error: "This browser didn’t give a usable subscription." };
  }
  const supabase = await createClient();
  // The table only accepts the browsers' own push services, so a bad endpoint fails here.
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert(
      { endpoint, p256dh, auth },
      { onConflict: "user_id,endpoint", ignoreDuplicates: true },
    );
  if (error) return { error: "Couldn’t turn on alerts. Please try again." };
  return { error: null };
}

export async function removePushSubscription(
  endpoint: string,
): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint);
  if (error) return { error: "Couldn’t turn off alerts. Please try again." };
  return { error: null };
}
