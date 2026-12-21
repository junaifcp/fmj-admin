// Admin Matching & conversion 3.1: the page URL ⇄ state, and the API query.
// 3.2: the filter panel's draft, Clear all, statuses and titles. 3.3: the table's query.
// 3.4: the export's query.
// Run (Node 22.18+ strips the types itself):
//   node --test src/components/admin/conversion/conversionUrl.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  CONVERSION_DEFAULTS,
  CONVERSION_URL_KEYS,
  type ConversionState,
  MAX_TITLES,
  addDays,
  applyDraft,
  clearFilters,
  customRangeError,
  draftFromUrl,
  exportApiQuery,
  istToday,
  jobsApiQuery,
  readConversionUrl,
  rebaseDraft,
  resolvePreset,
  sameDraft,
  titleKey,
  toApiQuery,
  toggleStatus,
  toggleTitle,
  withChange,
  writeConversionUrl,
} from "./conversionUrl.ts";

const TODAY = "2026-12-21";
const read = (qs: string) => readConversionUrl(new URLSearchParams(qs), TODAY);
const state = (patch: Partial<ConversionState> = {}): ConversionState => ({
  ...CONVERSION_DEFAULTS,
  status: [...CONVERSION_DEFAULTS.status],
  titles: [],
  ...patch,
});

/** api-contract "Shared query parameters" plus the /jobs extras. */
const CONTRACT_PARAMS = new Set([
  "range",
  "from",
  "to",
  "plan",
  "status",
  "titles",
  "refund",
  "postedBy",
  "recruiterId",
  "q",
  "min",
  "hasMatches",
  "page",
  "limit",
  "sort",
]);

test("the defaults give a clean URL, and a clean URL gives the defaults", () => {
  assert.equal(writeConversionUrl(state()).toString(), "");
  assert.deepEqual(read(""), state());
  assert.equal(CONVERSION_DEFAULTS.range, "30d");
  assert.deepEqual(CONVERSION_DEFAULTS.status, ["active", "paused", "closed"]);
  assert.equal(CONVERSION_DEFAULTS.min, 80);
  assert.equal(CONVERSION_DEFAULTS.sort, "posted");
  assert.equal(CONVERSION_DEFAULTS.limit, 25);
  // Written out in full, the defaults still read back clean.
  const spelled = "range=30d&status=closed,active,paused&min=80&sort=posted&page=1&limit=25&refund=any";
  assert.equal(writeConversionUrl(read(spelled)).toString(), "");
});

test("every key round-trips", () => {
  const full = state({
    plan: "hire_assist",
    range: "custom",
    from: "2026-11-01",
    to: "2026-12-20",
    status: ["active", "removed"],
    titles: ["sales executive", "c++ developer", "a, b & c", "100% remote"],
    refund: "refund",
    postedBy: "recruiter",
    recruiterId: "0123456789abcdef01234567",
    q: "kitchen",
    min: 65,
    hasMatches: true,
    sort: "matches",
    page: 3,
    limit: 100,
  });
  const p = writeConversionUrl(full);
  assert.deepEqual([...p.keys()], [...CONVERSION_URL_KEYS], "every key, in order");
  assert.deepEqual(read(p.toString()), full);
  // Spaces read plainly in the address bar; a comma inside a key stays inside it.
  assert.match(p.toString(), /titles=sales\+executive%2Cc%2B%2B\+developer%2Ca%252C\+b/);

  for (const preset of ["today", "7d", "this_month", "last_month", "all"] as const) {
    const s = state({ range: preset });
    assert.deepEqual(read(writeConversionUrl(s).toString()), s, preset);
  }
  for (const refund of ["refund", "not_refund"] as const) {
    assert.equal(read(writeConversionUrl(state({ refund })).toString()).refund, refund);
  }
  for (const sort of ["matches", "applied"] as const) {
    assert.equal(read(writeConversionUrl(state({ sort })).toString()).sort, sort);
  }
  for (const limit of [50, 100]) {
    assert.equal(read(writeConversionUrl(state({ limit })).toString()).limit, limit);
  }
  assert.equal(read(writeConversionUrl(state({ min: 0 })).toString()).min, 0);
  assert.equal(read(writeConversionUrl(state({ min: 100 })).toString()).min, 100);
});

