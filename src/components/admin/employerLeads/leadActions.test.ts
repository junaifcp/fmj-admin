// Employer lead conversion 4.2: which action a lead offers, what an edit sends, and how
// an API error reads.
// Run: node --test src/components/admin/employerLeads/leadActions.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  EDIT_FIELDS,
  NO_PICKS,
  canChangeEmail,
  canRelease,
  canRemove,
  changeEmailError,
  changeEmailHelp,
  changeEmailToast,
  companyHref,
  confirmLabel,
  conflictText,
  convertAllBody,
  convertManySentence,
  convertManyToast,
  convertSentence,
  editBody,
  editValuesOf,
  emailProblem,
  fieldErrors,
  fieldReasons,
  isMoving,
  jobHref,
  jobLabel,
  jobsWaitForEmployer,
  leadApiError,
  leadOffer,
  reasonField,
  welcomeLabel,
} from "./leadActions.ts";
import { CONVERSION_REASONS, CONVERSION_STATES } from "./employerLeadsFormat.ts";
import type { AdLeadConfirm, AdLeadStatus } from "../../../types/employerAdLeads.ts";

const STATUSES: readonly AdLeadStatus[] = ["pending", "account_created", "merged", "closed", "removed", "on_desk", "taken"];
const conv = (state: string) => ({ state });
const offer = (status: AdLeadStatus, state: string | null, extra: Record<string, unknown> = {}) =>
  leadOffer({ status, stage: "open", companyId: null, conversion: state ? conv(state) : null, ...extra });

test("a waiting lead: the phase's Actions by state table", () => {
  for (const status of ["pending", "on_desk", "taken"] as const) {
    assert.deepEqual(offer(status, "needs_review"), { action: "save_check", canEdit: true, note: null });
    assert.deepEqual(offer(status, "ready"), { action: "convert", canEdit: true, note: null });
    assert.deepEqual(offer(status, "checking"), { action: null, canEdit: false, note: "Still checking" });
    assert.deepEqual(offer(status, "queued"), { action: null, canEdit: false, note: "Converting…" });
    assert.deepEqual(offer(status, "converting"), { action: null, canEdit: false, note: "Converting…" });
    assert.deepEqual(offer(status, "failed"), { action: "retry", canEdit: true, note: null });
    // Never checked: the edit runs the first check.
    assert.deepEqual(offer(status, null), { action: "save_check", canEdit: true, note: null });
  }
});

test("every state and status gives an offer, and only a waiting or merged lead is edited", () => {
  for (const status of STATUSES) {
    for (const state of [...CONVERSION_STATES, null]) {
      const o = offer(status, state, { companyId: "c1" });
      assert.ok(o.action === null || typeof o.action === "string", `${status}/${state}`);
      if (o.canEdit) {
        assert.ok(["pending", "on_desk", "taken", "merged"].includes(status), `${status}/${state} is edited`);
        assert.ok(!["checking", "queued", "converting", "converted"].includes(state ?? ""), `${status}/${state} is edited`);
      }
      // Convert only for a lead the server would queue.
      if (o.action === "convert") assert.ok(state === "ready" && ["pending", "on_desk", "taken"].includes(status));
      if (o.action === "retry") assert.equal(state, "failed");
      if (o.action === "reopen") assert.equal(status, "closed");
    }
  }
});

test("statuses that do not wait", () => {
  for (const state of [...CONVERSION_STATES, null]) {
    assert.deepEqual(offer("removed", state), { action: null, canEdit: false, note: null });
    const closed = offer("closed", state);
    assert.equal(closed.action, "reopen");
    assert.equal(closed.canEdit, false);
    assert.deepEqual(offer("account_created", state, { companyId: "c1" }), { action: "open_company", canEdit: false, note: null });
    // A taken lead its recruiter closed: Reopen answers 409 for it.
    const takenClosed = offer("taken", state, { stage: "closed" });
    assert.equal(takenClosed.action, null);
    assert.equal(takenClosed.canEdit, false);
  }
  // No company to open: no button.
  assert.equal(offer("account_created", "converted").action, null);
  // The company comes from `company` or `companyId`.
  assert.equal(offer("account_created", "converted", { company: { id: "c9" } }).action, "open_company");
});

