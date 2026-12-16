// Recruiter CRM locked 82: the CRM payment details form and the Paid Services labels.
// Run: node --test src/components/admin/employers/paymentDetailsForm.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  MESSAGES,
  QR_MAX_BYTES,
  QR_TYPE_MESSAGE,
  checkPayToForm,
  checkQrFile,
  emptyPayToForm,
  payToBody,
  payToDirty,
  payToReady,
  serverField,
  toPayToForm,
} from "./paymentDetailsForm.ts";
import { PAYMENT_METHOD_LABELS, FILTER_PAYMENT_METHODS, paymentSourceLabel } from "./paymentLabels.ts";

const BANK = {
  accountName: " FitMyJob Pvt Ltd ",
  bankName: "HDFC Bank",
  accountNumber: "5010 0123 4567 89",
  ifsc: "hdfc0001234",
  upiId: "",
};

const SAVED = {
  accountName: "FitMyJob Pvt Ltd",
  bankName: "HDFC Bank",
  accountNumber: "50100123456789",
  ifsc: "HDFC0001234",
  upiId: null,
  hasQr: false,
  ready: true,
  updatedAt: "2026-12-15T06:00:00.000Z",
};

test("an empty form saves (clears everything) but is not ready", () => {
  assert.equal(checkPayToForm(emptyPayToForm()), null);
  assert.equal(payToReady(emptyPayToForm()), false);
  assert.deepEqual(payToBody(emptyPayToForm()), {
    accountName: null,
    bankName: null,
    accountNumber: null,
    ifsc: null,
    upiId: null,
  });
});

test("a full bank account is tidied like the backend and is ready", () => {
  assert.equal(checkPayToForm(BANK), null);
  assert.equal(payToReady(BANK), true);
  assert.deepEqual(payToBody(BANK), {
    accountName: "FitMyJob Pvt Ltd",
    bankName: "HDFC Bank",
    accountNumber: "50100123456789",
    ifsc: "HDFC0001234",
    upiId: null,
  });
});

test("a UPI ID alone is ready; part of a bank account is not saved", () => {
  const upi = { ...emptyPayToForm(), upiId: "fitmyjob@okaxis" };
  assert.equal(checkPayToForm(upi), null);
  assert.equal(payToReady(upi), true);
  assert.deepEqual(checkPayToForm({ ...upi, accountName: "FitMyJob" }), {
    field: "bankName",
    message: MESSAGES.bankPartial,
  });
  assert.equal(payToReady({ ...emptyPayToForm(), accountName: "FitMyJob", bankName: "HDFC" }), false);
});

test("each field's own message, in the backend's order", () => {
  assert.equal(checkPayToForm({ ...BANK, accountName: "x".repeat(121) })?.message, MESSAGES.long);
  assert.deepEqual(checkPayToForm({ ...BANK, accountNumber: "12AB" }), {
    field: "accountNumber",
    message: MESSAGES.accountNumber,
  });
  assert.deepEqual(checkPayToForm({ ...BANK, ifsc: "HDFC1234567" }), { field: "ifsc", message: MESSAGES.ifsc });
  assert.deepEqual(checkPayToForm({ ...BANK, upiId: "fitmyjob" }), { field: "upiId", message: MESSAGES.upiId });
});

test("dirty compares tidied values with what is saved", () => {
  assert.equal(payToDirty(toPayToForm(SAVED), SAVED), false);
  assert.equal(payToDirty(BANK, SAVED), false);
  assert.equal(payToDirty({ ...BANK, upiId: "fitmyjob@okaxis" }, SAVED), true);
  assert.equal(payToDirty(emptyPayToForm(), null), false);
});

test("QR file: JPEG, PNG or WebP up to 2 MB", () => {
  assert.equal(checkQrFile({ type: "image/png", size: 1000 }), null);
  assert.equal(checkQrFile({ type: "image/webp", size: QR_MAX_BYTES }), null);
  assert.equal(checkQrFile({ type: "application/pdf", size: 1000 }), QR_TYPE_MESSAGE);
  assert.equal(checkQrFile({ type: "image/png", size: QR_MAX_BYTES + 1 }), QR_TYPE_MESSAGE);
  assert.equal(checkQrFile({ type: "image/png", size: 0 }), QR_TYPE_MESSAGE);
});

test("the server's field comes from error.details.field", () => {
  const err = { original: { response: { data: { error: { code: "VALIDATION_ERROR", details: { field: "ifsc" } } } } } };
  assert.equal(serverField(err), "ifsc");
  assert.equal(serverField({ original: { response: { data: { error: { details: { field: "qr" } } } } } }), null);
  assert.equal(serverField(new Error("x")), null);
});

test("Paid Services: recruiter invoices and the method filter", () => {
  assert.equal(paymentSourceLabel({ source: "crm_invoice", invoiceNumber: "INV-0010" }), "Recruiter invoice · INV-0010");
  assert.equal(paymentSourceLabel({ source: "crm_invoice", invoiceNumber: null }), "Recruiter invoice");
  assert.equal(paymentSourceLabel({ source: "admin", invoiceNumber: null }), "Admin");
  assert.ok(!FILTER_PAYMENT_METHODS.includes("payment_link" as never));
  assert.equal(PAYMENT_METHOD_LABELS.payment_link, "Payment link");
});
