import { describe, expect, it } from "vitest";
import { groupBarLabel } from "./group-bar-label";

describe("group bar-top rounding", () => {
  it.each([
    [14.30, "14"],
    [14.49, "14"],
    [14.50, "15"],
    [14.70, "15"],
    [0, "0"],
    [0.49, "0"],
    [0.50, "1"],
    [142.49, "142"],
    [142.50, "143"],
    [142.99, "143"],
    [180.96, "181"],
    [251.51, "252"],
    [-14.70, "-15"],
    [1000.50, "1,001"],
  ])("shows %s as %s without decimals", (value, label) => {
    expect(groupBarLabel(value)).toBe(label);
  });
});