test("a merged lead: converted or never checked opens the company; with a check it is edited", () => {
  assert.deepEqual(offer("merged", "converted", { companyId: "c1" }), { action: "open_company", canEdit: false, note: null });
  assert.deepEqual(offer("merged", null, { companyId: "c1" }), { action: "open_company", canEdit: false, note: null });
  assert.deepEqual(offer("merged", "needs_review", { companyId: "c1" }), { action: "save_check", canEdit: true, note: null });
  assert.deepEqual(offer("merged", "failed", { companyId: "c1" }), { action: "retry", canEdit: true, note: null });
  const ready = offer("merged", "ready", { companyId: "c1" });
  assert.equal(ready.action, null, "Convert answers 409 for a merged lead");
  assert.equal(ready.canEdit, true);
  assert.ok(ready.note);
  assert.equal(offer("merged", "queued", { companyId: "c1" }).note, "Converting…");
});

test("isMoving, the row actions and the links", () => {
  assert.equal(isMoving({ conversion: conv("checking") }), true);
  assert.equal(isMoving({ conversion: conv("queued") }), true);
  assert.equal(isMoving({ conversion: conv("converting") }), true);
  for (const s of ["needs_review", "ready", "converted", "failed"]) assert.equal(isMoving({ conversion: conv(s) }), false);
  assert.equal(isMoving({ conversion: null }), false);
  assert.equal(isMoving({}), false);
  assert.equal(canRelease({ status: "taken", stage: "open" }), true);
  assert.equal(canRelease({ status: "taken", stage: "closed" }), false);
  assert.deepEqual(STATUSES.filter((s) => canRemove({ status: s })), ["pending", "on_desk", "taken"]);
  assert.equal(companyHref("abc"), "/admin/hiring/companies?tab=all&open=abc");
  assert.equal(jobHref("j1"), "/admin/hiring/jobs/j1");
});

test("every reason sits beside a field, except check_failed", () => {
  for (const r of CONVERSION_REASONS) {
    const f = reasonField(r);
    if (r === "check_failed") assert.equal(f, null);
    else assert.ok(f && EDIT_FIELDS.includes(f), r);
  }
  assert.equal(reasonField("no_email"), "email");
  assert.equal(reasonField("email_other_role"), "email");
  assert.equal(reasonField("email_deleted"), "email");
  assert.equal(reasonField("no_company_name"), "companyName");
  assert.equal(reasonField("no_role"), "role");
  assert.equal(reasonField("title_unclear"), "role");
  assert.equal(reasonField("place_not_found"), "city");
  assert.equal(reasonField("place_too_broad"), "city");
  assert.equal(reasonField("place_outside_india"), "city");
  assert.equal(reasonField("something_new"), null);
  assert.deepEqual(fieldReasons(["no_email", "place_not_found", "check_failed"], "email"), ["No email"]);
  assert.deepEqual(fieldReasons(["no_email", "place_not_found"], "city"), ["City not found"]);
  assert.deepEqual(fieldReasons(undefined, "city"), []);
});

const lead = {
  form: {
    companyName: "Sample Traders",
    city: "Kochi",
    role: "sales exec",
    salaryText: "16000-18000",
    salaryMin: 16000,
    salaryMax: 18000,
    gender: "any" as const,
    lookingFor: null,
    answers: {},
  },
  contact: { fullName: "Owner One", phone: "+919000000001", email: null },
};

