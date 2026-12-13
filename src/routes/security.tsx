import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, Loader2, AlertCircle, RefreshCw, ShieldCheck, TrendingUp, Lightbulb } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useVault, type VaultItem } from "@/lib/vault";
import { analyze, STALE_DAYS } from "@/lib/security";
import { passwordStrength } from "@/lib/crypto";
import { generateSecurityReport, type SecurityContext, type AiReport } from "@/lib/groq";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security report — SecureVault" },
      { name: "description", content: "Weak, reused and stale passwords — computed locally." },
      { property: "og:title", content: "Security report — SecureVault" },
      { property: "og:description", content: "Local password health analysis." },
    ],
  }),
  component: () => (
    <AppShell title="Security report">
      <Report />
    </AppShell>
  ),
});

// ---------------------------------------------------------------------------
// Credential group list
// ---------------------------------------------------------------------------
function Group({ title, desc, items }: { title: string; desc: string; items: VaultItem[] }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        <span className="font-mono text-sm text-muted-foreground">{items.length}</span>
      </div>
      <p className="text-sm text-muted-foreground">{desc}</p>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-success">All clear.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between text-sm">
              {i.service_name}
              <Link to="/vault/$id/edit" params={{ id: i.id }} className="text-primary hover:underline">
                Fix
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// AI Security Report panel
// ---------------------------------------------------------------------------
type AiStatus = "idle" | "loading" | "done" | "error";

function AiReportPanel({ ctx }: { ctx: SecurityContext }) {
  const [status, setStatus] = useState<AiStatus>("idle");
  const [report, setReport] = useState<AiReport | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const run = async () => {
    setStatus("loading");
    setErrMsg(null);
    try {
      const r = await generateSecurityReport(ctx);
      setReport(r);
      setStatus("done");
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Gagal menghubungi Groq API.");
      setStatus("error");
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">AI Security Analysis</h2>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-primary">
            Groq · LLaMA 3.1 8B
          </span>
        </div>
        {status === "done" && (
          <Button variant="ghost" size="sm" onClick={run} aria-label="Regenerate">
            <RefreshCw className="h-4 w-4" />
          </Button>
        )}
      </div>

      <p className="mt-1 text-xs text-muted-foreground">
        Analisis berbasis metadata vault — nama service, kategori, dan jumlah hari.{" "}
        <span className="font-medium text-foreground">Password tidak pernah dikirim ke AI.</span>
      </p>

      {/* Idle state */}
      {status === "idle" && (
        <div className="mt-5 flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            Klik tombol di bawah untuk mendapatkan narasi dan rekomendasi keamanan dari AI berdasarkan kondisi vault Anda saat ini.
          </p>
          <Button onClick={run} size="sm">
            <Sparkles className="h-4 w-4" />
            Generate AI Report
          </Button>
        </div>
      )}

      {/* Loading state */}
      {status === "loading" && (
        <div className="mt-6 flex items-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          Groq sedang menganalisis metadata vault Anda…
        </div>
      )}

      {/* Error state */}
      {status === "error" && (
        <div className="mt-5 space-y-3">
          <div className="flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errMsg}</span>
          </div>
          <Button variant="outline" size="sm" onClick={run}>
            <RefreshCw className="h-4 w-4" />
            Coba lagi
          </Button>
        </div>
      )}

      {/* Result */}
      {status === "done" && report && (
        <div className="mt-5 space-y-5">
          {/* Summary */}
          <div className="flex gap-3 rounded-xl bg-muted/60 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">{report.summary}</p>
          </div>

          {/* Top Risks */}
          {report.top_risks.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-destructive">
                <AlertCircle className="h-4 w-4" />
                Risiko Utama
              </div>
              <ul className="space-y-2">
                {report.top_risks.map((r, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-[11px] font-bold text-destructive">
                      {i + 1}
                    </span>
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommendations */}
          {report.recommendations.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
                <Lightbulb className="h-4 w-4" />
                Rekomendasi
              </div>
              <ul className="space-y-2">
                {report.recommendations.map((r, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-muted-foreground">
            Dihasilkan oleh Groq LLaMA 3.1 8B berdasarkan metadata vault. Selalu verifikasi rekomendasi sesuai konteks Anda.
          </p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Score ring helper
// ---------------------------------------------------------------------------
function ScoreBadge({ score, level }: { score: number; level: string }) {
  const color =
    score >= 85 ? "text-success" : score >= 65 ? "text-primary" : score >= 40 ? "text-warning" : "text-destructive";
  return (
    <div className="flex items-center gap-6 rounded-2xl border border-border bg-card p-6 shadow-glow">
      <p className={cn("text-6xl font-semibold", color)}>{score}</p>
      <div>
        <p className="font-semibold">{level}</p>
        <p className="text-sm text-muted-foreground">
          Computed in your browser. No plaintext ever leaves this device.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main report page
// ---------------------------------------------------------------------------
function Report() {
  const { items } = useVault();
  const a = analyze(items);

  // Build SecurityContext — only safe metadata for LLM
  const passwordCounts = new Map<string, number>();
  items.forEach((i) => passwordCounts.set(i.password, (passwordCounts.get(i.password) ?? 0) + 1));

  const flaggedIds = new Set([...a.weak, ...a.reused, ...a.stale].map((i) => i.id));
  const flaggedItems = items.filter((i) => flaggedIds.has(i.id));

  const ctx: SecurityContext = {
    score: a.score,
    level: a.level,
    total: a.total,
    weak_count: a.weak.length,
    reused_count: a.reused.length,
    stale_count: a.stale.length,
    flagged: flaggedItems.map((i) => ({
      service_name: i.service_name,
      category: i.category,
      days_since_update: Math.floor((Date.now() - new Date(i.password_updated_at).getTime()) / 86_400_000),
      strength_score: passwordStrength(i.password).score,
      is_reused: (passwordCounts.get(i.password) ?? 0) > 1,
    })),
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <ScoreBadge score={a.score} level={a.level} />

      {/* AI Report Panel — full width */}
      <AiReportPanel ctx={ctx} />

      {/* Credential groups */}
      <div className="grid gap-6 md:grid-cols-3">
        <Group title="Weak" desc="Low estimated entropy." items={a.weak} />
        <Group title="Reused" desc="Same password on multiple services." items={a.reused} />
        <Group title={`Stale`} desc={`Not changed in ${STALE_DAYS}+ days.`} items={a.stale} />
      </div>
    </div>
  );
}
