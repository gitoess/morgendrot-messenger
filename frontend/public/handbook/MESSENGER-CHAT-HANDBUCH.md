# Messenger (Chat): Sendepfad, Verschlüsselung, SOS, Sprache

**Zweck:** Ausführliche Hinweise, die früher direkt in der Chat-UI standen — hier gebündelt für Nachlesen (PWA-Handbuch, offline nach erstem Abruf möglich).

**Stand:** 2026-11-26 — Settings-Kurzblatt: `EINSTELLUNGEN-NUTZER-HANDBUCH.md` (Ton/Stumm/TG-Klingel). Chat-UI: Sidebar | Posteingang (kurz), Composer volle Breite darunter; Sendepfad Alle/IOTA/Funk/Telegram; Aktualisieren im App-Header neben Tresor. FAQ Funk/Telegram/Gruppen: Abschnitt unten **„Nachrichten FAQ (2026-11-26)“**.

**Verwandt:** `docs/PWA-HANDBUCH-OFFLINE.md`, `docs/MORG-EMERGENCY-SOS-WIRE-SPEC.md`, `docs/MESSENGER-CAPABILITIES-OVERVIEW.md`, `docs/GRUPPENCHAT-ZIELBILD.md`, `docs/EXPORT-ASSISTENT-REFERENZ.md`.  
**Privacy / Vault / NFT-Schlüsselkarte (alle Ist-Funktionen + 1-Gerät-Test):** → **`docs/ANLEITUNG-PRIVACY-VAULT-SCHLUESSELKARTE.md`**.  
**Privacy / NFT (Ist + Backlog):** P4a/dual/P4a2/P4b Seal-PoC + Zeitkapsel P5a/b → **`docs/NFT-SCHLUESSELKARTE-MODI.md`**, Seal **`docs/NFT-GATE-SEAL-P4B-SPEC.md`**. Token-2FA Purse+Bearer → **`docs/NFT-GUARDED-SPEND-SPEC.md`**. MeshSleepy → **`docs/MESH-SLEEPY-CHANNEL-SPEC.md`**.

---

## Oberfläche (Chat, Kurzüberblick)

| Bereich | Inhalt |
|---------|--------|
| **App-Header** (Boss/Messenger) | **Tresor**, **Aktualisieren** (Status + Posteingang + Kontakte), Handbuch, Einstellungen — **nicht** in der Posteingang-Leiste. In **Nachrichten** / **Einsatzleitung**: nur das **Gegenstück** als Schalter. In **Einstellungen**: Titel + Sprünge zu Nachrichten und Einsatzleitung |
| **Chat-Kopf** | Sendepfad (**Alle** / Funk / **IOTA** / Telegram) steuert **Senden** und blendet die Posteingangs-Liste auf die Quelle (Funk→nur Funk, IOTA→Chain, Telegram→TG; Online/Alle→alles). Zusätzlich Toolbar-Filter (Eingang/Ausgang, Verschl./Klartext). **Ton/Stumm**, **SOS**. |
| **Seitenleiste** (Desktop) | **Chats** gleiche Höhe wie Posteingang (`min(70vh,44rem)`), scrollt |
| **Posteingang** (rechts) | Nachrichten + Toolbar; **Auswahl** = gebündelte Zeilen-Aktionen |
| **Composer** | **Volle Breite unter beiden Spalten** (eigene Leiste, kein Overlap): `[+]` = Datei, Kamera, STT, Telefonbuch, **An Adresse senden**, **Sprachnachricht**, **Passphrase-Schutz**, **NFT-Leserecht**; Text; Senden. Empfänger-Wallet bei aktivem Chat ausgeblendet |
| **Liste (Filter)** | **Beides / Eingang / Ausgang** und **Alles / Verschl. / Klartext** — nur Anzeige, nicht Sendemodus |
| **Optionen** | **Posteingang · Tools** (Wire, Hash, Export/Medien-Galerie, .morg-pkg) + **Chat · Sicherheit** (Info, Schlüssel, Nach-Lesen-**Modus**) |
| **Unter der Nachricht** | **Text kopieren**, **Vorlesen** (Klartext); Bild/Datei speichern in der Medien-Kachel |
| **Nachrichten-⋯** (pro Zeile) | Operativ: Telefonbuch, Protokoll, Weiterleiten, **Exportieren** (JSON/TXT/Medien), ausblenden, **Burn**; Funk: Mesh-Paket; **kein** Kopieren/Vorlesen/Hash/Handoff/.morg-pkg |
| **Handoff-Zeile** | Sichtbarer Button **Handoff übernehmen** (nicht im ⋯) |
| **Auswahl** | Gebündelt: Kopieren, Protokoll, Weiterleiten, JSON, Hashes, Ausblenden, **Burn**. Nicht: Antworten, Telefonbuch, Handoff, Mesh-Paket |
| **Browser** | Zurück/Vor navigiert Dashboard-Ansichten (`morgView`) |

**Dashboard:** Kachel **Nachrichten** öffnet den Chat. Shortcut-URL nach Unlock: `/?t=inbox-messages` (Query verschwindet). **F5** sperrt den API-Tresor nicht (solange der Node-Prozess läuft); Browser-Vault-PW bleibt im Tab — **Abmelden** / **Sitzung beenden** sperren bewusst. Optional Idle unter Einstellungen → Tresor. **Telefonbuch** zusätzlich über `[+]` im Composer, Sidebar oder Kontakt-Detail.

### Ton, Stumm, Telegram-Klingel — nicht verwechseln

| Was | Wo | Was es ist | Was es nicht ist |
|-----|-----|------------|------------------|
| **Eingangs-Ton** | Einstellungen → Erscheinungsbild | Glocken-Chime bei neuer Nachricht im **offenen Tab** (Master + 1:1/Gruppe/Pinnwand). Default **aus**. | Kein OS-Push, kein Telegram |
| **Stumm (pro Chat)** | Chat-Kopf **Ton/Stumm** | Schaltet nur den In-App-Chime für **diesen** Chat stumm | Blockiert weder On-Chain noch Telegram |
| **IOTA→Telegram-Klingel** | Einstellungen → Telegram → Hinweis nach Online-Send | Aufmerksamkeits-Ping auf dem Handy nach erfolgreichem Online-IOTA-Send (App muss nicht offen sein) | Kein zweiter Messenger; kein Ersatz für Posteingang; ≠ Composer-Sendepfad „Telegram“ |

Details + Tabelle: **`EINSTELLUNGEN-NUTZER-HANDBUCH.md`**.

### Visitenkarte (Ich)

Sidebar **„Ich“** (⋯ **Mehr zu Ich** oder Kontakt-Detail): oben **Auf einen Blick** (IOTA / Private Mailbox / TG / Funk / Peering). **Private Mailbox** = gespeicherte Object-ID (auch wenn Senden über Hauptpostfach läuft) — nicht „nur aktives Sendziel“. **Visitenkarte teilen** standardmäßig **zugeklappt** → Checkboxen → **Als Nachricht** / Text / QR. Profilbild lokal (A) + opt-in Thumb+Hash nur Klartext (B, nie QR). Peering-QR = Partner verbinden. **Kein** Telefon/E-Mail.

**Sidebar-Bilder (lokal):** Auch **Alle**, **Gruppen**, **Einsatz-Alarmgruppe**, **Pinnwand** — ⋯ → Bild wählen (nur dieses Gerät, kein QR/Chain). Direktkontakte (z. B. „Partner“) wie bisher über Kontakt-Detail.

**Caps (Edition):** Kein eigener Dialog — Produkt-Flags (`NEXT_PUBLIC_PRODUCT_ID=iota-messenger`); Kopfzeile zeigt dann Pill **Messenger** statt Boss.

### Zwei-Wallet am selben PC (E2EE-Surrogat)

Ohne zweites Handy: **zwei Browser-Profile** (oder `npm run dm` + `npm run dm:b`) mit **je eigenem Tresor/Wallet**. Kurzprotokoll: **`docs/PC-STAGE2-DIRECT-IOTA-SMOKE.md`** §1.4.

