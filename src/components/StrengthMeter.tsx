import { passwordStrength } from "@/lib/crypto";
import { cn } from "@/lib/utils";

const COLORS = ["bg-destructive", "bg-destructive", "bg-warning", "bg-success", "bg-primary"];

export function StrengthMeter({ value }: { value: string }) {
  const s = passwordStrength(value);
  return (
    <div className="space-y-1" aria-live="polite">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn("h-1.5 flex-1 rounded-full bg-muted", value && i < Math.max(1, s.score) && COLORS[s.score])} />
        ))}
      </div>
      {value && (
        <p className="text-xs text-muted-foreground">
          {s.label} · ~{s.bits} bits
        </p>
      )}
    </div>
  );
}
