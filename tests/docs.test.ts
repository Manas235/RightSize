import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { renderPricingSources, renderTierTable } from "@/lib/catalog/docs";
import { PROMPT_VERSION, SYSTEM_PROMPT, buildUserMessage } from "@/lib/intake/prompt";
import { llmIntakeSchema } from "@/lib/intake/schema";

/**
 * Docs that quote the code are generated from it. Run `npm run docs:generate`
 * to rewrite them; in CI these tests fail if anyone edits one side only.
 */
const root = join(__dirname, "..");
const update = process.env.UPDATE_DOCS === "1";
const read = (file: string) => readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n");

function syncBlock(file: string, name: string, content: string) {
  const begin = `<!-- ${name}:begin (generated) -->`;
  const end = `<!-- ${name}:end -->`;
  const doc = read(file);
  const start = doc.indexOf(begin);
  const stop = doc.indexOf(end);
  expect(start, `${file} is missing ${begin}`).toBeGreaterThan(-1);
  expect(stop).toBeGreaterThan(start);
  const expected = `${begin}\n${content}\n${end}`;
  if (update) writeFileSync(join(root, file), doc.slice(0, start) + expected + doc.slice(stop + end.length));
  else expect(doc.slice(start, stop + end.length)).toBe(expected);
}

const fence = (lang: string, body: string) => "````" + lang + "\n" + body + "\n````";

describe("generated docs match the code", () => {
  it("PRICING_SOURCES.md lists exactly the prices the engine uses", () => {
    const expected = renderPricingSources();
    if (update) writeFileSync(join(root, "PRICING_SOURCES.md"), expected);
    expect(read("PRICING_SOURCES.md")).toBe(expected);
  });

  it("MODEL_TIERS.md shows the tiers the engine uses", () => {
    syncBlock("MODEL_TIERS.md", "tier-table", renderTierTable());
  });

  it("PROMPTS.md quotes the live system prompt, user message and output schema", () => {
    syncBlock(
      "PROMPTS.md",
      "prompt",
      [
        `Prompt version: \`${PROMPT_VERSION}\``,
        "",
        "#### System prompt",
        "",
        fence("text", SYSTEM_PROMPT),
        "",
        "#### User message (example)",
        "",
        fence("text", buildUserMessage("We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.")),
        "",
        "#### Output schema (sent as `output_config.format`, JSON Schema generated from zod)",
        "",
        fence("json", JSON.stringify(z.toJSONSchema(llmIntakeSchema), null, 2)),
      ].join("\n"),
    );
  });
});
