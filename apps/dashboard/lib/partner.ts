import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export const SIGN_IN_ERRORS = {
  "wrong-app": "This account is for the Owluna app.",
  "not-set-up": "This account isn’t set up for Owluna yet.",
  google: "Couldn’t sign you in with Google. Please try again.",
} as const;
export type SignInError = keyof typeof SIGN_IN_ERRORS;

/** Signs out any account that isn't his, since her account belongs in the app. Returns why, or null. */
export async function requirePartner(
  supabase: Client,
  userId: string,
): Promise<SignInError | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.role === "partner") return null;
  await supabase.auth.signOut({ scope: "local" });
  return profile ? "wrong-app" : "not-set-up";
}

/** Whether he is connected to her, her user id (to address notes) and her name if she gave one. */
export async function getConnection(supabase: Client) {
  const [{ data: row }, { data: name }] = await Promise.all([
    supabase
      .from("partner_connections")
      .select("wellness_user_id")
      .eq("status", "active")
      .maybeSingle(),
    supabase.rpc("partner_display_name"),
  ]);
  return {
    connected: row !== null,
    herId: row?.wellness_user_id ?? null,
    name: name || "her",
  };
}
