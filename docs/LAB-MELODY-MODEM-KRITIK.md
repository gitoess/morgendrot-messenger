# Lab: Melody-Modem (Data-over-Audio) — kritische Einordnung

**Stand:** 2026-11-30 (v4)  
**App:** `frontend/public/lab/iota_melody_modem_v4.html` (&lt;16 000 B Pure-Arg) · Lab-Viewer `/lab/viewer-gated.html`

---

## Urteil

**Als Lab-HTML-NFT + Air-Gap-/Chat-Opus-Demo: ja (v3).**  
**Als Messenger-Kern: nein.**

---

## v4 — kompakt

| Thema | v4 |
|-------|-----|
| Größe | Strikt **&lt;16 000 B** (Mint Pure-Arg) |
| Opus | MediaRecorder 16 kbps + **OK für Chat / Zu groß** vs. 10752 |
| Tempo | Preset **Opus-Safe** |
| Offen | **Fletcher-16** statt 8-Bit-XOR |
| Optional PW | AES-CTR + 4-B-Salt + **16-Bit-MAC** (Lab; ≠ MORGIMGE1/GCM) |
| Scale-Header / Mic | wie v3; Lab-Viewer `allow="microphone"` |

---

## Was stimmt

| Claim | Bewertung |
|-------|-----------|
| HTML unter ImageNFT-Cap | **OK** — zusätzlich **Pure-Arg ≤16384** (v3 ~12 KB) |
| Zero-Dep, Sandbox ohne same-origin | **OK** |
| Opus-Export für Chat-Audio-Pfad | **OK wo MediaRecorder Opus kann** (Chrome/Firefox typisch; Safari prüfen) |
| On-Chain = App; Payload = Melodie | **OK** |

---

## Was weiter gilt / Grenzen

| Thema | Kritik |
|-------|--------|
| Opus-Größe | Lange Texte / „Sicher“-Tempo können Cap überschreiten — UI warnt |
| Raum/Funk „fehlerfrei“ | CRC = Bitfehler-Hinweis, keine Garantie |
| ScriptProcessor/Intervall-Mic | Lab-Qualität |
| Fremde HTML-NFTs + Mic | Abhör-Risiko |

---

## Drei Wege (v3)

1. **NFT minten** → Lab-Viewer — Ist.  
2. **Opus/Ogg anhängen** (Messenger) — v3-Ziel; WAV weiter eher extern.  
3. **Lautsprecher→Mikrofon** — Lab; Mic-Permission.

---

## Verwandt

„Enc-NFT an Kontakt“-One-Click: `docs/NFT-SEND-TO-CONTACT-KRITIK.md` (Handshake-Pflicht, kein Lab-auto-MORGIMGE1).