| Stolperstein | Fix |
|--------------|-----|
| Beide Tabs dieselbe Adresse | Getrennte Vault-Datei (`VAULT_FILE=.morgendrot-vault-b` bei B) |
| Handshake überschreibt Partner | `PARTNER_ADDRESS_FILE=.morgendrot-partner-b` für Instanz B |
| „Bereits verbunden“ | Anderer Peer → `/cancel-connect` bzw. Partner neu wählen |

Das ist **kein** Phase‑4-Zwei-Geräte-Feldtest — nur Desk-Surrogat für Handshake/Enc.

### Drei Menüs — nicht verwechseln

| Wo | Was es ist | Was es nicht ist |
|----|------------|------------------|
| **Optionen → Chat · Sicherheit** | Info, Schlüssel erneuern, **Nach-Lesen-Modus**, Verlauf leeren | Kein sofortiges Chain-Löschen |
| **Nachrichten-⋯** | Operativ **eine** Zeile (Weiterleiten, Burn, ausblenden, …) | Kein Lesen/Kopieren/Vorlesen; kein Export-Werkzeugkasten |
| **Unter dem Text** | Kopieren + Vorlesen | Kein Burn / Weiterleiten |
| **Auswahl** | Dieselben Zeilen-Aktionen für viele Nachrichten | Kein Antworten / Handoff / Mesh-Paket |

**Echter Burn** = Zeilen-⋯ oder Auswahl → „Von Chain löschen“. **Nach Lesen löschen** in Optionen ist nur der Modus (Vorschlag nach Lesen).

### Burn — Von Chain löschen (Posteingang)

Nur **IOTA/Mailbox**-Zeilen (nicht Funk-/Telegram-Rohzeilen).

| Wo | Was |
|----|-----|
| Nachrichten-Zeile **⋯** | **„Von Chain löschen (Burn)“** — 1) Chain-Confirm 2) **„Lokale Kopie behalten?“** (OK=behalten) |
| Mehrfachauswahl | Toolbar → Burn (gleiche Logik, nacheinander) |
| Badge **Burnbar** | Hinweis bei Burn-on-Read / `chainPurgeable` — **kein** Auto-Burn ohne Confirm |

**Voraussetzungen:** `ENABLE_PURGE`, Mailbox-Nachricht mit Nonce; Sender oder Empfänger (Team-Broadcast: Sender). Ohne Nonce/`chainPurgeable` → Hinweis, kein Burn.

**Lokal ausblenden ≠ Burn.** Ausblenden betrifft nur diesen Browser; die Chain bleibt. Burn entfernt den Mailbox-Eintrag on-chain (Storage-Rebate in **derselben** TX). Explorer behält die frühere **Send**-TX. Keine Wallet-Karte „offene Rebates“ — bei Erfolg Statuszeile ggf. **„Burn ok · Rebate … IOTA“**, wenn die API/`gasSummary` den Rebate liefert.

Badge **Eingang/Ausgang**, **Verschlüsselt**, **PWMSG** oder **NFT-Gate** anklicken → Liste filtern (wie die Chips). Senden bleibt im Composer.

### Drei „Entschlüsseln“ — Lernpfad

| Ort | Wofür |
|-----|--------|
| **Nachrichtenzeile** | **PWMSG** = Passphrase. **NFT-Gate** = Besitz/Leihe. ECDH = Composer „Verschlüsselt“. |
| **Composer → Nachrichtenschutz** | Getrennt: **NFT-Leserecht** *oder* **Passphrase** (optional **Zusätzlich NFT-Besitz**). Nicht mit ECDH. Seal/Broker später (Boss). |
| **Optionen → Wire einfügen** | Paste `MORG_PWMSG_V1` + Passphrase. ECDH braucht Handshake. |
| **Optionen → Passwort-JSON öffnen** | Einsatzbericht-JSON entschlüsseln (eigene HTML-Seite). |

**NFT-Leserecht vs. Verleihen (nicht verwechseln):**

| Job | Wo | Was |
|-----|-----|-----|
| **NFT-Leserecht** | Composer **+** → NFT-Leserecht… | Ciphertext mit Badge **NFT-Gate**; NFT bleibt bei dir → du liest weiter |
| **Verleihen / Zurückholen** | Tab **Verleihen / Zurückholen** / Galerie **Mehr… → Verleihen…** / CTA **NFT verleihen…** | Escrow; Liste oben = Zurückholen; Notfall-Lease-ID ganz unten; Entleiher: **Vorzeitig zurückgeben** |
| **NFT gesichert** | Tab **NFT gesichert** / Wallet **NFT gesichert** | Vault anlegen/einzahlen; Auszahlen über Wallet-Sendepfad |

---

## Verschlüsselung und Partner-Key

**Verschlüsselt:** Nachrichten sind **nur mit dem Partner-Schlüssel** sinnvoll lesbar. Die **Entschlüsselung** erfolgt lokal/Direct, wenn der **Tresor entsperrt** ist. **Default = Session Keys+** (kein Signal-PFS): **Teil-FS** über **Schlüssel erneuern** (`keyEpoch`). **Opt-in Double Ratchet (H.23 C1.6, nur 1:1):** Chat-⋮ → **Double Ratchet (Experiment)** — beide Seiten Flag + Handshake; Direct-Enc nutzt innere `RATCHET_V3`. **Gruppen:** kein Toggle. **Kein** Produktiv-Default. Passphrase/Vault/Burn/NFT: **`docs/ANLEITUNG-PRIVACY-VAULT-SCHLUESSELKARTE.md`** · Spec **`docs/MESSENGER-DOUBLE-RATCHET-C1-SPEC.md`**.

**Unverschlüsselt · online:** Klartext erscheint in der Chain (`/send-plain`); Modus **Nur Event** vs. **Mailbox** steuert die Speicherlogik (siehe `MESSAGING-MAILBOX-SSOT-SPEC.md`).

**Unverschlüsselt · funk:** Meshtastic-**Klartext** (LongFast). Für **Ende-zu-Ende** den Transport **online** wählen (oder Verschlüsselung aktivieren — wechselt bei Bedarf automatisch zu online).

**Schloss / Verschlüsselung:** Gilt für **Sendepfad online** (Morgendrot-E2E). Umschalten im **Composer** (Verschlüsselt / Klartext). Die Listen-Chips **Verschl. / Klartext** filtern nur die Anzeige. Bei **funk** steuert die Meshtastic-Kanalwahl (Primary/Secondary + PSK) die Funkverschlüsselung auf dem Radio — nicht der Composer-Schalter.

---

## IOTA vs. Server — Kurz (Threat Model)

Morgendrot ist **Hybrid**: Boss-**Server** (Setup, LAN, API) + **IOTA** (Archiv auf der Chain) + optional **Funk**. Das ist **kein** reiner Blockchain-Messenger und **kein** reiner Matrix-Ersatz.

| | **IOTA (Online-Pfad)** | **Eigener Server** |
|--|------------------------|---------------------|
| **Stärke** | Archiv bleibt, wenn der Boss-PC weg ist; Nachweis/Verifizierbarkeit on-chain | Schnell, einfacheres Key-Management, Metadaten unter **eurer** Betriebspolicy |
| **Schwäche** | **Metadaten** (Adressen, Zeitpunkte, Postfächer) öffentlich analysierbar; **kein** Signal-artiges Forward Secrecy (Ist) | Ein Betreiber kann abschalten; Logs/IPs unless gehärtet |

**Praktische Regeln:**

- **Verschlüsselt** senden, wenn Inhalt geheim bleiben soll — das schützt den **Text**, nicht das „Wer spricht wann mit wem“ auf der Chain.
- **Funk** für taktische Reichweite ohne Netz; **Online** für E2E und Archiv.
- **Seed/Tresor** sichern — Verlust = Identität on-chain weg (wie bei jeder Wallet).
- Für **Anonymität** gegen Ledger-Analyse ist Morgendrot **nicht** das richtige Werkzeug — eher für **Einsatz-Archiv** und **Server-unabhängige Speicherung**.

Ausführlich: **`docs/ROADMAP-FAHRPLAN.md`** § **I.0b** · Krypto: **`docs/MESSENGER-E2EE-ZIELARCHITEKTUR.md`**.

---

## Sendepfad: Alle / IOTA / Funk / Telegram

