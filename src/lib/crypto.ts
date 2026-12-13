// SecureVault client-side cryptography. Uses only the Web Crypto API.
// No custom algorithms; no Math.random.

export const FORMAT_VERSION = "v1";
export const KDF_NAME = "PBKDF2-SHA256";
// OWASP 2023 recommendation for PBKDF2-HMAC-SHA256.
export const KDF_ITERATIONS = 600_000;
const VERIFIER_PLAINTEXT = "securevault-verifier-v1";

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!);
  return btoa(s);
}
export function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(new ArrayBuffer(n));
  crypto.getRandomValues(b);
  return b;
}

/** Derive a non-extractable AES-256-GCM key from the master password. */
export async function deriveKey(masterPassword: string, saltB64: string, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(masterPassword), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: fromB64(saltB64), iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function itemAad(userId: string, itemId: string) {
  return `securevault|${FORMAT_VERSION}|item|${userId}|${itemId}`;
}
export function verifierAad(userId: string) {
  return `securevault|${FORMAT_VERSION}|verifier|${userId}`;
}

export async function encryptString(key: CryptoKey, plaintext: string, aad: string) {
  const iv = randomBytes(12); // fresh 96-bit nonce per operation
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode(aad), tagLength: 128 },
    key,
    enc.encode(plaintext),
  );
  return { ciphertext: toB64(ct), iv: toB64(iv) };
}

/** Throws on wrong key or tampering (GCM auth tag failure). */
export async function decryptString(key: CryptoKey, ciphertextB64: string, ivB64: string, aad: string) {
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64(ivB64), additionalData: enc.encode(aad), tagLength: 128 },
    key,
    fromB64(ciphertextB64),
  );
  return dec.decode(pt);
}

export async function createVaultMeta(masterPassword: string, userId: string) {
  const salt = toB64(randomBytes(16));
  const key = await deriveKey(masterPassword, salt, KDF_ITERATIONS);
  const v = await encryptString(key, VERIFIER_PLAINTEXT, verifierAad(userId));
  return {
    key,
    meta: { kdf: KDF_NAME, kdf_iterations: KDF_ITERATIONS, salt, verifier_ct: v.ciphertext, verifier_iv: v.iv },
  };
}

export async function verifyMaster(
  masterPassword: string,
  userId: string,
  meta: { salt: string; kdf_iterations: number; verifier_ct: string; verifier_iv: string },
): Promise<CryptoKey | null> {
  const key = await deriveKey(masterPassword, meta.salt, meta.kdf_iterations);
  try {
    const pt = await decryptString(key, meta.verifier_ct, meta.verifier_iv, verifierAad(userId));
    return pt === VERIFIER_PLAINTEXT ? key : null;
  } catch {
    return null;
  }
}

// ---------- Password generator ----------
export const CHARSETS = {
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>?/~",
} as const;
export type CharsetKey = keyof typeof CHARSETS;
export const GEN_MIN = 8;
export const GEN_MAX = 128;

/** Unbiased random integer in [0, max) using rejection sampling. */
export function randomInt(max: number): number {
  if (max <= 0 || max > 2 ** 32) throw new Error("bad range");
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const v = buf[0]!;
    if (v < limit) return v % max;
  }
}

export function generatePassword(length: number, sets: CharsetKey[]): string {
  if (sets.length === 0) throw new Error("Select at least one character set");
  const len = Math.min(GEN_MAX, Math.max(GEN_MIN, Math.floor(length)));
  const all = sets.map((s) => CHARSETS[s]).join("");
  const chars: string[] = sets.map((s) => CHARSETS[s][randomInt(CHARSETS[s].length)]!);
  while (chars.length < len) chars.push(all[randomInt(all.length)]!);
  // Fisher–Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string; bits: number };
export function passwordStrength(pw: string): Strength {
  if (!pw) return { score: 0, label: "Empty", bits: 0 };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 32;
  let bits = pw.length * Math.log2(pool || 1);
  if (/(.)\1{2,}/.test(pw)) bits -= 10;
  if (/^(password|qwerty|123456|letmein|admin)/i.test(pw)) bits = Math.min(bits, 10);
  const score = (bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4) as Strength["score"];
  return { score, label: ["Very weak", "Weak", "Fair", "Strong", "Very strong"][score]!, bits: Math.round(bits) };
}

export function isSafeUrl(u: string): boolean {
  if (!u) return true;
  try {
    const p = new URL(u);
    return p.protocol === "http:" || p.protocol === "https:";
  } catch {
    return false;
  }
}
