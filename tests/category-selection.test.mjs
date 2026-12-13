import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import studioCatalog from "../data/studio-catalog.json" with { type: "json" };
import { getDefaultStudioEngine, resolveStudioSelection, SUBCATEGORIES } from "../lib/category-registry.mjs";

// The UI declares its engine "pillars" (typography / cinematic / ai) and their category buttons. This test reads that
// declaration and proves every button resolves to a renderer profile. The reader tolerates type annotations
// (`const PILLARS: Pillar[] = [`), `export`, `as const`, single or double quotes, and a PILLARS list moved to another file.
const PILLAR_SOURCES = ["app/dashboard/new-prompt/page.tsx", "app/dashboard/new-prompt/pillars.ts", "lib/studio-pillars.mjs", "lib/studio-pillars.ts", "components/dashboard/studio-pillars.tsx"];

function balanced(text, openIndex, open, close) {
  let depth = 0; let quote = null;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) { if (ch === "\\") { i += 1; continue; } if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === open) depth += 1;
    else if (ch === close) { depth -= 1; if (depth === 0) return text.slice(openIndex + 1, i); }
  }
  return null;
}

async function readPillars() {
  for (const rel of PILLAR_SOURCES) {
    let text; try { text = await readFile(new URL(`../${rel}`, import.meta.url), "utf8"); } catch { continue; }
    const start = /(?:export\s+)?const\s+PILLARS\b[^=]*=\s*\[/.exec(text);
    if (!start) continue;
    const body = balanced(text, start.index + start[0].length - 1, "[", "]");
    if (body === null) continue;
    const pillars = [];
    for (let i = 0; i < body.length; i += 1) {
      if (body[i] !== "{") continue;
      const objBody = balanced(body, i, "{", "}");
      if (objBody === null) break;
      const id = /\bid:\s*["']([a-z0-9_-]+)["']/.exec(objBody)?.[1];
      const catStart = /\bcategories:\s*\[/.exec(objBody);
      const catBody = catStart ? balanced(objBody, catStart.index + catStart[0].length - 1, "[", "]") : null;
      if (id && catBody !== null) pillars.push({ id, categories: [...catBody.matchAll(/\bid:\s*["']([a-z0-9_-]+)["']/g)].map((m) => m[1]) });
      i += objBody.length + 1;
    }
    if (pillars.length) return { rel, pillars };
  }
  return null;
}

test("all legacy UI category and subcategory choices resolve to a matching renderer profile", async () => {
  const found = await readPillars();
  assert.ok(found, `PILLARS category options were not found in: ${PILLAR_SOURCES.join(", ")}. Run: Select-String -Path app\\dashboard\\new-prompt\\page.tsx -Pattern "PILLARS"`);
  const engines = { typography: "typography", cinematic: "cinematic", ai: "genai", genai: "genai" };
  let categoryCount = 0;
  for (const pillar of found.pillars) {
    const engine = engines[pillar.id];
    assert.ok(engine, `${found.rel}: unknown pillar id "${pillar.id}" (expected typography, cinematic or ai)`);
    for (const categoryId of pillar.categories) {
      const choices = SUBCATEGORIES[categoryId]?.sub || [];
      assert.ok(choices.length, `UI category ${categoryId} must expose subcategories in the API registry`);
      for (const subcategoryId of choices) {
        const resolved = resolveStudioSelection(categoryId, subcategoryId, engine);
        assert.equal(resolved.ok, true, `${engine}/${categoryId}/${subcategoryId}: ${resolved.error || "not resolved"}`);
        if (resolved.ok) {
          assert.equal(resolved.engine, engine);
          assert.equal(resolved.subcategoryId, subcategoryId);
        }
      }
      categoryCount += 1;
    }
  }
  assert.ok(categoryCount > 0, `PILLARS in ${found.rel} contains no category options`);
});

test("every Studio catalog category and each subcategory resolves under its declared engine", () => {
  for (const category of studioCatalog.categories) {
    for (const subcategoryId of category.subcategoryIds) {
      const result = resolveStudioSelection(category.id, subcategoryId);
      assert.equal(result.ok, true, `${category.id}/${subcategoryId}: ${result.error || "not resolved"}`);
      if (result.ok) assert.equal(result.engine, getDefaultStudioEngine(subcategoryId));
    }
  }
});

test("startupstories/founder_journey and overlapping category names resolve only in their selected engine", () => {
  const founder = resolveStudioSelection("startupstories", "founder_journey", "cinematic");
  assert.equal(founder.ok, true);
  if (founder.ok) assert.equal(founder.profile.categoryId, "startupstories");
  assert.equal(resolveStudioSelection("startupstories", "psychology", "cinematic").ok, false);
  assert.equal(resolveStudioSelection("storytelling", SUBCATEGORIES.storytelling.sub[0], "genai").ok, true);
  assert.equal(resolveStudioSelection("motivation", SUBCATEGORIES.motivation.sub[0], "cinematic").ok, true);
  assert.equal(resolveStudioSelection("not-a-real-category", "x", "cinematic").ok, false);
});
