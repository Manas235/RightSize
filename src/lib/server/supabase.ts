import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client === undefined) {
    const url = env.supabaseUrl();
    const key = env.supabaseServiceRoleKey();
    client =
      url && key
        ? createClient(url, key, {
            auth: { autoRefreshToken: false, persistSession: false },
          })
        : null;
  }
  return client;
}
