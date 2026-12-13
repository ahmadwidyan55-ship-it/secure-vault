import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StrengthMeter } from "@/components/StrengthMeter";
import { Loader2, MailCheck } from "lucide-react";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account — SecureVault" },
      { name: "description", content: "Create a SecureVault account." },
      { property: "og:title", content: "Create account — SecureVault" },
      { property: "og:description", content: "Start a zero-knowledge password vault." },
    ],
  }),
  component: Register,
});

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(10, "Login password must be at least 10 characters").max(128),
});

function Register() {
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse(f);
    if (!p.success) return setErr(p.error.issues[0]?.message ?? "Invalid input");
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.signUp({
      email: p.data.email,
      password: p.data.password,
      options: {
          emailRedirectTo: import.meta.env.DEV
            ? `http://localhost:8080/unlock`
            : `${window.location.origin}/unlock`,
          data: { display_name: p.data.name },
        },
    });
    setBusy(false);
    if (error) return setErr("Could not create account. The email may already be registered.");
    setSent(true);
  };

  if (sent)
    return (
      <AuthLayout title="Check your inbox" subtitle="Confirm your email to continue.">
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          <MailCheck className="mb-3 h-6 w-6 text-primary" />
          We sent a confirmation link to <span className="text-foreground">{f.email}</span>. After confirming, you'll create your master password.
        </div>
      </AuthLayout>
    );

  return (
    <AuthLayout title="Create account" subtitle="This is your login password — it is not your master password.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Login password</Label>
          <Input id="password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <StrengthMeter value={f.password} />
        </div>
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Create account
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Have an account? <Link to="/login" className="text-primary hover:underline">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