test("bad values fall back to the default", () => {
  assert.deepEqual(
    read(
      "plan=gold&range=year&status=open,deleted&refund=maybe&postedBy=admin&recruiterId=abc" +
        "&min=82&hasMatches=yes&sort=title&page=0&limit=30",
    ),
    state(),
  );
  assert.equal(read("min=105").min, 80);
  assert.equal(read("min=-5").min, 80);
  assert.equal(read("min=8.5").min, 80);
  assert.equal(read("page=-2").page, 1);
  assert.equal(read("page=2.5").page, 1);
  assert.deepEqual(read("status=paused,bogus,active").status, ["active", "paused"], "unknown items dropped");
  assert.equal(read("recruiterId=0123456789ABCDEF01234567").recruiterId, "0123456789abcdef01234567");
  assert.equal(read("recruiterId=0123456789abcdef0123456").recruiterId, null, "23 characters");
  assert.equal(read(`q=${"x".repeat(150)}`).q.length, 100);
  assert.equal(read("q=%20%20").q, "");

  // Custom needs a usable From–To, else the 30-day default.
  assert.equal(read("range=custom").range, "30d");
  assert.equal(read("range=custom&from=2026-12-01").range, "30d");
  assert.equal(read("range=custom&from=2026-12-10&to=2026-12-01").range, "30d", "From after To");
  assert.equal(read("range=custom&from=2026-12-01&to=2026-12-22").range, "30d", "a future day");
  assert.equal(read("range=custom&from=2025-12-20&to=2026-12-21").range, "30d", "367 days");
  assert.equal(read("range=custom&from=2026-02-30&to=2026-03-02").range, "30d", "not a real day");
  assert.deepEqual(
    read("range=custom&from=2025-12-21&to=2026-12-21"),
    state({ range: "custom", from: "2025-12-21", to: "2026-12-21" }),
    "366 days, today included",
  );
  // From and To go only with Custom.
  assert.deepEqual(read("range=7d&from=2026-12-01&to=2026-12-02"), state({ range: "7d" }));
});

test("titles: folded like the server, no repeats, no empties, at most 50", () => {
  assert.deepEqual(read("titles=Sales%20Executive%20,sales++executive.,,%2C").titles, ["sales executive"]);
  assert.deepEqual(read("titles=100%").titles, ["100%"], "a bare % is taken as it is");
  const many = Array.from({ length: 60 }, (_, i) => `title ${i}`).join(",");
  assert.equal(read(`titles=${encodeURIComponent(many)}`).titles.length, 50);
  assert.equal(titleKey("  Sales   Executive -– "), "sales executive");
  assert.equal(titleKey("C++"), "c++");
  assert.equal(titleKey("Developer (C#)"), "developer (c#)");
  assert.equal(titleKey(null), "");
});

test("a filter change resets the page", () => {
  const onPage3 = state({ page: 3 });
  for (const patch of [
    { plan: "smart_hire" },
    { range: "7d" },
    { status: ["active"] },
    { titles: ["accountant"] },
    { refund: "refund" },
    { postedBy: "employer" },
    { recruiterId: "0123456789abcdef01234567" },
    { q: "sales" },
    { hasMatches: true },
    { sort: "applied" },
    { limit: 50 },
  ] as Partial<ConversionState>[]) {
    assert.equal(withChange(onPage3, patch).page, 1, JSON.stringify(patch));
  }
  assert.equal(withChange(onPage3, { page: 4 }).page, 4, "a page move keeps its page");
  // The threshold alone changes no row while sorted by date: the page stays.
  assert.equal(withChange(onPage3, { min: 60 }).page, 3);
  assert.equal(withChange(state({ page: 3, sort: "matches" }), { min: 60 }).page, 1);
  assert.equal(withChange(state({ page: 3, hasMatches: true }), { min: 60 }).page, 1);
  // Leaving Custom drops From and To.
  const custom = state({ range: "custom", from: "2026-12-01", to: "2026-12-05" });
  assert.deepEqual(withChange(custom, { range: "all" }), state({ range: "all" }));
});

