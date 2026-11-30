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
  cardInviteVars,
  inviteButtonState,
  inviteErrorText,
  inviteJobLink,
  inviteVarLines,
  sendsAtFor,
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

// ---------------------------------------------------------------------------
// 6.1: one invite at a time (candidate_invite_template_04)
// ---------------------------------------------------------------------------

const JOB = {
  id: "j1",
  title: "Line cook",
  companyName: "Spice Hub",
  city: "Kochi",
  publicUrl: "https://app.fitmyjob.com/jobs/cook42a",
};

test("6.1 message values: first name, job, company, city, UTM link (no API call)", () => {
  const v = cardInviteVars("  Anu Mathew ", JOB);
  assert.equal(v.variable_01, "Anu");
  assert.equal(v.variable_02, "Line cook");
  assert.equal(v.variable_03, "Spice Hub");
  assert.equal(v.variable_04, "Kochi");
  const u = new URL(v.variable_05);
  assert.equal(u.pathname, "/jobs/cook42a");
  assert.equal(u.searchParams.get("utm_source"), "whatsapp");
  assert.equal(u.searchParams.get("utm_medium"), "admin_invite");
  assert.equal(u.searchParams.get("utm_campaign"), "job_j1");
  // The server's fallbacks.
  const empty = cardInviteVars("", { id: "j1", title: "", companyName: null, city: null, publicUrl: null });
  assert.deepEqual(
    [empty.variable_01, empty.variable_02, empty.variable_03, empty.variable_04],
    ["there", "a job", "a company on FitMyJob", "near you"],
  );
  assert.equal(inviteJobLink({ id: "j1", publicUrl: null }), null);
  assert.deepEqual(
    inviteVarLines(v).map((l) => l.label),
    ["Name", "Job", "Company", "Location", "Link"],
  );
  assert.deepEqual(inviteVarLines({ "1": "old" }), [], "positional keys are not shown");
});

test("6.1 send time: inside 09:30–20:30 IST now, else the next 09:30", () => {
  assert.equal(sendsAtFor(NOW).toISOString(), NOW.toISOString()); // 11:30 IST
  // 22:00 IST → 09:30 IST next day.
  assert.equal(sendsAtFor(new Date("2026-11-29T16:30:00Z")).toISOString(), "2026-11-30T04:00:00.000Z");
  // 07:00 IST → 09:30 IST the same day.
  assert.equal(sendsAtFor(new Date("2026-11-29T01:30:00Z")).toISOString(), "2026-11-29T04:00:00.000Z");
});

test("6.1 card button: Applied > Invited > Retry > blocked > Invite to apply", () => {
  const inv = (status: "queued" | "sent" | "failed", at: string | null = null) => ({
    status,
    channel: "whatsapp" as const,
    source: "admin" as const,
    at,
    clickedAt: null,
    error: null,
  });
  const row = (over: Record<string, unknown>) =>
    ({ state: "not_applied", invite: null, inviteBlock: null, ...over }) as any;
  assert.deepEqual(inviteButtonState(row({ state: "applied", inviteBlock: "applied" }), NOW), { kind: "applied" });
  assert.deepEqual(
    inviteButtonState(row({ state: "applied", invite: inv("sent"), inviteBlock: "applied" }), NOW),
    { kind: "applied" },
    "applied wins over invited",
  );
  assert.deepEqual(
    inviteButtonState(row({ state: "invited", invite: inv("sent"), inviteBlock: "already_invited" }), NOW),
    { kind: "invited", sendsAt: null },
  );
  // Queued at 23:00 IST yesterday, now 11:30 IST: already due, no "sends at".
  assert.deepEqual(
    inviteButtonState(row({ invite: inv("queued", "2026-11-28T17:30:00Z"), inviteBlock: "already_invited" }), NOW),
    { kind: "invited", sendsAt: null },
  );
  // Queued at 22:00 IST, seen at 22:05 IST: sends at 09:30 tomorrow.
  const late = new Date("2026-11-29T16:35:00Z");
  assert.deepEqual(
    inviteButtonState(row({ invite: inv("queued", "2026-11-29T16:30:00Z"), inviteBlock: "already_invited" }), late),
    { kind: "invited", sendsAt: "2026-11-30T04:00:00.000Z" },
  );
  assert.deepEqual(inviteButtonState(row({ invite: inv("failed") }), NOW), { kind: "failed" });
  assert.deepEqual(
    inviteButtonState(row({ invite: inv("failed"), inviteBlock: "fatigue" }), NOW),
    { kind: "blocked", reason: "fatigue" },
    "a failed invite that is now blocked can't be retried",
  );
  assert.deepEqual(inviteButtonState(row({ inviteBlock: "no_whatsapp" }), NOW), {
    kind: "blocked",
    reason: "no_whatsapp",
  });
  assert.deepEqual(inviteButtonState(row({}), NOW), { kind: "ready" });
});

test("6.1 server errors read as one line", () => {
  assert.match(inviteErrorText("TEMPLATE_NOT_READY", "x"), /aren't set up/);
  assert.match(inviteErrorText("BULK_INVITES_OFF", "x"), /one candidate at a time/);
  assert.equal(inviteErrorText(undefined, "Network Error"), "Network Error");
});