test("editValuesOf and editBody: only what changed is sent", () => {
  const v = editValuesOf(lead);
  assert.deepEqual(v, {
    email: "",
    fullName: "Owner One",
    companyName: "Sample Traders",
    role: "sales exec",
    city: "Kochi",
    salaryMin: "16000",
    salaryMax: "18000",
    gender: "any",
  });
  assert.deepEqual(editBody(lead, v), { body: {}, errors: {}, changed: false });
  // Spaces around a value are not a change.
  assert.equal(editBody(lead, { ...v, city: " Kochi " }).changed, false);

  const filled = editBody(lead, { ...v, email: " owner@example.com ", role: "Sales Executive" });
  assert.deepEqual(filled, { body: { email: "owner@example.com", role: "Sales Executive" }, errors: {}, changed: true });

  const more = editBody(lead, { ...v, salaryMin: "₹17,000", salaryMax: "", gender: "female" });
  assert.deepEqual(more.body, { salaryMin: 17000, salaryMax: null, gender: "female" });
  assert.deepEqual(more.errors, {});
});

test("editBody: a picked title and a picked place", () => {
  const v = editValuesOf(lead);
  const picked = editBody(lead, v, { title: { id: "t1", name: "Sales Executive" }, place: { placeId: "p1", label: "Kochi, Kerala" } });
  assert.deepEqual(picked.body, { title: { titleId: "t1" }, placeId: "p1" });
  assert.equal(picked.changed, true);
  // With a typed role too, both go; the server lets the title win.
  const both = editBody(lead, { ...v, role: "Sales" }, { ...NO_PICKS, title: { id: "t1", name: "Sales Executive" } });
  assert.deepEqual(both.body, { role: "Sales", title: { titleId: "t1" } });
});

test("editBody: what the form refuses", () => {
  const v = editValuesOf(lead);
  assert.deepEqual(editBody(lead, { ...v, email: "owner@" }).errors, { email: "Enter a valid email address." });
  assert.deepEqual(editBody(lead, { ...v, companyName: "  " }).errors, { companyName: "This cannot be empty." });
  // An empty box that was empty before is left alone.
  assert.deepEqual(editBody(lead, { ...v, email: "" }).errors, {});
  assert.ok(editBody(lead, { ...v, salaryMin: "12k" }).errors.salaryMin);
  assert.ok(editBody(lead, { ...v, salaryMax: "10000001" }).errors.salaryMax);
  assert.ok(editBody(lead, { ...v, salaryMax: "1.5" }).errors.salaryMax);
  const swapped = editBody(lead, { ...v, salaryMin: "20000" });
  assert.equal(swapped.errors.salaryMin, "The lowest salary is more than the highest.");
  assert.deepEqual(swapped.body, {});
  // A refused field is not sent; the others are.
  const mixed = editBody(lead, { ...v, email: "bad", city: "Thrissur" });
  assert.deepEqual(mixed.body, { city: "Thrissur" });
  assert.ok(mixed.errors.email);
});

const apiErr = (status: number, message: string, error: unknown) =>
  Object.assign(new Error(message), { status, original: { response: { data: { success: false, message, error } } } });

test("leadApiError reads the server's code and details", () => {
  const busy = leadApiError(apiErr(409, "This lead is being converted or is already converted.", { code: "LEAD_BUSY" }));
  assert.equal(busy.status, 409);
  assert.equal(busy.code, "LEAD_BUSY");
  assert.deepEqual(busy.reasons, []);

  const notReady = leadApiError(apiErr(409, "Not ready", { code: "NOT_READY", details: { reasons: ["no_email", "place_not_found"] } }));
  assert.deepEqual(notReady.reasons, ["no_email", "place_not_found"]);
  assert.equal(conflictText(notReady), "This lead is not ready: No email, City not found.");
  assert.equal(conflictText(leadApiError(apiErr(409, "x", { code: "NOT_READY", details: { reasons: [] } }))), "This lead is not ready.");

  assert.equal(conflictText(leadApiError(apiErr(409, "Lead conversion is switched off.", { code: "CONVERT_OFF" }))), "Conversion is turned off on the server.");
  assert.equal(conflictText(busy), "This lead is being converted or is already converted.");
  assert.ok(conflictText(leadApiError(apiErr(409, "x", { code: "LEAD_NOT_WAITING" }))).includes("not waiting"));
  assert.ok(conflictText(leadApiError(apiErr(409, "x", { code: "CONFLICT" }))).includes("loaded again"));
  assert.ok(conflictText(leadApiError(apiErr(409, "x", { code: "NOT_FAILED" }))).includes("failed"));
  assert.equal(conflictText(leadApiError(apiErr(500, "Server said no", { code: "INTERNAL_ERROR" }))), "Server said no");

  // Not an API error at all.
  const plain = leadApiError(new Error("Network Error"));
  assert.equal(plain.status, null);
  assert.equal(plain.code, null);
  assert.equal(plain.message, "Network Error");
  assert.equal(leadApiError(undefined).message, "Something went wrong. Try again.");
});

