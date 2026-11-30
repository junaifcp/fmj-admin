// Admin job pipeline 3.3: decision rules.
// Run: node --test src/components/admin/jobPipeline/decisionRules.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  ago,
  allowedDecisions,
  decisionLine,
  needsOverrideNote,
  overrideNoteOk,
  patchRowAfterDecision,
} from "./decisionRules.ts";

const NOW = new Date("2026-11-29T12:00:00Z");
const by = (role: "employer" | "recruiter" | "admin", name = "Ellen Ray") => ({ role, name });

test("allowed decisions: Hired needs an application; withdrawn allows none", () => {
  assert.deepEqual(allowedDecisions({ applicationId: null, status: null }), ["fit", "shortlisted", "not_fit"]);
  assert.deepEqual(allowedDecisions({ applicationId: "a1", status: "applied" }), [
    "fit",
    "shortlisted",
    "not_fit",
    "hired",
  ]);
  assert.deepEqual(allowedDecisions({ applicationId: "a1", status: "withdrawn" }), []);
});

test("override note: only when changing the hiring team's decision", () => {
  assert.equal(needsOverrideNote(null, "fit"), false);
  assert.equal(needsOverrideNote({ value: "fit", by: by("employer"), at: null }, "fit"), false);
  assert.equal(needsOverrideNote({ value: "fit", by: by("employer"), at: null }, "not_fit"), true);
  assert.equal(needsOverrideNote({ value: "fit", by: by("recruiter"), at: null }, "hired"), true);
  assert.equal(needsOverrideNote({ value: "fit", by: by("admin"), at: null }, "not_fit"), false);
  assert.equal(needsOverrideNote({ value: "shortlisted", by: null, at: null }, "fit"), true);
  assert.equal(overrideNoteOk("  no "), false);
  assert.equal(overrideNoteOk("Asked by employer"), true);
  assert.equal(overrideNoteOk("x".repeat(301)), false);
});

test("relative times and the decision line", () => {
  const at = (mins: number) => new Date(NOW.getTime() - mins * 60_000).toISOString();
  assert.equal(ago(at(1), NOW), "just now");
  assert.equal(ago(at(45), NOW), "45m ago");
  assert.equal(ago(at(5 * 60), NOW), "5h ago");
  assert.equal(ago(at(2 * 1440), NOW), "2d ago");
  assert.equal(ago(at(20 * 1440), NOW), "2w ago");
  assert.equal(ago(at(100 * 1440), NOW), "3mo ago");
  assert.equal(ago(null, NOW), null);
  assert.equal(
    decisionLine({ value: "shortlisted", by: by("employer"), at: at(2 * 1440) }, NOW),
    "Shortlisted by Ellen Ray (employer) · 2d ago",
  );
  assert.equal(
    decisionLine({ value: "fit", by: by("admin", "x"), at: at(1) }, NOW),
    "Fit by FitMyJob team · just now",
  );
  assert.equal(decisionLine({ value: "hired", by: null, at: null }, NOW), "Hired");
  assert.equal(decisionLine(null, NOW), null);
});

test("patching a row after a decision", () => {
  const row: any = {
    candidateUserId: "u1",
    applicationId: null,
    status: null,
    isNew: true,
    decision: null,
    inviteBlock: null,
  };
  const result: any = {
    candidateUserId: "u1",
    applicationId: null,
    status: "not_fit",
    decidedAt: NOW.toISOString(),
    decision: { value: "not_fit", by: by("admin", "FitMyJob team"), at: NOW.toISOString() },
    overridden: false,
  };
  const p = patchRowAfterDecision(row, result);
  assert.equal(p.status, "not_fit");
  assert.equal(p.isNew, false);
  assert.equal(p.inviteBlock, "not_fit");
  assert.deepEqual(p.decision, result.decision);
  // Back to Fit: the not-fit block lifts.
  const q = patchRowAfterDecision(p, { ...result, status: "fit", decision: { ...result.decision, value: "fit" } });
  assert.equal(q.inviteBlock, null);
  // An applicant keeps "applied" as their block.
  const a = patchRowAfterDecision({ ...row, applicationId: "a1", inviteBlock: "applied" }, result);
  assert.equal(a.inviteBlock, "applied");
});
