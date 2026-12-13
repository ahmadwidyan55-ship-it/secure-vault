import { passwordStrength } from "@/lib/crypto";
import type { VaultItem } from "@/lib/vault";

export const STALE_DAYS = 180;

/** Computed entirely in the browser from decrypted items. */
export function analyze(items: VaultItem[], now = Date.now()) {
  const counts = new Map<string, number>();
  items.forEach((i) => counts.set(i.password, (counts.get(i.password) ?? 0) + 1));
  const weak = items.filter((i) => passwordStrength(i.password).score < 2);
  const reused = items.filter((i) => (counts.get(i.password) ?? 0) > 1);
  const stale = items.filter((i) => now - new Date(i.password_updated_at).getTime() > STALE_DAYS * 86_400_000);
  const issues = new Set([...weak, ...reused, ...stale].map((i) => i.id)).size;
  const score = items.length === 0 ? 100 : Math.round(100 * (1 - issues / items.length));
  const level = score >= 85 ? "Excellent" : score >= 65 ? "Good" : score >= 40 ? "Fair" : "At risk";
  return { total: items.length, weak, reused, stale, score, level };
}
