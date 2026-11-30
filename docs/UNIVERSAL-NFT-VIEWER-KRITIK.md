# Universal / Gated NFT Viewer — kritische Einordnung

**Stand:** 2026-11-30  
**Lab-Datei:** `C:\Users\damast\Desktop\viewer_gated.html` (gehärtet)  
**Messenger-Ist:** ImageNFT/`image_data` → JPEG/PNG/WebP + `MORGIMGE1` (`evidence-onchain-image*`, Evidence-Viewer). **Kein** HTML-iframe-Pfad.

---

## Urteil

**„Alles lesen“ als Messenger-Kern: nein.** Sinnvoll als **Lab-Viewer** und später als **schmale Scheibe** (HTML/SVG sandbox + bestehende Bilder). Nicht als Big-Bang-Universalrenderer (Wasm/EXE/ROM/glTF/VC-Verify).

---

## Was an der Idee stimmt

| Punkt | Bewertung |
|-------|-----------|
| HTML-NFTs **nie** ins Messenger-Haupt-DOM | **Pflicht** — nur `iframe sandbox="allow-scripts"` **ohne** `allow-same-origin` |
| Flexible Feld-Extraktion (`image_data`, Attribute, parts, DFs) | Nützlich; Messenger kennt heute vor allem `image_data` / URL |
| Client-AES für on-chain Ciphertext | Bereits Ist (`MORGIMGE1`) — **kein** paralleles `ENC:v1` im Produkt |
| Zero-Dep Lab-HTML | Gut für Prototyp / Offline-Demo |

---

## Was nicht hält / gefährlich war

| Claim / Code (vor Härte) | Kritik |
|--------------------------|--------|
| SVG per `innerHTML` ins Parent | **XSS** (`onload` / `<script>` in SVG) — behoben: SVG nur in Sandbox-iframe |
| VC-Felder roh in HTML | XSS + Badge „GÜLTIG“ ohne Signaturprüfung — jetzt: textContent + „Anzeige unverifiziert“ |
| Wallet-Gating via Prompt-Adresse | **Spoofbar** — kein Signatur-Beweis; nur UX-Filter (Label klar) |
| `ENC:v1` vs Messenger | Parallelwelt zu `MORGIMGE1` — Lab ok, **nicht** mischen |
| EXE/Wasm/ROM „nativ rendern“ | Im Code oft nur Download; als Produkt = **Malware-Vektor** — Messenger-Default: **raus** |
| Marketing „alles“ (glTF-Renderer, Wasm-instantiate, PDF, GIF…) | Im Lab **überzeichnet**; ehrlich: HTML/SVG/Bilder/ABC/Text/Binär-Warnung |

---

## Messenger — umgesetzt (2026-11-30, dünne Scheibe)

1. Button **„Im Lab-Viewer öffnen“** → `/lab/viewer-gated.html?id=…` (`lab-nft-viewer.ts`).  
2. Mint: Raster + Lab-MIME in `image_data` (Cap bleibt); Parse akzeptiert Lab-MIME.  
3. Anhängen IOTA: Textwire für html/svg/md/json/abc — **kein** EXE/PDF/Wasm.  
4. Crypto: **`MORGIMGE1`** — kein `ENC:v1` im Messenger.

## Nicht in dieser Scheibe

Wasm-instantiate, EXE-Mint, „ohne Limit“, Mint-UI im Lab, React-UniversalViewer — siehe **Zukunftsvisionen** in `docs/IDEEN-BACKLOG.md`.

---

## Abgrenzung Ist

Siehe `docs/EVIDENCE-IMAGE-AND-NFT-ATTRIBUTES.md`.
