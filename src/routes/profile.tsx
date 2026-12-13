import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useVault } from "@/lib/vault";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StrengthMeter } from "@/components/StrengthMeter";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile — SecureVault" },
      { name: "description", content: "Manage your name, email and login password." },
      { property: "og:title", content: "Profile — SecureVault" },
      { property: "og:description", content: "Manage your SecureVault profile." },
    ],
  }),
  component: () => (
    <AppShell title="Profile">
      <Profile />
    </AppShell>
  ),
});

function Profile() {
  const { session, profile, refreshProfile, audit } = useVault();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  useEffect(() => { setName(profile?.display_name ?? ""); setEmail(session?.user.email ?? ""); }, [profile, session]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = session!.user.id;
    const { error } = await supabase.from("profiles").update({ display_name: name.trim().slice(0, 80) }).eq("id", uid);
    if (error) { toast.error("Could not save profile"); return; }
    if (email !== session!.user.email) {
      const { error: e2 } = await supabase.auth.updateUser({ email });
      if (e2) { toast.error("Could not change email"); return; }
      toast.info("Check both inboxes to confirm the email change");
    }
    audit("profile_update");
    await refreshProfile();
    toast.success("Profile saved");
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 10) { toast.error("New login password must be at least 10 characters"); return; }
    const { error: e1 } = await supabase.auth.signInWithPassword({ email: session!.user.email!, password: cur });
    if (e1) { audit("auth_failure"); toast.error("Current password is incorrect"); return; }
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) { toast.error("Could not change password"); return; }
    audit("password_change");
    setCur(""); setNext("");
    toast.success("Login password changed");
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
      <form onSubmit={saveProfile} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-semibold">Profile</h2>
        <div className="space-y-2"><Label htmlFor="n">Name</Label><Input id="n" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="e">Email</Label><Input id="e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <Button type="submit">Save</Button>
      </form>
      <form onSubmit={changePw} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-semibold">Change login password</h2>
        <p className="text-xs text-muted-foreground">This does not change your master password or re-encrypt your vault.</p>
        <div className="space-y-2"><Label htmlFor="c">Current login password</Label><Input id="c" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="x">New login password</Label><Input id="x" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /><StrengthMeter value={next} /></div>
        <Button type="submit" disabled={!cur || !next}>Change password</Button>
      </form>
    </div>
  );
}