test("toApiQuery uses the api-contract names and values", () => {
  const base = toApiQuery(state());
  assert.deepEqual(base, { range: "30d", status: "active,paused,closed", min: "80" });

  const full = state({
    plan: "smart_hire",
    range: "custom",
    from: "2026-11-01",
    to: "2026-12-20",
    status: ["removed", "active"],
    titles: ["a, b", "sales executive"],
    refund: "not_refund",
    postedBy: "employer",
    recruiterId: "0123456789abcdef01234567",
    q: "  chef ",
    min: 90,
    hasMatches: true,
    sort: "applied",
    page: 2,
    limit: 50,
  });
  const jobs = toApiQuery(full, { plan: true, paging: true });
  for (const k of Object.keys(jobs)) assert.ok(CONTRACT_PARAMS.has(k), `${k} is in the contract`);
  assert.deepEqual(jobs, {
    range: "custom",
    from: "2026-11-01",
    to: "2026-12-20",
    plan: "smart_hire",
    status: "active,removed",
    titles: "a%2C%20b,sales%20executive",
    refund: "not_refund",
    postedBy: "employer",
    recruiterId: "0123456789abcdef01234567",
    q: "chef",
    min: "90",
    hasMatches: "1",
    sort: "applied",
    page: "2",
    limit: "50",
  });
  // The server splits on "," and decodes each item: the comma inside a key survives.
  assert.deepEqual(jobs.titles.split(",").map(decodeURIComponent), ["a, b", "sales executive"]);

  // /summary: no plan and no paging, so a card click or a page move doesn't refetch it.
  const summary = toApiQuery(full);
  assert.equal(summary.plan, undefined);
  assert.equal(summary.page, undefined);
  assert.equal(summary.sort, undefined);
  assert.deepEqual(toApiQuery(withChange(full, { plan: "free_post", page: 1 })), summary);
});

test("IST days and the custom range rules", () => {
  assert.equal(istToday(new Date("2026-12-20T18:29:59Z")), "2026-12-20");
  assert.equal(istToday(new Date("2026-12-20T18:30:00Z")), "2026-12-21", "midnight IST");
  assert.equal(addDays("2026-12-01", -1), "2026-11-30");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(customRangeError("2026-12-01", "2026-12-21", TODAY), null);
  assert.equal(customRangeError(null, "2026-12-21", TODAY), "Pick both dates.");
  assert.equal(customRangeError("2026-12-05", "2026-12-01", TODAY), "From must be on or before To.");
  assert.equal(customRangeError("2026-12-01", "2026-12-22", TODAY), "Dates can't be in the future.");
  assert.equal(customRangeError(addDays(TODAY, -365), TODAY, TODAY), null);
  assert.equal(customRangeError(addDays(TODAY, -366), TODAY, TODAY), "Pick at most 366 days.");
});

// ---------------------------------------------------------------------------
// 3.2: the filter panel's draft
// ---------------------------------------------------------------------------

