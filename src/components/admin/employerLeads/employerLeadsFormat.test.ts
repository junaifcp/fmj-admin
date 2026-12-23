// Meta employer leads 2.1: list pills, filters from the URL, upload checks and the
// import summary.
// Run: node --test src/components/admin/employerLeads/employerLeadsFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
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
