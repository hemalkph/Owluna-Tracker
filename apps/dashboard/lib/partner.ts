import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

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
