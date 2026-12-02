# Alpha-EXE — Morgendrot Messenger (Windows Portable)

**Stand:** 2026-11-28 · Scheibe A/B **Live PASS** · UI = **Next-Messenger** (wie `npm run dm`)

## Was du bekommst

| Scheibe | Artefakt | Doppelklick |
|---------|----------|-------------|
| **A** | `exports/messenger-desktop-exe/Morgendrot-Messenger-Portable.exe` | Electron-Fenster |
| **B** | gleicher Build + klare Voraussetzungen | Start ohne `npm start` tippen |
| **C** | Standalone-Portable mit eingebettetem Bundle | **Scheibe 1 Ist** (Build-Pipeline `desktop:exe:c`), Verteilen nach Smoke |

**UI:** Electron öffnet **Next auf Port 3341** (Messenger-Dashboard) — **nicht** die Lite-UI (`ui/index.html` am API-Port). Intern startet `main.cjs` API (:3342) + `frontend` `dev:messenger:localhost` (:3341), analog zu `npm run dm`.

## Ehrliche Voraussetzungen (kein Schönreden)

Die Portable-`.exe` startet **Electron** und darin API + Next (`main.cjs`). Braucht weiterhin:

1. **Node.js** im PATH (wie bisher für `npm run dm`), und  
2. das **Morgendrot-Repo** mit `frontend/` (npm install dort + Root) — siehe `morgendrot-messenger-desktop/main.cjs` → `getRepoRoot()`.

Das ist **kein** vollständiger Offline-Installer mit eingebettetem Node (**Scheibe C** — bewusst nicht jetzt).

## Bauen

```bash
# Im Repo-Root: Dependencies Desktop inkl. electron-builder
cd morgendrot-messenger-desktop
npm install
npm run dist:win-portable
```

Oder Root: `npm run desktop:exe` (falls Script gesetzt).

Ausgabe: **`exports/messenger-desktop-exe/Morgendrot-Messenger-Portable.exe`**

## Test (Abnahme Scheibe A/B)

1. Node installiert (`node -v`).  
2. Repo mit gültiger `.env` / Tresor wie für `npm run dm`.  
3. Artefakt bauen falls fehlt: `npm run desktop:exe` → `exports/messenger-desktop-exe/Morgendrot-Messenger-Portable.exe`.  
4. **EXE nicht verschieben** — sie muss unter `exports/messenger-desktop-exe/` (im Repo-Baum) bleiben, damit `main.cjs` das Repo findet (`PORTABLE_EXECUTABLE_DIR` → 2 Ebenen hoch).  
5. Doppelklick Portable-EXE → „Messenger startet …“ → **Next-Messenger** (gleiche UI wie `npm run dm`).  
6. Tresor entsperren; kurz Posteingang/„Ich“ prüfen.  
7. Fenster schließen → API + Next sollen enden.

**Hinweis:** EXE = Start-Ritual fürs Repo (kein eingebettetes Node/Next-Bundle). Ports **3342** (API) und **3341** (Next) müssen frei sein — laufendes `npm run dm` vorher beenden.

**Wenn Doppelklick „nichts“ tut:** oft hängt noch eine alte Instanz ohne Fenster (Single-Instance-Lock). Task-Manager: `Morgendrot-Messenger*` beenden, dann erneut starten. Ab 2026-11-28: Repo-Suche auch über Portable-Exe-Pfad (kein stiller Crash mehr bei Temp-Entpackung).

## Alternativen ohne EXE-Build

- `morgendrot-messenger-desktop/Start-Messenger.bat` (nach `npm install` dort)  
- `npm start` im Desktop-Ordner  

## Abnahme

**2026-11-28 Live PASS** (User): Unlock → normale Next-Messenger-UI (Posteingang/Sendepfade). Logbuch: `TEST-RUN-LOGBOOK.md`.

## Nicht-Ziel jetzt (Scheibe C)

Code-Signing · Auto-Update · NSIS-Installer ohne Node · Einbettung kompletter Node-Runtime · Verteilen an Tester ohne Repo.

## EXE C — Production-Standalone (iota-messenger only)

Ziel: **kein Repo nötig** zur Laufzeit. Bundle = Next **`output: 'standalone'`** + pruned Backend (ohne Vitest/ESLint/Dev-Tools). Kein `app.asar` (Dep-Mismatch vermeiden).

Build:

```bash
npm run desktop:exe:c
```

(`prepare:desktop:exe:c` → `scripts/prepare-exe-c-next-bundle.mjs` → `exports/iota-messenger-exe-c-prod`)

Artefakt (lokal):

- `exports/messenger-desktop-exe-c-v13/win-unpacked/IOTA-Messenger.exe` (zum Testen)
- Portable: `exports/messenger-desktop-exe-c-v13/IOTA-Messenger-Standalone-Portable.exe`

**Verteilen:** GitHub Release-Tag **`exe-c-v13`** (Asset `IOTA-Messenger-Standalone-Portable.exe`) — **nicht** die EXE ins Git committen.

Hinweise:

- Nutzerdaten: **`%APPDATA%\Morgendrot-Messenger\`** — `.env` **bleibt erhalten**; Erststart aus iota-messenger-`.env.example`. Null-`PACKAGE_ID`/`MAILBOX_ID` werden aus dem Example nachgezogen (keine Secrets).
- Build-Pflicht: **`NEXT_PUBLIC_PRODUCT_ID=iota-messenger`** (sonst Caps = Morgendrot → SOS/Handoff sichtbar).
- Laufzeit: Next Production **:3341**, API :3342. Die Bereitschaftsprüfung fragt **`127.0.0.1`**, nicht nur `localhost` (auf manchen Windows-PCs ist localhost nur IPv6). Sind 3341/3342 von Windows gesperrt, nimmt der Start das nächste freie Paar. Fenster: einmalige Navigation, sobald API und UI antworten.
- `asar: false` · Locales `de`/`en-US` · Bundle ohne TypeScript-Package/Maps.
- Unpacked groß durch Electron-Runtime; Portable ~100 MB. Artefakt (lokal): **`…-exe-c-v13`**. v12 bleibt das vorherige Release.
- Alte `…-c-v2` … `…-c-v11` = Wegwerf. Edition: `MESSENGER_EDITION=iota-messenger`.
- Einstellungen → IOTA: „Wo senden?“ / Gas über `shouldUseManagedNetworkSettings` (Edition = an).