test("fieldErrors puts a refused edit beside its field", () => {
  const email = leadApiError(apiErr(400, "Enter a valid email address.", { code: "VALIDATION_ERROR", details: { field: "email" } }));
  assert.deepEqual(fieldErrors(email), { email: "Enter a valid email address." });
  const title = leadApiError(apiErr(400, "This job title was not found.", { code: "VALIDATION_ERROR", details: { field: "title" } }));
  assert.deepEqual(fieldErrors(title), { role: "This job title was not found." });
  const place = leadApiError(apiErr(400, "Pick a city or a district in India.", { code: "VALIDATION_ERROR", details: { field: "placeId", reason: "place_too_broad" } }));
  assert.deepEqual(fieldErrors(place), { city: "City is too broad" });
  const zod = leadApiError(
    apiErr(400, "Validation failed", {
      code: "VALIDATION_ERROR",
      details: [
        { path: "body.salaryMax", message: "Number must be less than or equal to 10000000" },
        { path: "fullName", message: "String must contain at least 1 character(s)" },
        { path: "body.title.titleId", message: "Invalid id" },
        { path: "body.somethingElse", message: "Unrecognized key" },
      ],
    }),
  );
  assert.deepEqual(fieldErrors(zod), {
    salaryMax: "Number must be less than or equal to 10000000",
    fullName: "String must contain at least 1 character(s)",
    role: "Invalid id",
  });
  // A 409 names no field.
  assert.deepEqual(fieldErrors(leadApiError(apiErr(409, "x", { code: "LEAD_BUSY", details: { field: "email" } }))), {});
});

test("Convert: the sentences, the body of Convert all ready, the toast, the welcome result", () => {
  assert.equal(convertSentence("Sample Traders", "new_employer"), "This creates an employer account, a company and a live job for Sample Traders.");
  assert.equal(convertSentence("Sample Traders", null), "This creates an employer account, a company and a live job for Sample Traders.");
  assert.equal(convertSentence(null, undefined), "This creates an employer account, a company and a live job for this lead.");
  assert.equal(convertSentence("Blue Kitchen", "existing_employer"), "Blue Kitchen is already on FitMyJob. This adds a live job to their account.");
  assert.equal(convertManySentence(12), "This creates an employer account, a company and a live job for each of 12 leads.");
  assert.equal(convertManySentence(1), "This creates an employer account, a company and a live job for 1 lead.");

  assert.deepEqual(convertAllBody({}), { all: true, status: "ready" });
  assert.deepEqual(
    convertAllBody({ status: "needs_review", reason: "no_email", holdFor: "h1", q: "kochi", campaign: "Kerala", batchId: "b1", recruiterId: "r1", from: "2026-12-01", to: "2026-12-28", page: 3, limit: 50 }),
    { all: true, status: "ready", q: "kochi", campaign: "Kerala", batchId: "b1", recruiterId: "r1", from: "2026-12-01", to: "2026-12-28" },
  );

  assert.deepEqual(convertManyToast({ queued: 12, skipped: 0 }), { title: "12 leads are being converted.", description: undefined });
  assert.equal(convertManyToast({ queued: 1, skipped: 2 }).title, "1 lead is being converted.");
  assert.ok(convertManyToast({ queued: 1, skipped: 2 }).description?.startsWith("2 skipped"));
  assert.equal(convertManyToast({ queued: 0, skipped: 3 }).title, "No lead was queued.");

  assert.equal(welcomeLabel("sent"), "Sent");
  assert.equal(welcomeLabel("failed"), "Could not be sent");
  assert.ok(welcomeLabel("skipped").startsWith("Not sent"));
  assert.equal(welcomeLabel("skipped"), "Not sent (the employer already had an account)");
  assert.equal(welcomeLabel("skipped", true), "Not sent (converted without an email)");
  assert.equal(welcomeLabel("sent", true), "Sent");
  assert.equal(welcomeLabel(null), "—");
});

