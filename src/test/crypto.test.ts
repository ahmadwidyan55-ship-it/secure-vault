import { describe, expect, it } from "vitest";
import { createVaultMeta, decryptString, encryptString, generatePassword, isSafeUrl, itemAad, verifyMaster, CHARSETS } from "@/lib/crypto";

describe("crypto", () => {
  it("rejects wrong master password", async () => {
    const { meta } = await createVaultMeta("correct horse battery", "u1");
    expect(await verifyMaster("wrong password!!", "u1", meta)).toBeNull();
    expect(await verifyMaster("correct horse battery", "u1", meta)).not.toBeNull();
  }, 30000);

  it("fails decryption when ciphertext is moved to another item (AAD)", async () => {
    const { key } = await createVaultMeta("correct horse battery", "u1");
    const c = await encryptString(key, "secret", itemAad("u1", "a"));
    await expect(decryptString(key, c.ciphertext, c.iv, itemAad("u1", "b"))).rejects.toThrow();
  }, 30000);

  it("generator honours length bounds and includes every selected set", () => {
    expect(generatePassword(4, ["lower"]).length).toBe(8);
    expect(generatePassword(500, ["lower"]).length).toBe(128);
    const pw = generatePassword(8, ["upper", "lower", "numbers", "symbols"]);
    for (const s of Object.values(CHARSETS)) expect([...pw].some((ch) => s.includes(ch))).toBe(true);
  });

  it("only allows http/https URLs", () => {
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("https://example.com")).toBe(true);
  });
});
