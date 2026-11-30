# F0 Secrets-Hygiene (Report)

**Stand:** 2026-11-30  
**Gate:** `npm run check:secrets` → schreibt `docs/F0-SECRETS-REPORT.json`

## Ziel

Zero-Leak für getrackte Artefakte — **kein** Refactor von Vault/Crypto. Nur Pfadregeln + Report.

## Ist

| Bereich | Urteil |
|---------|--------|
| `.gitignore` | `.env`, `.morgendrot-secrets*`, `*.mnemonic.local`, ffmpeg-Binaries, `exports/*.zip`, EXE-C-Bäume (`messenger-desktop-exe-c-*`, `iota-messenger-exe-c-prod`) |
| Templates | `env/roles/*.env`, `env/monitor.env` = öffentliche ROLE/UI-Flags — **OK** getrackt |
| EXE-C Bundle | Secrets-free (nur `.env.example`); Nutzerdaten unter `%APPDATA%\Morgendrot-Messenger\` |

## Nicht-Ziel

- Secrets „wegrefactoren“ ohne Go  
- Inhaltsscan von `.env` (würde Klartext in Logs ziehen)  
- Wallet-/H.25a-Freeze anfassen

## Nächster Schritt

`npm run check:secrets` vor Release / nach großen Export-Änderungen.
