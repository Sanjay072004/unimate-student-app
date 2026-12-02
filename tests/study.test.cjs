const assert = require("node:assert/strict");
const fs = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const study = vm.createContext({});
vm.runInContext(fs.readFileSync(join(__dirname, "../study.js"), "utf8"), study);

test("agenda sorts existing records and respects a seven-day window across a year boundary", () => {
  const tasks = [
    { id: "later", due: "2027-01-05", done: false },
    { id: "end", due: "2027-01-04", done: false },
    { id: "today", due: "2026-12-29", done: false },
    { id: "late", due: "2026-12-28", done: false },
    { id: "closed", due: "2026-12-28", done: true },
  ];
  const groups = study.groupAssignments(tasks, "2026-12-29");
  assert.deepEqual(Array.from(groups.week, task => task.id), ["today", "end"]);
  assert.equal(groups.overdue[0].id, "late");
  assert.equal(groups.later[0].id, "later");
  assert.equal(groups.completed[0].id, "closed");
  assert.equal(tasks[0].id, "later");
});

test("date grouping uses the user's local calendar date", () => {
  assert.equal(study.localDateKey(new Date(2026, 0, 2, 23, 59)), "2026-01-02");
});

test("weighted grades calculate remaining work and handle all assessments being completed", () => {
  const result = study.calculateGrade([{ mark: 80, share: 25 }, { mark: 60, share: 25 }], 75);
  assert.equal(result.completedAverage, 70);
  assert.equal(result.needed, 80);
  assert.equal(study.calculateGrade([{ mark: 50, share: 100 }], 70).needed, null);
  assert.equal(study.calculateGrade([{ mark: 0, share: 90 }], 70).needed > 100, true);
  assert.equal(study.calculateGrade([{ mark: 100, share: 90 }], 70).needed, 0);
});

test("invalid marks and weightings are rejected", () => {
  assert.throws(() => study.calculateGrade([{ mark: -1, share: 10 }], 70), /mark/);
  assert.throws(() => study.calculateGrade([{ mark: 80, share: 75 }, { mark: 70, share: 30 }], 70), /100%/);
  assert.throws(() => study.calculateGrade([{ mark: 80, share: 50 }], 110), /target/);
});
