# Security-Claims-Check (Ist vs. Marketing-Text)

**Stand:** 2026-11-30 (SEC.1–4 Scheibe + C1.6 Opt-in **nur 1:1**; Vault-Sidecars + H.23 B2 + Lock/Purge)  
**Kontext:** ImageNFT-/Chat-Passphrase + Session-Epoch + Team-Key + NFT-Schlüsselkarte + optional Double Ratchet.  
**Nutzer-Anleitung:** `docs/ANLEITUNG-PRIVACY-VAULT-SCHLUESSELKARTE.md` · Spec `docs/MESSENGER-DOUBLE-RATCHET-C1-SPEC.md`

| Claim | Morgendrot Ist | Urteil |
|-------|----------------|--------|
| **Double Ratchet / Forward Secrecy** | **Default:** Session Keys+ (ECDH → AES-GCM, `keyEpoch`). **Opt-in (C1.6):** nur **1:1**-Direktchat-⋮ → innere `RATCHET_V3` bei Direct-Enc (beide Seiten Flag). **Gruppen:** kein Toggle (Team-Key). **Kein** Produktiv-Default; FS-pro-Msg **nicht** als Marketing-Claim. | **Teilweise** — Experiment verdrahtet; Default unverändert Session Keys+. |
| **Asynchrone Dead-Drop, Discovery-Tags, rotierende Outboxes** | Feste `MAILBOX_ID` / Package-IDs; DFs unter Mailbox; Enc/Klartext auch als **Event** (kein DF). Event-Empfang ≠ Mailbox-Inbox (H.22 Rest). | **Nur teilweise.** Keine rotierenden Outboxes. |
| **Handshake mit Decoys** | Ohne Decoy-Rauschen | **Stimmt nicht.** |
| **Lokale Schlüsselableitung (HW-Fragment + Passphrase, nur RAM)** | Vault PBKDF2+AES-GCM auf Disk; ECDH im Vault; **AES Session-Keys** (`deriveAesGcmKey` / `deriveSessionAesGcmKey`) **`extractable: false`** (SEC.3). ECDH-Private für Vault-Backup weiterhin exportierbar (bewusst). | **Teilweise.** Kein HW-Fragment; Seed kann verschlüsselt auf Disk liegen; AES nicht raw-exportierbar. |
| **CSP / XSS-Härtung** | **SEC.1 Ist:** `Content-Security-Policy` Enforce (Next + EXE-C, `scripts/csp.cjs`); `object-src 'none'`, `frame-ancestors 'self'`; LAN/`http:` + Vercel Analytics Dev erlaubt | **Teilweise.** Baseline Enforce; **kein** starker XSS-Schild solange `'unsafe-inline'`/`'unsafe-eval'`. Kein report-uri. |
| **Idle Vault-Lock** | **SEC.2 Ist:** Einstellung Idle 5–60 Min (Default **aus**); F5/PWA-Hintergrund separat | **Teilweise.** Opt-in Idle; Soft-Pause ≠ Hard-Lock. |
| **Burn-on-read / object::delete** | Purge/Rebate; ImageNFT `burn` im Experiment; **Opt-in** „Nach Lesen löschen“ unter **Optionen → Chat · Sicherheit** (nur Modus; Vorschlag + Bestätigung, kein Auto). Echter Burn: Zeilen-⋯ / Auswahl | **Teilweise.** Bewusstes Löschen / Opt-in-Hinweis. |
| **Kein klassischer Server für Metadaten** | Direkt-RPC möglich; Boss optional | **Teilweise.** Fullnode sieht Queries; Boss kann Meta sehen. |

## Was wir bewusst umgesetzt haben (besser als Claims, aber enger)

