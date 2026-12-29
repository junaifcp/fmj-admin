// Meta employer leads 2.1: list pills, filters from the URL, upload checks and the
// import summary.
// Run: node --test src/components/admin/employerLeads/employerLeadsFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  CITY_TABS,
  cityNamesLabel,
  cityPlaceLine,
  recheckedToast,
  sortCityPlaces,
  waitingLabel,
  CONVERSION_ERRORS,
  CONVERSION_REASONS,
  CONVERSION_STATES,
  CONVERSION_TABS,
  DEFAULT_TAB,
  PLAN_ORDER,
  WITH_ACCOUNT_TAB,
  errorLabel,
  hasConversion,
  hasPlans,
  importDoneToast,
  isChecking,
  isConversionTab,
  isNewOnlyStatus,
  leadJobTitle,
  leadPills,
  listStatusFor,
  planCounts,
  planPill,
  planStrip,
  planSummary,
  reasonLabel,
  statePill,
  tabCount,
  whyNot,
  allCount,
  fileProblem,
  importPlan,
  importSummary,
  answerLabel,
  importToast,
  leadStatusPill,
  linkedViaLabel,
  LIST_TABS,
  readListParams,
  roleCityLine,
  rowStatusPill,
  salaryRange,
} from "./employerLeadsFormat.ts";

const counts = (over: Partial<Record<string, number>> = {}) => ({
  total: 0, new: 0, already_imported: 0, duplicate_phone: 0, existing_employer: 0, existing_claimed: 0, invalid: 0,
  ...over,
});

test("status pill per lead state", () => {
  const base = { stage: "open" as const, step: "not_contacted", stepLabel: "Not contacted", jobsPosted: 0 };
  assert.deepEqual(leadStatusPill({ ...base, status: "on_desk" }), { label: "On desk", tone: "blue" });
  assert.deepEqual(leadStatusPill({ ...base, status: "taken" }), { label: "Not contacted", tone: "gray" });
  assert.deepEqual(leadStatusPill({ ...base, status: "taken", step: "follow_up", stepLabel: "Follow up" }), {
    label: "Follow up",
    tone: "amber",
  });
  assert.deepEqual(
    leadStatusPill({ ...base, status: "taken", stage: "closed", step: "spam", stepLabel: "Spam" }),
    { label: "Closed · Spam", tone: "gray" },
  );
  // Recruiter posting removal 3.1: a linked lead reads how it was linked.
  assert.deepEqual(leadStatusPill({ ...base, status: "account_created", linkedVia: "signup" }), {
    label: "Signed up",
    tone: "green",
  });
  assert.equal(leadStatusPill({ ...base, status: "account_created", linkedVia: "recruiter" }).label, "Linked");
  assert.equal(leadStatusPill({ ...base, status: "account_created", linkedVia: null }).label, "Account created");
  assert.equal(leadStatusPill({ ...base, status: "account_created" }).label, "Account created");
  assert.equal(leadStatusPill({ ...base, status: "account_created", jobsPosted: 2 }).label, "Job posted");
  assert.equal(
    leadStatusPill({ ...base, status: "account_created", linkedVia: "signup", jobsPosted: 1 }).label,
    "Job posted",
  );
  assert.equal(leadStatusPill({ ...base, status: "merged" }).tone, "violet");
  assert.equal(leadStatusPill({ ...base, status: "removed" }).label, "Removed");
});

test("linked via, and the Signed up tab (value unchanged)", () => {
  assert.equal(linkedViaLabel("signup"), "Employer sign-up");
  assert.equal(linkedViaLabel("recruiter"), "Recruiter");
  assert.equal(linkedViaLabel(null), "Recruiter-created account");
  assert.equal(linkedViaLabel(undefined), "Recruiter-created account");
  assert.deepEqual(
    LIST_TABS.find((t) => t.key === "account_created"),
    { key: "account_created", label: "Signed up" },
  );
  assert.equal(LIST_TABS.some((t) => t.label === "Account created"), false);
});

test("allCount counts each lead once", () => {
  assert.equal(
    allCount({ on_desk: 4, taken: 2, closed: 1, account_created: 3, job_posted: 2, merged: 1, removed: 1 }),
    12,
  );
  assert.equal(allCount(undefined), 0);
});

