# Ideen-Backlog (nicht umgesetzt)

Kurznotizen für spätere Phasen — **kein** Implementierungsversprechen.

---

## Hygiene / ScanRepo (2026-11-30)

- **Seed-UI an mehreren Stellen:** Legitim (Messenger-Tresor), kein Drainer. Session-Apply zentral über `applySessionMnemonicFromUi` (`direct-iota-vault-unlock-sync`). Shadow-Sweep = API-Sweep mit eigenem Mnemonic-Feld, kein Session-Apply. Später optional eine gemeinsame Tresor-Eingabe-Komponente — kein Big-Bang.
- **Dead-Code:** Klare Zero-Ref-Stubs entfernt (2026-11-30). Weitere Orphans (lib-Shims → features/, unverdrahtete Panels) nur nach gezieltem Audit löschen.

---

## Stealth-Mailbox (`slot_tag`) — Metadaten-Tarnung

**Entscheidung 2026-11-28 (kritisch):** Zwei verschiedene Dinge:

1. **Ist M4e Aktenschrank** — 4 Ziel-Postfächer pro Kontakt (Privat/Einsatz/Team/**Zwischenlager=`buffer`**). Ordnung & Purge-Trennung. Owner im Explorer **sichtbar**.  
2. **Vision Stealth** — Nachricht in der **Haupt-Mailbox**, Index = `slot_tag = Blake2b(SharedSecret || "slot" || epoch)`; Empfänger Lookahead + `purge_stealth_message` mit `delete_secret`/`delete_commit`. Empfänger-Adresse soll im Explorer **nicht** erkennbar sein.

**Wann Stealth?** Hoher Metadaten-Druck — nicht Alltag. **Mailbox:** Shared/Haupt (`MAILBOX_ID`), nicht Privat (Owner leak). **Aktivierung später:** Opt-in „Diskret senden“ (+ manueller Override). **Preset:** ein Button reicht, erst wenn Move+Client stehen.

**Priorität (User 2026-11-28):** Stealth **wichtiger** als M4e-Schubladen-Feinschliff (Schubladen → ganz hinten).  
**Gate EXE:** Portable A/B **Live PASS 2026-11-28** (Next-UI) — erfüllt.  
**Spec (2026-11-28):** **`docs/STEALTH-SLOT-TAG-SPEC.md`** — **grün** (+ Multi-Msg Queue, Gas-Zahler-Ehrlichkeit).  
**Mini-Lib Ist:** `frontend/frontend/lib/stealth-slot-tag.ts` (Vitest).  
**Move Ist:** Source + Upgrade on-chain; TXB `mailbox-stealth-txb` mit `callPackageId` (published-at `0xa3e70f…`).  
**Composer Ist:** Opt-in **„Tarnmodus“** (Default aus) → Direct `store_stealth_entry` + Lookahead; Sort via Event-ts. Nutzt bestehendes Hauptpostfach.  
**Smoke:** `docs/STEALTH-1GERAET-SMOKE.md`.  
**Noch nicht:** Purge-UI nach Lesen; Move-`created_at_ms` Wall-Clock-Fix (Client umgeht).  
Abgrenzung: **`docs/KONTAKT-MAILBOX-VIER-SLOTS-ZIELBILD.md`**.  
**Nicht verwechseln:** Zwischenlager (`buffer`) · R1-Kurier · Stealth.

---

## Tresor gesperrt → Messenger-Overlay (Fail-closed)

**Entscheidung 2026-11-20:** Statt vieler Einzel-Gates: bei `locked` Messenger-Hauptfläche ausgrauen/`pointer-events: none`, **nur** Unlock-Dialog bedienbar. Optional Statusleiste sichtbar; SOS nur mit expliziter Whitelist.

**Ist 2026-11-24 / Badge 2026-11-26 / Fail-closed 2026-11-28:** Zwei sichtbare Zustände:
- **bereit** = UI nutzbar.
- **gesperrt** = Scrim + Passwort (Hard-Lock, Soft-Pause, **oder** Browser-PW fehlt nach F5 — früher Bug: Badge „gesperrt“ ohne Overlay).
- **Abmelden** = Wipe + Unlock-Dialog.

Auge im Unlock: `mousedown preventDefault` gegen Dialog-Flackern.

---

## Posteingang-Virtualisierung (DOM-Last)

**Ist 2026-11-22:** Reset-Fenster Web 80 (war 500) + kein Auto-Append; PWMSG-Formular lazy („Passphrase eingeben“).  
**Später:** Listen-Virtualizer / Windowing wenn „Weitere laden“ + Zeilen-Actions noch zu schwer — **kein** Big-Bang parallel zu Messenger-Kern.

---

## Context-Help / „Zauberstab“-Inspector

**Idee:** Toggle → Klicks abfangen → Popover aus `data-help` + Handbuch-Strings.  
**Status:** Backlog (2026-11-20) — **nicht** bauen.  
**Kritisch:** Pflegeaufwand (jedes UI-Element), kollidiert mit echten Klicks/Drag, Mobil schlecht; Handbuch-Links + kurze `title`/`aria-description` reichen oft. Nur wenn Handbuch-SSOT stabil und Toggle **Default aus**.

---

## Visitenkarte + Profilbild (Platzierung & Sicherheit)

**Entscheidung 2026-11-26 (UX-Ort):** **Ein** Hub unter Dialog **„Ich“** (`ChatViewSelfProfileDialog`) — nicht ein zweiter Button in der Sidebar und nicht unter Wallet-Empfangen (Freeze).

| Aktion in „Ich“ | Inhalt |
|-----------------|--------|
| **Visitenkarte teilen** (Button) | Checkboxen: Anzeigename, Wallet-ID, optional TG / Funk-Node (Klartext) / Mailbox / ECDH — → **Kontakt-QR** (`k:'mc'`) / Text / **Als Nachricht**. Keine dritte QR-Welt. **Kein** klassisches Telefon/E-Mail. |
| **Mein Profilbild** | **Stufe A Ist**; **Stufe B Ist** (opt-in Thumb+Hash im Klartext, nie im QR). |

**Ist heute:** „Ich“ = Kontakt-ID + Peering-QR + technische IDs. Empfangen-QR = nur Coins.

**Profilbild — Stufen:**

| Stufe | Was | Stand |
|-------|-----|--------|
| **A lokal** | Eigenes/Kontakt-Bild nur lokal | **Ist** |
| **B teilen** | Opt-in Thumb + SHA-256-Hash im Visitenkarte-**Klartext**; QR ohne Bild | **Ist 2026-11-27** |

**Sicherheit / Logik:**

- **Kein Vollbild im QR** — Thumb + Hash nur Klartext/Nachricht.
- **Keine Remote-URLs** — nur eingebettetes `data:image/…`; Hash-Check beim Übernehmen.
- Empfänger: **lokales Override** schlägt fremdes Profilbild.
- Wallet-Empfangen unverändert.

**Status 2026-11-27:** Share-MVP · Übernehmen-CTA · Profilbild A+B Ist. Visitenkarte-Blase zeigt Thumb-Vorschau wenn dabei.

### Visitenkarte empfangen → Kontakt übernehmen

**Ist:** Inbox **Als Kontakt übernehmen** → Kontakt + optional ECDH + optional Profilbild B (wenn kein lokales Override). Confirm bei Merge / bei neuem Kontakt mit Bild.

**Nicht-Ziel:** stille Auto-Anlage; Bild in QR; Wallet-Empfangen-QR (Freeze).

---

## Storage-Rebate-Übersicht („offene Rebates“)

**Entscheidung 2026-11-26:** **Nicht bauen** als eigene Wallet-Karte „Rebate bereit“ (Analog zu NFT-Zurückholen).

**Warum:** Auf IOTA/Sui ist Storage-Rebate **kein** separates abholbares Guthaben. Beim Burn/Purge/Vault-Replace fließt der Rebate **in derselben TX** in die Gas-Abrechnung; der Saldo ändert sich still. Es gibt keine Queue „offen und wartet“.

**Ist 2026-11-26:** Burn-Status „Burn ok · Rebate …“ wenn `gasSummary.storageRebate` kommt (kein Claim-Queue).  
**Nicht:** Explorer-Scraping aller löschbaren Objekte nur für Theater.

---

## NFT-Bezug im Posteingang (optional)

**Idee:** Kompakt anzeigen, **welches NFT** eine Nachricht lesbar macht; optional Chip an Zeilen-Aktionen.  
**Ist 2026-11-26:** Lange NFT-Gate-/Passphrase-Prosa entfernt; bei NFT-Gate kurze ID-Zeile — **reicht als MVP**; Extra-Chip an ⋯-Menü nur wenn Live-Schmerz.  
**Nicht:** Essay-Banner; kein Pflicht-NFT an jeder Klartextzeile.

---

## Gruppe verwalten je Sendepfad (H.16 Skizze)

**Wunsch:** drei Einstiege — **IOTA** (Mitglieder/`0x`/Mailbox), **Funk** (Kanalindex/Name/PSK-Ref), **Telegram** (Alarmgruppen-ID) — ein Datenmodell, drei Fenster.  
**Ist 2026-11-26:** Tabs IOTA/Funk/Telegram im Sheet (`H16` S2); gleiche Stores; TG-Tab = Hinweis.  
**Spec:** `docs/H16-GRUPPE-JE-SENDEPFAD-SPEC.md`. Chat-Handbuch FAQ 5–6.

---

## Telegram: kein Bot-Gruppenchat

**Entscheidung 2026-11-22:** **Keinen** Morgendrot-Gruppenchat über den Telegram-Bot bauen (kein Thread/Composer in die Bot-API-Gruppe spiegeln).

**Warum:** Alarmgruppe = **Hinweis/Broadcast** (B4b). Echter Gruppenchat = Morgendrot (Mesh-PSK / Team / IOTA). Bot-Gruppenchat = TOS-/Moderations-/Klartext-Risiko, Doppel-UX, kein Chain-Archiv.

**Bleibt:** Einsatz-Alarmgruppe, 1:1-Notify, Klingel — wie Zielbild. Telegram-App selbst für TG-Gruppenchat ok; nicht unser Produktpfad.

---

## Release: SHA-256 Ist / GPG optional / On-Chain-Manifest optional

**Ist:** Hobby-Release schreibt `SHA256SUMS.txt` (`scripts/package-hobby-release-artifacts.mjs`, Workflow `.github/workflows/release-hobby-artifacts.yml`).  
**Nicht Ist:** GPG-/cosign-Signatur der Artefakte.  
**Später optional:** GPG nur mit Key-Verwaltung + Verifikationszeile in Release-Notes — sonst weglassen.

**Idee (später, nicht Messenger-Kern):** `ReleaseManifest` als frozen Move-Objekt (`publish_release(version, sha256, url)` + `freeze_object`) + Anzeige unter Einstellungen → Über. **Kein** Ersatz für `SHA256SUMS`; Publisher-Key/Gas/Prozess klären — sonst Theater. Entscheidung Roadmap-Durchgang 2026-11-22.

---

## Keine Multi-Adresse im Messenger-Account

**Entscheidung 2026-11-22:** Kein IOTA-Wallet-style „mehrere Adressen / ein Login“ in der Chat-UX (Thread-/Saldo-Chaos). Privat/Geschäft → später **§ H.37 Multi-Profil** (eigene Seeds, nie parallel).

---

## Kanal-Wizards (Telegram / Funk) — getrennt, Hub optional

**Entscheidung 2026-11-22:** Eigene kurze Wizards pro Kanal; **kein** Mega-Wizard „alles hintereinander“. Optional später Einstiegs-Hub, der Einzelwizards anstößt (analog § H.36).

---

## Walletsuche / Gesamtübersicht (Coins + NFT + Text)

**Idee:** Eine Suche/Übersicht über Wallet: Coins, NFTs, Klartext-/Enc-Nachrichten (nicht nur lokale IOTA-Aktivität).  
**Einordnung:** nah an Roadmap **Phase C** (Explorer-Link + gefilterter Aktivitäts-Spiegel) + Utility „Nachricht vom Tangle entschlüsseln“ — **nicht** jetzt; Wallet/Aktivität-Freeze beachten.  
**Siehe:** `docs/ROADMAP-FAHRPLAN.md` Phase C / H.23 C1 (Double Ratchet = separates Backlog, Spec/Codec Ist, kein Default).

---

## Double Ratchet: Gerätewechsel / „walletgebundenes“ Backup (C1 Backlog)

**User 2026-11-28:** Alte DR-Nachrichten sollen auf dem **Ursprungsgerät** immer lesbar bleiben (Ist: Sender-Echo + Ratchet-Sidecar lokal). Auf **neuem PC/Handy** nach Tresor-Login allein **nicht** lesbar — State ist gerätegebunden.

**Idee (nicht jetzt):** Opt-in **verschlüsseltes Backup** des Ratchet-States (+ optional Sender-Echo) — geschützt mit Tresor-Passwort / Wallet-Key (nicht „nur Adresse“). Wiederherstellen auf Gerät B nach Unlock. Alternativ Sneakernet-Export.

**Warum nicht „Wallet-Adresse = lesbar überall“:** ohne State kryptografisch unmöglich; Adresse allein entschlüsselt nichts.

**Nicht:** stiller Cloud-Sync; kein Composer-Default; kein Big-Bang vor PC-Stabilität.  
**Siehe:** `docs/MESSENGER-DOUBLE-RATCHET-C1-SPEC.md` · Ist-Echo `outgoing-send-echo` / Ratchet-Vault-Sidecar.

---

## Seal / Key-Broker (P4b) — Composer später

**Idee:** DEK nicht im Wire; Boss-API gibt Schlüssel nur nach Chain-Beweis „Wallet besitzt NFT“. Umbenennung z. B. **Boss-Schlüsseldienst**.  
**Warum zurückgestellt:** braucht Boss/Remote-Broker; Solo-Messenger unnötig. Code-Pfade/Prefs bleiben, Composer-UI aus (2026-11-20).  
**Siehe:** `docs/ANLEITUNG-PRIVACY-VAULT-SCHLUESSELKARTE.md` §8 P4b.

---

## Chat: klickbare Links (Linkify) — Zukunftsidee

**Idee:** `https://`-URLs in Posteingangszeilen als Links öffnen (`rel="noopener"`, ggf. Bestätigung).  
**Status:** nur merken — **kein** nächster Schritt (Komfort-Triage 2026-11-27: Phishing-UX).  
**Nicht:** WhatsApp-Verknüpfung, Paywall/Mikrozahlung pro Nachricht — **gestrichen** (2026-11-17).

---

## Telegram: verschlüsselter Overlay-Transport (IOTA-Handshake + Payload über Telegram)

**Idee:** Session-Key wie heute über IOTA-Mailbox (`/handshake`, `/connect`); verschlüsselte Blobs (`MORG_TG_V1|…`) nur als Zustell-Hülle über Telegram Bot/Relay.

**Warum nur Backlog:** Telegram ist bei Morgendrot **Hinweis-Kanal** (Klartext, kein Chain-Archiv). Overlay erhöht Krypto-, Replay- und TOS-Risiko; Primärweg bleibt Mesh/IOTA.

**Vorbedingung:** Feldtest zeigt, dass Klartext-Notify nicht reicht.

**Siehe auch:** `docs/TELEGRAM-INTEGRATION-ZIELBILD.md`, Bewertung im Chat 2026-06.

---

## Pinnwand: Push, Wichtigkeit, Lese-Statistik

- Push bei neuer Lagebild-Meldung
- Stufen Normal / Wichtig / Dringend
- Boss: wer hat gelesen (lokal zuerst, on-chain später)

**Siehe:** `docs/PINNWAND-ANZEIGE-ZIELBILD.md`

---

## Team-Member-Update & Einstiegs-Wizard (Einsatz)

**Spec:** `docs/TEAM-MEMBER-UPDATE-WIZARD-SPEC.md` · Roadmap **§ H.36**

Geführter Erststart + spontaner Helfer-Beitritt mit boss-signiertem Update und Empfänger-Bestätigung. Transport: IOTA speichert, LAN liefert schnell (wenn Boss erreichbar). **Nicht** Ad-hoc/BLE.

**Siehe auch:** `docs/HANDOFF-UND-MODUS-ZIELBILD.md` (Wanderer außerhalb), `docs/ROADMAP-FAHRPLAN.md` § H.16 (Boss-LAN Ist)

---

## Codec2 / Funk-Audio + IOTA-Sparmodus (kritisch 2026-11-27)

**Status:** Vision / Backlog — **nicht** Alpha-PC, **nicht** parallel zu H.25a-Encode-Freeze. Roadmap: Später (**H.18** ∩ **H.25**/Funk, nach Outdoor-Desk-Stabilität).

