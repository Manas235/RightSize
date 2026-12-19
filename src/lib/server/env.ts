import "server-only";

/** Hard ceiling from the brief: a visitor must never be able to spend more than $5/day. */
const MAX_DAILY_BUDGET_USD = 5;

function read(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export const env = {
  geminiApiKey: () => read("GEMINI_API_KEY"),
  geminiModelId: () => read("GEMINI_MODEL_ID") ?? "gemini-4-hydrogen",
  anthropicApiKey: () => read("ANTHROPIC_API_KEY"),
  intakeModel: () => read("INTAKE_MODEL") ?? "claude-opus-5-5",
  intakeEnabled: () =>
    read("INTAKE_ENABLED") !== "false" &&
    Boolean(read("GEMINI_API_KEY") || read("ANTHROPIC_API_KEY")),
  dailyBudgetUsd: () => {
    const configured = Number(read("DAILY_LLM_BUDGET_USD") ?? MAX_DAILY_BUDGET_USD);
    return Number.isFinite(configured) && configured > 0
      ? Math.min(configured, MAX_DAILY_BUDGET_USD)
      : MAX_DAILY_BUDGET_USD;
  },
  supabaseUrl: () => read("SUPABASE_URL"),
  supabaseServiceRoleKey: () => read("SUPABASE_SERVICE_ROLE_KEY"),
  rateLimitSecret: () => read("RATE_LIMIT_SECRET") ?? "rightsize-rate-limit-key",
  redisUrl: () => read("UPSTASH_REDIS_REST_URL"),
  redisToken: () => read("UPSTASH_REDIS_REST_TOKEN"),
  databaseUrl: () => read("DATABASE_URL"),
  resendApiKey: () => read("RESEND_API_KEY"),
  emailFrom: () =>
    read("EMAIL_FROM") ??
    read("RESEND_FROM_EMAIL") ??
    "Rightsize <onboarding@resend.dev>",
  appUrl: () =>
    (
      read("APP_URL") ??
      read("PUBLIC_APP_URL") ??
      read("APP_ORIGIN") ??
      "http://localhost:3000"
    ).replace(/\/+$/, ""),
  isProduction: () => process.env.NODE_ENV === "production",
};