test("Change sign-in email: who gets the link, the errors and the toast", () => {
  const account = (signedIn: boolean, leadMade: boolean) => ({ signedIn, leadMade });
  assert.equal(canChangeEmail({ conversion: conv("converted"), account: account(false, true) }), true);
  // Signed in, or not made from a lead (an existing employer's lead, a self sign-up).
  assert.equal(canChangeEmail({ conversion: conv("converted"), account: account(true, true) }), false);
  assert.equal(canChangeEmail({ conversion: conv("converted"), account: account(false, false) }), false);
  // No account (the job went to the employer's own company), an older backend, or not converted.
  assert.equal(canChangeEmail({ conversion: conv("converted"), account: null }), false);
  assert.equal(canChangeEmail({ conversion: conv("converted") }), false);
  for (const s of CONVERSION_STATES.filter((x) => x !== "converted")) {
    assert.equal(canChangeEmail({ conversion: conv(s), account: account(false, true) }), false, s);
  }
  assert.equal(canChangeEmail({ conversion: null, account: account(false, true) }), false);

  assert.equal(emailProblem(""), "Enter the new email.");
  assert.equal(emailProblem("owner@"), "Enter a valid email address.");
  assert.equal(emailProblem(" owner@example.com "), null);

  assert.equal(
    changeEmailError(leadApiError(apiErr(409, "x", { code: "ALREADY_SIGNED_IN" }))),
    "The employer has signed in. They can change details in their own account.",
  );
  assert.equal(changeEmailError(leadApiError(apiErr(409, "x", { code: "EMAIL_TAKEN" }))), "Another account uses this email.");
  assert.equal(
    changeEmailError(leadApiError(apiErr(400, "Enter a valid email address.", { code: "VALIDATION_ERROR", details: { field: "email" } }))),
    "Enter a valid email address.",
  );
  assert.ok(
    changeEmailError(
      leadApiError(apiErr(400, "This account was not created from an ad lead.", { code: "VALIDATION_ERROR", details: { reason: "not_lead_made" } })),
    ).includes("not made from an ad lead"),
  );
  assert.equal(changeEmailError(leadApiError(new Error("Network Error"))), "Network Error");

  assert.deepEqual(changeEmailToast({ changed: true }), { kind: "success", title: "Email changed." });
  assert.deepEqual(changeEmailToast({ changed: false }), { kind: "info", title: "Nothing to change." });
  // A backend from before ad form confirm answers `welcome`.
  assert.deepEqual(changeEmailToast({ welcome: "sent" }), { kind: "success", title: "Email changed. Welcome email sent." });
  assert.equal(changeEmailToast({ welcome: "failed" }).kind, "warning");
  assert.equal(changeEmailToast({ welcome: "failed" }).title, "Email changed. Welcome email could not be sent.");
  assert.ok(changeEmailToast({ welcome: "failed" }).description);
});

// ── Ad form confirm 5.1 (docs/ad-form-confirm locked 33, 34, 42) ───────────────

const confirm = (over: Partial<AdLeadConfirm> = {}): AdLeadConfirm => ({
  state: "waiting",
  sharedAt: null,
  confirmedAt: null,
  confirmedVia: null,
  emailChanged: false,
  ...over,
});

