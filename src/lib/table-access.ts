export type TableAccessEntry = {
  screenKey: string;
  allowed: boolean;
};

/** Missing settings deliberately retain the existing allowed behavior. */
export function hasTableAccess(deniedScreens: readonly string[] | undefined, screenKey: string): boolean {
  return !(deniedScreens ?? []).includes(screenKey);
}

export function normalizeDeniedTableScreens(entries: readonly TableAccessEntry[]): string[] {
  return Array.from(new Set(
    entries
      .filter((entry) => !entry.allowed && entry.screenKey.trim())
      .map((entry) => entry.screenKey.trim()),
  ));
}
