# state_nft — Variante A (lebende Zustands-NFTs)

Eigenes Move-Package. **ImageNFT** (`morgendrot_nft`) und **messaging** (`move-test`) bleiben unberührt.

## API (kurz)

| Entry | Wer | Wirkung |
|-------|-----|---------|
| `mint` | Sender | AddressOwner-NFT, `version=0` |
| `update_state` | Object-Owner (`&mut`) | `state_value` / `status_code` / `note`, `version++`, Event |
| `update_ui` | Object-Owner | ersetzt `ui_bytes` (ein Stück ≤ 16000), `version++`, Event |
| `append_ui` | Object-Owner | hängt ein Stück ≤ 16000 an, gespeichert bis 200000, `version++`, Event |
| `burn` | Object-Owner | destroy + Event |

Caps: `kind`≤64, `name`≤128, ein Aufruf `ui`≤16000, gespeichert ≤200000, `note`≤512. Historie = Events, kein on-chain Log-Vektor.

Datei, die der Nutzer wählt: bis **16 000 B** ohne Rahmen, darüber mit Rahmen `MORGST1` (45 B) bis **199 955 B**. Fotos legt der Minter auf **48 KB** (drei Stücke). Verschlüsselt muss der Geheimtext in dieselben 200 000 B passen; der Client lehnt vorher ab.

Kosten auf Testnet, grob je 16-KB-Stück: etwa **0,31 IOTA** (davon ~0,12 Speicherhinterlegung, kommt beim Vernichten zurück, und ~0,18 Rechenkosten). Ein Update schreibt die ganze Karte neu. Günstig zum Ändern: **ein Stück, unter 16 KB** (~0,3 IOTA). Foto-Sweetspot: **48 KB**, Mint plus eine Änderung zusammen etwa 2 IOTA. Das Wallet-Budget pro Stück ist auf 0,5 IOTA gedeckelt; abgebucht wird nur der Nettobetrag.

## Tests

```bash
npm run test:move:state-nft
```

## Testnet (2026-11-30)

| | |
|--|--|
| **Stamm-Package (Objekt-Typ)** | `0x162888ee4910b1ec9ca9adb84414fa868725981f77a45fd7fec15745d219de29` |
| **Call-Package (Version 2, 2026-12-02)** | `0xcfd4222d740c5978e524e1899cae92ffa9f7a8424e763f8c02b97caa2e702834` |
| **UpgradeCap** | `0x9d5da1d27c1b23bf8277613c3174f273d8f826ff68fcb6b68fedbf2a6941464f` |
| Netz | `testnet-grpc2` |
| Upgrade-TX | `Cf6kWVY2QzgNdE1cDvyKRM6tiXCp74vVFtJkw6noeARG` |

Default in der App: `STATE_NFT_PACKAGE_ID_DEFAULT` (`state-nft-package.ts`). Optional Override: localStorage `morgendrot.stateNft.packageId.v1`.

## UI (A.2)

Evidence-/NFT-Dialog → Handeln → **Zustands-NFT** (`StateNftPanel`).

## Noch nicht

- Variante B (Shared + IssuerCap)
- Mainnet-Publish
