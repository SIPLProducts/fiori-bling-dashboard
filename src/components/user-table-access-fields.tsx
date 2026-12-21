import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REPORT_TABLE_SCREENS } from "@/lib/screens";
import type { TableAccessEntry } from "@/lib/table-access";

export function UserTableAccessFields({
  entries,
  onChange,
}: {
  entries: TableAccessEntry[];
  onChange: (entries: TableAccessEntry[]) => void;
}) {
  const used = new Set(entries.map((entry) => entry.screenKey));
  const remaining = REPORT_TABLE_SCREENS.filter((screen) => !used.has(screen.key));

  function addScreen() {
    const first = remaining[0];
    if (!first) return;
    onChange([...entries, { screenKey: first.key, allowed: false }]);
  }

  function update(index: number, patch: Partial<TableAccessEntry>) {
    onChange(entries.map((entry, position) => position === index ? { ...entry, ...patch } : entry));
  }

  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-background/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Label className="text-xs">Table Access</Label>
          <p className="mt-1 text-[11px] text-muted-foreground">Unlisted screens stay Yes. Add a screen to hide its detailed table and Excel.</p>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={!remaining.length} onClick={addScreen}>
          <Plus className="size-4" />Add Screen
        </Button>
      </div>
      {entries.map((entry, index) => {
        const options = REPORT_TABLE_SCREENS.filter((screen) => screen.key === entry.screenKey || !used.has(screen.key));
        const selectedLabel = REPORT_TABLE_SCREENS.find((screen) => screen.key === entry.screenKey)?.label ?? entry.screenKey;
        return (
          <div key={entry.screenKey} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(120px,0.45fr)_auto]">
            <div className="space-y-1.5">
              <Label className="text-xs">Screen Name</Label>
              <Select value={entry.screenKey} onValueChange={(screenKey) => update(index, { screenKey })}>
                <SelectTrigger aria-label={`Screen Name for table access row ${index + 1}`}><SelectValue /></SelectTrigger>
                <SelectContent>{options.map((screen) => <SelectItem key={screen.key} value={screen.key}>{screen.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Table Access</Label>
              <Select value={entry.allowed ? "yes" : "no"} onValueChange={(value) => update(index, { allowed: value === "yes" })}>
                <SelectTrigger aria-label={`Table Access for ${selectedLabel}`}><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
              </Select>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove table access for ${selectedLabel}`} onClick={() => onChange(entries.filter((_item, position) => position !== index))}>
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}
