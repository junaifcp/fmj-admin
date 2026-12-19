// Follow-ups done (CRM locked 88): the admin page's IST day helpers.
// Run: node --test src/components/admin/recruiters/followUpsDoneFormat.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  canGoNext,
  dayLabel,
  followUpsDoneKeys,
  isDay,
  istToday,
  parseDayParam,
  shiftDay,
  splitLine,
  totalHeading,
} from "./followUpsDoneFormat.ts";

// 19 Dec 2026, 10:00 IST.
const now = new Date("2026-12-19T04:30:00.000Z");

test("istToday: the IST day, also just after IST midnight", () => {
  assert.equal(istToday(now), "2026-12-19");
  // 00:10 IST on 20 Dec is still 19 Dec in UTC.
  assert.equal(istToday(new Date("2026-12-19T18:40:00.000Z")), "2026-12-20");
  // 23:50 IST on 19 Dec.
  assert.equal(istToday(new Date("2026-12-19T18:20:00.000Z")), "2026-12-19");
});

test("isDay: real calendar days only", () => {
  assert.equal(isDay("2026-12-19"), true);
  assert.equal(isDay("2028-02-29"), true);
  assert.equal(isDay("2026-02-29"), false);
  assert.equal(isDay("2026-13-01"), false);
  assert.equal(isDay("2026-12-1"), false);
  assert.equal(isDay(""), false);
  assert.equal(isDay(null), false);
});

test("shiftDay: across months and years", () => {
  assert.equal(shiftDay("2026-12-19", -1), "2026-12-18");
  assert.equal(shiftDay("2026-12-01", -1), "2026-11-30");
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
});

test("parseDayParam: today unless a real past or today's day", () => {
  assert.equal(parseDayParam(null, now), "2026-12-19");
  assert.equal(parseDayParam("2026-12-18", now), "2026-12-18");
  assert.equal(parseDayParam("2026-12-19", now), "2026-12-19");
  assert.equal(parseDayParam("2026-12-20", now), "2026-12-19", "no future day");
  assert.equal(parseDayParam("yesterday", now), "2026-12-19");
  assert.equal(parseDayParam("2026-02-30", now), "2026-12-19");
});

test("canGoNext: never past today", () => {
  assert.equal(canGoNext("2026-12-18", now), true);
  assert.equal(canGoNext("2026-12-19", now), false);
});

test("labels and headings", () => {
  assert.equal(dayLabel("2026-12-19", now), "Sat 19 Dec");
  assert.equal(dayLabel("2026-12-18", now), "Fri 18 Dec");
  assert.equal(dayLabel("2025-12-29", now), "Mon 29 Dec 2025");
  assert.equal(totalHeading("2026-12-19", now), "Follow-ups done today");
  assert.equal(totalHeading("2026-12-18", now), "Follow-ups done yesterday");
  assert.equal(totalHeading("2026-12-05", now), "Follow-ups done on Sat 5 Dec");
  assert.equal(splitLine(12, 3), "12 companies · 3 ad leads");
  assert.equal(splitLine(1, 1), "1 company · 1 ad lead");
  assert.equal(splitLine(0, 0), "0 companies · 0 ad leads");
});

test("query keys sit under the admin CRM key", () => {
  assert.deepEqual(followUpsDoneKeys.all, ["admin-crm", "follow-ups-done"]);
  assert.deepEqual(followUpsDoneKeys.day("2026-12-19"), ["admin-crm", "follow-ups-done", "2026-12-19"]);
});
