import { describe, expect, it } from "vitest";
import { hasTableAccess, normalizeDeniedTableScreens } from "./table-access";

describe("per-user table access", () => {
  it("allows a report when the user has no saved setting", () => {
    expect(hasTableAccess(undefined, "sd.dispatches")).toBe(true);
    expect(hasTableAccess([], "sd.dispatches")).toBe(true);
  });

  it("denies only the explicitly restricted report", () => {
    expect(hasTableAccess(["sd.dispatches"], "sd.dispatches")).toBe(false);
    expect(hasTableAccess(["sd.dispatches"], "mm.purchase-register")).toBe(true);
  });

  it("keeps only unique, non-empty No selections", () => {
    expect(normalizeDeniedTableScreens([
      { screenKey: "sd.dispatches", allowed: false },
      { screenKey: "sd.dispatches", allowed: false },
      { screenKey: "mm.purchase-register", allowed: true },
      { screenKey: "  ", allowed: false },
    ])).toEqual(["sd.dispatches"]);
  });
});
