// Admin Matching & conversion 3.1: the page's date labels. 3.2: the filter chips.
// 3.3: the table cells; the Matching count agrees with the backend's `matchesAt`
// (resume-builder-backend conversionRules.test.ts and conversion.service.test.ts cases).
// 3.4: the Export menu's items and messages.
// Run (Node 22.18+ strips the types itself):
//   node --test src/components/admin/conversion/conversionFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { CONVERSION_DEFAULTS, readConversionUrl, withChange, writeConversionUrl } from "./conversionUrl.ts";
import type { ConversionJobRow, MatchFacts } from "../../../types/conversion.ts";
import { countLabel } from "../jobPipeline/matchSliderRules.ts";
import {
  EXPORT_MAX_ROWS,
  POOL_CAP,
  companyLocationOf,
  countText,
  downloadedText,
  exportFailureMessage,
  exportItemOf,
  filterChips,
  dayLabel,
  dayToLocalDate,
  isRefundRow,
  istDateTimeLabel,
  lastPageOf,
  localDateToDay,
  matchCountAt,
  matchingCellOf,
  pageRange,
  paidTooltip,
  preparingText,
  rangeLabel,
} from "./conversionFormat.ts";

test("range labels from the summary's resolved IST days", () => {
  assert.equal(rangeLabel({ from: "2026-12-01", to: "2026-12-20" }), "1 Dec – 20 Dec 2026");
  assert.equal(rangeLabel({ from: "2026-11-22", to: "2026-12-21" }), "22 Nov – 21 Dec 2026");
  assert.equal(rangeLabel({ from: "2025-12-21", to: "2026-12-21" }), "21 Dec 2025 – 21 Dec 2026");
  assert.equal(rangeLabel({ from: "2026-12-21", to: "2026-12-21" }), "21 Dec 2026");
  assert.equal(rangeLabel({ from: null, to: null }), "All time");
  assert.equal(rangeLabel(null), "All time");
  assert.equal(dayLabel("2026-12-05", false), "5 Dec");
  assert.equal(dayLabel("nope"), "");
});

test("instants in IST", () => {
  assert.equal(istDateTimeLabel("2026-12-21T00:12:00.000Z"), "21 Dec 2026, 05:42 IST");
  assert.equal(istDateTimeLabel("2026-12-20T18:45:00Z"), "21 Dec 2026, 00:15 IST");
  assert.equal(istDateTimeLabel(null), "");
  assert.equal(istDateTimeLabel("garbage"), "");
});

test("calendar days round-trip through local dates", () => {
  const d = dayToLocalDate("2026-02-28");
  assert.ok(d);
  assert.equal(d.getDate(), 28);
  assert.equal(d.getMonth(), 1);
  assert.equal(localDateToDay(d), "2026-02-28");
  assert.equal(dayToLocalDate("2026-02-30"), undefined);
  assert.equal(countText(125000), "1,25,000");
});

