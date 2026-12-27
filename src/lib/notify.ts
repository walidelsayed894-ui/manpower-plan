import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase/config";

// Emails the next approver a one-time sign-in link that opens the plan. The link is
// requested with the implicit flow so it works in the approver's own browser (the
// default PKCE flow only works in the browser that asked for the link).
// Returns null on success, or the reason the email could not be sent.
export async function notifyApprover(email: string, planId: string, origin: string) {
  const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${origin}/auth/landing?next=${encodeURIComponent(`/plans/${planId}`)}`,
    },
  });
  return error ? error.message : null;
}
