import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, Eye, EyeOff, ExternalLink, Pencil, Plus, Search, Star, Trash2, User, AlertOctagon } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { copyWithClear, useVault, type VaultItem } from "@/lib/vault";
import { isSafeUrl } from "@/lib/crypto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vault/")({
  head: () => ({
    meta: [
      { title: "Vault — SecureVault" },
      { name: "description", content: "Browse, search and manage your encrypted credentials." },
      { property: "og:title", content: "Vault — SecureVault" },
      { property: "og:description", content: "Your encrypted credentials." },
    ],
  }),
  component: VaultPage,
});

function VaultPage() {
  return (
    <AppShell title="Vault" actions={<Button asChild size="sm"><Link to="/vault/new"><Plus className="h-4 w-4" />New</Link></Button>}>
      <VaultList />
    </AppShell>
  );
}

function VaultList() {
  const { items, deleteItem, toggleFavorite, profile } = useVault();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [favOnly, setFavOnly] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<VaultItem | null>(null);
  const cats = useMemo(() => ["All", ...Array.from(new Set(items.map((i) => i.category))).sort()], [items]);
  const filtered = items.filter(
    (i) => (cat === "All" || i.category === cat) && (!favOnly || i.favorite) && i.service_name.toLowerCase().includes(q.toLowerCase()),
  );
  const secs = profile?.clipboard_clear_seconds ?? 20;

  const copy = async (text: string, what: string) => {
    try {
      await copyWithClear(text, secs);
      toast.success(`${what} copied`, { description: `Clipboard will be cleared in ${secs}s (best effort).` });
    } catch {
      toast.error("Clipboard not available");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search services…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        </div>
        <div className="flex flex-wrap gap-1">
          {cats.map((c) => (
            <Button key={c} size="sm" variant={cat === c ? "default" : "outline"} onClick={() => setCat(c)}>{c}</Button>
          ))}
          <Button size="sm" variant={favOnly ? "default" : "outline"} onClick={() => setFavOnly(!favOnly)} aria-pressed={favOnly}>
            <Star className="h-4 w-4" /> Favorites
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center text-sm text-muted-foreground">
          {items.length === 0 ? "No credentials yet." : "No matches."}{" "}
          <Link to="/vault/new" className="text-primary hover:underline">Add one</Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {filtered.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center gap-3 border-b border-border p-4 last:border-0">
              <button onClick={() => toggleFavorite(i.id).catch(() => toast.error("Could not update"))} aria-label="Toggle favorite">
                <Star className={cn("h-4 w-4", i.favorite ? "fill-warning text-warning" : "text-muted-foreground")} />
              </button>
              <div className="min-w-40 flex-1">
                <p className="font-medium">{i.service_name}</p>
                <p className="text-xs text-muted-foreground">{i.category} · {i.username || "—"}</p>
                {i.corrupt && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-destructive"><AlertOctagon className="h-3 w-3" /> Integrity check failed — data may be tampered.</p>
                )}
              </div>
              <code className="min-w-36 font-mono text-sm text-muted-foreground">
                {revealed === i.id ? i.password : "••••••••••••"}
              </code>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" onClick={() => setRevealed(revealed === i.id ? null : i.id)} aria-label="Show or hide password">
                  {revealed === i.id ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="icon" onClick={() => copy(i.username, "Username")} aria-label="Copy username" disabled={!i.username}>
                  <User className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => copy(i.password, "Password")} aria-label="Copy password">
                  <Copy className="h-4 w-4" />
                </Button>
                {i.url && isSafeUrl(i.url) && (
                  <Button variant="ghost" size="icon" asChild>
                    <a href={i.url} target="_blank" rel="noopener noreferrer" aria-label="Open website"><ExternalLink className="h-4 w-4" /></a>
                  </Button>
                )}
                <Button variant="ghost" size="icon" asChild>
                  <Link to="/vault/$id/edit" params={{ id: i.id }} aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setToDelete(i)} aria-label="Delete">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.service_name}?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the credential. It cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!toDelete) return;
                try { await deleteItem(toDelete.id); toast.success("Deleted"); } catch { toast.error("Could not delete"); }
                setToDelete(null);
              }}
            >Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