test("one chip per filter that is not at its default", () => {
  const read = (qs: string) => readConversionUrl(new URLSearchParams(qs), "2026-12-21");
  const names = {
    title: (k: string) => ({ "sales executive": "Sales Executive" })[k],
    recruiter: (id: string) => (id === "0123456789abcdef01234567" ? "Test Recruiter 1" : undefined),
  };
  assert.deepEqual(filterChips(read("plan=hire_assist&min=60&sort=matches&page=2&limit=50"), names), []);
  const s = read(
    "titles=sales+executive,accountant,chef&range=custom&from=2026-12-01&to=2026-12-14" +
      "&status=active,paused&refund=refund&postedBy=employer" +
      "&recruiterId=0123456789abcdef01234567&hasMatches=1&q=kitchen",
  );
  const chips = filterChips(s, names);
  assert.deepEqual(
    chips.map((c) => c.label),
    [
      "Titles: Sales Executive +2",
      "Posted: 1 Dec – 14 Dec 2026",
      "Status: Active, Paused",
      "Refund · closed",
      "Posted by employers",
      "Recruiter: Test Recruiter 1",
      "Only with matches",
      "Search: “kitchen”",
    ],
  );
  assert.equal(chips.filter((c) => c.panel).length, 7, "the search isn't a sidebar filter");
  // Each × clears exactly its own filter.
  for (const chip of chips) {
    const left = filterChips(withChange(s, chip.remove), names).map((c) => c.key);
    assert.deepEqual(left, chips.filter((c) => c !== chip).map((c) => c.key), chip.key);
  }
  // Every × in turn gives the default view.
  const cleared = chips.reduce((acc, chip) => withChange(acc, chip.remove), s);
  assert.equal(writeConversionUrl(cleared).toString(), "");
  // Unknown names fall back.
  const plain = filterChips(read("titles=accountant&recruiterId=fedcba9876543210fedcba98&range=all&refund=not_refund&postedBy=recruiter"), names);
  assert.deepEqual(plain.map((c) => c.label), [
    "Title: Accountant",
    "Posted: All time",
    "Not refund",
    "Posted by recruiters",
    "Recruiter: one recruiter",
  ]);
  assert.equal(CONVERSION_DEFAULTS.range, "30d");
});

// ---------------------------------------------------------------------------
// 3.3: the jobs table
// ---------------------------------------------------------------------------

/** Backend conversionRules.test.ts: exact bucket counts → the cumulative histogram. */
const cumulative = (exact: number[]) => {
  const h = [...exact];
  for (let i = h.length - 2; i >= 0; i -= 1) h[i] += h[i + 1];
  return h;
};
const AS_OF = "2026-12-21T00:12:00.000Z";
const match = (extra: Partial<MatchFacts>): MatchFacts => ({
  histogram: Array(21).fill(0),
  best: null,
  capped: false,
  floor: null,
  noInputs: false,
  stale: false,
  computedAt: AS_OF,
  ...extra,
});
/** Backend conversion.service.test.ts: one person per percent. */
const facts = (percents: number[], extra: Partial<MatchFacts> = {}): MatchFacts =>
  match({
    histogram: Array.from({ length: 21 }, (_, i) => percents.filter((p) => p >= 5 * i).length),
    best: percents.length ? Math.max(...percents) : null,
    ...extra,
  });

/** 3 people at 85–89%, 4 at 60–64%, 2 at 40–44%. */
const OPEN = match({ histogram: cumulative([0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 0, 3, 0, 0, 0]) });
/** 1000 ranked people, 3 of them applied since: 997 kept, the lowest at 12%. */
const CAPPED_12 = (() => {
  const exact = Array(21).fill(0);
  exact[2] = 400;
  exact[6] = 500;
  exact[16] = 97;
  return match({ histogram: cumulative(exact), capped: true, floor: 12 });
})();
/** A capped pool: 1000 people, all at 62% or more. */
const CAPPED_62 = match({
  histogram: [...Array(13).fill(1000), 800, 600, 300, 120, 50, 10, 2, 0],
  best: 97,
  capped: true,
  floor: 62,
});

test("matchCountAt gives the backend's matchesAt answers", () => {
  // conversionRules.test.ts: null until computed, and for a job with nothing to match on.
  assert.equal(matchCountAt(null, 80), null);
  assert.equal(matchCountAt(undefined, 80), null);
  assert.equal(matchCountAt({ ...OPEN, noInputs: true }, 0), null);
  // The histogram count at the step; out of range clamps.
  const open: Array<[number, number]> = [[0, 9], [40, 9], [45, 7], [80, 3], [85, 3], [90, 0], [100, 0], [120, 0], [-5, 9]];
  for (const [min, n] of open) assert.equal(matchCountAt(OPEN, min), n, `open at ${min}`);
  // A capped pool at or below its floor is the cap (1,000+).
  const capped: Array<[number, number]> = [[0, 1000], [10, 1000], [15, 597], [80, 97], [85, 0]];
  for (const [min, n] of capped) assert.equal(matchCountAt(CAPPED_12, min), n, `capped at ${min}`);
  // conversion.service.test.ts: F1, F5 (capped at 62), STALE.
  const F1 = facts([95, 85, 82, 60]);
  assert.equal(matchCountAt(F1, 80), 3);
  assert.equal(matchCountAt(F1, 90), 1);
  assert.equal(matchCountAt(CAPPED_62, 60), POOL_CAP);
  assert.equal(matchCountAt(CAPPED_62, 80), 120);
  assert.equal(matchCountAt(facts([99, 98], { stale: true }), 80), 2);
  assert.equal(matchCountAt(facts([]), 80), 0);
});

