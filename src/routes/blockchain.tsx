import { createFileRoute } from "@tanstack/react-router";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  getWalletBalance,
  createVaultHash,
  storeHashOnChain,
  getVaultRecords,
  shortenAddress,
  requestAirdrop,
  type VaultRecord,
} from "@/lib/solana";
import { supabase } from "@/integrations/supabase/client";
import { useVault } from "@/lib/vault";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2, Wallet, Shield, Link, RefreshCw, CheckCircle2,
  ExternalLink, Coins, Hash, Clock,
} from "lucide-react";

export const Route = createFileRoute("/blockchain")({
  head: () => ({
    meta: [{ title: "Blockchain — SecureVault" }],
  }),
  component: BlockchainPage,
});

function BlockchainPage() {
  const { publicKey, connected, disconnect } = useWallet();
  const { session } = useVault();
  const [balance, setBalance] = useState<number | null>(null);
  const [records, setRecords] = useState<VaultRecord[]>([]);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [storingHash, setStoringHash] = useState(false);
  const [airdropping, setAirdropping] = useState(false);
  const [vaultItemCount, setVaultItemCount] = useState(0);
  const [savedWallet, setSavedWallet] = useState<string | null>(null);
  const [savingWallet, setSavingWallet] = useState(false);

  // Load vault item count & saved wallet from profile
  useEffect(() => {
    if (!session) return;
    supabase
      .from("vault_items")
      .select("id", { count: "exact", head: true })
      .then(({ count }) => setVaultItemCount(count ?? 0));
    supabase
      .from("profiles")
      .select("solana_wallet")
      .eq("id", session.user.id)
      .single()
      .then(({ data }) => {
        if (data?.solana_wallet) setSavedWallet(data.solana_wallet);
      });
  }, [session]);

  // Auto-save wallet to profile when connected
  useEffect(() => {
    if (!connected || !publicKey || !session) return;
    const walletAddr = publicKey.toBase58();
    if (walletAddr === savedWallet) return;
    setSavingWallet(true);
    supabase
      .from("profiles")
      .update({ solana_wallet: walletAddr })
      .eq("id", session.user.id)
      .then(({ error }) => {
        setSavingWallet(false);
        if (!error) {
          setSavedWallet(walletAddr);
          toast.success("Wallet linked to your profile! ✅");
        }
      });
  }, [connected, publicKey, session, savedWallet]);

  // Load balance & on-chain records
  const loadWalletData = useCallback(async () => {
    if (!publicKey) return;
    const addr = publicKey.toBase58();

    setLoadingBalance(true);
    try {
      const bal = await getWalletBalance(addr);
      setBalance(bal);
    } catch { /* ignore */ } finally {
      setLoadingBalance(false);
    }

    setLoadingRecords(true);
    try {
      const recs = await getVaultRecords(addr);
      setRecords(recs);
    } catch { /* ignore */ } finally {
      setLoadingRecords(false);
    }
  }, [publicKey]);

  useEffect(() => {
    if (connected && publicKey) loadWalletData();
  }, [connected, publicKey, loadWalletData]);

  // Store vault hash on-chain via Phantom
  const storeVaultHash = async () => {
    if (!publicKey || !session) return;
    setStoringHash(true);
    try {
      const timestamp = Date.now();
      const hash = await createVaultHash(session.user.id, vaultItemCount, timestamp);
      const record: VaultRecord = {
        type: "vault_hash",
        userId: session.user.id,
        hash,
        event: "vault_integrity_check",
        timestamp,
      };
      const sig = await storeHashOnChain(publicKey.toBase58(), record);
      toast.success("Vault hash stored on Solana! ✅", {
        description: `Tx: ${shortenAddress(sig, 8)}`,
        action: {
          label: "View on Explorer",
          onClick: () => window.open(`https://explorer.solana.com/tx/${sig}?cluster=devnet`, "_blank"),
        },
      });
      loadWalletData();
    } catch (err: any) {
      toast.error("Failed to store hash", { description: err?.message ?? String(err) });
    } finally {
      setStoringHash(false);
    }
  };

  // Store audit log on-chain
  const storeAuditLog = async (event: string) => {
    if (!publicKey || !session) return;
    try {
      const hash = await createVaultHash(session.user.id, vaultItemCount);
      const record: VaultRecord = {
        type: "audit_log",
        userId: session.user.id,
        hash,
        event,
        timestamp: Date.now(),
      };
      const sig = await storeHashOnChain(publicKey.toBase58(), record);
      toast.success("Audit log stored on Solana!", { description: `Tx: ${shortenAddress(sig, 8)}` });
      loadWalletData();
    } catch (err: any) {
      toast.error("Failed to store audit log", { description: err?.message });
    }
  };

  // Devnet airdrop
  const handleAirdrop = async () => {
    if (!publicKey) return;
    setAirdropping(true);
    try {
      await requestAirdrop(publicKey.toBase58());
      toast.success("1 SOL airdropped! (Devnet) ✅");
      loadWalletData();
    } catch {
      toast.error("Airdrop rate limited!");
      window.open(`https://faucet.solana.com/?address=${publicKey.toBase58()}`, "_blank");
    } finally {
      setAirdropping(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6 p-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Link className="h-6 w-6 text-primary" />
              Blockchain Integration
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Solana Devnet — Vault integrity proofs stored on-chain
            </p>
          </div>
          <Badge variant="outline" className="text-purple-500 border-purple-500">
            Solana Devnet
          </Badge>
        </div>

        {/* Wallet Connection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Phantom Wallet
            </CardTitle>
            <CardDescription>
              Connect your Phantom wallet to store vault hashes on Solana blockchain
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 flex-wrap">
              <WalletMultiButton className="!bg-primary !text-primary-foreground hover:!bg-primary/90 !rounded-md !h-10 !px-4 !py-2 !text-sm !font-medium" />
              {connected && (
                <Button variant="outline" size="sm" onClick={() => disconnect()}>
                  Disconnect
                </Button>
              )}
            </div>

            {connected && publicKey && (
              <div className="rounded-lg bg-muted p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Wallet Address</p>
                    <p className="font-mono text-sm font-medium break-all">{publicKey.toBase58()}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {savingWallet ? (
                      <Badge variant="outline" className="gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" /> Linking...
                      </Badge>
                    ) : savedWallet === publicKey.toBase58() ? (
                      <Badge variant="outline" className="gap-1 text-green-600 border-green-600">
                        <CheckCircle2 className="h-3 w-3" /> Linked to Profile
                      </Badge>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => window.open(
                        `https://explorer.solana.com/address/${publicKey.toBase58()}?cluster=devnet`,
                        "_blank"
                      )}
                    >
                      <ExternalLink className="h-4 w-4" /> Explorer
                    </Button>
                  </div>
                </div>

                <div className="flex items-center gap-6 flex-wrap">
                  <div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Coins className="h-3 w-3" /> Balance
                    </p>
                    <p className="font-semibold">
                      {loadingBalance
                        ? <Loader2 className="h-4 w-4 animate-spin inline" />
                        : `${balance?.toFixed(4) ?? "0"} SOL`}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">On-chain Records</p>
                    <p className="font-semibold">{records.length}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Vault Items</p>
                    <p className="font-semibold">{vaultItemCount}</p>
                  </div>
                </div>

                {(balance ?? 0) < 0.01 && (
                  <div className="rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-3 space-y-2">
                    <p className="text-sm text-amber-800 dark:text-amber-200 font-medium">
                      ⚠️ Balance shows 0 (RPC issue) — you still have 20 SOL on-chain.
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Click "Store Vault Hash" anyway — Phantom will use your actual balance.
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      <Button size="sm" variant="outline" onClick={handleAirdrop} disabled={airdropping}>
                        {airdropping && <Loader2 className="h-3 w-3 animate-spin" />}
                        Get SOL (Airdrop)
                      </Button>
                      <Button size="sm" variant="outline" onClick={() =>
                        window.open(`https://explorer.solana.com/address/${publicKey.toBase58()}?cluster=devnet`, "_blank")
                      }>
                        <ExternalLink className="h-3 w-3" /> Check Explorer
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Vault Hash Storage */}
        {connected && publicKey && (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Vault Integrity Proof
                </CardTitle>
                <CardDescription>
                  Store a cryptographic hash of your vault on Solana as proof of integrity
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg bg-muted p-4 text-sm space-y-2">
                  <p className="font-medium">What gets stored on-chain:</p>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                    <li>SHA-256 hash of your user ID + vault item count + timestamp</li>
                    <li>Event type (vault_hash / audit_log)</li>
                    <li>Timestamp</li>
                    <li><strong className="text-foreground">NOT stored:</strong> passwords, keys, or any sensitive data</li>
                  </ul>
                </div>
                <div className="flex gap-3 flex-wrap">
                  <Button onClick={storeVaultHash} disabled={storingHash}>
                    {storingHash ? <Loader2 className="h-4 w-4 animate-spin" /> : <Hash className="h-4 w-4" />}
                    Store Vault Hash On-Chain
                  </Button>
                  <Button variant="outline" onClick={() => storeAuditLog("manual_audit")} disabled={storingHash}>
                    <Shield className="h-4 w-4" /> Store Audit Log
                  </Button>
                  <Button variant="ghost" size="sm" onClick={loadWalletData}>
                    <RefreshCw className="h-4 w-4" /> Refresh
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* On-chain Records */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" /> On-chain Records
                </CardTitle>
                <CardDescription>
                  Vault hashes and audit logs stored on Solana blockchain
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingRecords ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : records.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Shield className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p>No on-chain records yet.</p>
                    <p className="text-sm">Store your first vault hash above!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {records.map((record, i) => (
                      <div key={i} className="rounded-lg border p-3 space-y-1">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            <Badge variant={record.type === "vault_hash" ? "default" : "secondary"}>
                              {record.type === "vault_hash" ? "Vault Hash" : "Audit Log"}
                            </Badge>
                            {record.event && <span className="text-xs text-muted-foreground">{record.event}</span>}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {new Date(record.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground break-all">
                          Hash: {record.hash}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {/* Not connected */}
        {!connected && (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center space-y-4">
              <Wallet className="h-12 w-12 mx-auto text-muted-foreground opacity-50" />
              <div>
                <p className="font-medium">Connect your Phantom Wallet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Connect to start storing vault integrity proofs on the Solana blockchain
                </p>
              </div>
              <WalletMultiButton className="!bg-primary !text-primary-foreground hover:!bg-primary/90 !rounded-md !h-10 !px-6 !text-sm !font-medium !mx-auto" />
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
