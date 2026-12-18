// Institute module 4.1: status badge, names, links, IST dates, URL filters, words.
// Run: node --test src/components/admin/institutes/institutesFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyText,
  fmtIstDate,
  fmtIstDateTime,
  instituteName,
  instituteStatusPill,
  linksText,
  pagerText,
  phoneText,
  reasonProblem,
  readListParams,
  searchTooShort,
  studentsLine,
  suspendedLine,
  suspendTitle,
  toApiParams,
  totalPages,
  typeText,
} from "./institutesFormat.ts";

test("status badge: deleted owner, suspended, active", () => {
  assert.deepEqual(instituteStatusPill({ isActive: true, ownerDeleted: false }), { label: "Active", tone: "green" });
  assert.deepEqual(instituteStatusPill({ isActive: false, ownerDeleted: false }), { label: "Suspended", tone: "red" });
  assert.deepEqual(instituteStatusPill({ isActive: false, ownerDeleted: true }), { label: "Deleted", tone: "gray" });
  assert.deepEqual(instituteStatusPill({ isActive: true, ownerDeleted: true }), { label: "Deleted", tone: "gray" });
});

test("names, types, links and phones", () => {
  assert.equal(instituteName("St. Joseph College"), "St. Joseph College");
  assert.equal(instituteName(""), "Not set up yet");
  assert.equal(instituteName("   "), "Not set up yet");
  assert.equal(instituteName(null), "Not set up yet");
  assert.equal(typeText("Training centre"), "Training centre");
  assert.equal(typeText(null), "—");
  assert.equal(linksText({ active: 3, total: 4 }), "3 / 4");
  assert.equal(linksText({ active: 0, total: 0 }), "0 / 0");
  assert.equal(phoneText("+91", "9800000001"), "+91 9800000001");
  assert.equal(phoneText("", ""), "—");
  assert.equal(suspendTitle(""), "Suspend Not set up yet?");
  assert.equal(suspendTitle("Alpha College"), "Suspend Alpha College?");
});

test("dates are IST", () => {
  // 18:30 UTC on 17 Dec is midnight on 18 Dec in IST.
  assert.equal(fmtIstDate("2026-12-17T18:30:00.000Z"), "18 Dec 2026");
  assert.equal(fmtIstDate("2026-12-17T18:29:00.000Z"), "17 Dec 2026");
  assert.equal(fmtIstDate(null), "—");
  assert.equal(fmtIstDate("not a date"), "—");
  assert.match(fmtIstDateTime("2026-12-18T13:08:00.000Z"), /^18 Dec 2026, 6:38 [pP][mM]$/);
  assert.match(
    suspendedLine({ at: "2026-12-18T13:08:00.000Z", by: "admin@fmj.test", reason: "Spam links" }),
    /^Suspended 18 Dec 2026, 6:38 [pP][mM] by admin@fmj\.test: Spam links$/,
  );
  assert.match(suspendedLine({ at: "2026-12-18T13:08:00.000Z", by: null, reason: "Spam" }), /[mM]: Spam$/);
});

test("URL filters: defaults, bad values, and what the API gets", () => {
  const read = (s: string) => readListParams(new URLSearchParams(s));
  assert.deepEqual(read(""), { q: "", status: "all", page: 1 });
  assert.deepEqual(read("q=%20alpha%20&status=suspended&page=3"), { q: "alpha", status: "suspended", page: 3 });
  assert.deepEqual(read("status=paused&page=0"), { q: "", status: "all", page: 1 });
  assert.deepEqual(read("page=2.5"), { q: "", status: "all", page: 1 });
  assert.deepEqual(read("page=abc&status=active"), { q: "", status: "active", page: 1 });
  assert.equal(read(`q=${"x".repeat(80)}`).q.length, 60);

  assert.deepEqual(toApiParams(read("")), {});
  assert.deepEqual(toApiParams(read("q=a")), {});
  assert.deepEqual(toApiParams(read("q=ab&status=active&page=2")), { q: "ab", status: "active", page: 2 });
  assert.deepEqual(toApiParams(read("status=all&page=1")), {});

  assert.equal(searchTooShort("a"), true);
  assert.equal(searchTooShort(" a "), true);
  assert.equal(searchTooShort(""), false);
  assert.equal(searchTooShort("ab"), false);
});

test("pager, empty states and counts", () => {
  assert.equal(totalPages({ total: 0, pageSize: 25 }), 1);
  assert.equal(totalPages({ total: 25, pageSize: 25 }), 1);
  assert.equal(totalPages({ total: 26, pageSize: 25 }), 2);
  assert.equal(pagerText({ page: 1, pageSize: 25, total: 31, hasMore: true }), "Page 1 of 2 · 31 institutes");
  assert.equal(pagerText({ page: 1, pageSize: 25, total: 1, hasMore: false }), "Page 1 of 1 · 1 institute");

  assert.equal(emptyText({ q: "zz", status: "all", page: 1 }), "No institutes match this search");
  assert.equal(emptyText({ q: "z", status: "suspended", page: 1 }), "No suspended institutes");
  assert.equal(emptyText({ q: "", status: "active", page: 1 }), "No active institutes");
  assert.equal(emptyText({ q: "", status: "all", page: 1 }), "No institutes yet");

  assert.equal(
    studentsLine({ students: 2, left: 1, removed: 0 }),
    "2 students linked · 1 stopped sharing · 0 removed by the institute",
  );
  assert.equal(studentsLine({ students: 1, left: 0, removed: 0 }).startsWith("1 student linked"), true);
});

test("suspend reason: 5 to 500 characters after trimming", () => {
  assert.equal(reasonProblem(""), "At least 5 characters.");
  assert.equal(reasonProblem("  abcd  "), "At least 5 characters.");
  assert.equal(reasonProblem("abcde"), null);
  assert.equal(reasonProblem("x".repeat(500)), null);
  assert.equal(reasonProblem("x".repeat(501)), "Keep it under 500 characters.");
});