test("draft → URL → draft round trip, and Apply resets the page", () => {
  const start = state({ plan: "free_post", sort: "applied", page: 4, min: 70, q: "chef" });
  const draft = {
    ...draftFromUrl(start),
    range: "custom" as const,
    from: "2026-12-01",
    to: "2026-12-14",
    status: ["active", "removed"] as ConversionState["status"],
    titles: ["sales executive", "a, b"],
    refund: "not_refund" as const,
    postedBy: "employer" as const,
    recruiterId: "0123456789abcdef01234567",
    hasMatches: true,
  };
  const applied = applyDraft(start, draft);
  assert.equal(applied.page, 1);
  assert.equal(applied.plan, "free_post", "the card stays");
  assert.equal(applied.sort, "applied", "the sort stays");
  assert.equal(applied.min, 70, "the slider is not in the draft");
  assert.equal(applied.q, "chef", "nor the search");
  const back = draftFromUrl(read(writeConversionUrl(applied).toString()));
  assert.deepEqual(back, draft);
  assert.ok(sameDraft(back, draft));
  assert.ok(!sameDraft(back, { ...draft, hasMatches: false }));
  assert.ok(!sameDraft(back, { ...draft, to: "2026-12-13" }));
  // Picking a preset after Custom: From and To go.
  const preset = applyDraft(applied, { ...draftFromUrl(applied), range: "7d" });
  assert.equal(preset.from, null);
  assert.equal(writeConversionUrl(preset).get("range"), "7d");
  assert.equal(writeConversionUrl(preset).has("from"), false);
});

test("Clear all gives a clean URL (keeping the card, sort and page size)", () => {
  const busy = read(
    "range=all&status=removed&titles=accountant&refund=refund&postedBy=recruiter" +
      "&recruiterId=0123456789abcdef01234567&q=x&min=40&hasMatches=1&page=3",
  );
  assert.equal(writeConversionUrl(clearFilters(busy)).toString(), "");
  const withView = read("plan=smart_hire&sort=matches&limit=100&titles=accountant&page=2");
  assert.equal(writeConversionUrl(clearFilters(withView)).toString(), "plan=smart_hire&sort=matches&limit=100");
});

test("the last status can't be unticked; statuses stay in order", () => {
  assert.deepEqual(toggleStatus(["active"], "active", false), ["active"]);
  assert.deepEqual(toggleStatus(["active", "paused"], "active", false), ["paused"]);
  assert.deepEqual(toggleStatus(["closed"], "active", true), ["active", "closed"]);
  assert.deepEqual(toggleStatus(["active"], "active", true), ["active"], "no repeat");
});

test("titles: pick, drop, at most 50", () => {
  assert.deepEqual(toggleTitle([], "accountant", true), ["accountant"]);
  assert.deepEqual(toggleTitle(["accountant"], "accountant", true), ["accountant"]);
  assert.deepEqual(toggleTitle(["accountant", "chef"], "accountant", false), ["chef"]);
  const full = Array.from({ length: MAX_TITLES }, (_, i) => `t${i}`);
  assert.equal(toggleTitle(full, "one more", true).length, MAX_TITLES);
});

test("a URL change under an open draft keeps the other unapplied picks", () => {
  const applied = draftFromUrl(state());
  const draft = { ...applied, titles: ["chef"], refund: "refund" as const };
  // The header's date control moved to 7 days.
  const after = { ...applied, range: "7d" as const };
  assert.deepEqual(rebaseDraft(draft, applied, after), { ...draft, range: "7d", from: null, to: null });
  // A chip × cleared the recruiter while the draft had a new title.
  const before2 = { ...applied, recruiterId: "0123456789abcdef01234567" };
  const draft2 = { ...before2, titles: ["chef"] };
  assert.deepEqual(rebaseDraft(draft2, before2, applied), { ...draft2, recruiterId: null });
  // Custom days move together.
  const c1 = { ...applied, range: "custom" as const, from: "2026-12-01", to: "2026-12-05" };
  const c2 = { ...c1, to: "2026-12-09" };
  assert.deepEqual(rebaseDraft({ ...c1, hasMatches: true }, c1, c2), { ...c2, hasMatches: true });
});

