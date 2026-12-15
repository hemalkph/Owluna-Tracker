"use server";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

// value refills the form, since React clears it after each submit.
export type FormState = { error: string | null; value?: string };

const WRONG_APP = "This account is for the Owluna app.";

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

  // Her account belongs in the app. Don't leave it signed in here.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profile?.role !== "partner") {
    await supabase.auth.signOut({ scope: "local" });
    return {
      error: profile ? WRONG_APP : "This account isn’t set up for Owluna yet.",
      value: email,
    };
  }
  redirect("/");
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