### Zielbild (verbessert)

| Sendepfad | Standard | Optional | Budget (Nutzlast) | Ehrliche Grenze |
|-----------|----------|----------|-------------------|-----------------|
| **Funk** (`MORG_SEG_V1`) | Codec2 **1200 bit/s** | Codec2 **700** bei schlechtem Link | ≤ **~3,0 KB** Roh → ~**15–20 s** Sprache | Passt unter Bild-Cap **3,6 KB**; **Airtime ≠ Inhalt**: bei Gap ~580 ms und ~93 B/Seg ≈ **viele Segmente** → Wanduhr oft **~20–40 s+** inkl. NAK — Mesh blockiert währenddessen |
| **Online/IOTA** | Opus **~12 kbit/s** (Ist-Richtung) | Codec2 1200 „Spar-/Lang“ | Opus ~10–40 s (größer); Codec2 länger möglich | Opus bleibt Default-Klang; Codec2 nur Opt-in (Deposit/Gas) |

### Behalten (sinnvoll)

1. **Auto-Trim Stille** Anfang/Ende — billige Byte-Ersparnis, Melodie bleibt.
2. **Einheitlicher Encode:** bevorzugt **Browser-WASM** (`codec2.wasm`) für Standalone/PWA; Server-ffmpeg **nur wenn Build wirklich `libcodec2` hat** (viele Distros: **nicht** „oft nativ“ — vor Bau prüfen, sonst WASM-only).
3. **Abspielen:** Empfänger **muss** Codec2→PCM/WAV (WASM) → Blob; kein natives `<audio>` auf `.c2`.

