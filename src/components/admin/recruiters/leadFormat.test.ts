// Lead flow 7.1: the admin lead chip and the Job seeker hand-over rows.
// Run: node --test src/components/admin/recruiters/leadFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { handoverRowView, leadChip, navCountText, waDigits } from "./leadFormat.ts";

test("lead chip: label from the server, tone by step, stage words", () => {
  assert.deepEqual(leadChip({ stage: "open", step: "plan_presented", stepLabel: "Plan presented" }), {
    label: "Plan presented",
    tone: "blue",
    stage: "Open",
  });
  // Locked 91: Converted is open, even on a row from before the migration.
  assert.deepEqual(leadChip({ stage: "closed", step: "converted", stepLabel: "Converted" }), {
    label: "Converted",
    tone: "green",
    stage: "Open",
  });
  assert.deepEqual(leadChip({ stage: "closed", step: "placed_closed", stepLabel: "Placed" }), {
    label: "Placed",
    tone: "green",
    stage: null,
  });
  // Locked 111: a lost lead says Lost; Placed and Future lead say neither Open nor Lost.
  assert.equal(leadChip({ stage: "closed", step: "future_lead", stepLabel: "Future lead" })?.stage, null);
  assert.equal(leadChip({ stage: "closed", step: "spam", stepLabel: "Spam" })?.stage, "Lost");
  assert.equal(leadChip({ stage: "closed", step: "refund_closed", stepLabel: "Refund · lost" })?.tone, "gray");
  assert.equal(leadChip({ stage: "open", step: "link_sent", stepLabel: "Invoice sent" })?.tone, "orange");
  assert.equal(leadChip({ stage: "open", step: "follow_up", stepLabel: "Follow up" })?.tone, "amber");
  assert.equal(leadChip({ stage: "open", step: "contacted_follow_up", stepLabel: "Follow up · contacted" })?.tone, "amber");
});

test("lead chip: no lead, unknown step, missing label", () => {
  assert.equal(leadChip(null), null);
  assert.equal(leadChip(undefined), null);
  assert.deepEqual(leadChip({ stage: "open", step: "new_thing", stepLabel: "" }), {
    label: "new_thing",
    tone: "gray",
    stage: "Open",
  });
});

test("wa.me digits", () => {
  assert.equal(waDigits("+91 98765 43210"), "919876543210");
  assert.equal(waDigits(null), null);
  assert.equal(waDigits("12"), null);
});

test("hand-over row: full contact", () => {
  const v = handoverRowView({
    contact: { name: "Anil", phone: "+919876543210", whatsapp: "+919800000000", phoneMasked: "+91 98•••••210" },
    recruiter: { name: "Riya Das" },
    note: " Looking for a chef job ",
  });
  assert.deepEqual(v, {
    contactName: "Anil",
    phoneText: "+919876543210",
    telHref: "tel:+919876543210",
    waHref: "https://wa.me/919800000000",
    note: "Looking for a chef job",
    recruiter: "Riya Das",
  });
});

test("hand-over row: WhatsApp falls back to the phone; empty contact", () => {
  const v = handoverRowView({
    contact: { name: null, phone: "+919876543210", whatsapp: null },
    recruiter: { name: "Riya" },
    note: null,
  });
  assert.equal(v.waHref, "https://wa.me/919876543210");
  assert.equal(v.contactName, "No contact name");
  assert.equal(v.note, "—");

  const none = handoverRowView({
    contact: { name: null, phone: null, whatsapp: null, phoneMasked: null },
    recruiter: { name: "" },
    note: "",
  });
  assert.equal(none.phoneText, "No phone");
  assert.equal(none.telHref, null);
  assert.equal(none.waHref, null);
  assert.equal(none.recruiter, "Recruiter");
});

test("nav count", () => {
  assert.equal(navCountText(0), null);
  assert.equal(navCountText(undefined), null);
  assert.equal(navCountText(7), "7");
  assert.equal(navCountText(120), "99+");
});
