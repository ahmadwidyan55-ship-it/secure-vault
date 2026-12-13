import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  createVaultMeta,
  decryptString,
  encryptString,
  itemAad,
  verifyMaster,
} from "@/lib/crypto";

export type VaultItem = {
  id: string;
  service_name: string;
  category: string;
  favorite: boolean;
  username: string;
  password: string;
  url: string;
  notes: string;
  created_at: string;
  updated_at: string;
  password_updated_at: string;
  corrupt?: boolean;
};
export type ItemInput = Pick<VaultItem, "service_name" | "category" | "favorite" | "username" | "password" | "url" | "notes">;

type Meta = { salt: string; kdf: string; kdf_iterations: number; verifier_ct: string; verifier_iv: string };
type Profile = { display_name: string | null; auto_lock_minutes: number; clipboard_clear_seconds: number };

type Ctx = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  hasVault: boolean | null;
  unlocked: boolean;
  items: VaultItem[];
  setupVault: (master: string) => Promise<void>;
  unlock: (master: string) => Promise<boolean>;
  lock: (reason?: "manual" | "auto") => void;
  signOut: () => Promise<void>;
  saveItem: (input: ItemInput, id?: string) => Promise<string>;
  deleteItem: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  changeMaster: (current: string, next: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  audit: (event: string, itemId?: string) => void;
};

const VaultCtx = createContext<Ctx | null>(null);

