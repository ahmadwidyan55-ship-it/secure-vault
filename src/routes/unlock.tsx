import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useVault } from "@/lib/vault";
import { AuthLayout } from "@/components/AuthLayout";
import { FullScreenLoader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { StrengthMeter } from "@/components/StrengthMeter";
import { passwordStrength } from "@/lib/crypto";
import { AlertTriangle, Loader2 } from "lucide-react";

export const Route = createFileRoute("/unlock")({
  head: () => ({
    meta: [
      { title: "Unlock vault — SecureVault" },
      { name: "description", content: "Enter your master password to decrypt your vault locally." },
      { property: "og:title", content: "Unlock vault — SecureVault" },
      { property: "og:description", content: "Decrypt your vault locally with your master password." },
    ],
  }),
  component: Unlock,
});

function Unlock() {
  const { ready, session, hasVault, unlocked, unlock, setupVault, signOut } = useVault();
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !session) navigate({ to: "/login" });
    if (unlocked) navigate({ to: "/" });
  }, [ready, session, unlocked, navigate]);

  if (!ready || !session || hasVault === null) return <FullScreenLoader />;

  const doUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const ok = await unlock(pw).catch(() => false);
    setBusy(false);
    setPw("");
    if (!ok) setErr("Incorrect master password.");
  };

  const doSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 12) return setErr("Master password must be at least 12 characters.");
    if (passwordStrength(pw).score < 2) return setErr("Choose a stronger master password.");
    if (pw !== pw2) return setErr("Passwords do not match.");
    if (!ack) return setErr("Please acknowledge the warning.");
    setBusy(true);
    setErr(null);
    try {
      await setupVault(pw);
      toast.success("Vault created");
    } catch {
      setErr("Could not create vault. Try again.");
    } finally {
      setBusy(false);
      setPw("");
      setPw2("");
    }
  };

  if (!hasVault)
    return (
      <AuthLayout title="Create your master password" subtitle="It derives your encryption key. It is never sent to the server.">
        <form onSubmit={doSetup} className="space-y-4" noValidate>
          <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Login password</strong> signs you in to the server.{" "}
            <strong className="text-foreground">Master password</strong> encrypts your vault in this browser. Use a different one.
          </div>
          <div className="space-y-2">
            <Label htmlFor="mp">Master password</Label>
            <Input id="mp" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <StrengthMeter value={pw} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mp2">Confirm master password</Label>
            <Input id="mp2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </div>
          <div className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <label className="flex gap-2">
              <Checkbox checked={ack} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" />
              <span>I understand that if I lose my master password, my vault is <strong>permanently unrecoverable</strong>. No one can reset it.</span>
            </label>
          </div>
          {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {busy ? "Deriving key…" : "Create vault"}
          </Button>
        </form>
      </AuthLayout>
    );

  return (
    <AuthLayout title="Unlock your vault" subtitle={`Signed in as ${session.user.email}`}>
      <form onSubmit={doUnlock} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="mp">Master password</Label>
          <Input id="mp" type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy || !pw}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} {busy ? "Deriving key…" : "Unlock"}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => signOut()}>
          Sign out
        </Button>
      </form>
    </AuthLayout>
  );
}
