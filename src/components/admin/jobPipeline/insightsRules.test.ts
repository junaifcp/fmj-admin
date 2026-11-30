// Admin job pipeline 3.5: insights rules.
// Run: node --test src/components/admin/jobPipeline/insightsRules.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { daysText, funnelSteps, insightAlerts, pct } from "./insightsRules.ts";

const NOW = new Date("2026-11-29T12:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const insights = (patch: any = {}): any => ({
  minMatch: 80,
  minMatchAuto: false,
  funnel: { matched: 120, invited: 40, invitedByAdmin: 30, clicked: 12, applied: 18, appliedFromInvite: 7, reviewed: 9, shortlisted: 4, hired: 1 },
  employerResponse: { unreviewed: 9, unreviewedOver48h: 0, oldestUnreviewedAt: null, lastHirerActionAt: null },
  poolHealth: { low: false, reasons: [], bestLowerThreshold: null, bestLowerCount: null },
  bestToInvite: [],
  share: { publicUrl: null, utmUrl: null, posterUrl: null, whatsappText: null },
  generatedAt: NOW.toISOString(),
  ...patch,
});

test("pct never divides by zero", () => {
  assert.equal(pct(5, 0), null);
  assert.equal(pct(0, 0), null);
  assert.equal(pct(12, 40), 30);
  assert.equal(pct(1, 3), 33);
});

test("funnel steps: counts, step rates, notes, click targets", () => {
  const s = funnelSteps(insights().funnel, 80);
  assert.deepEqual(s.map((x) => x.key), ["matched", "invited", "clicked", "applied", "reviewed", "shortlisted", "hired"]);
  assert.equal(s[0].label, "Matched ≥ 80%");
  assert.equal(s[1].rate, "33% of matched");
  assert.equal(s[1].note, "30 by FitMyJob");
  assert.equal(s[2].rate, "30% of invited");
  assert.equal(s[3].rate, null, "applied is not a subset of clicked");
  assert.equal(s[3].note, "7 from invites");
  assert.equal(s[4].rate, "50% of applied");
  assert.equal(s[5].rate, "22% of applied");
  assert.equal(s[6].rate, "25% of shortlisted");
  assert.deepEqual(s[5].go, { tab: "applied", status: ["hired", "shortlisted"] });
  assert.deepEqual(s[6].go, { tab: "applied", status: ["hired"] });
  // An empty job: no rates at all.
  const empty = funnelSteps({ matched: 0, invited: 0, invitedByAdmin: 0, clicked: 0, applied: 0, appliedFromInvite: 0, reviewed: 0, shortlisted: 0, hired: 0 }, 50);
  assert.ok(empty.every((x) => x.rate === null && x.note === null));
  // 6.1: plain-link invites count no clicks, so the Clicked step goes.
  assert.deepEqual(empty.map((x) => x.key), ["matched", "invited", "applied", "reviewed", "shortlisted", "hired"]);
  const noClicks = funnelSteps({ ...insights().funnel, clicked: 0 }, 80);
  assert.equal(noClicks.find((x) => x.key === "clicked"), undefined);
  assert.equal(noClicks.find((x) => x.key === "applied")?.note, "7 from invites");
});

test("days text", () => {
  assert.equal(daysText(ago(0.3), NOW), "today");
  assert.equal(daysText(ago(1.2), NOW), "1 day");
  assert.equal(daysText(ago(5.5), NOW), "5 days");
  assert.equal(daysText(null, NOW), null);
});

test("alerts: urgent first, at most two", () => {
  assert.deepEqual(insightAlerts(insights(), NOW), []);
  const slow = insightAlerts(
    insights({ employerResponse: { unreviewed: 9, unreviewedOver48h: 9, oldestUnreviewedAt: ago(5), lastHirerActionAt: ago(6) } }),
    NOW,
  );
  assert.equal(slow.length, 1);
  assert.equal(slow[0].text, "9 applicants waiting over 48 h (oldest 5 days). Last hiring-team action 6 days ago.");
  const never = insightAlerts(
    insights({ employerResponse: { unreviewed: 1, unreviewedOver48h: 1, oldestUnreviewedAt: ago(3), lastHirerActionAt: null } }),
    NOW,
  );
  assert.match(never[0].text, /^1 applicant waiting over 48 h \(oldest 3 days\)\. No hiring-team action yet\.$/);
  const thin = insightAlerts(
    insights({
      funnel: { ...insights().funnel, matched: 4 },
      poolHealth: { low: true, reasons: ["few_skills"], bestLowerThreshold: 65, bestLowerCount: 37 },
    }),
    NOW,
  );
  assert.deepEqual(thin.map((a) => a.kind), ["low_pool", "few_skills"]);
  assert.equal(thin[0].text, "Only 4 people at ≥ 80%.");
  assert.deepEqual(thin[0].lower, { value: 65, count: 37 });
  const all = insightAlerts(
    insights({
      funnel: { ...insights().funnel, matched: 0 },
      employerResponse: { unreviewed: 2, unreviewedOver48h: 2, oldestUnreviewedAt: ago(3), lastHirerActionAt: ago(1) },
      poolHealth: { low: true, reasons: ["job_not_live", "few_skills"], bestLowerThreshold: null, bestLowerCount: null },
    }),
    NOW,
  );
  assert.deepEqual(all.map((a) => a.kind), ["job_not_live", "employer_slow"], "max two, most urgent first");
});
