import { describe, expect, it } from "vitest";
import { moveId, orderChanges, stepId } from "@/lib/reorder";

const o = ["a", "b", "c", "d", "e"];

describe("moveId", () => {
  it("moves a photo before or after another", () => {
    expect(moveId(o, "e", "a", false)).toEqual(["e", "a", "b", "c", "d"]);
    expect(moveId(o, "a", "d", true)).toEqual(["b", "c", "d", "a", "e"]);
    expect(moveId(o, "b", "d", false)).toEqual(["a", "c", "b", "d", "e"]);
  });
  it("ignores unknown ids and dropping on itself", () => {
    expect(moveId(o, "x", "a", false)).toBe(o);
    expect(moveId(o, "c", "c", true)).toBe(o);
  });
});

describe("stepId", () => {
  it("swaps with a neighbour and stops at the ends", () => {
    expect(stepId(o, "c", -1)).toEqual(["a", "c", "b", "d", "e"]);
    expect(stepId(o, "a", -1)).toBe(o);
    expect(stepId(o, "e", 1)).toBe(o);
  });
});

describe("orderChanges", () => {
  it("only lists photos whose position changed", () => {
    const current = new Map([["a", 0], ["b", 10], ["c", 20]]);
    expect(orderChanges(["a", "c", "b"], current)).toEqual([
      { id: "c", order: 10 },
      { id: "b", order: 20 },
    ]);
    expect(orderChanges(["a", "b", "c"], current)).toEqual([]);
  });
});