export function useVault() {
  const c = useContext(VaultCtx);
  if (!c) throw new Error("VaultProvider missing");
  return c;
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [hasVault, setHasVault] = useState<boolean | null>(null);
  const [items, setItems] = useState<VaultItem[]>([]);
  const [unlocked, setUnlocked] = useState(false);
  // Key lives only in this closure ref — never in serializable state or storage.
  const keyRef = useRef<CryptoKey | null>(null);
  const userId = session?.user.id;

  const audit = useCallback(
    (event: string, itemId?: string) => {
      if (!userId) return;
      void supabase.from("audit_logs").insert({
        user_id: userId,
        event_type: event,
        item_id: itemId ?? null,
        user_agent: navigator.userAgent.slice(0, 160),
      });
    },
    [userId],
  );

  const clearKey = useCallback(() => {
    keyRef.current = null;
    setItems([]);
    setUnlocked(false);
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) clearKey();
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [clearKey]);

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from("profiles")
      .select("display_name, auto_lock_minutes, clipboard_clear_seconds")
      .eq("id", userId)
      .maybeSingle();
    setProfile(data ?? { display_name: null, auto_lock_minutes: 5, clipboard_clear_seconds: 20 });
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setMeta(null);
      setHasVault(null);
      setProfile(null);
      return;
    }
    void refreshProfile();
    supabase
      .from("vault_meta")
      .select("salt, kdf, kdf_iterations, verifier_ct, verifier_iv")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        setMeta(data);
        setHasVault(!!data);
      });
  }, [userId, refreshProfile]);

  const loadItems = useCallback(
    async (key: CryptoKey, uid: string) => {
      const { data, error } = await supabase.from("vault_items").select("*").order("service_name");
      if (error) throw new Error("Could not load vault");
      const out: VaultItem[] = [];
      for (const r of data) {
        let p = { username: "", password: "", url: "", notes: "" };
        let corrupt = false;
        try {
          p = JSON.parse(await decryptString(key, r.ciphertext, r.iv, itemAad(uid, r.id)));
        } catch {
          corrupt = true; // integrity failure — surfaced loudly in UI
        }
        out.push({ ...r, ...p, corrupt });
      }
      setItems(out);
    },
    [],
  );

  const setupVault = async (master: string) => {
    if (!userId) throw new Error("Not signed in");
    const { key, meta: m } = await createVaultMeta(master, userId);
    const { error } = await supabase.from("vault_meta").insert({ user_id: userId, ...m });
    if (error) throw new Error("Could not create vault");
    keyRef.current = key;
    setMeta(m);
    setHasVault(true);
    setItems([]);
    setUnlocked(true);
    audit("vault_setup");
  };

  const unlock = async (master: string) => {
    if (!userId || !meta) return false;
    const key = await verifyMaster(master, userId, meta);
    if (!key) {
      audit("auth_failure");
      return false;
    }
    keyRef.current = key;
    await loadItems(key, userId);
    setUnlocked(true);
    audit("vault_unlock");
    return true;
  };

  const lock = useCallback(
    (reason: "manual" | "auto" = "manual") => {
      if (keyRef.current) audit("vault_lock");
      clearKey();
      void reason;
    },
    [audit, clearKey],
  );

  const signOut = async () => {
    audit("logout");
    clearKey();
    await supabase.auth.signOut();
  };

  // Auto-lock after inactivity
  useEffect(() => {
    if (!unlocked) return;
    const ms = (profile?.auto_lock_minutes ?? 5) * 60_000;
    let t = window.setTimeout(() => lock("auto"), ms);
    const reset = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => lock("auto"), ms);
    };
    const evs = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"];
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(t);
      evs.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [unlocked, profile?.auto_lock_minutes, lock]);

  const requireKey = () => {
    if (!keyRef.current || !userId) throw new Error("Vault is locked");
    return { key: keyRef.current, uid: userId };
  };

  const saveItem = async (input: ItemInput, id?: string) => {
    const { key, uid } = requireKey();
    const itemId = id ?? crypto.randomUUID();
    const existing = id ? items.find((i) => i.id === id) : undefined;
    const payload = JSON.stringify({ username: input.username, password: input.password, url: input.url, notes: input.notes });
    const { ciphertext, iv } = await encryptString(key, payload, itemAad(uid, itemId));
    const now = new Date().toISOString();
    const pwChanged = !existing || existing.password !== input.password;
    const row = {
      id: itemId,
      user_id: uid,
      service_name: input.service_name.trim(),
      category: input.category.trim() || "General",
      favorite: input.favorite,
      ciphertext,
      iv,
      format_version: "v1",
      updated_at: now,
      ...(pwChanged ? { password_updated_at: now } : {}),
    };
    const { data, error } = existing
      ? await supabase.from("vault_items").update(row).eq("id", itemId).select().single()
      : await supabase.from("vault_items").insert(row).select().single();
    if (error || !data) throw new Error("Could not save credential");
    const full: VaultItem = { ...data, username: input.username, password: input.password, url: input.url, notes: input.notes };
    setItems((prev) => [...prev.filter((i) => i.id !== itemId), full].sort((a, b) => a.service_name.localeCompare(b.service_name)));
    audit(existing ? "item_update" : "item_create", itemId);
    return itemId;
  };

  const deleteItem = async (id: string) => {
    requireKey();
    const { error } = await supabase.from("vault_items").delete().eq("id", id);
    if (error) throw new Error("Could not delete credential");
    setItems((p) => p.filter((i) => i.id !== id));
    audit("item_delete", id);
  };

  const toggleFavorite = async (id: string) => {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    const { error } = await supabase.from("vault_items").update({ favorite: !it.favorite }).eq("id", id);
    if (error) throw new Error("Could not update");
    setItems((p) => p.map((i) => (i.id === id ? { ...i, favorite: !i.favorite } : i)));
  };

  const changeMaster = async (current: string, next: string) => {
    const { uid } = requireKey();
    if (!meta) throw new Error("No vault");
    const oldKey = await verifyMaster(current, uid, meta);
    if (!oldKey) throw new Error("Current master password is incorrect");
    if (items.some((i) => i.corrupt)) throw new Error("Fix or delete corrupted items before re-keying");
    const { key: newKey, meta: newMeta } = await createVaultMeta(next, uid);
    const reenc = [];
    for (const it of items) {
      const payload = JSON.stringify({ username: it.username, password: it.password, url: it.url, notes: it.notes });
      const { ciphertext, iv } = await encryptString(newKey, payload, itemAad(uid, it.id));
      reenc.push({ id: it.id, ciphertext, iv });
    }
    // Single DB transaction: either everything is re-keyed or nothing is.
    const { error } = await supabase.rpc("rekey_vault", { p_meta: newMeta, p_items: reenc });
    if (error) throw new Error("Re-key failed; your vault was left unchanged");
    keyRef.current = newKey;
    setMeta(newMeta);
  };

  return (
    <VaultCtx.Provider
      value={{
        ready,
        session,
        profile,
        hasVault,
        unlocked,
        items,
        setupVault,
        unlock,
        lock,
        signOut,
        saveItem,
        deleteItem,
        toggleFavorite,
        changeMaster,
        refreshProfile,
        audit,
      }}
    >
      {children}
    </VaultCtx.Provider>
  );
}

/** Copy to clipboard and attempt to clear it after `seconds`. Clearing is best-effort. */
export async function copyWithClear(text: string, seconds: number) {
  await navigator.clipboard.writeText(text);
  window.setTimeout(async () => {
    try {
      const cur = await navigator.clipboard.readText().catch(() => text);
      if (cur === text) await navigator.clipboard.writeText("");
    } catch {
      /* best effort */
    }
  }, seconds * 1000);
}
