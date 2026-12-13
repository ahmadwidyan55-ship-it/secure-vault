import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Copy, CheckCircle2, XCircle, Loader2 } from "lucide-react";

export const Route = createFileRoute("/debug-supabase")({
  component: DebugSupabase,
});

interface TestResult {
  name: string;
  status: "success" | "error" | "pending";
  message: string;
  details?: any;
}

function DebugSupabase() {
  const [email, setEmail] = useState("ahmadwidyan55@gmail.com");
  const [results, setResults] = useState<TestResult[]>([]);
  const [testing, setTesting] = useState(false);

  const addResult = (result: TestResult) => {
    setResults(prev => [...prev, result]);
  };

  const runTests = async () => {
    setResults([]);
    setTesting(true);

    // Test 1: Check Supabase connection
    addResult({
      name: "Supabase Connection",
      status: "pending",
      message: "Checking Supabase configuration...",
    });

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      addResult({
        name: "Supabase Connection",
        status: "error",
        message: "Supabase environment variables not found",
        details: { supabaseUrl, hasKey: !!supabaseKey },
      });
    } else {
      addResult({
        name: "Supabase Connection",
        status: "success",
        message: "Supabase configured",
        details: { url: supabaseUrl },
      });
    }

    // Test 2: Check redirect URL
    const redirectUrl = `${window.location.origin}/reset-password`;
    addResult({
      name: "Redirect URL",
      status: "success",
      message: `Redirect URL: ${redirectUrl}`,
      details: { redirectUrl },
    });

    // Test 3: Check current session
    const { data: sessionData } = await supabase.auth.getSession();
    addResult({
      name: "Current Session",
      status: sessionData.session ? "success" : "error",
      message: sessionData.session 
        ? `Logged in as: ${sessionData.session.user.email}`
        : "Not logged in (this is OK for forgot password)",
      details: sessionData,
    });

    // Test 4: Try reset password
    addResult({
      name: "Reset Password API",
      status: "pending",
      message: "Attempting to send reset email...",
    });

    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl,
      });

      if (error) {
        addResult({
          name: "Reset Password API",
          status: "error",
          message: `Failed: ${error.message}`,
          details: {
            error: error.message,
            status: error.status,
            full: error,
          },
        });
      } else {
        addResult({
          name: "Reset Password API",
          status: "success",
          message: "Reset email request successful! Check your inbox (and spam folder).",
          details: data,
        });
      }
    } catch (err: any) {
      addResult({
        name: "Reset Password API",
        status: "error",
        message: `Exception: ${err.message}`,
        details: err,
      });
    }

    setTesting(false);
  };

  const copyDetails = (details: any) => {
    navigator.clipboard.writeText(JSON.stringify(details, null, 2));
  };

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardHeader>
          <CardTitle>🔧 Supabase Reset Password Debugger</CardTitle>
          <CardDescription>
            Use this tool to diagnose why password reset emails are not being sent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Input */}
          <div className="space-y-2">
            <Label htmlFor="test-email">Test Email</Label>
            <div className="flex gap-2">
              <Input
                id="test-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                className="flex-1"
              />
              <Button onClick={runTests} disabled={testing || !email}>
                {testing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  "Run Tests"
                )}
              </Button>
            </div>
          </div>

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold">Test Results:</h3>
              {results.map((result, index) => (
                <div
                  key={index}
                  className={`rounded-lg border p-4 ${
                    result.status === "success"
                      ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800"
                      : result.status === "error"
                      ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800"
                      : "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {result.status === "success" ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : result.status === "error" ? (
                        <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                      ) : (
                        <Loader2 className="h-5 w-5 text-blue-600 dark:text-blue-400 animate-spin" />
                      )}
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-sm">{result.name}</h4>
                        {result.details && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => copyDetails(result.details)}
                            className="h-6 px-2"
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                      <p className="text-sm">{result.message}</p>
                      {result.details && (
                        <details className="text-xs mt-2">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            View details
                          </summary>
                          <pre className="mt-2 p-2 bg-black/5 dark:bg-white/5 rounded overflow-x-auto">
                            {JSON.stringify(result.details, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Instructions */}
          <div className="rounded-lg bg-muted p-4 text-sm space-y-2">
            <h4 className="font-semibold">Common Issues & Solutions:</h4>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>
                <strong>URL not whitelisted:</strong> Add <code>http://localhost:8081/reset-password</code> to 
                Supabase Dashboard → Authentication → URL Configuration → Redirect URLs
              </li>
              <li>
                <strong>SMTP not configured:</strong> Setup email provider in 
                Supabase Dashboard → Project Settings → Auth → SMTP Settings
              </li>
              <li>
                <strong>Email not confirmed:</strong> Confirm user email in 
                Supabase Dashboard → Authentication → Users
              </li>
              <li>
                <strong>Rate limited:</strong> Wait 1 hour or use different email
              </li>
            </ul>
            <div className="pt-2 border-t border-border mt-3">
              <p className="text-xs">
                📖 For detailed fix guide, see: <code>FIX_SUPABASE_RESET_PASSWORD.md</code>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
