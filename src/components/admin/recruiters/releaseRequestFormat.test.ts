// Release requests (CRM locked 87): the admin page's words.
// Run: node --test src/components/admin/recruiters/releaseRequestFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { acceptDescription, acceptEffects, kindLabel, outcomeText, rupees } from "./releaseRequestFormat.ts";

const base = {
  kind: "company" as const,
  status: "pending" as const,
  recruiter: { name: "Riya" },
  effects: { jobsBack: 2, paidJobs: 1, openInvoice: { number: "INV-0412", totalPaise: 499900 } },
  decidedBy: null,
  decisionNote: null,
  reassignedTo: null,
  target: { name: "Desai Traders" },
};

test("rupees: whole rupees with Indian grouping", () => {
  assert.equal(rupees(499900), "₹4,999");
  assert.equal(rupees(12345600), "₹1,23,456");
});

test("accept effects: jobs back, paid jobs stay, invoice cancelled", () => {
  assert.deepEqual(acceptEffects(base), [
    "2 open jobs back on the Job desk",
    "1 paid job stays with Riya",
    "Invoice INV-0412 · ₹4,999 will be cancelled",
  ]);
  assert.deepEqual(acceptEffects({ ...base, effects: { jobsBack: 0, paidJobs: 0, openInvoice: null } }), [
    "No open jobs to send back",
  ]);
  assert.deepEqual(acceptEffects({ ...base, kind: "ad_lead", effects: null }), [
    "The lead goes back on the Job desk with its steps and history.",
  ]);
});

test("accept description names the holder and each effect", () => {
  assert.equal(
    acceptDescription({ ...base, effects: { jobsBack: 1, paidJobs: 0, openInvoice: null } }),
    "Riya stops holding Desai Traders; the lead is archived and its follow-up closes. 1 open job back on the Job desk.",
  );
});

test("outcome text for each answer", () => {
  assert.equal(outcomeText({ ...base, status: "accepted", decidedBy: { name: "Ada" } }), "Released by Ada");
  assert.equal(outcomeText({ ...base, status: "declined", decidedBy: { name: "Ada" } }), "Declined by Ada");
  assert.equal(
    outcomeText({ ...base, status: "reassigned", decidedBy: { name: "Ada" }, reassignedTo: { name: "Arun" } }),
    "Reassigned to Arun by Ada",
  );
  assert.equal(outcomeText({ ...base, status: "cancelled" }), "Cancelled by Riya");
  assert.equal(outcomeText({ ...base, status: "void" }), "Closed: released or moved another way");
  assert.equal(kindLabel("ad_lead"), "Ad lead");
  assert.equal(kindLabel("company"), "Company");
});
