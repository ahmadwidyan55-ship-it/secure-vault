import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, ArrowLeft } from "lucide-react";
import { ManualPasswordReset } from "@/components/ManualPasswordReset";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot Password — SecureVault" },
      { name: "description", content: "Reset your SecureVault login password." },
      { property: "og:title", content: "Forgot Password — SecureVault" },
      { property: "og:description", content: "Reset your login password." },
    ],
  }),
  component: ForgotPassword,
});

const schema = z.object({ 
  email: z.string().trim().email("Enter a valid email") 
});

function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse({ email });
    if (!p.success) return setErr(p.error.issues[0]?.message ?? "Invalid input");
    
    setBusy(true);
    setErr(null);
    
    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(p.data.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      
      setBusy(false);
      
      if (error) {
        console.error("Reset password error:", error);
        
        // Handle specific error cases
        if (error.message.includes("Email not confirmed")) {
          setErr("Please confirm your email address first.");
        } else if (error.message.includes("not found")) {
          // For security, we still show success even if email doesn't exist
          setSent(true);
          toast.success("If that email is registered, we sent a reset link");
        } else if (error.message.includes("rate limit")) {
          setErr("Too many requests. Please try again later.");
        } else if (error.message.includes("SMTP") || error.message.includes("email")) {
          setErr("Email service is not configured. Please contact support or use the alternative method below.");
        } else {
          setErr(`Failed to send reset email: ${error.message}`);
        }
        return;
      }
      
      setSent(true);
      toast.success("Password reset email sent");
    } catch (error) {
      setBusy(false);
      console.error("Unexpected error:", error);
      setErr("An unexpected error occurred. Please try again.");
    }
  };

  if (sent) {
    return (
      <AuthLayout 
        title="Check your email" 
        subtitle={`We sent a password reset link to ${email}`}
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
            <p>Click the link in the email to reset your login password.</p>
            <p className="mt-2">
              <strong className="text-foreground">Important:</strong> This only resets your login password. 
              Your master password cannot be reset as it encrypts your vault data.
            </p>
          </div>
          <Button 
            onClick={() => navigate({ to: "/login" })} 
            variant="outline" 
            className="w-full"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout 
      title="Forgot password?" 
      subtitle="Enter your email and we'll send you a reset link."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input 
            id="email" 
            type="email" 
            autoComplete="email" 
            placeholder="your.email@example.com"
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            autoFocus
          />
        </div>
        
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-3 text-sm text-amber-900 dark:text-amber-200">
          <p className="font-medium">Note about master password</p>
          <p className="mt-1">
            This resets your <strong>login password</strong> only. Your master password cannot be reset 
            because it encrypts your vault. If you forget your master password, your vault data cannot be recovered.
          </p>
        </div>

        {err && (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive font-medium">{err}</p>
            {(err.includes("not configured") || err.includes("Failed to send")) && email && (
              <ManualPasswordReset email={email} />
            )}
          </div>
        )}
        
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} 
          Send reset link
        </Button>
        
        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="text-primary hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="h-3 w-3" />
            Back to Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
