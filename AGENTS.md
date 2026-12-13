<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## SecureVault architecture
- All vault encryption happens in the browser (src/lib/crypto.ts, Web Crypto AES-256-GCM + PBKDF2); the backend only ever stores ciphertext — never send master passwords or keys to the server.
- The vault key lives only in a ref inside VaultProvider (src/lib/vault.tsx), never in storage or serializable state — so locking/logout reliably destroys it.
- Protected pages wrap their content in <AppShell>, which redirects signed-out users to /login and locked vaults to /unlock — one guard path for every page.
- Master-password change uses the rekey_vault database function so re-encryption is all-or-nothing.
