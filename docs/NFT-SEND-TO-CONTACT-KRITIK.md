# „Verschlüsseltes NFT an Chat-Kontakt senden“ — kritische Einordnung

**Stand:** 2026-11-30 · **MVP umgesetzt** (Mint-Tab → „Als Enc-NFT an Kontakt senden“)

## Wunsch

Composer-Flow: Datei → MORGIMGE1 → Mint → Transfer an `recipientAddress` → Object-ID + Passphrase per E2EE-Chat → Empfänger Lab-Viewer „entschlüsselt“.

## Abgleich Ist

| Baustein | Ist |
|----------|-----|
| Zufalls-Passphrase + MORGIMGE1-Mint | Ja (`mintEvidenceImageNft` / Evidence-Dialog) |
| NFT-Transfer an `0x…` | Ja (Galerie → Transfer) |
| Object-ID / Passphrase im Chat | Manuell / `MORG_PWMSG` / Klartext — **kein** One-Click-Bundle |
| E2EE-Direktchat | Handshake **pflicht** für Enc-Chat |
| Lab-Viewer auto-decrypt MORGIMGE1 | **Nein** — Lab kennt `ENC:v1`; Messenger Evidence-UI kennt `MORGIMGE1` |

## Kritische Korrekturen am Wunsch

1. **Nicht** den E2EE-Chat-Key als MORGIMGE1-Passphrase missbrauchen (Key-Reuse, Ratchet/FS kaputt). Immer **eigene Zufalls-Passphrase**, die *über* E2EE (oder separat) transportiert wird.  
2. **Handshake:** Für Schritt „Passphrase + Object-ID per Enc-Chat“ → **ECDH-Handshake vorher Pflicht**. Alternativen ohne Handshake: Klartext-Object-ID (nur bei unverschlüsseltem NFT sinnvoll) oder `MORG_PWMSG` (Passphrase-Kanal ohne ECDH).  
3. **„Lab-Viewer öffnet entschlüsselt“** ist **falsch** bis Lab MORGIMGE1 kann oder der Flow im **Evidence-Dialog** entschlüsselt. Ehrliches MVP: Empfänger öffnet On-Chain/NFT → Passphrase aus Enc-Chat einfügen (oder Sidecar nach Import).  
4. Gas/Cap/Fehler: Mint+Transfer+Chat = 3 Schritte — UI muss Partial-Fails zeigen (Mint OK, Transfer fail, …).  
5. Wallet-Freeze: nur bestehende Mint/Transfer/Send-APIs orchestrieren, keine Wallet-Karten-Umbauten.

## MVP Ist (2026-11-30)

1. **Mint ohne Kontakt** = Normalfall: Enc-Mint → grüner Erfolgsblock direkt unter dem Mint-Button mit **Share-Wire kopieren**. Kontakt optional. Profi-Optionen zugeklappt.  
2. Optional One-Click: Empfänger 0x + **„Als Enc-NFT an Kontakt senden“** (`nft-share-send.ts`) — Handshake-Pflicht.  
3. Wire `MORG_NFTSHARE_V1`; Enc-Chat über `sendEncryptedMailboxHybrid`.  
4. Empfänger-Chat: **Enc-NFT Freigabe**-Karte (PW verborgen; Share-Wire/PW kopieren) oder Suche → Share-Wire einfügen.  
5. Galerie „Eigene“ + NFT-Detail nach Entsperren/Merken: **Share-Wire / Passphrase kopieren**.  
6. Lab-Viewer **ohne** auto-MORGIMGE1 (unverändert).

## Pure-Arg-Limit

Mint `image_data` max. **~16 KB** (`EVIDENCE_IMAGE_MAX_RAW_BYTES=16000`) — Chain „maximum pure argument size is 16384“. Melody v4 &lt;16 KB.

## Empfängerbindung — exakt verstanden?

**Weitgehend ja, mit Präzisierung:**

| Aussage | Korrektur |
|---------|-----------|
| Dritter sieht on-chain nur MORGIMGE1-Ciphertext | **Ja**, wenn Enc-Mint. |
| Inhalt „walletgebunden“, weil nur Empfänger das PW hat | **Passphrase-gebunden**, nicht kryptografisch an die Wallet gekoppelt. Wer die Passphrase hat (Leak, Weitergabe, Share-Wire), kann entschlüsseln — auch ohne NFT-Besitz (wenn er Ciphertext von der Chain lädt). |
| Empfänger kann NFT an Dritte transferieren | **Ja** (Move-Besitz). Ohne Passphrase bleibt Inhalt unlesbar. |
| Optional unverschlüsselt | **Ja** — Mint ohne Enc: jeder mit Object-ID liest Klartext. |
| Weitersenden + PW mitgeben | **Ja** — genau Share-Wire / Passphrase teilen = Zugang teilen. |
| Zweites NFT als Schlüssel | **Möglich**, aber schwerer. Ist schon nah: **Schlüsselkarte**-Slots (Passphrase lokal an Karten-NFT). Zweites on-chain „Key-NFT“ parallel zu MORG_NFTSHARE lohnt selten — Chat-Handshake liefert das PW schon E2EE. |

**Kurz:** Enc-Flow = Ciphertext öffentlich + Geheimnis nur über E2EE an den Kontakt. Besitz ≠ Leserecht; Leserecht = Passphrase (weitergebbar).

## Bewusst weggelassen / später

| Thema | Warum nicht jetzt |
|-------|-------------------|
| One-Click „Wire in offenen Chat einfügen“ ohne Transfer | Composer-Kopplung; Clipboard reicht als Amateur-Pfad |
| Wire on-chain speichern | Geheimnis würde öffentlich — nein |
| Auto-Transfer + Wire in einem Button ohne Kontakt | Kontakt fehlt dann; normaler Mint + Wire-Copy deckt „später“ ab |
| Serie-Mint: Wire für jedes Objekt | UI zeigt letztes NFT; Passphrases oft gleich — bei Bedarf Galerie |

## Nicht

- Passphrase = Session-Key.  
- Lab-Viewer auto-decrypt MORGIMGE1.
