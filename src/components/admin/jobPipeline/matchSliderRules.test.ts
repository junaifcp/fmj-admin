// Admin job pipeline 3.2: slider rules and the commit controller.
// Run (Node 22.18+ strips the types itself):
//   node --test src/components/admin/jobPipeline/matchSliderRules.test.ts
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import {
  activeLabel,
  countAt,
  countLabel,
  createMatchSliderController,
  lowerSuggestion,
  matchTone,
  prefetchTarget,
} from "./matchSliderRules.ts";

/** Cumulative histogram like the API's: index i = people at i*5% or more. */
const hist = (percents: number[]) => {
  const exact = Array(21).fill(0);
  for (const p of percents) exact[Math.floor(p / 5)] += 1;
  for (let i = 19; i >= 0; i--) exact[i] += exact[i + 1];
  return exact;
};

test("counts and labels from the histogram", () => {
  const h = hist([95, 82, 80, 66, 40, 12, 3]);
  assert.equal(countAt(h, 80), 3);
  assert.equal(countAt(h, 65), 4);
  assert.equal(countAt(h, 0), 7);
  assert.equal(countAt(h, 120), 0);
  assert.equal(countLabel(h, 80, false), "3");
  assert.equal(countLabel(h, 0, true), "7+", "capped pool: the whole pool is a floor");
  assert.equal(countLabel(h, 80, true), "3");
  assert.equal(countLabel(hist(Array(1200).fill(50)), 0, false), "1,200");
});

test("lower suggestion and prefetch target", () => {
  const h = hist([66, 64, 30]);
  assert.deepEqual(lowerSuggestion(h, 80), { value: 65, count: 1 });
  assert.deepEqual(lowerSuggestion(h, 65), { value: 60, count: 2 });
  assert.equal(lowerSuggestion(hist([]), 80), null);
  assert.equal(prefetchTarget(h, 70), 65);
  assert.equal(prefetchTarget(h, 80), null, "75 adds nobody");
  assert.equal(prefetchTarget(h, 0), null);
});

test("tone bands and activity labels", () => {
  assert.equal(matchTone(80), "high");
  assert.equal(matchTone(79), "mid");
  assert.equal(matchTone(60), "mid");
  assert.equal(matchTone(59), "low");
  const now = new Date("2026-11-29T12:00:00Z");
  const ago = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  assert.equal(activeLabel(ago(0.2), now), "Active today");
  assert.equal(activeLabel(ago(3), now), "Active 3d ago");
  assert.equal(activeLabel(ago(20), now), "Active 2w ago");
  assert.equal(activeLabel(ago(95), now), "Active 3mo ago");
  assert.equal(activeLabel(null, now), null);
});

function harness(committed = 80) {
  mock.timers.enable({ apis: ["setTimeout"] });
  const commits: number[] = [];
  const c = createMatchSliderController({ committed, onCommit: (v) => commits.push(v) });
  return { c, commits, done: () => mock.timers.reset() };
}

test("a drag: many changes, one commit on release", () => {
  const { c, commits, done } = harness(80);
  try {
    c.pointerDown();
    for (const v of [75, 70, 65, 60, 55, 50, 55, 50, 50, 50]) c.change(v);
    assert.equal(c.value, 50, "the label follows the thumb");
    assert.equal(c.committed, 80, "nothing committed while dragging");
    c.commit(50);
    assert.deepEqual(commits, [50]);
    mock.timers.tick(1000); // the debounce left over from the last change
    assert.deepEqual(commits, [50], "still one commit");
    assert.equal(c.value, 50);
  } finally {
    c.dispose();
    done();
  }
});

test("keyboard steps: one commit 300 ms after the last key", () => {
  const { c, commits, done } = harness(80);
  try {
    for (const v of [75, 70, 65]) {
      c.change(v);
      c.commit(v); // Radix commits on every key press; ignored
      mock.timers.tick(100);
    }
    assert.deepEqual(commits, []);
    mock.timers.tick(199);
    assert.deepEqual(commits, []);
    mock.timers.tick(1);
    assert.deepEqual(commits, [65]);
  } finally {
    c.dispose();
    done();
  }
});

test("back to the committed value: no commit", () => {
  const { c, commits, done } = harness(80);
  try {
    c.pointerDown();
    c.change(70);
    c.change(80);
    c.commit(80);
    mock.timers.tick(1000);
    assert.deepEqual(commits, []);
  } finally {
    c.dispose();
    done();
  }
});

test("sync from outside (URL or the adaptive pick) moves the value", () => {
  const { c, commits, done } = harness(80);
  try {
    c.sync(35);
    assert.equal(c.value, 35);
    assert.deepEqual(commits, [], "a sync is not a commit");
    c.pointerDown();
    c.change(30);
    c.commit(30);
    assert.deepEqual(commits, [30]);
  } finally {
    c.dispose();
    done();
  }
});
