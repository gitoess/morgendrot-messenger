# Red-Team Self-Check — 2026-11-30

**Scope:** Automatisierte Security-/Stabilitäts-Lücken + Live-CLI.  
**Nicht:** externes Pen-Test, Move-Fuzzing, Side-Channel, physisches Gerät, Social Engineering.

## 0. Kritische Lücken-Analyse (vorher)

| Bereich | Bisheriger Ist | Lücke |
|---------|----------------|-------|
| Chat-XSS | Indirekt (React-Text), kaum Angriffs-Payloads | Keine harten XSS-Assertions / Sandbox-Check |
| Vault-Lock | `privacy-lock-wipe` + Mnemonic-Enc-Tests | Kein gebündelter „nach Lock kein Klartext-Seed“-Red-Team |
| AES extractable | Session-Key-Test (SEC.3) | Nicht als Red-Team-Gate dokumentiert |
| Crypto-Tamper | AAD-Manipulation Session | Kaum Bit-Flip / IV-Swap / PWMSG / MORGIMGE1 |
| RPC 429/Offline | Teilweise Formatter-Tests | **429 fehlte** in Vitest |
| CSP | Enforce live (User DevTools) | Kein SSOT-Test auf Header-String |

**Urteil vorher:** Viele Happy-/Funktionspfade; wenige echte Angriffs-/Grenzfall-Assertions.

## 1. Neu ergänzte Tests (isoliert)

| Datei | Deckt |
|-------|--------|
| `frontend/lib/red-team-xss-render.test.tsx` | XSS-Payloads in `ChatMessageBody` / `CollapsiblePlainText` → kein `<script>`/`onerror`-DOM; NFT-iframe `sandbox` **ohne** `allow-same-origin` |
| `frontend/lib/red-team-vault-lock-hygiene.test.ts` | Lock: RAM-Signer + Vault-PW weg; Storage ohne Klartext-Hex-Secret; AES `extractable === false` |
| `frontend/lib/red-team-crypto-tamper.test.ts` | Bit-Flip AES-GCM / Evidence; falsche Session-IV; PWMSG-Wire-Tamper → Throw, kein Klartext-Fallback |
| `frontend/lib/red-team-rpc-resilience.test.ts` | 429 / Timeout / Failed to fetch → lesbare Strings; Formatter crasht nicht |
| `frontend/lib/red-team-csp-enforce.test.ts` | `scripts/csp.cjs` enthält Enforce-Baseline (`object-src 'none'`, `frame-ancestors`, LAN/`http:`, Analytics) |

## 2. Live-/CLI-Ergebnis

| Check | Ergebnis |
|-------|----------|
| `npm run check:secrets` | **OK** — 0 Forbidden-Hits |
| `npx tsc --noEmit` (frontend) | **OK** |
| Red-Team Vitest (5 Dateien) | **19/19 PASS** |
| `npx vitest run` (frontend gesamt) | **459 Dateien / 1913 Tests PASS** |
| Live `Content-Security-Policy` auf `:3341` | **Enforce-Header gesetzt** (Baseline aus `scripts/csp.cjs`) |
| Live Console | User 2026-11-30: 0 Errors / 0 Warnings / 0 CSP-Violations (Chat/Tresor/Mint/Lab) |
| `npm audit --audit-level=high` | **Teil-grün nach `npm audit fix` (ohne `--force`)** — vorher ~45 Findings → **7** Rest (3 high / 1 critical); Rest braucht Next/zod-Major → siehe Restrisiken |

## 3. Was ist bewiesen (ehrlich)

- Chat-Klartext-XSS: React-Escaping hält die genannten Payloads als Text (kein aktives HTML).
- Lab/NFT-Preview-iframe: `allow-scripts` **ohne** `allow-same-origin` (kein `window.parent`/`localStorage` der Parent-Origin über Same-Origin).
- Vault-Lock-Pfad: Session-Signer-RAM + Tab-Session + Vault-PW-Session weg; kein Klartext-Hex-Secret in Storage-Dump.
- Abgeleitete AES-Session-Keys: `extractable === false`.
- Tamper: AES-GCM / Session-IV / MORGIMGE1 / PWMSG → Reject.
- RPC-Fehlerpfade: 429/Timeout/Offline → nutzerlesbare Meldung, kein Formatter-Crash.
- CSP Enforce Header live am Desk.

## 4. Restrisiken ohne externes Audit (Top 3)

1. **CSP Baseline ≠ Military XSS-Schild** — weiterhin `'unsafe-inline'` / `'unsafe-eval'`; Nonce/Hash-CSP = eigene Scheibe.  
2. **`npm audit` Rest High/Critical** (Next-pinned 16.1.x → postcss/sharp; zod^3 → Major nötig) — risikoarmer `npm audit fix` ohne `--force` bereits angewendet; **kein** „supply-chain clean“-Claim; Next/zod-Upgrade = eigene Scheibe.  
3. **Lock-Hygiene Grenzen** — Enc-Sidecars at rest bleiben bewusst (Unlock braucht Vault-PW); Soft-Pause ≠ Hard-Lock; kein Beweis gegen Memory-Scraping / DevTools-Heap; kein externes Pen-Test / keine Move-Contract-Fuzzing / keine Timing-Side-Channels.

## 5. Nähe zu Industrie-/„Military“-Standards

| Anspruch | Nähe |
|----------|------|
| OWASP ASVS L1 (ausgewählte Controls: Escape, Crypto-Fail-closed, Lock-Wipe, Fehlerbehandlung) | **Teilweise angenähert** durch diese Red-Team-Scheibe |
| ASVS L2+/Common Criteria / volle NIST-800-53 Batterie | **Nicht** erreicht — bräuchte externes Audit, Threat-Model, Supply-Chain-Pinning, härtere CSP, Hardware-backed Keys |

**Fazit:** Sinnvoller interner Red-Team-Schritt für PC-Phase; **kein** Zertifizierungs- oder „mil-spec“-Claim.
