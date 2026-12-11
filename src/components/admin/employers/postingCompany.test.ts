// Recruiter CRM locked 53: posting companies (a company a recruiter created) in the admin.
// Run: node --test src/components/admin/employers/postingCompany.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { POSTING_COMPANY_CHANNEL, paymentChannelLabel, postingCompanyLine } from "./paymentLabels.ts";
import { isOwnCrmClaim } from "../recruiters/recruiterFormat.ts";

const LABELS = { meta_paid: "Meta ads", direct: "Direct" };
const job = { _id: "j1", title: "Chef", company: "Sea View Resort", fulfillmentPlan: "hire_assist" };

test("revenue channel: posting company, employer channels, unknown", () => {
  assert.equal(paymentChannelLabel(POSTING_COMPANY_CHANNEL, LABELS), "Posting company (recruiter)");
  assert.equal(paymentChannelLabel("meta_paid", LABELS), "Meta ads");
  assert.equal(paymentChannelLabel("unknown", LABELS), "Not recorded");
  assert.equal(paymentChannelLabel("partner", LABELS), "partner");
});

test("payment row: the company when there is no employer", () => {
  const employer = { _id: "e1", email: "a@x.test", name: "Anil" };
  assert.equal(postingCompanyLine({ employer, postingCompany: false, company: null, job }), null);
  assert.equal(
    postingCompanyLine({ employer: null, postingCompany: true, company: { _id: "c1", name: "Sea View Resort" }, job: null }),
    "Posting company · Sea View Resort",
  );
  // Older row with no company on the payment: the job's company.
  assert.equal(postingCompanyLine({ employer: null, postingCompany: true, company: null, job }), "Posting company · Sea View Resort");
  assert.equal(postingCompanyLine({ employer: null, postingCompany: true, company: null, job: null }), "Posting company");
  // No employer and not a posting company (an old row whose employer was deleted): the old dash.
  assert.equal(postingCompanyLine({ employer: null, postingCompany: false, company: null, job }), null);
});

test("companies list: own claim = the company's owner is the CRM owner", () => {
  const owner = { recruiterUserId: "r1" };
  assert.equal(isOwnCrmClaim({ ownerId: "r1", crmOwner: owner }), true);
  assert.equal(isOwnCrmClaim({ ownerId: "e9", crmOwner: owner }), false); // Job desk claim
  assert.equal(isOwnCrmClaim({ ownerId: "r1", crmOwner: null }), false);
  assert.equal(isOwnCrmClaim({ ownerId: undefined, crmOwner: owner }), false);
});
