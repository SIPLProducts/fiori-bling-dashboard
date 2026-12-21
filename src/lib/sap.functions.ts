import { supabase } from "@/integrations/supabase/client";
import { canAccessModule } from "./sap-modules";
import { accessForUser } from "./access";
import { withAuthRetry } from "./auth-retry";
import { childScreenForTile, permissionModule } from "./screens";

import * as provider from "./sap-provider";

export type AppRole = "admin" | "buyer" | "approver" | "viewer";

export type TileRecord = {
  id: string;
  group_key: string;
  title: string;
  subtitle: string | null;
  icon: string;
  kind: string;
  kpi_key: string | null;
  target_path: string | null;
  allowed_roles: AppRole[];
  sort_order: number;
  screen_key?: string | null;
};

export type LaunchpadData = {
  roles: string[];
  isSuperAdmin: boolean;
  screens: string[];
  tableDeniedScreens: string[];
  profile: { display_name: string | null; company: string | null; avatar_url: string | null } | null;
  groups: { key: string; title: string; sort_order: number }[];
  tiles: TileRecord[];
  kpis: Record<string, { value: number; unit?: string; footer?: string; trend?: number[] }>;
  providerMode: "mock" | "odata";
};

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("NOT_AUTHENTICATED");
  return data.user.id;
}

async function screensForUser(userId: string): Promise<string[]> {
  return (await accessForUser(userId)).screens;
}

export async function getLaunchpad(): Promise<LaunchpadData> {
  const userId = await requireUserId();

  const [access, profile, groups, tileRows, kpis] = await Promise.all([
    accessForUser(userId),
    withAuthRetry(() => supabase.from("profiles").select("display_name, company, avatar_url").eq("id", userId).maybeSingle()),
    withAuthRetry(() => supabase.from("tile_groups").select("key, title, sort_order").order("sort_order")),
    withAuthRetry(() => supabase.from("tiles").select("*").order("sort_order")),
    provider.getKpiValues(),
  ]);
  const profileRes = { data: profile };
  const groupsRes = { data: groups };

  const { roleKeys, isSuperAdmin, screens, tableDeniedScreens } = access;
  const tiles = ((tileRows ?? []) as unknown as TileRecord[]).filter((tile) => {
    if (isSuperAdmin) return true;
    const childScreen = childScreenForTile(tile);
    if (childScreen) return screens.includes(childScreen);
    return screens.includes(`group.${tile.group_key}`);
  });


  return {
    roles: roleKeys,
    isSuperAdmin,
    screens,
    tableDeniedScreens,
    profile: profileRes.data ?? null,
    groups: groupsRes.data ?? [],
    tiles,
    kpis,
    providerMode: provider.providerMode(),
  };
}

export async function getModuleReport(input: { data: { module: string } }) {
  const screens = await screensForUser(await requireUserId());
  if (!canAccessModule(input.data.module, screens)) {
    throw new Error("FORBIDDEN_MODULE");
  }
  const report = await provider.getModuleReportData(input.data.module);
  const module = permissionModule(input.data.module);
  const allowedTileKeys = new Set(
    module?.children
      .filter((child) => screens.includes(child.key))
      .map((child) => child.tileKey)
      .filter((key): key is string => Boolean(key)) ?? [],
  );
  const filteredReport = report
    ? { ...report, kpis: report.kpis.filter((kpi) => allowedTileKeys.has(kpi.key)) }
    : report;
  return { report: filteredReport, providerMode: provider.providerMode() };
}
