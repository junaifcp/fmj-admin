// Management → UTM links: the link rules.
// Run: node --test src/components/admin/utmLinks/utmLinkRules.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  UTM_PLATFORMS,
  UTM_PRODUCTS,
  buildUtmUrl,
  contentTag,
  localDateIso,
  topicSlug,
} from "./utmLinkRules.ts";

const product = (id: string) => UTM_PRODUCTS.find((p) => p.id === id)!;
const platform = (id: string) => UTM_PLATFORMS.find((p) => p.id === id)!;

test("topic becomes a lowercase underscore slug", () => {
  assert.equal(topicSlug("ATS tips!"), "ats_tips");
  assert.equal(topicSlug("  CV in 5 min -- part 2 "), "cv_in_5_min_part_2");
  assert.equal(topicSlug("റെസ്യൂമെ"), "", "no a-z or 0-9 left");
  assert.equal(topicSlug("a".repeat(50)).length, 40);
  assert.equal(topicSlug(`${"a".repeat(39)} b`), "a".repeat(39), "no trailing underscore after the cut");
});

test("content tag is date + topic, empty without a topic", () => {
  assert.equal(contentTag("2026-12-19", "ATS tips"), "20261219_ats_tips");
  assert.equal(contentTag("2026-12-19", "  !! "), "");
  assert.equal(contentTag("", "ATS tips"), "ats_tips");
});

test("local date is YYYY-MM-DD", () => {
  assert.equal(localDateIso(new Date(2026, 0, 5, 23, 30)), "2026-01-05");
});

test("CV builder link on Instagram", () => {
  assert.equal(
    buildUtmUrl(product("cv_builder"), platform("instagram"), "20261219_ats_tips"),
    "https://app.fitmyjob.com/dashboard?utm_source=instagram&utm_medium=social&utm_campaign=cv_builder&utm_content=20261219_ats_tips"
  );
});

test("each product opens its page with its campaign", () => {
  assert.equal(
    buildUtmUrl(product("cover_letter"), platform("youtube"), "x"),
    "https://app.fitmyjob.com/cover-letters?utm_source=youtube&utm_medium=social&utm_campaign=cover_letter&utm_content=x"
  );
  assert.equal(
    buildUtmUrl(product("resume_landing"), platform("facebook"), "20261219_free_cv"),
    "https://app.fitmyjob.com/resume-landing?utm_source=facebook&utm_medium=social&utm_campaign=resume_landing&utm_content=20261219_free_cv"
  );
  assert.equal(
    buildUtmUrl(product("app"), platform("whatsapp"), ""),
    "https://app.fitmyjob.com/?utm_source=whatsapp&utm_medium=social&utm_campaign=app"
  );
});

test("every link is organic: medium social, never paid or cpc", () => {
  for (const p of UTM_PRODUCTS) {
    for (const s of UTM_PLATFORMS) {
      const url = new URL(buildUtmUrl(p, s, "t"));
      assert.equal(url.searchParams.get("utm_medium"), "social");
    }
  }
});
