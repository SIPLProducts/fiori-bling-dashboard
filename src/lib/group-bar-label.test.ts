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
  ])("shows %s as %s without decimals", (value, label) => {
    expect(groupBarLabel(value)).toBe(label);
  });
});