| Feature | Nutzen | Grenze |
|---------|--------|--------|
| ImageNFT MORGIMGE1 + lokale Passphrase-Merker (Object-ID nach Mint) | Teilen ohne Handshake | Passphrasen at rest vault-verschlüsselt (`evidenceImage…enc.v1`); Klartext nur RAM |
| Galerie: Auto-Entschlüsselung + pro Eintrag Unlock | Nutzbar ohne Object-ID-Umweg | Nur wenn Passphrase lokal oder eingegeben |
| Passphrase-Nachricht `MORG_PWMSG_V1` | Chat ohne ECDH; optional **Reuse**; Wire-Paste | Ciphertext öffentlich; Key off-chain; **kein** FS |
| Passphrase-Msg-Keys at rest | `passphraseMsg.enc.v1` AES-GCM + Vault-Passwort; Klartext nur RAM; Legacy-Migration | Nicht in API-Vault-Datei; XSS/Malware mit Vault-PW kann entschlüsseln |
| Gegenseitiger Ausschluss Handshake ↔ Passphrase-Schutz | Weniger Fehlbedienung | — |
| **Vault-/Session-Lock:** Chat- + ImageNFT-Passphrasen + Team-Keys aus RAM; Enc-Sidecars bleiben; Purge/Einsatz-Ende löscht Sidecars | Weniger Klartext-Reste; Keys nach Unlock wieder da | Nest-Datei `.team-keys.enc` optional später; Browser = `teamKeys.enc.v1` |
| **H.23 A4 UX:** ⋮ → Schlüssel erneuern (Epoch-Anzeige) + Hinweis nach Enc-Send | Rotation auffindbar | Kein Auto-Ratchet |
| **Burn-on-read Opt-in** (Optionen → Chat) | Purge nach Lesen vorschlagen; bei aktiv → Composer erzwingt Mailbox (Event nicht purgebar) | Mit Bestätigung; nur Mailbox-Objekte; Explorer behält TX/Events |
| **H.23 B1 Team-Key** | Enc Team-Broadcast + Handoff; UI erzeugen/rotieren; Enc-Send ohne Auto-Fork; Browser-Sidecar `teamKeys.enc.v1` (Nest `.team-keys.enc` optional später) | Legacy-Klartext wird beim Unlock migriert/gelöscht; 2-Geräte-Feldtest bewusst später |
| **H.23 B2 NFT-Schlüsselkarte** | Enc-Store + Galerie + P4a/dual/P4a2/P4b-PoC (`MORG_NFTGATE_V1`, Seal-Broker) | Secrets off-chain; P4b = Policy+Broker PoC (nicht Mysten-Seal) |

## Bewusst **nicht** in dieser Runde (weiterhin Backlog)

| Thema | Roadmap | Hinweis |
|-------|---------|---------|
| Double Ratchet Default / FS-Marketing | § H.23 C1 | C1.1–C1.6 Opt-in **Ist** (nur 1:1); Default + 2-Wallet-Smoke / Feld offen |
| Starkes NFT-Besitz-Gate | P4a/dual/P4a2/P4b-PoC Ist; **einzelner API-Broker ≠ Mysten-Seal** | „Unter Zwang“ nur bei remote/unabhängigem Broker; Klartext kopierbar |
| NFT-Zeitkapsel / Timelock | B2-P5a/b Ist (Move+UI); NFT=Gate, Ciphertext getrennt | Kein Auto-Rücklauf ohne reclaim-TX; NFT allein ≠ Nachrichten |
| MeshSleepyChannel / Offline-Zahlung Mesh | Phase-C Backlog | Nicht Ist; kein Watchtower-Claim |
| NFT Token-Spend (wählbar) | S0–S3 Ist; UI Bearer **oder** Guarded; nur Token | Bearer=nur NFT; Guarded=NFT∧Wallet; **lose Coins ungeschützt**; getrennt von P4b Seal |
| Öffentlicher Vault + NFT-Timelock | B2-P5 Spec | `NFT-SCHLUESSELKARTE-PUBLIC-VAULT-TIMELOCK.md` — **kein** stiller Auto-Transfer |
| Decoys im Handshake | Claims / Architektur | Nicht spezifiziert als nächste Scheibe |
| Rotierende Outboxes / voller Dead-Drop | Claims / M4-Erweiterung | Feste Mailbox-IDs Ist |
| HW-Fragment + Keys nur RAM | Claims | Vault-at-rest Enc; kein Secure Element |
| Auto Burn-on-read | Claims | Nur Opt-in + Confirm |

Double Ratchet, Decoys, rotierende Outboxes, HW-Fragment — großer Architekturaufwand (**§ H.23** Option A + B1/B2 Ist; C1 erst nach 1-Gerät-Smoke und idealerweise 2-Geräte-Feldtest).

## SEC-Scheibe 2026-11-30 (kurz)

| Stufe | Ist |
|-------|-----|
| **SEC.1 CSP** | **Enforce** Baseline (`scripts/csp.cjs`) — Next + EXE-C; Rest: Nonce/ohne unsafe-* = spätere Scheibe |
| **SEC.2 Idle-Lock** | Pref + Session-Hook + Settings-UI — Default aus |
| **SEC.3 AES non-extractable** | Shared `deriveAesGcmKey` / `deriveSessionAesGcmKey` → `extractable: false`; Vitest angepasst |
| **SEC.4 Claims** | dieses Dokument |

## Kurzfassung

Der zitierte Text ist **Zielbild**. Ehrliche Ist-Stärken: getrenntes Messaging-ECDH, Vault, AES-GCM (Session-AES non-extractable), Direkt-RPC, Purge, Passphrase-Kanäle, **manuelle Session-Epoch**, **opt-in Double Ratchet (C1.6, nur 1:1)**, Lock-Wipe lokaler Passphrase-Merker, **CSP Baseline-Enforce**. Größte Lücke zum Text: **kein** Ratchet-Default / kein FS-pro-Msg-Marketing ohne Feld-PASS; CSP noch mit unsafe-inline/eval.
