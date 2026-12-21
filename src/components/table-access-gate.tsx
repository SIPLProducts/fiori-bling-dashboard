import type { ReactNode } from "react";
import { hasTableAccess } from "@/lib/table-access";
import { useLaunchpad } from "@/lib/use-launchpad";

/** Prevents a restricted table from flashing while the shared access snapshot loads. */
export function TableAccessGate({ screenKey, children }: { screenKey: string; children: ReactNode }) {
  const { data, isLoading } = useLaunchpad();
  if (isLoading || !data || !hasTableAccess(data.tableDeniedScreens, screenKey)) return null;
  return children;
}
