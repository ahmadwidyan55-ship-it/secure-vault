import { createFileRoute, Link } from "@tanstack/react-router";
import { KeyRound, AlertTriangle, Copy as CopyIcon, Clock, Plus, Star } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useVault } from "@/lib/vault";
import { analyze } from "@/lib/security";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — SecureVault" },
      { name: "description", content: "Overview of your encrypted vault and security health." },
      { property: "og:title", content: "SecureVault — Zero-knowledge password manager" },
      { property: "og:description", content: "Browser-side AES-256-GCM encrypted password vault." },
    ],
  }),
  component: Dashboard,
});

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number | string; icon: typeof KeyRound; tone?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {label} <Icon className={`h-4 w-4 ${tone ?? "text-primary"}`} />
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function Dashboard() {
  return (
    <AppShell title="Dashboard" actions={<Button asChild size="sm"><Link to="/vault/new"><Plus className="h-4 w-4" />New</Link></Button>}>
      <DashboardBody />
    </AppShell>
  );
}

function DashboardBody() {
  const { items } = useVault();
  const a = analyze(items);
  const recent = [...items].sort((x, y) => y.updated_at.localeCompare(x.updated_at)).slice(0, 5);
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Credentials" value={a.total} icon={KeyRound} />
        <Stat label="Weak" value={a.weak.length} icon={AlertTriangle} tone="text-destructive" />
        <Stat label="Reused" value={a.reused.length} icon={CopyIcon} tone="text-warning" />
        <Stat label="Stale (180d+)" value={a.stale.length} icon={Clock} tone="text-warning" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-glow">
          <p className="text-sm text-muted-foreground">Security score</p>
          <p className="mt-2 text-6xl font-semibold tracking-tight text-primary">{a.score}</p>
          <p className="mt-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">{a.level}</p>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${a.score}%` }} />
          </div>
          <Button asChild variant="outline" size="sm" className="mt-5"><Link to="/security">View report</Link></Button>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
          <h2 className="font-semibold">Recently updated</h2>
          {recent.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Your vault is empty. <Link to="/vault/new" className="text-primary hover:underline">Add your first credential</Link>.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {recent.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent font-semibold text-accent-foreground">{i.service_name[0]?.toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{i.service_name} {i.favorite && <Star className="inline h-3 w-3 fill-warning text-warning" />}</p>
                    <p className="truncate text-xs text-muted-foreground">{i.username || "—"}</p>
                  </div>
                  <Link to="/vault/$id/edit" params={{ id: i.id }} className="text-sm text-primary hover:underline">Edit</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
