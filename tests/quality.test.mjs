import test from "node:test";
import assert from "node:assert/strict";
import { measure, selectThreshold } from "../src/quality.ts";

test("Порог сохраняет нужный документ и отсекает лишние", () => {
  const samples = [
    { expected: ["a"], matches: [{ source: "a", score: 0.65 }, { source: "b", score: 0.6 }] },
    { expected: [], matches: [{ source: "b", score: 0.55 }] },
  ];
  assert.deepEqual(measure(samples, 0.5), { threshold: 0.5, correct: 1, irrelevant: 2 });
  assert.deepEqual(selectThreshold(samples, 0.5), { threshold: 0.61, correct: 2, irrelevant: 0 });
  assert.equal(selectThreshold(samples, 0.65).threshold, 0.65);
  assert.equal(measure(samples, 0.66).correct, 1);
});