test("presets resolve to the server's IST days", () => {
  // conversionRules resolveRange: today, the last 7 / 30 days with today, the 1st to today, last month.
  assert.deepEqual(resolvePreset("today", TODAY), { from: TODAY, to: TODAY });
  assert.deepEqual(resolvePreset("7d", TODAY), { from: "2026-12-15", to: TODAY });
  assert.deepEqual(resolvePreset("30d", TODAY), { from: "2026-11-22", to: TODAY });
  assert.deepEqual(resolvePreset("this_month", TODAY), { from: "2026-12-01", to: TODAY });
  assert.deepEqual(resolvePreset("last_month", TODAY), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(resolvePreset("last_month", "2026-01-15"), { from: "2025-12-01", to: "2025-12-31" });
  assert.deepEqual(resolvePreset("last_month", "2024-03-31"), { from: "2024-02-01", to: "2024-02-29" });
  assert.deepEqual(resolvePreset("all", TODAY), { from: null, to: null });
});

test("the table's query sends min only when it changes the rows", () => {
  const base: ConversionState = { ...CONVERSION_DEFAULTS, plan: "free_post", min: 90, page: 2 };
  const posted = jobsApiQuery(base);
  assert.equal(posted.min, undefined);
  assert.equal(posted.plan, "free_post");
  assert.equal(posted.sort, "posted");
  assert.equal(posted.page, "2");
  assert.equal(posted.limit, "25");
  assert.equal(jobsApiQuery({ ...base, sort: "applied" }).min, undefined);
  assert.equal(jobsApiQuery({ ...base, sort: "matches" }).min, "90");
  assert.equal(jobsApiQuery({ ...base, hasMatches: true }).min, "90");
  assert.equal(jobsApiQuery({ ...base, hasMatches: true }).hasMatches, "1");
  // The summary still gets min (the cards' "N have ≥X% matches").
  assert.equal(toApiQuery(base).min, "90");
  // A slider move under the posted sort keeps the page and the query.
  const moved = withChange(base, { min: 70 });
  assert.equal(moved.page, 2);
  assert.deepEqual(jobsApiQuery(moved), posted);
});

test("the export's query: the applied view, every page, the committed min", () => {
  const view: ConversionState = {
    ...CONVERSION_DEFAULTS,
    range: "custom",
    from: "2026-12-01",
    to: "2026-12-14",
    plan: "hire_assist",
    status: ["active", "removed"],
    titles: ["sales executive", "teacher, primary"],
    refund: "not_refund",
    postedBy: "recruiter",
    recruiterId: "a00000000000000000000002",
    q: " acme ",
    min: 90,
    hasMatches: true,
    sort: "matches",
    page: 3,
    limit: 100,
  };
  const list = exportApiQuery(view, "list");
  assert.deepEqual(list, {
    range: "custom",
    from: "2026-12-01",
    to: "2026-12-14",
    plan: "hire_assist",
    status: "active,removed",
    titles: "sales%20executive,teacher%2C%20primary",
    refund: "not_refund",
    postedBy: "recruiter",
    recruiterId: "a00000000000000000000002",
    q: "acme",
    min: "90",
    hasMatches: "1",
    sort: "matches",
  });
  for (const k of Object.keys(list)) assert.ok(CONTRACT_PARAMS.has(k), k);
  // Every filter of the table's own query, without its paging.
  const { page: _page, limit: _limit, ...tableFilters } = jobsApiQuery(view);
  assert.deepEqual(list, tableFilters);

  // "All three plans": the same, with no plan.
  const { plan: _plan, ...rest } = list;
  assert.deepEqual(exportApiQuery(view, "all"), rest);

  // min is always sent (the file's Matching column), even when the table leaves it out.
  const posted = { ...view, sort: "posted" as const, hasMatches: false };
  assert.equal(jobsApiQuery(posted).min, undefined);
  assert.equal(exportApiQuery(posted, "list").min, "90");
  assert.equal(exportApiQuery(posted, "list").sort, "posted");
  assert.equal(exportApiQuery(state(), "all").min, "80");

  // The panel's draft is not the view: an unapplied pick doesn't reach the file.
  const draft = { ...draftFromUrl(view), refund: "refund" as const, min: 40 };
  assert.equal(exportApiQuery(view, "list").refund, "not_refund");
  assert.equal(exportApiQuery(applyDraft(view, draft), "list").refund, "refund");
});
