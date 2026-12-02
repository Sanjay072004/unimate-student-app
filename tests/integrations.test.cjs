const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ICAL = require("../vendor/ical-2.2.1.js");

const context = vm.createContext({
  ICAL,
  $: () => ({ elements: { date: {} }, innerHTML: "" }),
  data: { receipts: [] },
  renderList() {},
});
for (const filename of ["study.js", "calendar.js", "receipts.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", filename), "utf8"), context);
}

function timetable(...lines) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", ...lines, "END:VCALENDAR"].join("\r\n");
}

test("imports weekly classes, exclusions, and all-day events", () => {
  const result = context.parseTimetable(timetable(
    "BEGIN:VEVENT", "UID:class", "DTSTART:20261202T140000", "RRULE:FREQ=WEEKLY;COUNT=3",
    "EXDATE:20261209T140000", "SUMMARY:History",
    "END:VEVENT", "BEGIN:VEVENT", "UID:exam", "DTSTART;VALUE=DATE:20261203", "SUMMARY:Exam", "END:VEVENT",
  ), "2026-12-02");
  assert.deepEqual(Array.from(result.events, item => [item.date, item.time]), [
    ["2026-12-02", "14:00"], ["2026-12-16", "14:00"], ["2026-12-03", ""],
  ]);
  assert.equal(new Set(Array.from(result.events, item => item.importKey)).size, 3);
});

test("skips events with undefined timezone rules", () => {
  const result = context.parseTimetable(timetable(
    "BEGIN:VEVENT", "UID:unknown-time", "DTSTART;TZID=UnsupportedZone:20261202T140000", "END:VEVENT",
  ), "2026-12-02");
  assert.equal(result.skipped, 1);
  assert.equal(result.events.length, 0);
});

test("receipt suggestion ignores subtotals, foreign currency, and ambiguous lines", () => {
  assert.equal(context.receiptTotal("SUBTOTAL 22.00\nVAT 2.50\nTOTAL £24.50"), "24.50");
  assert.equal(context.receiptTotal("AMOUNT PAID\n£1,234.50"), "1234.50");
  assert.equal(context.receiptTotal("TOTAL TAX 2.50\nTOTAL USD 24.50"), "");
  assert.equal(context.receiptTotal("TOTAL 24.50 30.50"), "");
});