### Streichen / nicht behaupten

- „15 s Audio = 15 s Sendezeit“ — falsch unter S-ARQ/Gap.
- Cap/Gap am **Bild-Anker** ändern für Audio — **verboten** ohne Live-OK (`lora-h25a-stable-anchor`).
- Audio als Mesh-v2-E2E-Burst — Produkt-Funk bleibt Klartext/Kanal-PSK; Codec2 = Klartext-Nutzlast wie Bild.
- Online-Codec2 als Default — Opus bleibt Standard.

### Bau-Reihenfolge (wenn gebucht)

1. Spec-Scheibe Wire-Tag (z. B. SEG-Phase/`MORG_AUD_V1`) + Budget-Tests — **ohne** Bild-Encode anzufassen.  
2. Encode/Decode WASM + Trim + Inbox-Play.  
3. Funk Live MediumFast Desk; dann Outdoor.  
4. Optional Online-Sparmodus.  
5. 700-bit-Modus erst nach stabilem 1200.

**Vorbedingung:** H.25a Desk weiter STABIL; Outdoor-Feld oder explizites User-OK für Funk-Audio-Scheibe. Parallel bleibt STT/Kurztext die robuste Feld-Alternative (Fahrplan H.18 Phase 1).

---

## Universal / Gated NFT Viewer — Ist vs. Vision

