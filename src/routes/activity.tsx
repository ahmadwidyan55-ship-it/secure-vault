import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/activity")({
  head: () => ({
    meta: [
      { title: "Activity — SecureVault" },
      { name: "description", content: "Metadata-only audit log of account activity." },
      { property: "og:title", content: "Activity — SecureVault" },
      { property: "og:description", content: "Your account audit log." },
    ],
  }),
  component: () => (
    <AppShell title="Activity history">
      <Activity />
    </AppShell>
  ),
});

const TYPES = ["all", "login", "logout", "auth_failure", "item_create", "item_update", "item_delete", "vault_lock", "vault_unlock", "vault_setup", "rekey", "settings_change", "profile_update", "password_change"];
const PAGE = 20;
type Row = { id: number; event_type: string; item_id: string | null; user_agent: string | null; created_at: string };

function Activity() {
  const [type, setType] = useState("all");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setRows(null);
    let q = supabase.from("audit_logs").select("id, event_type, item_id, user_agent, created_at", { count: "exact" })
      .order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (type !== "all") q = q.eq("event_type", type);
    if (date) {
      const d = new Date(date);
      q = q.gte("created_at", d.toISOString()).lt("created_at", new Date(d.getTime() + 86_400_000).toISOString());
    }
    q.then(({ data, count }) => { setRows(data ?? []); setTotal(count ?? 0); });
  }, [type, date, page]);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap gap-2">
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(0); }} aria-label="Event type"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          {TYPES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
        </select>
        <Input type="date" className="w-44" value={date} onChange={(e) => { setDate(e.target.value); setPage(0); }} aria-label="Date" />
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {rows === null ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8" />)}</div>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">No events.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground">
              <tr><th className="p-3 font-medium">Event</th><th className="p-3 font-medium">When</th><th className="hidden p-3 font-medium md:table-cell">Device</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="p-3 font-mono text-xs">{r.event_type}</td>
                  <td className="p-3">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="hidden max-w-xs truncate p-3 text-xs text-muted-foreground md:table-cell">{r.user_agent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} events</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Only metadata is logged — never passwords, keys or credential contents.</p>
    </div>
  );
}