test("salary range and the role line", () => {
  assert.equal(salaryRange(16000, 18000), "₹16,000–₹18,000");
  assert.equal(salaryRange(13000, 13000), "₹13,000");
  assert.equal(salaryRange(null, 20000), "Up to ₹20,000");
  assert.equal(salaryRange(25000, null), "From ₹25,000");
  assert.equal(salaryRange(null, null), null);
  assert.equal(salaryRange(150000, 200000), "₹1,50,000–₹2,00,000");
  assert.equal(roleCityLine({ role: "Cook", city: "Surat" }), "Cook · Surat");
  assert.equal(roleCityLine({ role: null, city: " " }), "—");
});

test("readListParams keeps good values only", () => {
  const p = readListParams(
    new URLSearchParams(
      "status=job_posted&q=%20beta%20&from=2026-12-01&to=bad&recruiter=0123456789abcdef01234567&batch=nope&page=3",
    ),
  );
  assert.deepEqual(p, {
    status: "job_posted",
    q: "beta",
    campaign: undefined,
    recruiterId: "0123456789abcdef01234567",
    reason: undefined,
    holdFor: undefined,
    batchId: undefined,
    from: "2026-12-01",
    to: undefined,
    page: 3,
  });
  assert.equal(readListParams(new URLSearchParams("status=whatever&page=-2")).status, undefined);
  assert.equal(readListParams(new URLSearchParams("page=-2")).page, 1);
});

test("fileProblem", () => {
  assert.equal(fileProblem({ name: "Leads.XLSX", size: 10 }), null);
  assert.equal(fileProblem({ name: "leads.csv", size: 10 }), null);
  assert.equal(fileProblem({ name: "leads.pdf", size: 10 }), "Upload an .xlsx or .csv file.");
  assert.equal(fileProblem({ name: "leads.csv", size: 0 }), "This file is empty.");
  assert.equal(fileProblem({ name: "leads.csv", size: 5 * 1024 * 1024 + 1 }), "This file is larger than 5 MB.");
});

test("row status pills", () => {
  assert.deepEqual(rowStatusPill("invalid"), { label: "Not valid", tone: "red" });
  assert.equal(rowStatusPill("duplicate_phone").label, "Same phone again");
});

test("import plan and toast", () => {
  const c = counts({ total: 8, new: 3, existing_employer: 1, existing_claimed: 1, duplicate_phone: 1, already_imported: 1, invalid: 1 });
  const p = importPlan(c);
  assert.equal(p.buttonLabel, "Import 5 leads");
  assert.equal(p.canImport, true);
  assert.deepEqual(importToast(c), {
    title: "Imported 5 leads · 2 skipped",
    description:
      "1 lead went to the recruiter holding the company. 1 form added to an open lead with the same phone.",
  });
  const none = counts({ total: 2, already_imported: 2 });
  assert.equal(importPlan(none).canImport, false);
  assert.equal(importPlan(none).buttonLabel, "Nothing to import");
  assert.equal(importPlan(counts({ duplicate_phone: 1 })).buttonLabel, "Import");
  assert.deepEqual(importToast(counts({ new: 1 })), { title: "Imported 1 lead · 0 skipped", description: undefined });
});

test("import summary agrees in number", () => {
  assert.equal(
    importSummary(counts({ total: 6, new: 3, existing_claimed: 1, duplicate_phone: 1, already_imported: 1 })),
    "3 go to the Job desk. 1 goes to the recruiter already holding the company. 1 is added to an open lead with the same phone. 1 is skipped."
  );
  assert.equal(importSummary(counts({ total: 3, new: 1, invalid: 2 })), "1 goes to the Job desk. 2 are skipped.");
});

test("answer labels", () => {
  assert.equal(answerLabel("do_you_offer_food?"), "Do you offer food?");
  assert.equal(answerLabel("how_many_staff__needed"), "How many staff needed");
  assert.equal(answerLabel("Already nice"), "Already nice");
});

// ── Employer lead conversion 4.1 ───────────────────────────────────────────────