test("the Matching cell: the 1,000+ mark agrees with matchSliderRules countLabel on every step", () => {
  for (let v = 0; v <= 100; v += 5) {
    for (const [name, m] of [["open", OPEN], ["capped 12", CAPPED_12], ["capped 62", CAPPED_62]] as const) {
      const cell = matchingCellOf({ match: m }, v);
      assert.equal(cell.kind, "count");
      if (cell.kind !== "count") continue;
      assert.equal(cell.overCap, countLabel(m.histogram, v, m.capped).endsWith("+"), `${name} at ${v}`);
      assert.equal(cell.overCap ? POOL_CAP : cell.count, matchCountAt(m, v), `${name} at ${v}`);
    }
  }
  const at60 = matchingCellOf({ match: CAPPED_62 }, 60);
  assert.equal(at60.text, "1,000+");
  const at80 = matchingCellOf({ match: CAPPED_62 }, 80);
  assert.equal(at80.text, "120");
});

test("the Matching cell's states (locked 18–23)", () => {
  assert.deepEqual(matchingCellOf({ match: null }, 80), {
    kind: "pending",
    text: "Pending",
    tooltip: "Counting matches…",
  });
  const none = matchingCellOf({ match: match({ noInputs: true }) }, 80);
  assert.equal(none.kind, "none");
  assert.equal(none.text, "—");
  assert.equal(none.tooltip, "Nothing to match on (no skills or job title)");
  const fresh = matchingCellOf({ match: facts([95, 85, 82, 60]) }, 80);
  assert.equal(fresh.kind === "count" && fresh.count, 3);
  assert.equal(fresh.tooltip, "Matches as of 21 Dec 2026, 05:42 IST");
  const stale = matchingCellOf({ match: facts([99, 98], { stale: true }) }, 80);
  assert.equal(stale.text, "2");
  assert.equal(stale.kind === "count" && stale.stale, true);
  assert.equal(stale.tooltip, "Updating");
  const zero = matchingCellOf({ match: facts([60]) }, 80);
  assert.equal(zero.text, "0");
  // Thousands in en-IN.
  const many = matchingCellOf({ match: match({ histogram: Array(21).fill(1250) }) }, 80);
  assert.equal(many.text, "1,250");
});

const ROW: Pick<ConversionJobRow, "company" | "jobCity" | "plan" | "paid" | "leadStep"> = {
  company: { id: "c1", name: "Test Bakery", location: "Kochi, Kerala" },
  jobCity: "Thrissur",
  plan: { key: "smart_hire", source: "paid", since: "2026-12-04T20:00:00.000Z" },
  paid: { plan: "smart_hire", amountPaise: 299900, paidAt: "2026-12-04T20:00:00.000Z" },
  leadStep: null,
};

