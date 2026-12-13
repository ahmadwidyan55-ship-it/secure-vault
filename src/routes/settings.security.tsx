import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useVault } from "@/lib/vault";
import { getTheme, setTheme, type Theme } from "@/lib/theme";
import { passwordStrength } from "@/lib/crypto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StrengthMeter } from "@/components/StrengthMeter";

export const Route = createFileRoute("/settings/security")({
  head: () => ({
    meta: [
      { title: "Security settings — SecureVault" },
      { name: "description", content: "Auto-lock, clipboard, theme and master password settings." },
      { property: "og:title", content: "Security settings — SecureVault" },
      { property: "og:description", content: "Configure vault security settings." },
    ],
  }),
  component: () => (
    <AppShell title="Security settings">
      <Settings />
    </AppShell>
  ),
});

function Settings() {
  const { session, profile, refreshProfile, audit, changeMaster } = useVault();
  const [lockMin, setLockMin] = useState(5);
  const [clip, setClip] = useState(20);
  const [theme, setT] = useState<Theme>("dark");
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) { setLockMin(profile.auto_lock_minutes); setClip(profile.clipboard_clear_seconds); }
    setT(getTheme());
  }, [profile]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = Math.min(60, Math.max(1, Math.round(lockMin)));
    const c = Math.min(120, Math.max(5, Math.round(clip)));
    const { error } = await supabase.from("profiles").update({ auto_lock_minutes: a, clipboard_clear_seconds: c }).eq("id", session!.user.id);
    if (error) { toast.error("Could not save settings"); return; }
    setTheme(theme);
    audit("settings_change");
    await refreshProfile();
    toast.success("Settings saved");
  };

  const rekey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 12 || passwordStrength(next).score < 2) { toast.error("Choose a stronger master password (12+ characters)"); return; }
    if (next !== next2) { toast.error("New passwords do not match"); return; }
    setBusy(true);
    try {
      await changeMaster(cur, next);
      toast.success("Master password changed and vault re-encrypted");
      setCur(""); setNext(""); setNext2("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Re-key failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-semibold">Session & display</h2>
        <div className="space-y-2"><Label htmlFor="al">Auto-lock after inactivity (minutes, 1–60)</Label>
          <Input id="al" type="number" min={1} max={60} value={lockMin} onChange={(e) => setLockMin(+e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="cc">Clear clipboard after (seconds, 5–120)</Label>
          <Input id="cc" type="number" min={5} max={120} value={clip} onChange={(e) => setClip(+e.target.value)} />
          <p className="text-xs text-muted-foreground">Best effort: browsers, OS clipboard history and clipboard managers may retain copies.</p></div>
        <div className="space-y-2"><Label>Theme</Label>
          <div className="flex gap-2">{(["dark", "light", "system"] as Theme[]).map((t) => (
            <Button key={t} type="button" size="sm" variant={theme === t ? "default" : "outline"} onClick={() => setT(t)} className="capitalize">{t}</Button>
          ))}</div></div>
        <Button type="submit">Save settings</Button>
      </form>

      <form onSubmit={rekey} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-semibold">Change master password</h2>
        <p className="text-xs text-muted-foreground">Every item is re-encrypted in your browser with a new key, then saved in a single all-or-nothing update. If anything fails, your vault stays unchanged.</p>
        <div className="space-y-2"><Label htmlFor="cm">Current master password</Label><Input id="cm" type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="nm">New master password</Label><Input id="nm" type="password" value={next} onChange={(e) => setNext(e.target.value)} /><StrengthMeter value={next} /></div>
        <div className="space-y-2"><Label htmlFor="nm2">Confirm new master password</Label><Input id="nm2" type="password" value={next2} onChange={(e) => setNext2(e.target.value)} /></div>
        <Button type="submit" disabled={busy || !cur || !next}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Re-encrypt vault</Button>
      </form>

      <div className="flex gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-sm md:col-span-2">
        <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
        <div className="space-y-1">
          <p className="font-semibold">There is no recovery.</p>
          <p className="text-muted-foreground">Your master password never leaves this device. If you forget it, nobody — including the server operators — can decrypt your vault. Client-side encryption also cannot protect you if this app's code is compromised (e.g. a malicious browser extension).</p>
        </div>
      </div>
    </div>
  );
}
