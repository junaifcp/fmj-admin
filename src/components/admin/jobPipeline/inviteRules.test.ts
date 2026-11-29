// Admin job pipeline 3.4: invite and selection rules.
// Run: node --test src/components/admin/jobPipeline/inviteRules.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  BLOCK_LABELS,
  EMPTY_SELECTION,
  anyQueued,
  inviteState,
  patchRowAfterInvite,
  previewText,
  selectedCount,
  selectionReducer,
  sendsAtLabel,
  skipLines,
} from "./inviteRules.ts";

const NOW = new Date("2026-11-29T06:00:00Z"); // 11:30 IST

test("chip state for every invite status", () => {
  const inv = (status: "queued" | "sent" | "failed" | "opened") => ({
    status,
    channel: "whatsapp" as const,
    source: "admin" as const,
    at: null,
    clickedAt: null,
    error: null,
  });
  assert.equal(inviteState(null), null);
  assert.equal(inviteState(inv("queued")), "invited");
  assert.equal(inviteState(inv("sent")), "invited");
  assert.equal(inviteState(inv("opened")), "invited");
  assert.equal(inviteState(inv("failed")), "invite_failed");
});

test("every block reason has a label; skip lines drop zeros, biggest first", () => {
  for (const r of ["job_not_live", "unavailable", "applied", "already_invited", "not_fit", "no_whatsapp", "opted_out", "fatigue"]) {
    assert.ok((BLOCK_LABELS as Record<string, string>)[r], r);
  }
  assert.deepEqual(skipLines({ applied: 3, no_whatsapp: 5, fatigue: 0, daily_cap: 1 }), [
    { label: "No WhatsApp number", count: 5 },
    { label: "Already applied", count: 3 },
    { label: "Over today's limit", count: 1 },
  ]);
});

test("row after a send", () => {
  const row: any = { candidateUserId: "u", state: "not_applied", invite: null, inviteBlock: null, isNew: true, invitedAt: null };
  const q = patchRowAfterInvite(row, "queued", NOW);
  assert.equal(q.state, "invited");
  assert.equal(q.invite!.status, "queued");
  assert.equal(q.invite!.source, "admin");
  assert.equal(q.inviteBlock, "already_invited");
  assert.equal(q.isNew, false);
  const f = patchRowAfterInvite(row, "failed", NOW);
  assert.equal(f.state, "not_applied");
  assert.equal(f.invite!.status, "failed");
  assert.equal(f.inviteBlock, null, "a failed invite can be retried");
  assert.equal(anyQueued([f, q]), true);
  assert.equal(anyQueued([f]), false);
});

test("selection: toggle, page, all matching, clear", () => {
  let s = selectionReducer(EMPTY_SELECTION, { type: "toggle", id: "a", on: true });
  s = selectionReducer(s, { type: "page", ids: ["a", "b", "c"], on: true });
  assert.deepEqual([...s.ids].sort(), ["a", "b", "c"]);
  s = selectionReducer(s, { type: "all" });
  assert.equal(s.allMatching, true);
  assert.equal(selectedCount(s, 128), 128);
  assert.equal(selectedCount(s, 900), 500, "select all caps at 500");
  s = selectionReducer(s, { type: "toggle", id: "b", on: false });
  assert.equal(s.allMatching, false, "touching a row leaves all-matching mode");
  assert.deepEqual([...s.ids].sort(), ["a", "c"]);
  assert.equal(selectedCount(s, 128), 2);
  s = selectionReducer(s, { type: "page", ids: ["a", "c"], on: false });
  assert.deepEqual(s.ids, []);
  assert.deepEqual(selectionReducer(s, { type: "clear" }), EMPTY_SELECTION);
});

test("send time label in IST", () => {
  assert.equal(sendsAtLabel(NOW.toISOString(), NOW), "now");
  assert.equal(sendsAtLabel(null, NOW), null);
  // 09:30 IST tomorrow = 04:00 UTC on the 30th.
  assert.equal(sendsAtLabel("2026-11-30T04:00:00Z", NOW), "at 09:30 tomorrow (IST)");
  // 18:00 IST today.
  assert.equal(sendsAtLabel("2026-11-29T12:30:00Z", NOW), "at 18:00 today (IST)");
});

test("preview text uses the job's values", () => {
  assert.equal(
    previewText({ "1": "<first name>", "2": "Line cook", "3": "Spice Hub", "4": "Kochi" }),
    "Hi <first name>, your FitMyJob profile is a strong match for *Line cook* at Spice Hub, Kochi. Tap below to see the job and apply in a minute.",
  );
});
