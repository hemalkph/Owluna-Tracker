import { NextResponse, type NextRequest } from "next/server";

import { requirePartner, type SignInError } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

/** Google sends him back here. Swap the one-time code for a session, then allow only his account. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const back = (reason: SignInError) =>
    NextResponse.redirect(`${origin}/login?error=${reason}`);

  // Sign-ups are off, so a Google account with no Owluna account comes back with this error.
  if (searchParams.get("error_code") === "signup_disabled")
    return back("not-set-up");
  const code = searchParams.get("code");
  if (!code) return back("google");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return back("google");

  const refused = await requirePartner(supabase, data.user.id);
  if (refused) return back(refused);
  return NextResponse.redirect(`${origin}/`);
}