**Entscheidung 2026-11-30 (kritisch):** Lab sinnvoll, **nicht** Messenger-Big-Bang. Crypto bleibt ``MORGIMGE1`` (nicht paralleles ``ENC:v1``). Wallet-Prompt ≠ Besitzbeweis.

### Ist (dünne Scheibe)

- Lab: ``frontend/public/lab/viewer-gated.html``
- Button **„Im Lab-Viewer öffnen“** im On-Chain/NFT-Dialog
- Mint: Raster + Lab-Payloads (SVG/HTML/TXT/MD/JSON/ABC), Cap ~100 KB
- Anhängen IOTA: Bilder + Textwire (``.html/.svg/.md/.json/.abc`` als Text); **kein** PDF/EXE/Wasm
- Kritik: ``docs/UNIVERSAL-NFT-VIEWER-KRITIK.md``

---

# Zukunftsvisionen (Parkplatz)

Nur merken — **keine** Roadmap-Verpflichtung.

1. **Mint „ins Lab“** — Mint-UI im Lab-HTML (Doppelwelt Wallet/Vault).
2. **„Ohne Zeichenlimit“ / große HTML-Apps** — Pointer URL+Hash / IPFS / DF-Chunks, neues Move; nicht ImageNFT-Cap umbiegen.
3. **UniversalNftViewer React-Kern** (Wasm, glTF, ROM, VC-Verify).
4. **EXE/Wasm/PDF minten oder anhängen** als Default — Missbrauch; PDF ggf. eigener Wire später.
5. **ENC:v1 parallel zu MORGIMGE1** im Produkt — vermeiden.
6. **Echte Wallet-Signatur** als Gate (nicht Adress-Claim).

