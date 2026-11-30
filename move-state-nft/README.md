# state_nft — Variante A (lebende Zustands-NFTs)

Eigenes Move-Package. **ImageNFT** (`morgendrot_nft`) und **messaging** (`move-test`) bleiben unberührt.

## API (kurz)

| Entry | Wer | Wirkung |
|-------|-----|---------|
| `mint` | Sender | AddressOwner-NFT, `version=0` |
| `update_state` | Object-Owner (`&mut`) | `state_value` / `status_code` / `note`, `version++`, Event |
| `update_ui` | Object-Owner | `ui_bytes`, `version++`, Event |
| `burn` | Object-Owner | destroy + Event |

Caps: `kind`≤64, `name`≤128, `ui_bytes`≤16000, `note`≤512. Historie = Events, kein on-chain Log-Vektor.

## Tests

```bash
npm run test:move:state-nft
```

## Testnet (2026-11-30)

| | |
|--|--|
| **Package-ID** | `0x162888ee4910b1ec9ca9adb84414fa868725981f77a45fd7fec15745d219de29` |
| **UpgradeCap** | `0x9d5da1d27c1b23bf8277613c3174f273d8f826ff68fcb6b68fedbf2a6941464f` |
| Netz | `testnet-grpc2` |

Default in der App: `STATE_NFT_PACKAGE_ID_DEFAULT` (`state-nft-package.ts`). Optional Override: localStorage `morgendrot.stateNft.packageId.v1`.

## UI (A.2)

Evidence-/NFT-Dialog → Handeln → **Zustands-NFT** (`StateNftPanel`).

## Noch nicht

- Variante B (Shared + IssuerCap)
- Owner-Galerie-Query parallel zu ImageNFT
- Mainnet-Publish
