import type { ReactNode } from "react";
import { Logo } from "@/components/AppShell";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-grid p-10 lg:flex">
        <Logo />
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Zero-knowledge</p>
          <h2 className="mt-4 max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Your secrets are encrypted before they ever leave this browser.
          </h2>
          <pre className="mt-8 max-w-md overflow-hidden rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed text-muted-foreground">
{`{ "v": "v1",
  "alg": "AES-256-GCM",
  "kdf": "PBKDF2-SHA256 · 600k",
  "iv": "9f2c…a71e",
  "ct": "Qm9uIGVzc2F5ZSAh…" }`}
          </pre>
        </div>
        <p className="text-xs text-muted-foreground">The server stores ciphertext only. No backdoor, no recovery.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
