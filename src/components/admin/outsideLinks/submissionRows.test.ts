// Outside link account apply 3.1: names, badges, the CV cell and the count line.
// Run: node --test src/components/admin/outsideLinks/submissionRows.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCOUNT_LABELS,
  submissionAccount,
  submissionCv,
  submissionName,
  withAccountLine,
} from "./submissionRows.ts";

// api-contract.md: an account row, an old row with a CV, an old row without one.
const accountRow = {
  firstName: "Asha",
  lastName: "Nair",
  hasAccount: true,
  emailVerified: true,
  hasResume: true,
  resumeUrl: null,
};
const oldRowWithCv = {
  firstName: "",
  lastName: "",
  hasAccount: false,
  emailVerified: false,
  hasResume: true,
  resumeUrl: "https://bucket.example/cv.pdf",
};
const oldRowNoCv = { ...oldRowWithCv, hasResume: false, resumeUrl: null };
// A reply from a backend before 1.3: none of the new fields.
const olderBackendRow = { resumeUrl: "https://bucket.example/cv.pdf" };

test("name: first and last, trimmed; first only; none", () => {
  assert.equal(submissionName(accountRow), "Asha Nair");
  assert.equal(submissionName({ firstName: "  Asha ", lastName: " ", resumeUrl: null }), "Asha");
  assert.equal(submissionName({ firstName: "", lastName: "Nair", resumeUrl: null }), "Nair");
  assert.equal(submissionName(oldRowWithCv), null);
  assert.equal(submissionName(olderBackendRow), null);
});

test("account: verified, account only, none", () => {
  assert.equal(submissionAccount(accountRow), "verified");
  assert.equal(ACCOUNT_LABELS.verified, "Verified account");
  assert.equal(submissionAccount({ ...accountRow, emailVerified: false }), "account");
  assert.equal(ACCOUNT_LABELS.account, "Account");
  assert.equal(submissionAccount(oldRowWithCv), null);
  assert.equal(submissionAccount(olderBackendRow), null);
});

test("CV: an account row streams, an old row keeps the viewer, else none", () => {
  assert.equal(submissionCv(accountRow), "stream");
  assert.equal(submissionCv({ ...accountRow, hasResume: false }), "none");
  assert.equal(submissionCv(oldRowWithCv), "viewer");
  assert.equal(submissionCv(oldRowNoCv), "none");
  // Older backend: no hasAccount / hasResume, resumeUrl still opens the viewer.
  assert.equal(submissionCv(olderBackendRow), "viewer");
  assert.equal(submissionCv({ resumeUrl: null }), "none");
});

test("count line: only when withAccount is a number", () => {
  assert.equal(withAccountLine(3, 12), "With a FitMyJob account: 3 of 12");
  assert.equal(withAccountLine(0, 5), "With a FitMyJob account: 0 of 5");
  assert.equal(withAccountLine(2, undefined), "With a FitMyJob account: 2 of 0");
  assert.equal(withAccountLine(undefined, 12), null);
  assert.equal(withAccountLine(null, 12), null);
  assert.equal(withAccountLine("3", 12), null);
  assert.equal(withAccountLine(Number.NaN, 12), null);
});