### Melody-Modem (Data-over-Audio HTML-NFT)

**Kritik:** ``docs/LAB-MELODY-MODEM-KRITIK.md``. Lab-Mint OK; Chat-WAV **nicht** Ist (nur Opus ~10 KB). Mic: Lab-Viewer ``allow="microphone"``. Kein Kern-Transport.

### Enc-NFT an Chat-Kontakt (One-Click)

Siehe ``docs/NFT-SEND-TO-CONTACT-KRITIK.md``. Orchestrierung Mint+Transfer+E2EE-Share möglich; **Handshake Pflicht** für Enc-Chat-Passphrase; **nicht** Chat-Key als MORGIMGE1-PW; Lab-Viewer entschlüsselt MORGIMGE1 **nicht** auto. Default aus.

---

## Zustands-NFTs (Move) — Konzept 2026-11-30

**Status:** **A.1+A.2+Testnet Ist** (2026-12-02) — Move `move-state-nft/` + Mint-Haken „Als Zustands-NFT“ + Tab **Zustand** (`StateNftPanel`). Stamm `0x1628…`, Aufrufe auf Call-Package `0xcfd4…` (`append_ui`). Evidence-ImageNFT bleibt bei 16 KB; `messaging` unberührt. Fotos im Minter auf 48 KB, damit eine Änderung nicht noch einmal mehrere IOTA kostet.

