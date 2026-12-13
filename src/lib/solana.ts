// Solana blockchain integration for SecureVault
// Uses Solana JSON-RPC directly + Phantom wallet
// NO @solana/web3.js import - avoids Buffer issues entirely

export const SOLANA_NETWORK = "devnet";
export const DEVNET_RPC = "https://api.devnet.solana.com";
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

// ============================================
// Hash Utilities (pure browser crypto)
// ============================================

export async function hashVaultData(data: string): Promise<string> {
  const encoded = new TextEncoder().encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createVaultHash(
  userId: string,
  itemCount: number,
  timestamp: number = Date.now()
): Promise<string> {
  return hashVaultData(`securevault|${userId}|${itemCount}|${timestamp}`);
}

export interface VaultRecord {
  type: "vault_hash" | "audit_log";
  userId: string;
  hash: string;
  event?: string;
  timestamp: number;
}

// ============================================
// RPC Helper
// ============================================

async function rpc(method: string, params: any[]): Promise<any> {
  const res = await fetch(DEVNET_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.result;
}

// ============================================
// Base58 encode/decode (no deps)
// ============================================

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58Decode(str: string): Uint8Array {
  const bytes = [0];
  for (const char of str) {
    let carry = BASE58_ALPHABET.indexOf(char);
    if (carry < 0) throw new Error("Invalid base58 character");
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  // Add leading zeros
  for (const char of str) {
    if (char !== "1") break;
    bytes.push(0);
  }
  return new Uint8Array(bytes.reverse());
}

function base58Encode(bytes: Uint8Array): string {
  const digits = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i]! << 8;
      digits[i] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let result = "";
  for (const byte of bytes) {
    if (byte !== 0) break;
    result += "1";
  }
  for (let i = digits.length - 1; i >= 0; i--) {
    result += BASE58_ALPHABET[digits[i]!];
  }
  return result;
}

// ============================================
// Build Solana Transaction manually (no web3.js)
// Uses Solana legacy transaction format
// ============================================

function writeUInt32LE(value: number, buf: number[], offset: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >> 8) & 0xff;
  buf[offset + 2] = (value >> 16) & 0xff;
  buf[offset + 3] = (value >> 24) & 0xff;
}

function writeUInt64LE(value: bigint, buf: number[], offset: number): void {
  let v = value;
  for (let i = 0; i < 8; i++) {
    buf[offset + i] = Number(v & 0xffn);
    v >>= 8n;
  }
}

// Encode compact-u16 (Solana wire format)
function encodeCompactU16(value: number): number[] {
  const bytes: number[] = [];
  let v = value;
  while (true) {
    let b = v & 0x7f;
    v >>= 7;
    if (v > 0) b |= 0x80;
    bytes.push(b);
    if (v === 0) break;
  }
  return bytes;
}

function buildMemoTransaction(
  feePayer: Uint8Array,
  memoProgram: Uint8Array,
  memoData: Uint8Array,
  recentBlockhash: Uint8Array
): Uint8Array {
  // Solana legacy transaction format:
  // [signatures section][message]
  // Message: [header][account keys][recent blockhash][instructions]

  const numRequiredSigs = 1;
  const numReadonlySigned = 0;
  const numReadonlyUnsigned = 1; // memo program

  // Account keys: feePayer, memoProgram
  const accountKeys = [feePayer, memoProgram];

  // Instruction
  const programIdIndex = 1; // memoProgram is at index 1
  const instructionAccounts: number[] = []; // memo v1 needs no accounts
  const instructionData = memoData;

  // Build message
  const msg: number[] = [];

  // Header (3 bytes)
  msg.push(numRequiredSigs, numReadonlySigned, numReadonlyUnsigned);

  // Account keys
  msg.push(...encodeCompactU16(accountKeys.length));
  for (const key of accountKeys) {
    msg.push(...key);
  }

  // Recent blockhash (32 bytes)
  msg.push(...recentBlockhash);

  // Instructions
  msg.push(...encodeCompactU16(1)); // 1 instruction

  // Instruction: program id index, accounts, data
  msg.push(programIdIndex);
  msg.push(...encodeCompactU16(instructionAccounts.length));
  // no account indices
  msg.push(...encodeCompactU16(instructionData.length));
  msg.push(...instructionData);

  // Transaction = signatures section + message
  // Signatures section: compact-u16 count + (count * 64 zero bytes as placeholder)
  const tx: number[] = [];
  tx.push(...encodeCompactU16(numRequiredSigs));
  // Placeholder signature (64 zero bytes) - Phantom will replace this
  for (let i = 0; i < 64; i++) tx.push(0);
  tx.push(...msg);

  return new Uint8Array(tx);
}

// ============================================
// Store hash on-chain using Phantom
// ============================================

export async function storeHashOnChain(
  walletAddress: string,
  record: VaultRecord
): Promise<string> {
  const phantom = (window as any).solana;
  if (!phantom?.isPhantom) throw new Error("Phantom wallet not found");
  if (!phantom.isConnected) throw new Error("Phantom not connected");

  const memo = JSON.stringify({
    app: "sv",
    type: record.type,
    hash: record.hash.slice(0, 16),
    ts: record.timestamp,
    ...(record.event ? { ev: record.event } : {}),
  });

  // Get latest blockhash via RPC
  const blockhashResult = await rpc("getLatestBlockhash", [
    { commitment: "finalized" },
  ]);
  const { blockhash } = blockhashResult.value;

  // Decode addresses
  const feePayerBytes = base58Decode(walletAddress);
  const memoProgramBytes = base58Decode(MEMO_PROGRAM_ID);
  const blockhashBytes = base58Decode(blockhash);
  const memoBytes = new TextEncoder().encode(memo);

  // Build transaction
  const txBytes = buildMemoTransaction(
    feePayerBytes,
    memoProgramBytes,
    memoBytes,
    blockhashBytes
  );

  // Send to Phantom for signing
  const { signature } = await phantom.signAndSendTransaction({
    serialize: () => txBytes,
    serializeMessage: () => txBytes.slice(1 + 64), // skip sig placeholder
  });

  return signature;
}

// ============================================
// Get Wallet Balance
// ============================================

export async function getWalletBalance(walletAddress: string): Promise<number> {
  try {
    const result = await rpc("getBalance", [
      walletAddress,
      { commitment: "confirmed" },
    ]);
    return (result.value ?? 0) / 1_000_000_000;
  } catch {
    return 0;
  }
}

// ============================================
// Get On-chain Vault Records
// ============================================

export async function getVaultRecords(
  walletAddress: string
): Promise<VaultRecord[]> {
  try {
    const sigs = await rpc("getSignaturesForAddress", [
      walletAddress,
      { limit: 20 },
    ]);
    const records: VaultRecord[] = [];

    for (const sig of sigs.slice(0, 10)) {
      try {
        const tx = await rpc("getTransaction", [
          sig.signature,
          { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
        ]);
        const instructions =
          tx?.transaction?.message?.instructions ?? [];
        for (const ix of instructions) {
          if (ix.program === "spl-memo" && typeof ix.parsed === "string") {
            try {
              const p = JSON.parse(ix.parsed);
              if (p?.app === "sv") {
                records.push({
                  type: p.type ?? "vault_hash",
                  userId: "",
                  hash: p.hash ?? "",
                  event: p.ev ?? p.event,
                  timestamp: p.ts ?? 0,
                });
              }
            } catch { /**/ }
          }
        }
      } catch { /**/ }
    }
    return records;
  } catch {
    return [];
  }
}

// ============================================
// Utilities
// ============================================

export function shortenAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export async function requestAirdrop(walletAddress: string): Promise<string> {
  const result = await rpc("requestAirdrop", [
    walletAddress,
    1_000_000_000,
  ]);
  return result;
}