test("company location, paid mark and refund chip", () => {
  assert.equal(companyLocationOf(ROW), "Kochi, Kerala");
  assert.equal(companyLocationOf({ ...ROW, company: { ...ROW.company!, location: null } }), "Thrissur");
  assert.equal(companyLocationOf({ company: null, jobCity: null }), "—");
  // 20:00 UTC is the next IST day.
  assert.equal(paidTooltip(ROW), "₹2,999 paid on 5 Dec 2026");
  assert.equal(paidTooltip({ ...ROW, paid: { ...ROW.paid!, amountPaise: 150050 } }), "₹1,500.5 paid on 5 Dec 2026");
  assert.equal(paidTooltip({ ...ROW, paid: null }), "Paid on 5 Dec 2026");
  assert.equal(paidTooltip({ ...ROW, paid: null, plan: { ...ROW.plan, since: null } }), "Paid");
  assert.equal(paidTooltip({ ...ROW, plan: { ...ROW.plan, source: "invoice" } }), null);
  assert.equal(isRefundRow(ROW), false);
  assert.equal(isRefundRow({ leadStep: { key: "refund_closed", label: "Refund · closed" } }), true);
  assert.equal(isRefundRow({ leadStep: { key: "plan_presented", label: "Plan presented" } }), false);
});

test("pager text and the last page", () => {
  assert.equal(pageRange(2, 25, 312), "Showing 26–50 of 312 jobs");
  assert.equal(pageRange(13, 25, 312), "Showing 301–312 of 312 jobs");
  assert.equal(pageRange(1, 25, 1), "Showing 1 of 1 job");
  assert.equal(pageRange(1, 100, 1500), "Showing 1–100 of 1,500 jobs");
  assert.equal(pageRange(1, 25, 0), "No jobs");
  assert.equal(lastPageOf(312, 25), 13);
  assert.equal(lastPageOf(300, 25), 12);
  assert.equal(lastPageOf(0, 25), 1);
});

test("export menu: counts, the cap, and the messages", () => {
  assert.equal(EXPORT_MAX_ROWS, 50_000);
  assert.deepEqual(exportItemOf("This list", 1234, false), {
    label: "This list (1,234 jobs)",
    disabled: false,
    note: null,
  });
  assert.equal(exportItemOf("This list", 1, false).label, "This list (1 job)");
  assert.deepEqual(exportItemOf("All three plans", 0, false), {
    label: "All three plans (0 jobs)",
    disabled: true,
    note: "No jobs to export",
  });
  // At the cap is fine; one more is refused before asking.
  assert.equal(exportItemOf("All three plans", 50_000, false).disabled, false);
  assert.deepEqual(exportItemOf("All three plans", 50_001, false), {
    label: "All three plans (50,001 jobs)",
    disabled: true,
    note: "Too many rows: narrow the filters",
  });
  assert.equal(exportItemOf("This list", 6, false, 5).note, "Too many rows: narrow the filters");
  // Unknown: wait while it loads; after a failed read the server judges.
  assert.deepEqual(exportItemOf("This list", null, true), { label: "This list", disabled: true, note: "Counting…" });
  assert.deepEqual(exportItemOf("This list", null, false), { label: "This list", disabled: false, note: null });

  assert.equal(preparingText(12345), "Preparing 12,345 jobs…");
  assert.equal(preparingText(1), "Preparing 1 job…");
  assert.equal(preparingText(null), "Preparing the file…");
  assert.equal(downloadedText(99, 120), "Downloaded 99 jobs");
  assert.equal(downloadedText(null, 1), "Downloaded 1 job");
  assert.equal(downloadedText(null, null), "Downloaded");

  const tooBig = Object.assign(new Error("60,000 rows match. Narrow the filter to at most 50,000 rows."), {
    status: 413,
  });
  assert.equal(exportFailureMessage(tooBig), tooBig.message);
  assert.equal(exportFailureMessage(Object.assign(new Error("Invalid recruiterId"), { status: 400 })), "Export failed. Try again.");
  assert.equal(exportFailureMessage(Object.assign(new Error("HTTP 500"), { status: 500 })), "Export failed. Try again.");
  assert.equal(exportFailureMessage(new Error("Network Error")), "Export failed. Try again.");
  assert.equal(exportFailureMessage(null), "Export failed. Try again.");
});
