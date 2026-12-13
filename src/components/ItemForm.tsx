import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Wand2 } from "lucide-react";
import { useVault, type ItemInput } from "@/lib/vault";
import { generatePassword, isSafeUrl } from "@/lib/crypto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { StrengthMeter } from "@/components/StrengthMeter";

const schema = z.object({
  service_name: z.string().trim().min(1, "Service name is required").max(120),
  category: z.string().trim().max(40),
  username: z.string().max(255),
  password: z.string().min(1, "Password is required").max(512),
  url: z.string().trim().max(2048).refine(isSafeUrl, "Only http:// or https:// URLs are allowed"),
  notes: z.string().max(5000),
  favorite: z.boolean(),
});

export function ItemForm({ initial, id }: { initial?: ItemInput; id?: string }) {
  const { saveItem } = useVault();
  const navigate = useNavigate();
  const [f, setF] = useState<ItemInput>(
    initial ?? { service_name: "", category: "General", username: "", password: "", url: "", notes: "", favorite: false },
  );
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof ItemInput, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = schema.safeParse(f);
    if (!p.success) {
      const errs: Record<string, string> = {};
      p.error.issues.forEach((i) => (errs[String(i.path[0])] = i.message));
      return setErrors(errs);
    }
    setErrors({});
    setBusy(true);
    try {
      await saveItem(p.data as ItemInput, id);
      toast.success(id ? "Credential updated" : "Credential saved");
      navigate({ to: "/vault" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const field = (k: keyof ItemInput, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={f[k] as string} onChange={(e) => set(k, e.target.value)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-border bg-card p-6" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        {field("service_name", "Service name", { placeholder: "GitHub" })}
        {field("category", "Category", { placeholder: "Work" })}
      </div>
      {field("username", "Username / email", { autoComplete: "off" })}
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="flex gap-2">
          <Input
            id="password"
            type={show ? "text" : "password"}
            className="font-mono"
            autoComplete="new-password"
            value={f.password}
            onChange={(e) => set("password", e.target.value)}
            aria-invalid={!!errors['password']}
          />
          <Button type="button" variant="outline" size="icon" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Generate password"
            onClick={() => { set("password", generatePassword(20, ["upper", "lower", "numbers", "symbols"])); setShow(true); }}>
            <Wand2 className="h-4 w-4" />
          </Button>
        </div>
        <StrengthMeter value={f.password} />
        {errors['password'] && <p className="text-xs text-destructive">{errors['password']}</p>}
      </div>
      {field("url", "Website URL", { placeholder: "https://", type: "url" })}
      <div className="space-y-2">
        <Label htmlFor="notes">Notes (encrypted)</Label>
        <Textarea id="notes" rows={4} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <Switch checked={f.favorite} onCheckedChange={(v) => set("favorite", v)} /> Favorite
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => navigate({ to: "/vault" })}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
      </div>
    </form>
  );
}
