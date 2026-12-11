// External apply jobs 2.1: the dialog's Apply URL hint matches the server rules.
// Run: node --test src/components/admin/recruiters/applyUrlRules.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { APPLY_URL_MAX, applyUrlProblem } from "./applyUrlRules.ts";

test("fine or blank: no problem", () => {
  assert.equal(applyUrlProblem(""), null);
  assert.equal(applyUrlProblem("   "), null);
  assert.equal(applyUrlProblem("https://careers.example.com/jobs/1?src=fmj#apply"), null);
  assert.equal(applyUrlProblem("  https://www.example.co.in  "), null);
  assert.equal(applyUrlProblem("https://jobs.example.com:8443/x"), null);
});

test("the server's refusals show a hint first", () => {
  for (const bad of [
    "http://careers.example.com",
    "javascript:alert(1)",
    "careers.example.com/jobs",
    "not a url",
    "https://localhost/x",
    "https://app.localhost/x",
    "https://10.0.0.1/x",
    "https://[::1]/x",
    "https://intranet/x",
    "https://user:pw@example.com/x",
    `https://example.com/${"a".repeat(APPLY_URL_MAX)}`,
  ]) {
    assert.equal(typeof applyUrlProblem(bad), "string", bad);
  }
});
