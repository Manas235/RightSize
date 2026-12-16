import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getRequiredServerEnv } from "./env";

export function createServiceSupabaseClient() {
  return createClient(
    getRequiredServerEnv("SUPABASE_URL"),
    getRequiredServerEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