test("every plan, reason, state and error has a label", () => {
  assert.deepEqual(
    PLAN_ORDER.map((p) => planPill(p).label),
    [
      "Create account, company and job",
      "Add job to their company",
      "Needs review",
      "Still checking",
      "Same phone as an open lead",
      "Already imported",
      "Not valid",
    ],
  );
  assert.deepEqual(
    CONVERSION_REASONS.map((r) => reasonLabel(r)),
    [
      "No email",
      "Email is used by another kind of account",
      "Email belongs to a deleted account",
      "No company name",
      "No job role",
      "Job role is not clear",
      "City not found",
      "City is too broad",
      "City is outside India",
      "Could not check, will try again",
    ],
  );
  assert.deepEqual(
    CONVERSION_STATES.map((s) => statePill(s).label),
    ["Still checking", "Needs review", "Ready", "Queued", "Converting", "Converted", "Failed"],
  );
  assert.equal(statePill("checking").tone, "gray");
  assert.equal(statePill("failed").tone, "red");
  for (const e of CONVERSION_ERRORS) assert.ok(errorLabel(e).length > 10, e);
  assert.equal(new Set(CONVERSION_ERRORS.map((e) => errorLabel(e))).size, CONVERSION_ERRORS.length);
  // A value this build does not know is shown as it is, never as a blank.
  assert.equal(planPill("later_plan").label, "later_plan");
  assert.equal(reasonLabel("later_reason"), "later_reason");
  assert.equal(statePill("later_state").label, "later_state");
  assert.equal(errorLabel("later_error"), "Something went wrong");
  assert.equal(errorLabel(null), "Something went wrong");
});

test("tabs: the order of locked 44, the default, and what an older backend is asked for", () => {
  assert.deepEqual(
    CONVERSION_TABS.map((t) => t.label),
    ["Needs review", "Ready", "Converting", "Converted", "Existing", "Closed", "Removed", "On desk", "Taken"],
  );
  assert.deepEqual(
    CONVERSION_TABS.filter((t) => t.legacy).map((t) => t.key),
    ["on_desk", "taken"],
  );
  assert.equal(DEFAULT_TAB, "needs_review");
  assert.equal(isConversionTab("ready"), true);
  assert.equal(isConversionTab("account_created"), false);
  assert.equal(isNewOnlyStatus("existing"), true);
  assert.equal(isNewOnlyStatus("closed"), false);

  // With the conversion tabs: no status means the default tab; a chosen one is kept.
  assert.equal(listStatusFor(undefined, true), "needs_review");
  assert.equal(listStatusFor("taken", true), "taken");
  assert.equal(listStatusFor("job_seeker", true), "job_seeker");
  // An older backend: no status is every lead, and it is never asked for a tab it lacks.
  assert.equal(listStatusFor(undefined, false), undefined);
  assert.equal(listStatusFor("on_desk", false), "on_desk");
  assert.equal(listStatusFor("needs_review", false), undefined);
  assert.equal(listStatusFor("converted", false), undefined);

  const list = {
    counts: { on_desk: 4, taken: 2, closed: 1, account_created: 32, job_posted: 9, merged: 1, removed: 1 },
    tabCounts: { needs_review: 7, ready: 3, converting: 0, converted: 5 },
  };
  assert.equal(tabCount(list, "needs_review"), 7);
  assert.equal(tabCount(list, "converting"), 0);
  assert.equal(tabCount(list, "existing"), 0);
  assert.equal(tabCount(list, WITH_ACCOUNT_TAB.key), 32);
  assert.equal(tabCount({ ...list, tabCounts: null }, "ready"), 0);
  assert.equal(tabCount(undefined, "ready"), 0);

  // The new URL filters.
  const p = readListParams(
    new URLSearchParams("status=needs_review&reason=place_not_found&holder=0123456789abcdef01234567"),
  );
  assert.equal(p.status, "needs_review");
  assert.equal(p.reason, "place_not_found");
  assert.equal(p.holdFor, "0123456789abcdef01234567");
  const bad = readListParams(new URLSearchParams("status=converted&reason=nope&holder=1"));
  assert.equal(bad.status, "converted");
  assert.equal(bad.reason, undefined);
  assert.equal(bad.holdFor, undefined);
});

