# GitHub-Lizenz-Audit (gitoess)

**Stand:** 2026-11-30 · `gh repo list` / API

| Repo | Visibility | GitHub license | Urteil |
|------|------------|----------------|--------|
| **morgendrot-messenger** | **Public** | AGPL-3.0 | **OK** für NLnet/EXIST-OSS-Linie; Dual-Licensing in `COMMERCIAL-LICENSING.md` / `NOTICE` |
| **iota-messenger** | **Private** (seit 2026-11-30) | GitHub zeigte zuvor AGPL | **OK Visibility**; optional proprietäre `LICENSE` im Repo nachziehen |
| **ticket-app** | **Private** | — | OK (intern) |

## Kritische Einordnung

1. **Public + „All rights reserved / Non-commercial only“** geht **nicht** zusammen mit AGPL: AGPL *ist* kommerziell nutzbar unter Copyleft. Entweder FLOSS (AGPL) oder proprietär/privat — nicht beides in einer irreführenden LICENSE.
2. **Dual-Licensing** (AGPL öffentlich + kommerzielle Lizenz vom Urheber) ist sinnvoll und mit Förder-FLOSS vereinbar; braucht Copyright-Kontrolle / CLA bei Fremdbeiträgen.
3. **iota-messenger** public-AGPL = Community-Fork-Optik, nicht klare kommerzielle Zusatz-Linie.

## Maßnahmen

- [x] Morgendrot: `NOTICE` + geschärftes `COMMERCIAL-LICENSING.md` + `POSITIONING.md`
- [x] `iota-messenger` → **private** (Visibility)
- [x] `iota-messenger`: proprietäre `LICENSE` (All rights reserved) + `package.json` → `UNLICENSED`
- [ ] Optional: CLA-Vorlage für Fremdbeiträge an Morgendrot (Dual-Licensing langfristig)