| Kanal | **Alle** (gesamter Posteingang; Senden online) | **IOTA** (nur Chain/Mailbox) | Funk (Meshtastic) | Telegram |
|-------|-----------------------------------------------|------------------------------|-------------------|----------|
| **1:1** | ✓ | ✓ | ✓ (DM an Node oder Klartext) | ✓ (mehrere Chat-IDs) |
| **Gruppe** | ✓ (Team-Broadcast, siehe unten) | ✓ | ✓ (Secondary Channel, PSK) | — (Boss-Alarm: Roadmap § B4) |
| **Pinnwand** | ✓ | ✓ | — | — |

**Ad-hoc** ist im Produkt-Sendepfad **aus** (kein eigener Knopf). Sinnvolle Kombinationen bleiben UI-gefiltert.

### Meshtastic vs. Morgendrot-Kanäle (Funk)

Laut [Meshtastic Channel Configuration](https://meshtastic.org/docs/configuration/radio/channels/):

| Meshtastic | Bedeutung | Morgendrot-Kanal |
|------------|-----------|------------------|
| **Secondary Channel** (Name + PSK, AES256) | Geschlossener Gruppenchat — QR/Link teilen | **Gruppe** |
| **DM an Node** (PKC ab FW 2.5) | 1:1 zwischen zwei Knoten | **1:1 Privat** |
| **Primary Broadcast** (Default-PSK oft öffentlich) | **An alle** im offenen Mesh (Klartext) | **Kanal 1:1** + Sendepfad **Funk**, Haken „an Node-ID“ **aus** — **≠ Pinnwand** |

**Pinnwand** in Morgendrot = IOTA-Broadcast mit **BROADCAST_AUTHORIZED_SENDERS** — das gibt es auf LoRa nicht 1:1. Funk-Gruppenchat = **Secondary Channel** in der Meshtastic-App anlegen und PSK mit dem Team teilen (QR).

**Ist (App, § H.3o):** Funk-Senden nutzt standardmäßig den **Primary-Kanal** des verbundenen Heltec (Klartext). In **Gruppe verwalten** kann pro Gruppe **Kanalindex 0–7**, **Kanalname** und **PSK-Ref** gespeichert werden; im Composer (Expert, `[+]`) optional derselbe Index. PSK/Frequenz bleiben in der **Meshtastic-App** — Morgendrot sendet auf dem vorkonfigurierten Index. **Offen:** Feldtest mit random PSK (Roadmap § H.3o.6 Schritt 4).

**Funk-Betrieb (kurz):** Einstellungen (Region, Modem-Preset, Kanalname, PSK) = **Meshtastic-App**. Chat = **Morgendrot** (USB oder Bluetooth). **Ein USB-Port = ein Programm**. Parallel: App auf USB, Morgendrot per Bluetooth. Schreibtisch-Bilder: beide Nodes **MediumFast** — siehe **`docs/LORA-PC-FIRST-SMOKE.md`**.

**Gleich auf Sender und Empfänger:** Region, Modem-Preset, Kanalindex **und** PSK (Primary oft Default; deine Kanäle = Secondary mit gleichem PSK). Im Messenger: Funk & Geräte zeigt **Kanäle vom Radio** und **sichtbare Nodes** (Suchfeld + „Nodes & Kanäle neu laden“); Node antippen = direkt anschreiben. Nodes/Kanäle bleiben nach Reload lokal gecacht; nach Connect lädt `configure()` die Radio-NodeDB. Community-Kanäle („Freiraum“, „Kanal frei“ o. Ä.): nur in der Meshtastic-App als Secondary anlegen/teilen — erscheinen danach hier, kein globales Kanal-Verzeichnis. Dauerhaft: Telefonbuch → Meshtastic-Node-ID.

**Bilder über Funk (H.25a, Desk STABIL):** Sendepfad **Funk**, Verschlüsselung **aus** → **+** → **Bilder über Funk…** → Bild wählen → **Senden**. Empfänger: zuerst S/W, dann Farbe; Fortschritt ohne Tab-Wechsel; **Klick aufs Bild → Vollbild/Zoom** (Mausrad oder +/−, Esc zu). Speichern = ein Farb-JPEG. Cap ≤ 3,6 KB; typisch ~1:30–1:45 am Schreibtisch. Audio über Funk gibt es nicht (nur Online/IOTA).

#### LoRa „An alle“ — nicht Pinnwand

**Kurz:** Primary-Broadcast auf Funk heißt in der App **„An alle“** (nur **Klartext**, Kanal **1:1**, Sendepfad **Funk**). Das ist **kein** eigener Kanal-Tab und **keine** Morgendrot-Pinnwand.

| | **Pinnwand** (Kanal-Tab) | **An alle** (Funk in 1:1) |
|---|--------------------------|---------------------------|
| **Sendepfad** | Online (IOTA) | Funk (Meshtastic Primary) |
| **Verschlüsselung** | Klartext (IOTA-Policy) | **Nur unverschlüsselt** (LongFast-Klartext) |
| **Wer liest mit?** | Alle mit `PACKAGE_ID`; Schreiben nur autorisierte `0x` | Alle im **selben** Primary-Mesh (Default-PSK oft öffentlich) |
| **Archiv** | Chain / Posteingang Pinnwand | Funk-Posteingang lokal, kein IOTA-Brett |

**Gruppe + Funk** = Meshtastic **Secondary Channel** (PSK, geschlossenes Team) — wieder **nicht** „An alle“.

**Kritische Grenzen „An alle“:** Kein Sender-Whitelist, kein IOTA-Archiv, Inhalt für jeden mit Default-Key mitlesbar — nur für kurze Lage/SOS im offenen Mesh, nicht für vertrauliche Einsatzinfos.

**Strikt getrennt:** **IOTA/Mailbox** läuft nur über das **Backend** und die **Chain** — hier ist **Verschlüsselung** möglich. **LoRa/Meshtastic** sendet **Klartext** (Meshtastic-Text / **Pfad 4**) — **ohne** IOTA-Transaktion für denselben Funk-Klick.

Der frühere **Mesh-v2-/PRIVATE_APP-Versand** ist im **Produkt abgeschaltet** (nur noch **Empfang** älterer Nachrichten).

**Visuell getrennt:** **Alle** / **IOTA** = Wallet, Chain, ggf. **Tor** (siehe unten). **Funk** = **Heltec** über **Web Serial (USB)** oder **Web Bluetooth** — kein WLAN-Funk.

---

## Reihenfolge: online zuerst, ein Klartext-Funk-Versuch

**online:** Zuerst **IOTA/Mailbox** (Timeout typisch **ca. 120 s**). Schlägt das fehl und **Heltec** ist verbunden → **automatisch ein** Versuch per **Funk** (Klartext). Ohne Funk nur Fehlermeldung — dann **funk** wählen und koppeln.

**funk:** **Klartext** per Meshtastic (**kein** verschlüsselter Mesh-v2-**Versand** mehr).

**Wichtig:** Bei **online** zuerst; bei Fehler **kein** automatischer **verschlüsselter** Funk-Fallback — Verschlüsselung bleibt der **Online-/Mailbox**-Pfad.

---

## Tor / SOCKS und RPC_SOCKS_PROXY

**Tor/SOCKS:** Wird vom **Backend** genutzt, wenn **`RPC_SOCKS_PROXY`** in der Server-**`.env`** steht (oder über die **Konfigurationsoberfläche** geschrieben wurde). **Ohne** Proxy sieht der angebundene **IOTA-Knoten** typischerweise die **IP deines Servers/Rechners** (nicht die des Endnutzer-Browsers).

---

## SOS — Hilferuf (Text)

**Wo:** Roter Button **SOS — Hilferuf** im **Chat-Kopf** (unter dem Sendepfad), nur bei **1:1 Privat** — nicht bei Telegram-only oder mit offenen Anhängen.

**Produktregel (2026-06-16):** SOS ist **immer unverschlüsselt** — Hilfe und Reichweite gehen vor Diskretion. **Kein** Verschlüsselungs-Schalter beim SOS. Normaler Chat bleibt unberührt (verschlüsselt optional).

**Ziel-UI (Roadmap B2.5):** Dialog/Sheet mit Lage-Text, automatisch **Name, Standort, IOTA-`0x`, Funk-Node, Telegram** (wenn konfiguriert) — Vorschau vor dem Senden; **alle erreichbaren Wege** parallel (Funk, Online, Telegram). Hinweis: *„Geht offen raus — im Funk-Netz ggf. mitlesbar.“*

**Ist (minimal):** Text eingeben oder diktieren → Bestätigung → **ein** Sendepfad wie im Composer, Marker **`MORG_EMERGENCY_V1`**. **Kein** automatischer **112**-Ruf.

Spezifikation: **`docs/MORG-EMERGENCY-SOS-WIRE-SPEC.md`** (**§9** Zivil-SOS).

---

## Sprachmemo und Einsatzmodus-Diktat

**Sprachmemo:** Maximal **ca. 35 s**, nur bei **Online/IOTA** (Opus; nicht über Meshtastic-Funk wie normales Memo). Datei per **Drag & Drop**, **Datei importieren** oder **Kamera/Webcam** — danach **Senden**.

**Diktat (STT):** Plus → **Lokal-Diktat** (DE-Whisper on-device; erstes Mal Modell-Download ~150 MB). Sprechen, erneut tippen → Text im Composer. Fallback: **Windows Win+H** / **Android:** Mikrofon in der Tastatur.

---

## Vertraulichkeit: Klartext-Konfiguration

Wenn das Backend **`ENABLE_PLAINTEXT_CHANNEL`** und/oder **`MAILBOX_STORE_PLAINTEXT`** aktiv hat, können Nachrichteninhalte **zusätzlich oder ausschließlich als Klartext** in der Mailbox bzw. auf der Chain landen. Für maximale Inhaltsvertraulichkeit beide Optionen in der Server-**`.env`** aus und nur den **verschlüsselten** Pfad nutzen. Prüfen unter **Einstellungen → .env (unten)** / Konfiguration.

---

## Einstellungen (Ist)

**Kurzhandbuch (Tabs IOTA / Telegram / Sicherheit / Speicherorte):**  
**`docs/EINSTELLUNGEN-NUTZER-HANDBUCH.md`** (PWA: gleiches File im Handbuch).

Boss: Netz unter **IOTA → Wo senden?** — nicht mehr „System & Identität“. Helfer ohne Netz-Schalter behalten vorerst die schlanke System-Karte. Peering-QR: Sidebar **Ich** / Handshake — siehe unten.

---

## Peering-QR (§ H.16)

**Mein Peering-QR** / **Peering-QR scannen** / **QR-Text einfügen:** Partner-**Wallet-Adresse** (`0x…`) und optional **ECDH-Pub** (Verschlüsselung) **lokal** austauschen — **ohne** laufende Morgendrot-Basis und **ohne** 64 Hex-Zeichen abtippen. Optional im QR: **Fullnode-URL** und **Package-ID** (Mini-Konfiguration).

**Wo in der UI:**

- Sidebar **Ich** → **Doppelklick** → Dialog **Meine Kontakt-ID** (Peering-QR scannen / anzeigen)
- **Handshake-Leiste** am Composer, wenn verschlüsseltes Senden noch blockiert ist
- Legacy/Expert: Puls-Panel unter **Einstellungen → Funk** bzw. IOTA (je nach Rolle)

**Wichtig:** Der QR **ersetzt kein Internet** für IOTA. Handshake, Connect und verschlüsseltes Senden brauchen weiterhin **RPC/Fullnode**. Der QR ist **Setup vor Ort** (zwei Handys, face-to-face), **kein** Offline-Transport.

### Wann brauchst du Peering-QR?

| Situation | Peering-QR |
|-----------|------------|
| **Zwei Standalone-APKs** ohne Boss-PC, ad-hoc **verschlüsselter 1:1-Chat** | **Ja** — Partner + Pub ohne Relay |
| **Neuer Kontakt** außerhalb Handoff/Telefonbuch (Wanderer, Zivilkontakt) | **Ja** |
| Du willst **0x + ECDH-Pub** nicht manuell eintragen | **Ja** |
| Optional: **RPC + Package** mitgeben, wenn kein Handoff-ZIP da ist | **Ja** (Boss zeigt QR mit Netz-Hints) |

### Wann brauchst du Peering-QR **nicht**?

| Situation | Stattdessen |
|-----------|-------------|
| **Normaler Einsatz-Helfer** mit **Handoff-ZIP** — Boss/Partner schon in `.env` | Posteingang **Annehmen** oder Telefonbuch |
| Nur **Pinnwand**, **Gruppe** (Klartext-Team-Broadcast) oder **Funk/LoRa** | Kein Peering-QR nötig |
| Erwartung: *„QR scannen → danach ohne Netz IOTA senden“* | **Geht nicht** — Mesh/Funk ist ein anderer Kanal |
| Boss hat Helfer schon per **Export / Telefonbuch-QR** eingerichtet | Handoff reicht |

### Ablauf (kurz)

```
1. Peering-QR scannen     →  lokal: Adresse + Pub (+ optional RPC/Package)
2. Handshake / Connect    →  on-chain (Internet / Fullnode nötig)
3. Verschlüsselt senden   →  on-chain (Internet nötig)
```

Weiter: Fahrplan **§ H.16**, **`docs/WANDERER-STANDALONE-BUNDLE.md`** (Variante B).

---

## Handshake und Connect (Ist-UI)

| Ort | Aktion | Bedeutung |
|-----|--------|-----------|
| **Verschlüsselt** (Setup/Transport) | **Handshake starten** | Sendet Handshake an die eingetragene **Partner-`0x`** (64 Hex). |
| **Posteingang** (grüner Streifen) | **Annehmen** / **Als Partner** | Eingehende Handshake-Anfrage von der Chain/Mailbox annehmen. |
| **Composer** (Handshake-Leiste) | **Handshake senden** / **annehmen** | Erscheint, wenn verschlüsseltes Senden blockiert ist (Partner noch nicht verbunden). |
| **Gruppe → Verschlüsselt** | **Senden** / **Annehmen** pro Mitglied | Je Gruppenmitglied separater Handshake. |
| **Terminal / Lite-UI** | **`/connect 0x…`** | Connect mit expliziter Adresse; **`/connect`** ohne Adresse nutzt **`PARTNER_ADDRESS`** aus der Server-**`.env`**. |

**Hybrid Connect:** Läuft über Morgendrot-API **oder** Direkt-RPC (Peer-Pub aus Chain lokal). Nach Erfolg Status **„verbunden“** abwarten — erst dann verschlüsselt über Online/Mailbox (Funk bleibt Klartext).

**Adresse prüfen:** Vor Handshake die **Partner-`0x`-Adresse** verifizieren (Tippfehler, Phishing, falsches Clipboard). Falscher Handshake = ECDH mit dem Falschen.

Weiter: **`docs/HANDSHAKE-PERSISTENZ-UND-H23.md`**, Abschnitt **Handshake Vertrauen und Risiken** unten.

---

## Kanäle, Speicher und Mailboxen

**Drei Ebenen** nicht vermischen: (1) **Kanal** 1:1 / Gruppe / Pinnwand, (2) **Speicher** flüchtig (Event) vs. persistent (Mailbox), (3) **welches Postfach** — Haupt / Team / Privat. Verschlüsselung (Schloss) ist unabhängig — braucht Handshake zwischen zwei **`0x`-Adressen** (nicht die Mailbox-Object-ID).

**Hauptpostfach** (`MAILBOX_ID`): gemeinsames Postamt des Deployments — **immer** im Posteingang, meist automatisch (aus `create_globals` / Snapshot). **Kein** zweites „Stealth-Postfach“ nötig: **Tarnmodus** schreibt in genau dieses Hauptpostfach unter `slot_tag`. **Privat/Team:** optional unter **Einstellungen → IOTA → Meine Mailboxen** (anlegen/beitreten); Schreiben = **Composer-Ziel**, nicht Settings-Sendeziel.

**Senden (persistent, online):** Kontakt-Postfach im Telefonbuch → gewähltes Team/Privat im Composer → sonst Haupt-`MAILBOX_ID`.

**Posteingang:** Haupt + bekannte Privat/Team (+ Team-Broadcast verknüpfter Gruppen).

**Speicher (online):** **Flüchtig (Event)** = kein Mailbox-DF (Klartext **oder** Enc). **Persistent (Mailbox)** = Eintrag im Postamt; danach **Aktualisieren** im App-Header neben Tresor. Klartext vs. verschlüsselt = Schloss im Composer — **unabhängig** von Event/Mailbox. **Hinweis:** Enc-Events sind keine Mailbox-DFs; der Posteingang mergt Indexer + Package-Events (H.22 Rest Ist 2026-11-27). Alltag weiter oft **Mailbox** (zuverlässiger bei Offline/Historie).

| Kanal / Ziel | Persistenz | Wer sieht was? |
|--------------|------------|----------------|
| **1:1 Privat** | Event oder Mailbox | Nur Gesprächspartner (`0x`) |
| **Gruppenchat** | Team-Broadcast (Mailbox) | **1× TX** in Team-Mailbox; alle mit gleicher Team-Object-ID |
| **Pinnwand** | meist Klartext | Alle mit gleicher `PACKAGE_ID`; Schreiben nur autorisierte `0x` |
| **Server · Einsatz** | Mailbox | Alle auf diesem Knoten (`MAILBOX_ID`) |
| **Team / Privat** | Mailbox | Object-ID kennen; **aktiv** unter **Einstellungen → Meine Mailboxen** |

Doku: `docs/SENDEWEGE-KANAL-MAILBOX-UEBERSICHT.md`, `docs/TEAM-MAILBOXES.md`, `docs/MAILBOX-BEGRIFFE-UND-NUTZUNG.md`, `docs/DEPLOY-MOVE-M2c-TEAM-BROADCAST.md`.

**Auf Chain löschen (Rebate):** Posteingang → Zeile **⋯** → **Auf Chain löschen (Rebate)** — nur bei Mailbox-Zeilen (Badge **Mailbox** oder **Team-Broadcast**). Entfernt den Dynamic-Field-Eintrag on-chain und gibt Storage-Gas zurück.

| Art | Wer darf purgen? | Hinweis |
|-----|------------------|---------|
| **1:1 pairwise** | **Nur** Sender oder Empfänger | TTL = Metadaten, kein Fremd-Burn nach Ablauf (Move `move-test`, Redeploy nötig) |
| **Team-Broadcast** | **Nur** Original-Sender | Team-Mailbox-Object-ID; Badge **Team-Broadcast** |

Ganzes Private-Mailbox-Object: **Einstellungen → Meine Mailboxen** → Aufräumen / `purge_private_mailbox`. Team-Mailbox als Ganzes wird on-chain **nicht** zerstört — nur einzelne Broadcasts purgen.

**Voraussetzung:** Move-Package mit `purge_team_plaintext_broadcast` (siehe `docs/DEPLOY-MOVE-M2c-TEAM-BROADCAST.md`).

**Ziel-Postfach (Kontakt):** Im Composer kann pro Kontakt ein anderes Postfach gewählt werden; die **Empfänger-Wallet** (`0x`) bleibt unverändert — es ändert sich nur die Mailbox-Object-ID für den Submit.

---

## Posteingang

**Navigation:** Dashboard-Kachel **Nachrichten** → Chat. Desktop (Telegram-Muster): links **Chats**, rechts **Posteingang** + darunter **Composer** nur in der rechten Spalte. **Telefonbuch** über `[+]` im Composer, Sidebar oder Kontakt-Detail.

| Funktion | Beschreibung |
|----------|--------------|
| **Aktualisieren** | Nur **App-Header rechts neben Tresor** (nicht in der Posteingang-Leiste). Lädt Status **und** Posteingang neu; Toast „Aktualisieren…“ / „Posteingang aktualisiert“. Test: eine neue Chain-/TG-Nachricht senden → tippen → Zeile erscheint (auch wenn die Liste vorher schon voll wirkte). |
| **Kategorien / Filter** | z. B. Direkt, Klartext (Pinnwand), Gruppe — je nach Kanal und Rolle. |
| **Antworten** | Menü an der Zeile — übernimmt **Kanal** und **Sendepfad** in den Composer (1:1, Gruppe, Funk, Pinnwand, Telegram). |
| **Anheften** | Pinnwand-Posts lokal oben halten (`sessionStorage`). |
| **Handshake-Anfragen** | Grüner Streifen oben: **Annehmen**, **Als Partner**, **Löschen**. Badge in der Posteingang-Toolbar und an der Dashboard-Kachel. |
| **Badges** | **Mailbox**, **Team-Broadcast** — unterscheidet Speicherart on-chain. |
| **Chat** (Toggle) | Schlanke Blasen + Datum einmal/Tag; bei **Alle** Absendername. Detail-Liste bleibt Default (Badges/Explorer). Pref lokal. |
| **Optionen** | Wire/PWMSG · Hash & Prüfen · **Export Nachrichtenverlauf** · **Datei-Paket (.morg-pkg)** · **Passwort-JSON öffnen** · (Experten) **Chain / Warteschlange** · Chat · Sicherheit. Paket-Inhalt → Archiv-Sheet, nicht normale Liste. |
| **On-Chain / NFT** | Unter Optionen (Chain-Pfad), nicht eigene Leiste. |

### Export Nachrichtenverlauf (Details)

- **Standard-Umfang:** gesamter Posteingang (alle Mailboxen + Telegram-Journal). Passphrase-Nachrichten werden freigeschaltet, wenn die Passphrase lokal gemerkt ist — sonst bleibt Wire. Scope/Inhalt im Dialog wählbar.
- **Medien-Galerie:** Start nur sichtbare Inbox-Zeilen; ältere Medien über „Gesamten Verlauf scannen“. Nur MORG-Wire (nicht Telegram-Cloud). Passphrase-Medien nach lokalem Freischalten.
- **JSON/TXT-Vollhistorie** lädt zuerst den gesamten Verlauf von Chain/Indexer — kann länger dauern (Status „Lade Posteingang…“); nicht abbrechen, bis der Speichern-Dialog kommt.
- **Passwort-JSON öffnen** und **Chain / Warteschlange** (Verankern, Tangle-Inventar, Offline-Queue) sitzen unter **Optionen**, nicht im Export-Dialog.

**Offline-Warteschlange:** Bei fehlender Basis werden Sends lokal gequeued; Aufruf auch unter Optionen → Chain / Warteschlange.

---

## Kontakte (Import und Export, JSON)

**Telefonbuch** (Sheet/Dialog) ist die zentrale Oberfläche zum Anlegen, Bearbeiten und Zuordnen von Kontakten (Name, `0x`, Mesh, Mailbox-Slots pro Kontakt). Namen aus dem Telefonbuch erscheinen auch in **Gruppe verwalten** (Anzeige und Eingabe der Mitglieder).

### Kontakt anlegen (Telefonbuch-Dialog)

| Feld | Pflicht | Hinweis |
|------|---------|---------|
| **Name** | empfohlen | Anzeige in Sidebar und Posteingang |
| **IOTA-Adresse (0x…)** | ja, außer nur Telegram | Für Online-Send und Handshake |
| **Meshtastic Node-ID** | nein | Für Sendepfad Funk (`!…`) |
| **Telegram Chat-ID** | ja ohne 0x | Nur Telegram-Hinweise; speicherbar ohne Wallet |
| **Postfach-ID** | nein | Unter „Erweitert“ — ein on-chain Postfach (Privat); Team/Einsatz/Puffer nur für Experten |

**QR-Code scannen** übernimmt Wallet + optional Postfach aus Peering-QR. Composer **„Speicher auf der Chain“**: Event (flüchtig) · Privat/Einsatz/Team · **Zwischenlager** (Puffer-Schublade — **keine** Explorer-Tarnung). Detail: **`docs/KONTAKT-MAILBOX-VIER-SLOTS-ZIELBILD.md`**. **Stealth/`slot_tag`:** Spec **`docs/STEALTH-SLOT-TAG-SPEC.md`** — Implementierung/UI noch geparkt. **R1-Kurier** = geparkt.

**Telefonbuch → Kontakte verteilen** (Boss/Kommandant) bietet schnelle Datei-Aktionen oberhalb der Kontaktliste:

| Aktion | Format | Hinweis |
|--------|--------|---------|
| **Importieren** | `initialProfile` | Schreibt ins Telefonbuch (Backend-Kontaktdatei), **nicht** die volle Telefonbuch-Struktur mit allen Mesh-Feldern |
| **Exportieren** | `initialProfile` v1 | Gleiches Schema wie Import |
| **Funk · Node-IDs sichern** | Passwort-JSON (Export/Import) | Am **Ende** des Telefonbuchs eingeklappt — verschlüsselte 0x↔Meshtastic-Zuordnung für Gerätewechsel; **nicht** dasselbe wie `initialProfile` |

Details zu JSON-Formaten und Helfer-ZIP: siehe unten und **Einsatzleitung → Helfer einrichten** (`docs/EXPORT-ASSISTENT-REFERENZ.md`).

### Akzeptierte Import-JSON-Formen

1. **Root `initialProfile`:** Objekt mit `version: 1` und `contacts[]` (auch verschachtelt in Handoff-`jsonConfig` / Device-JSON aus einer ZIP).
2. **Direkt:** `{ "version": 1, "contacts": [ … ] }` — gleiche Struktur wie Export.

**Kontakt-Eintrag (minimal):**

```json
{
  "name": "Medic",
  "address": "0x…64 hex…",
  "roleTags": ["Medic"]
}
```

Optional auf Root-Ebene: `deploymentChannelTag`, `offlineBriefing`, `validUntil`, `metadata` (siehe `docs/API-INITIAL-PROFILE.md`).

**Abweichungen / nicht über initialProfile:**

- **Volles Telefonbuch** (alle Slots, Labels, versteckte Einträge): **Funk · Node-IDs sichern** (Telefonbuch, eingeklappt) oder manuell — Export „Kontakte“ erzeugt bewusst nur `initialProfile`.
- **Handoff-ZIP** für Helfer: **Einsatzleitung → Helfer einrichten** — Profil, Rechte, Partner, Team (`docs/HANDOFF-ZIP-ENCRYPTION.md`).
- **`npm run bundle:messenger`:** Entwickler-Standalone-Ordner — **kein** Ersatz für Handoff-ZIP.

---

## Einsatzleitung — Orientierung {#einsatzleitung-orientierung}

Wo welche Funktion liegt (Messenger, Boss):

| Thema | Ort |
|--------|-----|
| **Team-Übersicht** (provisionierte Helfer, Seeds, Roster, Team-Postfächer) | **Einsatzleitung → Mein Team** |
| **Seed erneut anzeigen** (Registry, nur Boss) | **Mein Team → Provisionierte Helfer** |
| **Helfer ↔ Messenger-Gruppe** zuordnen | **Mein Team → Provisionierte Helfer** (Dropdown) oder im Schnell-Assistenten |
| **Handoff-ZIP** (Profil, Rechte, Partner, Team) | **Einsatzleitung → Helfer einrichten** |
| **Neues Helfer-Handy** (Seed + Handoff-ZIP + QR) | **Helfer einrichten** → **Neues Gerät** → Seed + QR |
| **TTL / Purge** für bestehende Geräte | **Helfer einrichten** → **Bestehende Geräte** |
| **PWA im WLAN** (nur App installieren) | **Helfer einrichten** → **WLAN-QR** (neben ZIP/IOTA) |
| **Move-Upgrade / Chain-Status** | **Einstellungen → IOTA → Package & Move-Upgrade** (nicht mehr unter Einsatzleitung → Erweitert) |
| **Kontakte** anlegen, Import/Export JSON, verschl. Backup | **Telefonbuch** (`[+]` im Composer, Sidebar, Kontakt-Detail) |
| **Team-/Private-Mailboxen** aktiv setzen | **Einstellungen → Meine Mailboxen** |
| **Nachrichten-Forensik** (Verlauf JSON/TXT, Medien-ZIP) | **Posteingang → Optionen → Export Nachrichtenverlauf…** — Vollhistorie kann **länger laden** (Chain/Indexer), bevor die Datei speicherbar ist |
| **Handoff importieren** (Helfer-Gerät) | **Einstellungen → Handoff importieren** (oder Posteingang bei IOTA-Zustellung) |

**Nicht verwechseln:** `npm run bundle:messenger` = Entwickler-Standalone auf dem Server — **kein** Ersatz für die Helfer-Handoff-ZIP.

---

## Handoff: .env, Move und Package {#handoff-env-move-und-package}

### Kurzantwort

| Begriff | Was ist das? | Pro Helfer neu? |
|---------|----------------|-----------------|
| **`.env` im Handoff-ZIP** | Geräte-Konfiguration: `ROLE`, `ROLE_ID`, Partner-Adressen, Mailbox-Object-IDs, RPC, `PACKAGE_ID`-Verweis, PSK-Hinweise | **Ja** — jeder Export erzeugt eine **eigene** `.env` (oder verschlüsselte `handoff.morg.enc`) für **dieses** Zielprofil |
| **Move-Package (`PACKAGE_ID`)** | On-Chain-Vertrag / Einsatz-Instanz auf IOTA — gemeinsame „Move-Umgebung“ | **Nein** — normalerweise **dieselbe** `PACKAGE_ID` wie beim Boss (alle Helfer im **gleichen** Einsatz) |
| **Mailboxen auf der Chain** | Objekte (Server-, Team-, Private-IDs), die Nachrichten speichern | **Nein** — vom Boss (oder Betrieb) **angelegt**; der Helfer bekommt nur die **IDs und Rechte** in seiner `.env` |
| **Helfer einrichten** (Handoff-ZIP) | UI zum Bündeln: Profil + Partner + Team-Postfächer → ZIP | Erzeugt **kein** neues Move-Deploy, nur Konfiguration + README |

### Muss jeder Helfer eine eigene `.env` bekommen?

**Ja**, wenn Rolle, Partner, Team-Postfächer oder Rechte (`ROLE_ID`, Capabilities) **unterschiedlich** sind — oder wenn du bewusst getrennte Presets (Helfer vs. Führer vs. Spezial) ausrollst.

**Gleiche** `.env` für mehrere Geräte ist nur sinnvoll, wenn sie **identisch** provisioniert werden sollen (selten; Passwort-Schutz trotzdem pro Auslieferung empfohlen).

### Muss jeder Helfer ein eigenes Move-Package?

**In der Regel nein.** Alle im **selben Einsatz** teilen sich `PACKAGE_ID` (und die vom Boss konfigurierten Registry-/Mailbox-Strukturen). Nur bei **einem anderen** on-chain Einsatz (anderes deploytes Package) wählt der Boss in **Erweiterte Technik** eine abweichende `PACKAGE_ID` — das ist Expert-Fall, nicht Standard.

### Ablauf (Boss)

1. Move/Mailbox-Struktur auf dem **Boss-PC** betreiben.
2. **Helfer einrichten:** Profil + **Rechte** (Matrix / Medic / Reporter) → Team & Partner → **ZIP** / **IOTA**; neues Handy → **Seed + QR**; App installieren → **WLAN-QR** (ohne Handoff).
3. **Bestehende Geräte:** TTL/Purge → **Handoff** im selben Panel.

Weiter: `docs/HANDOFF-IMPORT-UX.md`, `docs/HANDOFF-ZIP-ENCRYPTION.md`, `docs/API-EINSATZ-ROLE-TEMPLATES.md`.

**Helfer einrichten / Handoff-ZIP:** `docs/EXPORT-ASSISTENT-REFERENZ.md` · **Move on-chain (nur Messenger):** `docs/MOVE-MESSENGER-KONFIGURATION.md` · **Alle `.env`-Keys in den Einstellungen:** `docs/ENV-MESSENGER-EINSTELLUNGEN-REFERENZ.md` · Laientext gesamt: `docs/ENV-ERKLAERUNG.md`

---

## Einsatzleitung (Boss): WLAN-QR vs. Handoff

| Funktion | Zweck |
|----------|--------|
| **WLAN-QR** | PWA im LAN installieren (`install-qr`, Schema `mi`); LAN-IP via **`GET /api/lan-install-urls`**. **Keine** Rolle, **keine** Kontakte. |
| **Helfer einrichten** | Handoff-ZIP: Rolle, `ROLE_ID`, Capabilities, Partner, Team-Mailboxen, optional verschlüsselt. |
| **Einsatz-Vorlagen** | Dropdown / „Als Vorlage speichern“ im Experten-Block — `.morgendrot-einsatz-templates.json` (`docs/API-EINSATZ-ROLE-TEMPLATES.md`). |

Zielbild: `docs/EINSATZ-HELFER-EINRICHTEN-ZIELBILD.md`

---

## Gruppenchat

**Kurz:** Lokale **Gruppenliste** + gefilterter **Posteingang** (Union aller Mitglieder) + **Hybrid** aus IOTA-Archiv und Funk-Echtzeit. Kein Telegram-Gruppenraum — bewusst anderes Modell (`docs/GRUPPENCHAT-ZIELBILD.md`).

### Gruppe einrichten und verwalten

In der Chat-**Sidebar** Abschnitt **Gruppen**:

- Button **Verwalten** (auch ohne bestehende Gruppe) → Sheet „Gruppe verwalten“
- Zahnrad an der Gruppenzeile (Handy-tauglich; Doppelklick weiterhin)
- Im Gruppenkanal: Sidebar **Verwalten** / Zahnrad (nicht Optionen — dort absichtlich kein Doppel-Eintrag)

Dort: Name, Mitglieder, **Team-Postfach**, **Team-Key** erzeugen/rotieren (Enc-Broadcast).

Im Sheet **Gruppe verwalten** (blockiert den Nachrichtenfluss nicht):

1. **Gruppe wählen** oder **Neue Gruppe** (leere Mitgliederliste).
2. **Gruppenname** (z. B. „Einsatz Alpha“).
3. **Mitglieder** — je Zeile oder Komma:
   - **Name aus Telefonbuch** (wird intern als `0x` gespeichert), oder
   - **`0x` + 64 Hex** direkt.
   - Button **Mitglieder aus Telefonbuch** — mehrere Kontakte übernehmen.
4. **Team-Postfach (Pflicht für Chain):** Team-Mailbox **wählen** oder (Boss) **neu erstellen**. Die **Object-ID** an alle Mitglieder weitergeben (Handoff, Kopieren, QR). Ohne Team-Postfach: kein Team-Broadcast on-chain.
5. Optional **Funk-Gruppenkanal (Meshtastic Secondary):** Kanalindex **0–7**, Kanalname, PSK-Ref — muss zur Meshtastic-App passen.
6. **Gruppe speichern**.

**Handoff:** Beim Boss-Export kann **`MESSENGER_GROUP_HANDOFF`** (Gruppe + Team-Postfach) in der ZIP liegen — siehe `docs/EXPORT-ASSISTENT-REFERENZ.md`.

### Posteingang

Alle Mitglieder sehen Nachrichten der Gruppe im gefilterten Posteingang (1:1-Dialoge der Mitglieder **plus** Team-Broadcast-Zeilen mit Badge **Team-Broadcast**).

### Senden (Composer)

| Modus | Sendepfad | Persistenz | Verhalten |
|-------|-----------|------------|-----------|
| **Unverschlüsselt** | **online** | **Mailbox** | **1× Team-Broadcast** in Team-Postfach (günstig; früheres N× pairwise entfernt) |
| **Unverschlüsselt** | **funk** | — | Klartext an Gruppe (Secondary-Kanal / Mitglieder im Mesh) |
| **Verschlüsselt** | **online** | Mailbox | **Noch kein** Team-Broadcast — je Mitglied Handshake nötig; Hinweis in UI |
| **Verschlüsselt** | **funk** | — | **Deaktiviert** — Verschlüsselung nur über online |

**Verschlüsselung umschalten:** Im Sheet **Gruppe verwalten** oder im **Konversations-Menü** (⋮, Verschl./Klar). Wechsel zu Unverschlüsselt bei aktivem Schloss: Warnhinweis (Klartext on-chain).

### Handshake in der Gruppe

Im Sheet **Gruppe verwalten** unter **Verschlüsselt:** Liste **Handshake pro Mitglied** (Senden / Annehmen). Peering-QR wie bei 1:1 (Sidebar **Ich** oder Handshake-Leiste).

### Was Gruppenchat **nicht** ist

- **Kein** gemeinsamer Chain-Thread ohne Team-Postfach (ohne M2c war es N× pairwise — **ersetzt** durch Team-Broadcast).
- **Kein** Ersatz für **Pinnwand** (Brett mit autorisierten Sendern).
- **Verschlüsselter Team-Broadcast** on-chain: Backlog § H.22 / Gruppen-E2EE.

---

## Pinnwand einbinden

**Gemeinsam** braucht ihr dieselbe Move-Instanz (`PACKAGE_ID`). Online-Klartext: Empfänger = **Broadcast-Adresse** aus `/api/status` (wenn `ENABLE_BROADCAST_PINNWAND` + `BROADCAST_PINNWAND_ADDRESS` gesetzt). **Sendepfad:** Pinnwand läuft über **Online (IOTA)** — Meshtastic-Primary-Broadcast ist kein Ersatz (keine Sender-Autorisierung, anderer Kanal). Für Funk-Gruppenchat: Kanal **Gruppe** + Secondary Channel in der Meshtastic-App (Handbuch § Sendepfad).

**Posteingang:** Filter **„Klartext“** für Pinnwand-Ketten; **Anheften** über Menü ⋯ an der Nachricht (lokal, `sessionStorage`). Spezifikation: `docs/BROADCAST-PINNWAND.md`.

---

## Handshake Vertrauen und Risiken

**Adresse prüfen:** Vor **Handshake starten** oder **`/connect`** die **Partner-`0x`-Adresse** verifizieren (Tippfehler, Phishing, falsches Clipboard). Ein Handshake mit der **falschen** Adresse liefert ein **ECDH-Geheimnis mit dem Falschen** — der Chat/Mailbox-Kanal ist dann nicht mit dem gewollten Partner vertraulich.

**Mailbox ≠ Tresor:** Nach erfolgreichem Handshake kann der Partner im Rahmen der **Mailbox** mit dir kommunizieren — **Tresor**, operative Daten und **On-Chain-Berechtigungen** sind **separat** abzusichern.

**Coins und Fernausführung:** Der Messenger ersetzt **keine** Wallet-Policy. Wenn am Node (oder angebundenem Client) **automatische Ausführung** empfangener Befehle aktiv ist (z. B. Listener mit **`ENABLE_AUTO_EXECUTE`** o. Ä.), kann ein missbräuchlicher Partner im Extremfall **Schaden bis zu fern ausgelösten Transfers** erzeugen — im Projekt README u. a. als Warnung vor **„sende X coins“**-Szenarien beschrieben. **Standard:** keine stillen Transfers ohne explizite, verstandene Konfiguration.

---

## Funk Klartext Einsatzmodus

**Meshtastic-Klartext (LongFast / Text):** Standard-Meshtastic-Text — **ohne** Morgendrot-Mesh-v2 und **ohne** `/connect`. **An alle:** Broadcast im Primary-Kanal (Haken „an Node-ID“ aus) — **nur unverschlüsselt**, Kanal **1:1**. **An einen Knoten:** Ziel-Node (`!…`) mit Haken „an Node-ID senden“.

**Nur Klartext + „funk“:** **Verschlüsselung** läuft über den **Online/IOTA-Pfad** — nicht über den Funk-Composer (bei aktivem Schloss wechselt die UI entsprechend).

**Expert-Option Kanalindex (0–7):** Im Composer (`[+]` → Mesh-Optionen) oder in **Gruppe verwalten** optional ein **Meshtastic-Kanalindex** setzen. **Leer** = Geräte-Default (typisch Primary). Ein falscher Index kann dazu führen, dass Empfänger im Team nichts sehen.

**Policy (UI):** Verschlüsselter LoRa-Funk ist in Morgendrot **deaktiviert**. Für Ende-zu-Ende: Sendepfad **online** mit verbundenem Partner (Handshake/`/connect`).

**Heltec koppeln:** Unter **Funk & Geräte** (Setup) **Bluetooth verbinden** / **USB verbinden** — der Browser zeigt die Geräteliste. Kein Web Bluetooth: Chrome/Edge; bei Brave ggf. `brave://flags`.

---

## Funk-Kontext Telefonbuch und Mesh-Export

**Telefonbuch Funk** (Setup → Funk & Geräte): Speichert im **Kontaktverzeichnis**, welche **IOTA-Adresse (`0x…`)** zu welcher **Meshtastic Node-ID (`!…`)** gehört.

| Feld | Zweck |
|------|--------|
| **0x… (64 Hex)** | IOTA-/Mailbox-Adresse des Kontakts — für Anzeige im Posteingang, Handshake/Online, Telefonbuch. **Nicht** die LoRa-Zieladresse beim Senden. Für Broadcast („An alle“) brauchst du **keine** 0x im Nachrichtenfeld. |
| **!… Node-ID** | Funk-ID wie am Radio — erscheint im Telefonbuch und kann im Composer unter **„An Node-ID senden“** als Ziel gewählt werden (getrennt vom 0x-Feld). |

**Mesh-Export / Import** (passwortgeschütztes JSON-Bundle): Alle gespeicherten Funk-Zuordnungen (0x, Node-ID, optional BLE-UUID) **verschlüsselt** auf einen anderen Rechner oder ins Handy übertragen — z. B. nach Gerätewechsel oder für QR-Handoff im Feld. Passwort min. 8 Zeichen; Export erzeugt JSON, Import merged ins lokale Telefonbuch.

---

## Pfad 4 LoRa und eigene Verankerung

Nach erfolgreichem **Klartext-Funk**: optionale Kopie per **Klartext-Mailbox** an **deine MY_ADDRESS** (Tangle) + optionale **Forensic-Attestation**. Unterstützt **Kurztext** sowie **LoRa-Bildzweiteiler (LUMA/CHROMA)** als Klartext-Funk; **kein** App-Mesh-v2-Versand. **Nicht** unterstützt in diesem Pfad: **Audio**, **.txt**, **IOTA-Kompaktbild** direkt.

---

## Package-ID / Vertrag und Posteingang

Steuerung unter **Einstellungen → IOTA → Expertenmodus** (nicht in der Nachrichten-Toolbar).

| Aktion | Wirkung |
|--------|---------|
| **Temporär anzeigen** | Posteingang nur für diese Move-Package-ID — Server bleibt unverändert |
| **Dauerhaft wechseln** | wie **`/set-package-id`** |
| **Zurück zum aktiven Vertrag** | Temp-Filter aus |

Bei mehreren Package-IDs in `.env` und **package-id-history** liest der Posteingang (ohne Temp-Filter) eine **Event-Union** — Betreiber-Konfiguration.

**Filter:** Richtung, Verschl./Klartext, Medien. **Medien** = Export → Galerie. **Chain-Text** = Mailbox/Adresse oder Object-ID; PWMSG dort mit Passphrase. **PWMSG entschlüsseln** = out-of-band. **Hash & Prüfen** = SHA-256. NFT: Wallet.

---

## .morg-pkg (Paket-Archiv)

**Posteingang → Optionen → Datei-Paket (.morg-pkg):** ECDH-Offline-Paket für einen **verbundenen** Kontakt.

| Aktion | Bedeutung |
|--------|-----------|
| **Empfänger** | Volle **0x-Adresse** eintippen oder Vorschlag/Chip — muss in der **peerMap** sein (Handshake/Connect). **Ich** = Self-Handshake (wie verschlüsselte Nachricht an dich) |
| **.morg-pkg erstellen…** | Dateien wählen → verschlüsselte `.morg-pkg`-Datei zum Weitergeben |
| **Import: .morg-pkg → Archiv** | Entschlüsseln (Tresor + Handshake zum Absender) → **Paket-Archiv** |
| **Paket-Archiv** | Importierte Bundles; Einzeldateien öffnen/weiterleiten |

**Wer öffnet `.morg-pkg`?** Nur wer den ECDH-Schlüssel hat (gewählter Partner bzw. du bei Self). Telefonbuch allein reicht nicht — Connect nötig. Klartext-Export bleibt Nachrichten-⋯.

**Zeilen-⋯:** Export JSON · Export Text · Medien (wenn Marker) — flach im Menü (kein Untermenü). Kein ECDH — das bleibt Optionen → .morg-pkg erstellen.

**Unbekannte Adresse:** Sidebar **Direktchats → Adresse…** — leeres Empfängerfeld, Fokus Composer.

---

## Heltec, Web Bluetooth und Mesh-Posteingang

**Verbindung:** **Bluetooth verbinden** nutzt die Meshtastic-Bibliothek (**`TransportWebBluetooth`**) — der Browser zeigt die System-**Bluetooth-Geräteliste**. **USB am PC** optional über **USB verbinden** (Serial). **Brave** hat Web Bluetooth oft standardmäßig aus — **`brave://flags`** aktivieren oder **Chrome/Edge** nutzen; **sicheren Kontext** beachten (HTTPS oder `localhost`).

**Eingehende** Texte und **`PRIVATE_APP`** Binary v2 erscheinen im **Posteingang** (Zuordnung über Adress-Fingerprint). **Export/Import:** Mesh-Metadaten inkl. **`bleUuid`**-Reserve.

---

## Nachrichten FAQ (2026-11-26)

### 1) Wo / wie viele Funk- und Telegram-Nachrichten?

| Kanal | Speicher | Cap |
|-------|----------|-----|
| **Funk** | Browser **localStorage** `morgendrot.meshLocalMessages.v1` (+ RAM) | **max. 200** Zeilen (ältere fallen weg) |
| **Telegram** | Server-Journal `.morgendrot-telegram-journal.json` | bis **2000**; UI-Merge typ. weniger |
| **IOTA** | Chain/Mailbox + kurzer Offline-Cache | Pagination (kein Mesh-200) |

**„Nur ~7 sichtbar, obwohl 200 — und Alle / kein Filter?“** Häufigste Ursachen **ohne** Partner-Filter:

1. **LoRa-Bild / S-ARQ:** Dutzende `MORG_SEG_V1`-Segmente werden zu **einer** Posteingangs-Zeile kollabiert (plus NAK-Zeilen ausgeblendet). 200 Segmente ≠ 200 Bubbles.  
2. Archiv hat wirklich nur ~7 **Chat**-Texte; „200“ oft = **Zeichenlimit** Composer oder Cap-Zahl.  
3. Kanalindex **0–7** = Kanäle, nicht Nachrichtenanzahl.

Zum Prüfen: Browser-DevTools → Application → localStorage → `morgendrot.meshLocalMessages.v1` (Array-Länge).

### 2) Datei/Bild über Telegram?

**Default / Klingel:** nur Text; ohne Ack oft nur **`[Bild-Anhang]`**.

**Composer-Sendepfad Telegram + Bild (Ist 2026-11-26):** Checkbox **„unverschlüsselt auf Telegram-Servern“** → dann echtes `sendPhoto` (Cap ~1,5 MB). Ohne Haken kein Bild-Send. **Kein E2EE** — wer Privatsphäre will: IOTA/Funk.

### 3) Bot in Telegram-Gruppe — wo ist die Gruppe?

**Heute:** Sidebar-Eintrag erscheint erst nach **lokaler Mitgliedschaft** (Join-Karte / Chat-ID bestätigen) — **nicht** automatisch, nur weil der Bot in TG hinzugefügt wurde. Gruppen-Chat-ID in Einstellungen allein reicht für Alarme, nicht für Chat-Zeile.

**Wunsch (Backlog):** Auto-Eintrag wenn Bot der Gruppe beitritt (`my_chat_member` / Config) — weiterhin **Alarm/Hinweis**, kein Voll-Gruppenchat.

### 4) Text „📩 Morgendrot / von ich:“ ändern?

**Nein (Ist).** Prefix hardcoded.

### 5–6) „Gruppe verwalten“ pro Sendepfad?

**Ist:** Sheet mit Tabs **IOTA** / **Funk** / **Telegram** (ein Datensatz). Composer wählt den Transport. Telegram-Tab = Hinweis; Alarm-Setup = Einstellungen → Telegram (kein Bot-Gruppenchat). Edition kann den Telegram-Tab ausblenden.

**Spec:** `docs/H16-GRUPPE-JE-SENDEPFAD-SPEC.md` (S0–S2 Ist).

---

*Stand: 2026-11-26 — Burn-Abschnitt + FAQ Funk/Telegram/Gruppen; zuvor Zeilen-⋯ / Handoff / NFT.*