test("the Status cell: the conversion state while a lead waits, its status otherwise", () => {
  const base = { stage: "open" as const, step: "not_contacted", stepLabel: "Not contacted", jobsPosted: 0 };
  const conv = (state: string, jobId: string | null = null) => ({ state, jobId }) as never;

  // A lead of the new flow.
  assert.deepEqual(leadPills({ ...base, status: "pending", conversion: conv("needs_review") }), {
    main: { label: "Needs review", tone: "amber" },
    sub: null,
  });
  assert.deepEqual(leadPills({ ...base, status: "pending", conversion: conv("checking") }).main, {
    label: "Still checking",
    tone: "gray",
  });
  assert.equal(leadPills({ ...base, status: "pending", conversion: conv("failed") }).main.label, "Failed");
  assert.equal(leadPills({ ...base, status: "pending", conversion: null }).main.label, "Waiting");
  // The old flow's leads say where they are, under the state.
  assert.deepEqual(leadPills({ ...base, status: "on_desk", conversion: conv("ready") }), {
    main: { label: "Ready", tone: "blue" },
    sub: "On desk",
  });
  assert.deepEqual(
    leadPills({ ...base, status: "taken", step: "follow_up", stepLabel: "Follow up", conversion: conv("needs_review") }),
    { main: { label: "Needs review", tone: "amber" }, sub: "Follow up" },
  );
  // Never checked (every lead imported before the conversion): as before.
  assert.deepEqual(leadPills({ ...base, status: "on_desk" }), { main: { label: "On desk", tone: "blue" }, sub: null });
  // Not waiting: the status, whatever the stored state says.
  assert.deepEqual(
    leadPills({ ...base, status: "taken", stage: "closed", step: "spam", stepLabel: "Spam", conversion: conv("ready") }),
    { main: { label: "Closed · Spam", tone: "gray" }, sub: null },
  );
  assert.equal(leadPills({ ...base, status: "removed", conversion: conv("ready") }).main.label, "Removed");
  assert.equal(leadPills({ ...base, status: "closed", conversion: conv("needs_review") }).main.label, "Closed");
  assert.deepEqual(
    leadPills({ ...base, status: "account_created", linkedVia: "import", jobsPosted: 1, conversion: conv("converted", "j1") })
      .main,
    { label: "Converted", tone: "green" },
  );
  assert.equal(
    leadPills({ ...base, status: "merged", conversion: conv("converted", "j1") }).main.label,
    "Job added",
  );
  assert.equal(leadPills({ ...base, status: "merged", conversion: conv("converted") }).main.label, "Job already open");
  assert.equal(leadPills({ ...base, status: "merged", conversion: conv("ready") }).main.label, "Merged into a company");
  assert.equal(leadPills({ ...base, status: "account_created", linkedVia: "signup" }).main.label, "Signed up");
  assert.equal(linkedViaLabel("import"), "Created from the lead");

  assert.equal(isChecking({ conversion: conv("checking") }), true);
  assert.equal(isChecking({ conversion: conv("ready") }), false);
  assert.equal(isChecking({}), false);
  assert.equal(hasConversion([{}, { conversion: null }]), false);
  assert.equal(hasConversion([{}, { conversion: conv("ready") }]), true);

  // Job title: the posted job's, else the clean title of the check.
  const title = { text: " Cashier ", source: "ai", titleId: null, others: [] };
  assert.equal(
    leadJobTitle({ job: { id: "j", title: "Cashier (Bakery)", status: "active" }, conversion: { title } as never }),
    "Cashier (Bakery)",
  );
  assert.equal(leadJobTitle({ job: null, conversion: { title } as never }), "Cashier");
  assert.equal(leadJobTitle({ conversion: null }), null);
  assert.equal(leadJobTitle({}), null);
});