test("Employer confirmed: not yet, by the link, by signing in, and the changed email", () => {
  const at = "2026-12-29T09:30:00.000Z";
  assert.equal(confirmLabel(confirm()), "Not yet");
  assert.equal(confirmLabel(confirm({ sharedAt: at })), "Not yet");
  assert.equal(confirmLabel(confirm({ state: "confirmed", confirmedAt: at, confirmedVia: "link" })), "Yes, by the link, 29 Dec");
  assert.equal(confirmLabel(confirm({ state: "confirmed", confirmedAt: at, confirmedVia: "sign_in" })), "Yes, by signing in, 29 Dec");
  assert.equal(
    confirmLabel(confirm({ state: "confirmed", confirmedAt: at, confirmedVia: "link", emailChanged: true })),
    "Yes, by the link, 29 Dec · email changed",
  );
  // The day is the one in India: 20:00 UTC is already the 30th there.
  assert.equal(
    confirmLabel(confirm({ state: "confirmed", confirmedAt: "2026-12-29T20:00:00.000Z", confirmedVia: "link" })),
    "Yes, by the link, 30 Dec",
  );
  assert.equal(confirmLabel(confirm({ state: "confirmed" })), "Yes");
  // Never waited, or an older backend: no field.
  assert.equal(confirmLabel(null), null);
  assert.equal(confirmLabel(undefined), null);
});

test("the job reads Waiting for the employer only while it waits", () => {
  assert.equal(jobLabel({ jobWaiting: true }), "Waiting for the employer");
  assert.equal(jobLabel({}), null);
  assert.equal(jobLabel(null), null);
  assert.equal(jobLabel(undefined), null);
});

test("the welcome email of a lead that waits, or waited, reads Not sent", () => {
  assert.equal(welcomeLabel("skipped", false, true), "Not sent");
  // The other reasons keep their words, and an email that went out is still said.
  assert.equal(welcomeLabel("skipped", true, true), "Not sent (converted without an email)");
  assert.equal(welcomeLabel("skipped", false, false), "Not sent (the employer already had an account)");
  assert.equal(welcomeLabel("sent", false, true), "Sent");
});

test("Change sign-in email: not for a confirmed lead, and the dialog says nothing is emailed", () => {
  const lead = { conversion: conv("converted"), account: { signedIn: false, leadMade: true } };
  assert.equal(canChangeEmail({ ...lead, confirm: { state: "waiting" } }), true);
  assert.equal(canChangeEmail({ ...lead, confirm: { state: "confirmed" } }), false);
  assert.equal(canChangeEmail({ ...lead, confirm: null }), true);

  assert.ok(changeEmailHelp({ state: "waiting" }).includes("Nothing is emailed: the recruiter shares the confirm link"));
  // Converted before the job waited: there is no confirm link to speak of.
  assert.equal(changeEmailHelp(null), "The employer has not signed in yet. Nothing is emailed to them.");
  // An older backend still sends it.
  assert.equal(
    changeEmailHelp(undefined),
    "The employer has not signed in yet. The welcome email will be sent again to the new address.",
  );
});

test("Convert: a job that waits is not called live", () => {
  assert.equal(jobsWaitForEmployer({ confirm: null }), true);
  assert.equal(jobsWaitForEmployer({ confirm: confirm() }), true);
  assert.equal(jobsWaitForEmployer({}), false);
  assert.equal(jobsWaitForEmployer(undefined), false);

  assert.equal(
    convertSentence("Sample Traders", "new_employer", true),
    "This creates an employer account, a company and a job for Sample Traders. The job goes live when the employer confirms their email.",
  );
  assert.equal(
    convertSentence("Blue Kitchen", "existing_employer", true),
    "Blue Kitchen is already on FitMyJob. This adds a job to their account. It is live at once, unless they still have to confirm their email.",
  );
  assert.equal(
    convertManySentence(12, true),
    "This creates an employer account, a company and a job for each of 12 leads. A job goes live when the employer confirms their email.",
  );
  assert.equal(
    convertManySentence(1, true),
    "This creates an employer account, a company and a job for 1 lead. A job goes live when the employer confirms their email.",
  );
});
