# F1 Inventar-Report (lesend, kein Split)

**Stand:** 2026-11-29  
**Scope:** eigene Quelldateien unter `src/`, `frontend/frontend/`, `frontend/app/`, `packages/`, `scripts/`, `tools/`  
**Ausgeschlossen:** `node_modules/`, `.next/`, `exports/`, `dist/`, `coverage/`, `*.test.*` / `*.spec.*`  
**Regel:** Inventar lesend. **F2 Teil-Ist 2026-11-30:** Paket 1–3 — Evidence-Preview/Modes; Mesh-Picker/Drag/Evidence-Helfer; `settings-copy-row` + `iota-hex-input` + `chat-message-plain-ui` + `morg-pkg-toolbar-labels`. Weitere Splits nur nach Go.

---

## 1. Volumen (Ist)

| Metrik | Wert |
|--------|------|
| Quelldateien (ohne Tests) | **1333** |
| Summe Zeilen | **~193 550** |
| Dateien ≫ **300** Zeilen | **150** |
| Dateien ≫ **800** Zeilen | **27** |
| Dateien ≫ **1500** Zeilen | **9** |

---

## 2. Top 25 nach Zeilen (Split-Kandidaten für F2)

| Zeilen | Datei | Verdacht / Notiz |
|-------:|-------|------------------|
| 4441 | `src/chain-access.ts` | Backend-Schwergewicht; F2 nur mit klarer Scheibe |
| 3221 | `src/api-server.ts` | Route-Monolith |
| 2750 | `frontend/.../chat-view-evidence-image-viewer.tsx` | UI-Riese |
| 2160 | `src/config.ts` | Env/CFG — vorsichtig |
| 1867 | `frontend/.../chat-view-main-content.tsx` | Chat-Orchestrierung |
| 1729 | `frontend/.../chat-view-send-panel.tsx` | Send-UI |
| 1612 | `src/messenger-nest/messenger-command-handler.ts` | Nest-Commands |
| 1533 | `frontend/.../use-chat-view-handle-send.ts` | Send-Hook |
| 1512 | `frontend/.../use-dashboard-session.ts` | Session/Status |
| 1398 | `frontend/.../chat-message-body.tsx` | Message-Render |
| 1359 | `frontend/.../chat-view-inbox-toolbar.tsx` | Toolbar |
| 1346 | `frontend/.../chat-view-pulse-settings.tsx` | Pulse |
| 1165 | `scripts/run-tests.ts` | Test-Runner (kein UI-Split-Ziel) |
| 1147 | `frontend/.../use-chat-view-inbox-local-ui.ts` | Inbox-UI-State |
| 1146 | `src/ai-copilot.ts` | AI — Edition ggf. randständig |
| 1138 | `frontend/.../boss-handoff-export-panel.tsx` | **Boss/Handoff** — IOTA-Edition: Caps `hide*` |
| 1088 | `frontend/.../use-meshtastic-ble.ts` | Funk |
| 1079 | `frontend/.../chat-view-inbox-list.tsx` | Inbox-Liste |
| 1028 | `frontend/.../messenger-dashboard.tsx` | Dashboard-Shell |
| 996 | `frontend/.../onboarding-inline-step-panels.tsx` | Onboarding |
| 950 | `scripts/apk-cdp-common.mjs` | APK/CDP-Hilfen |
| 928 | `frontend/.../lock-view.tsx` | Lock — nicht Kern IOTA-Messenger |
| 872 | `src/ai-intent-matcher.ts` | AI |
| 857 | `frontend/.../boss-device-provision-wizard.tsx` | **Boss-Provisioning** |
| 818 | `src/messenger-nest/messenger-fetch.ts` | Nest-Fetch |

Weitere ≫800: `chat-view-relay-submit-button.tsx`, `chat-view-group-panel.tsx`.

---

## 3. Offensichtlich „Alt“ / Namensverdacht (kein Lösch-Auftrag)

Nur **Namen**/Nähe zu Archiv — viele sind **lebende** Features (Backup, Wipe, Mesh-Archiv), keine toten Dateien:

| Pfad | Einschätzung |
|------|----------------|
| `src/shared/*-archive.ts` (+ Tests) | Session-/Wire-Archiv — **aktiv**, kein Dead-Code-Claim |
| `frontend/.../mesh-local-archive.ts` | Mesh-Archiv — aktiv |
| `frontend/.../direct-session-keys-archive.ts` | aktiv |
| `frontend/.../morg-pkg-*-archive*` | Package-Archiv-Ports — aktiv |
| `frontend/.../settings-vault-backup-section.tsx` | Backup-UI — aktiv |
| `frontend/.../phonebook-mesh-backup-panel.tsx` | aktiv |
| `frontend/.../privacy-lock-wipe.ts` / `einsatz-end-cache-wipe.ts` | Wipe-Pfade — aktiv |
| `boss-handoff-export-panel.tsx` / `handoff-import-panel.tsx` / `boss-device-provision-wizard.tsx` | **Vollprodukt**; Edition blendet per Caps aus — Dateien bleiben für Morgendrot |

**Kein automatisches Löschen** aus diesem Report.

---

## 4. Abgrenzung Build-/Git-Noise (nicht Inventar)

EXE-C erzeugt große Bäume unter `exports/iota-messenger-exe-c-prod/` und `exports/messenger-desktop-exe-c-*/` sowie `frontend/.next/` (inkl. `standalone`). Das gehört **nicht** ins F1-Zeilenbudget und ist in `.gitignore` nachzuziehen (siehe Arbeitsstand EXE-C).

---

## 5. Empfohlene F2-Reihenfolge (nur Vorschlag, wartet auf Go)

1. **UI-Extraktion** an den größten Chat-Dateien (`chat-view-main-content`, `chat-view-send-panel`, `chat-view-evidence-image-viewer`) — reine Komponenten-Splits, kein Verhaltenswechsel.  
2. **Hooks** `use-chat-view-handle-send` / `use-dashboard-session` nur wenn UI-Splits allein nicht reichen.  
3. **`src/api-server.ts` / `chain-access.ts`** bewusst **später** (höheres Regressionsrisiko, PC-Phase-Stabilität).

---

## 6. Nicht Teil von F1

- Kein Refactor, kein Delete, kein EXE-Rebuild in diesem Dokument.  
- Produkt-Caps (SOS/Handoff ausblenden) und `.env`-Edition: eigene Scheibe / EXE-C-Fix, nicht F2-Split.