test("upload preview: plans, the count strip, Why not and the toast", () => {
  const rows = [
    { plan: "convert" },
    { plan: "convert" },
    { plan: "add_job" },
    { plan: "needs_review", reasons: ["no_email", "place_not_found"], message: null },
    { plan: "fold", reasons: [], message: "Same phone as an open lead." },
    { plan: "invalid", reasons: [], message: "No phone number." },
    { plan: "already_imported", message: null },
  ] as never[];
  assert.equal(hasPlans({ rows }), true);
  assert.deepEqual(planCounts(rows), {
    convert: 2,
    add_job: 1,
    needs_review: 1,
    checking: 0,
    fold: 1,
    already_imported: 1,
    invalid: 1,
  });
  assert.equal(planStrip(rows), "2 to create · 1 to add a job · 1 needs review");
  assert.equal(
    planStrip([{ plan: "needs_review" }, { plan: "needs_review" }, { plan: "checking" }] as never[]),
    "0 to create · 0 to add a job · 2 need review · 1 still checking",
  );
  assert.equal(whyNot(rows[3]), "No email · City not found");
  assert.equal(whyNot(rows[4]), "Same phone as an open lead.");
  assert.equal(whyNot(rows[5]), "No phone number.");
  assert.equal(whyNot(rows[6]), "");
  // A ready row has no "why not", whatever note the server sent with it.
  assert.equal(whyNot({ plan: "add_job", reasons: [], message: "Already on FitMyJob." }), "");
  assert.equal(
    planSummary(rows),
    "3 are ready to convert. 1 waits under Needs review. 1 is added to an open lead with the same phone. 2 are skipped.",
  );

  const c = counts({ total: 7, new: 4, existing_employer: 1, duplicate_phone: 1, invalid: 1, already_imported: 1 });
  assert.deepEqual(importDoneToast({ counts: c, rows, queued: 3 }), {
    title: "3 leads are being converted.",
    description: undefined,
  });
  assert.equal(importDoneToast({ counts: c, rows, queued: 1 }).title, "1 lead is being converted.");
  assert.equal(
    importDoneToast({ counts: c, rows, queued: 0 }).title,
    "Imported. Conversion is off, so nothing was created.",
  );
  // Nothing was ready: the plain count.
  assert.equal(
    importDoneToast({ counts: counts({ total: 2, new: 1, invalid: 1 }), rows: [rows[3], rows[5]], queued: 0 }).title,
    "Imported 1 lead · 1 skipped",
  );
  // An older backend (no plan on any row): the old preview and the old toast.
  const old = [{}, {}] as never[];
  assert.equal(hasPlans({ rows: old }), false);
  assert.deepEqual(importDoneToast({ counts: c, rows: old }), importToast(c));
});

test("City names: tabs, order, labels (4.3)", () => {
  assert.deepEqual(
    CITY_TABS.map((t) => `${t.key}:${t.label}`),
    ["unresolved:Not found", "admin:Set by us", "auto:Found"],
  );
  // Most waiting first; equal counts keep the server's order.
  const rows = [
    { key: "a", waiting: 0 },
    { key: "b", waiting: 7 },
    { key: "c", waiting: 2 },
    { key: "d", waiting: 7 },
    { key: "e", waiting: 0 },
  ];
  assert.deepEqual(
    sortCityPlaces(rows).map((r) => r.key),
    ["b", "d", "c", "a", "e"],
  );
  assert.deepEqual(rows.map((r) => r.key), ["a", "b", "c", "d", "e"], "the input is left as it was");

  assert.equal(waitingLabel(0), "No lead waiting");
  assert.equal(waitingLabel(1), "1 lead waiting");
  assert.equal(waitingLabel(12), "12 leads waiting");
  assert.equal(recheckedToast(1), "1 lead checked again.");
  assert.equal(recheckedToast(0), "0 leads checked again.");
  assert.equal(recheckedToast(14), "14 leads checked again.");

  assert.equal(cityPlaceLine({ status: "unresolved", reason: "place_not_found", label: null }), "City not found");
  assert.equal(cityPlaceLine({ status: "unresolved", reason: null, label: null }), "City not found");
  assert.equal(
    cityPlaceLine({ status: "unresolved", reason: "place_too_broad", label: "Kerala, India" }),
    "City is too broad · Google found: Kerala, India",
  );
  assert.equal(
    cityPlaceLine({ status: "unresolved", reason: "place_outside_india", label: "Dubai, UAE" }),
    "City is outside India · Google found: Dubai, UAE",
  );
  assert.equal(cityPlaceLine({ status: "admin", reason: null, label: "Thiruvananthapuram, Kerala" }), "Thiruvananthapuram, Kerala");
  assert.equal(cityPlaceLine({ status: "auto", reason: null, label: "Kochi, Kerala" }), "Kochi, Kerala");

  assert.equal(cityNamesLabel(12), "City names (12)");
  assert.equal(cityNamesLabel(0), "City names (0)");
  assert.equal(cityNamesLabel(null), "City names");
  assert.equal(cityNamesLabel(undefined), "City names");
});
