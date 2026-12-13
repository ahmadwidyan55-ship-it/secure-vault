import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StrengthMeter } from "@/components/StrengthMeter";
import { GEN_MAX, GEN_MIN, generatePassword, type CharsetKey } from "@/lib/crypto";
import { copyWithClear, useVault } from "@/lib/vault";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/generator")({
  head: () => ({
    meta: [
      { title: "Password generator — SecureVault" },
      { name: "description", content: "Generate strong, unbiased random passwords in your browser." },
      { property: "og:title", content: "Password generator — SecureVault" },
      { property: "og:description", content: "Cryptographically secure password generator." },
    ],
  }),
  component: () => (
    <AppShell title="Password generator">
      <Generator />
    </AppShell>
  ),
});

const LABELS: Record<CharsetKey, string> = { upper: "Uppercase A–Z", lower: "Lowercase a–z", numbers: "Numbers 0–9", symbols: "Symbols !@#" };

function Generator() {
  const { profile } = useVault();
  const [len, setLen] = useState(20);
  const [sets, setSets] = useState<CharsetKey[]>(["upper", "lower", "numbers", "symbols"]);
  const [pw, setPw] = useState("");
  const regen = useCallback(() => sets.length && setPw(generatePassword(len, sets)), [len, sets]);
  useEffect(() => { regen(); }, [regen]);

  const toggle = (k: CharsetKey) =>
    setSets((s) => (s.includes(k) ? (s.length === 1 ? s : s.filter((x) => x !== k)) : [...s, k]));

  return (
    <div className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-4">
        <code className="flex-1 break-all font-mono text-lg">{pw}</code>
        <Button variant="ghost" size="icon" onClick={regen} aria-label="Regenerate"><RefreshCw className="h-4 w-4" /></Button>
        <Button size="icon" aria-label="Copy" onClick={async () => {
          const s = profile?.clipboard_clear_seconds ?? 20;
          await copyWithClear(pw, s).then(() => toast.success("Copied", { description: `Clears in ${s}s (best effort)` })).catch(() => toast.error("Clipboard unavailable"));
        }}><Copy className="h-4 w-4" /></Button>
      </div>
      <StrengthMeter value={pw} />
      <div className="space-y-3">
        <div className="flex justify-between text-sm"><span>Length</span><span className="font-mono">{len}</span></div>
        <Slider min={GEN_MIN} max={GEN_MAX} step={1} value={[len]} onValueChange={(v) => setLen(v[0] ?? GEN_MIN)} aria-label="Length" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(LABELS) as CharsetKey[]).map((k) => (
          <label key={k} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
            {LABELS[k]} <Switch checked={sets.includes(k)} onCheckedChange={() => toggle(k)} />
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Uses crypto.getRandomValues with rejection sampling (no modulo bias). At least one character from each selected set is guaranteed.</p>
    </div>
  );
}
