import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Check, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface ManualPasswordResetProps {
  email: string;
}

export function ManualPasswordReset({ email }: ManualPasswordResetProps) {
  const [copied, setCopied] = useState(false);

  const sqlQuery = `-- Reset password manually in Supabase SQL Editor
-- Replace 'your_new_password' with desired password
UPDATE auth.users 
SET 
  encrypted_password = crypt('your_new_password', gen_salt('bf')),
  updated_at = now()
WHERE email = '${email}';`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(sqlQuery);
    setCopied(true);
    toast.success("SQL query copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20 p-4 space-y-3">
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100 text-sm">
            Alternative: Manual Password Reset
          </h3>
          <p className="text-xs text-blue-800 dark:text-blue-200 mt-1">
            If email is not working, you can reset password directly via Supabase SQL Editor:
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="rounded bg-slate-900 p-3 text-xs font-mono text-slate-100 overflow-x-auto">
          <pre className="whitespace-pre-wrap break-all">{sqlQuery}</pre>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 text-xs"
            onClick={copyToClipboard}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy SQL Query
              </>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 text-xs"
            onClick={() => {
              window.open("https://supabase.com/dashboard/project/_/sql", "_blank");
              toast.info("Opening Supabase SQL Editor...");
            }}
          >
            <ExternalLink className="h-3 w-3" />
            Open SQL Editor
          </Button>
        </div>
      </div>

      <div className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
        <p className="font-medium">Steps:</p>
        <ol className="list-decimal ml-4 space-y-0.5">
          <li>Copy the SQL query above</li>
          <li>Open Supabase SQL Editor (or click button)</li>
          <li>Paste the query</li>
          <li>Replace 'your_new_password' with your desired password</li>
          <li>Click "Run" to execute</li>
          <li>Login with the new password</li>
        </ol>
      </div>

      <div className="pt-2 border-t border-blue-200 dark:border-blue-800">
        <p className="text-xs text-blue-600 dark:text-blue-400">
          💡 <strong>Tip:</strong> To enable email reset, configure SMTP in Supabase.{" "}
          <a 
            href="https://supabase.com/docs/guides/auth/auth-smtp" 
            target="_blank" 
            rel="noopener noreferrer"
            className="underline hover:text-blue-800 dark:hover:text-blue-200"
          >
            Learn how →
          </a>
        </p>
      </div>
    </div>
  );
}
