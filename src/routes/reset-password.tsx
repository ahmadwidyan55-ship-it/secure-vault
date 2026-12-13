import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { passwordStrength } from "@/lib/crypto";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — SecureVault" },
      { name: "description", content: "Set a new password for your SecureVault account." },
      { property: "og:title", content: "Reset Password — SecureVault" },
    ],
  }),
  component: ResetPassword,
});

const schema = z.object({ 
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [validToken, setValidToken] = useState<boolean | null>(null);

  useEffect(() => {
    // Check if we have a valid recovery token
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      // Check URL hash for access_token (from email link)
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      
      if (type === 'recovery' || (session && accessToken)) {
        setValidToken(true);
      } else {
        setValidToken(false);
        toast.error("Invalid or expired reset link");
        setTimeout(() => navigate({ to: "/forgot-password" }), 2000);
      }
    };
    
    checkSession();
  }, [navigate]);

  const strength = passwordStrength(password);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse({ password, confirmPassword });
    if (!p.success) return setErr(p.error.issues[0]?.message ?? "Invalid input");
    
    if (strength.score < 2) {
      return setErr("Please choose a stronger password");
    }

    setBusy(true);
    setErr(null);
    
    const { error } = await supabase.auth.updateUser({ 
      password: p.data.password 
    });
    
    setBusy(false);
    
    if (error) {
      setErr("Failed to reset password. Please try again.");
      return;
    }
    
    toast.success("Password reset successfully");
    navigate({ to: "/login" });
  };

  if (validToken === null) {
    return (
      <AuthLayout title="Reset Password" subtitle="Verifying reset link...">
        <div className="flex justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </AuthLayout>
    );
  }

  if (validToken === false) {
    return (
      <AuthLayout title="Invalid Link" subtitle="This password reset link is invalid or has expired.">
        <Button onClick={() => navigate({ to: "/forgot-password" })} className="w-full">
          Request a new link
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout 
      title="Set new password" 
      subtitle="Choose a strong login password for your account."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <div className="relative">
            <Input 
              id="password" 
              type={showPassword ? "text" : "password"}
              autoComplete="new-password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {password && (
            <div className="flex items-center gap-2 text-sm">
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    strength.score === 0
                      ? "w-1/5 bg-destructive"
                      : strength.score === 1
                      ? "w-2/5 bg-orange-500"
                      : strength.score === 2
                      ? "w-3/5 bg-yellow-500"
                      : strength.score === 3
                      ? "w-4/5 bg-blue-500"
                      : "w-full bg-green-500"
                  }`}
                />
              </div>
              <span className="text-xs text-muted-foreground min-w-[80px]">
                {strength.label}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <div className="relative">
            <Input 
              id="confirmPassword" 
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password" 
              value={confirmPassword} 
              onChange={(e) => setConfirmPassword(e.target.value)} 
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {confirmPassword && password === confirmPassword && (
            <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" />
              Passwords match
            </p>
          )}
        </div>

        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} 
          Reset password
        </Button>
      </form>
    </AuthLayout>
  );
}