**Einzeiler (User 2026-11-30 → Go A.1):** Lebende / veränderbare NFTs — Owner aktualisiert Payload/Spielstand auf **bestehender Object-ID** via `&mut` + Events. **Leitplanke:** eigenes Package (nicht ImageNFT, nicht Mailbox-Upgrade).

### Zielbilder

Mehrfach-Stempelkarten/Tickets mit Zähler, Wartungs-/Kilometer-Nachweise, Teil-Gutscheine, kollaborative Musik-/Daten-NFTs; Spiele/Punkte mit Owner-Update.

### Zwei Schichten (Security First)

1. **Lesen (Lab/Galerie):** HTML/SVG weiter `sandbox="allow-scripts"` **ohne** `allow-same-origin`. Passiv `iota_getObject` (?id=&rpc=) → UI live. **Kein** Wallet/Signatur im Iframe.
2. **Schreiben:** Nur native Buttons in Evidence-/Messenger-Detail → bestehender Vault/PTB-Flow. Nie Signatur aus dem Sandbox-Iframe.

### Move-Ownership (kein &mut-Deadlock)

- **Variante A (zuerst):** AddressOwner; aktueller Besitzer ruft Entry (einlösen, Notiz speichern); Historie via `iota::event::emit`. Optional Receipt-Event für Aussteller.
- **Variante B (später):** Shared Object + `owner: address` + `IssuerCap`, wenn Aussteller ohne Besitz mutieren muss.

**Praxishinweis Variante A (Selbst-Einlösen):** Wenn der Kunde die Stempelkarte/den Gutschein **selbst** per TX entwertet, muss der Laden am Eingang den frischen Zählerstand bzw. das Move-Event prüfen („Button wirklich gedrückt?“). Bei KFZ-Scheckheft kann der Besitzer ohne Werkstatt-Siegel (Cosign/AdminCap) theoretisch eigene Einträge schreiben — für ehrliche Werkstatt-Nachweise später Cosign/Cap. Für Kollaboration, Spiele, Punkte-Tracker und ehrliche Owner-Quittungen ist A sofort geeignet.

### Storage

- `ui_bytes`: ein Aufruf ≤ 16 000 B, gespeichert bis 200 000 B über `append_ui` auf dem Call-Package.
- Kompakter State: `state_value: u64`, `status_code: u8`, `note: vector<u8>` ≤ 512 B — **keine** unbegrenzten Historie-Vektoren; Historie = Events.
- Neuer StructType **neben** ImageNFT (Galerie-Query erweitern), nicht ImageNFT umbauen.

