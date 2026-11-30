# Commercial licensing & Dual-Licensing — Morgendrot Messenger

**Stand:** 2026-11-30  
**Kein Rechtsrat** — Projektpolitik; bei Förderanträgen/Verträgen Anwalt hinzuziehen.

---

## 1. Öffentliche Linie (Förder-tauglich)

Der **öffentliche** Code in diesem Repository steht unter der **GNU Affero General Public License v3.0 or later** (`LICENSE`, SPDX: `AGPL-3.0-or-later`).

Das ist die Linie für **Hobby, Forschung, Community und Förderkontexte** (z. B. NLnet / EXIST-taugliche Open-Source-Anforderungen): Copyleft inkl. Netz-Nutzung (AGPL §13).

**Wichtig (ehrlich):** AGPL erlaubt auch **kommerzielle Nutzung**, sofern die AGPL-Pflichten erfüllt werden (u. a. Corresponding Source bei Netzwerkangebot). „Kommerziell“ ≠ automatisch verboten unter AGPL.

---

## 2. Dual-Licensing (Urheber-Recht)

Der/die **alleinige(n) Urheber** behalten sich vor, **dieselbe** Software (oder abgeleitete Editionen) **zusätzlich** unter einer **eigenen kommerziellen Lizenz** zu vertreiben — parallel zur AGPL-Ausgabe.

| Angebot | Für wen | Wirkung |
|---------|---------|---------|
| **AGPL-3.0-or-later** (dieses Repo) | Community / Förder / AGPL-konforme Nutzung | Copyleft, Quellpflicht bei Netz-Service |
| **Kommerzielle Lizenz** (schriftlich) | Kunden, die **ohne** AGPL-Copyleft einbetten/hosten/white-labeln wollen | Ausnahme von AGPL-Pflichten laut Vertrag |

Das ist das übliche Dual-Licensing-Modell (Copyright-Inhaber lizenziert zweimal).  
NLnet-üblich: eine FLOSS-Lizenz schließt **zusätzliche** (auch proprietäre) Lizenzen durch denselben Rechteinhaber **nicht** aus.

### Beiträge Dritter

Dual-Licensing bleibt nur sauber, wenn neue Beiträge unter CLA / Copyright-Zuweisung stehen (sonst kein Relicensing der Fremdanteile). Bis dahin: Beiträge nur annehmen, wenn der CLA-Pfad klar ist — oder Beiträge unter AGPL belassen und kommerzielle Editionen nur aus **eigenem** Code pflegen.

---

## 3. Was eine kommerzielle Lizenz typischerweise abdeckt

Schriftliche Erlaubnis vom Copyright-Inhaber für u. a.:

- Verkauf / White-Label / Embedded in Closed-Source
- SaaS / Managed Hosting **ohne** AGPL-Quelloffenlegungspflicht
- Hersteller-/Sales-Bundles (`Morgendrot-Messenger-verkauf` u. Ä.) — **nicht** Teil öffentlicher Hobby-Releases

Anfrage: GitHub-Issue auf [gitoess/morgendrot-messenger](https://github.com/gitoess/morgendrot-messenger) (Organisation, Jurisdiktion, Use-Case, Seats/Geräte).

---

## 4. Editionen / Zusatz-Repos

| Repo / Produkt | Erwartung |
|----------------|-----------|
| **morgendrot-messenger** (dieses Repo) | **Public** + **AGPL-3.0-or-later** |
| **iota-messenger** / kommerzielle Ableger | **Private** und/oder eigene proprietäre Lizenz („All rights reserved“ / vertraglich) — **nicht** still public-AGPL als „kommerzielles Produkt“ |
| Rein interne Tools | Private |

Siehe auch: `docs/POSITIONING.md`, `docs/HOBBY-RELEASE-POLICY.md`, `DISCLAIMER.md`.
