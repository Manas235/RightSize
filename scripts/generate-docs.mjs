// Regenerates PRICING_SOURCES.md and the tier table in MODEL_TIERS.md from the
// catalogue by running the docs test in write mode. Works the same on any OS.
import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["vitest", "run", "tests/docs.test.ts"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, UPDATE_DOCS: "1" },
});
process.exit(result.status ?? 1);