### Schritte

1. **A.1** Move + Tests — **Ist**.  
2. **A.2** UI — **Ist** (Evidence-Tab „Zustands-NFT“; Create/Update/View; kein Wallet im Iframe).  
3. **Testnet Ist** — Stamm (Objekt-Typ) `0x162888ee4910b1ec9ca9adb84414fa868725981f77a45fd7fec15745d219de29`. Aufrufe (`mint`, `append_ui`, `burn`) auf Call-Package `0xcfd4222d740c5978e524e1899cae92ffa9f7a8424e763f8c02b97caa2e702834`.

### Große HTML-Karte (60–150 KB) — Testnet Ist, kein Handy-Ausbau

**Stand 2026-12-02.** Testnet-Upgrade ist live. Call-Package `0xcfd4222d…` (Version 2, `append_ui`). Stamm-Typ bleibt `0x1628…`. Datei bis 16 000 B direkt, darüber bis 199 955 B (Rahmen 45 B, gespeichert max. 200 000 B). Fotos werden auf 48 KB gelegt. Nicht als Handy-Thema vor L1–L5 weiter ausbauen.

**Idee:** ein Haupt-NFT, 8–10 Chunks à ≤ 15 KB als `dynamic_field`, SHA-256 über das Ganze. Keine zehn einzeln versendbaren NFTs.

**Was daran stimmt**

- Zehn AddressOwner-NFTs kann der Besitzer einzeln wegschicken. Dynamic Fields gehören dem Elternobjekt, nicht der Adresse. Chunk 3 ist kein eigenes Wallet-Objekt.
- Ein einzelnes Move-Objekt darf bis **250 KB** Inhalt (`max_move_object_size`). 150 KB HTML sind als Objekt erlaubt. Das 16-KB-Cap ist das **Pure-Argument** beim Reinschieben, nicht die Objektgröße.
- SHA-256 über eine feste Reihenfolge (Index, Länge, Bytes) zeigt dem Viewer, ob die gelesenen Stücke zum Digest im Haupt-NFT passen.

**Wo die Idee bricht**

- **Eine PTB ist max. 128 KB** (`max_tx_size_bytes`), Pure-Argument **unter** 16 KB (`max_pure_argument_size`, strikt `< 16384`). 10 × 15 KB sind schon 150 KB Nutzlast und passen **nicht in eine Transaktion**. Mindestens zwei TXs. Bricht die zweite ab, ist der Stand unvollständig: Viewer zeigt nichts, solange der Digest nicht passt. Der Digest wird in derselben TX geschrieben wie das letzte Stück.
- `getDynamicFields` liefert bei 10 Feldern **eine** Seite, aber nicht die Bytes. Die Werte brauchen `multiGetObjects` oder einen Aufruf pro Chunk. Ein lügender Fullnode kann Eltern-Digest und Chunks gemeinsam fälschen. Der Hash prüft die Zusammensetzung, nicht den RPC.
- Der Hash ist kein Autorenbeweis und keine Verschlüsselung. Wer das Elternobjekt schreiben darf, setzt Chunks und Digest zusammen neu. `remove` im Modul nicht öffentlich machen, sonst zerlegt der Besitzer die Karte doch.
- Einfacher als zehn Felder, wenn nichts einzeln ersetzt werden muss: **ein** `vector<u8>` im selben Objekt, in zwei TXs per Append gefüllt. Ein `getObject`, kein Feld-Fan-out. Dynamic Fields lohnen sich erst für den Tausch eines 15-KB-Stücks ohne das ganze Objekt neu zu schreiben.

**Speicher:** Protokollquelle `storage_gas_price` 76 pro Byte, refundierbar beim Löschen. 150 KB liegen in der Größenordnung von etwa einem Hundertstel IOTA, kein Grund für oder gegen den Bau. Live-Config kann abweichen.

**Sandbox:** 120 KB HTML sind nicht unsicherer als 16 KB. Grenze bleibt `iframe sandbox="allow-scripts"` **ohne** `allow-same-origin`. CSP Enforce der App schützt die Messenger-Seiten; sie ist kein Freifahrtschein, das Iframe zu öffnen. Kein Wallet und keine Signatur im Iframe. Eine Karte, die Kacheln nachlädt, darf dafür die Sandbox nicht aufweichen.
