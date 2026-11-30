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

## Noch nicht

- On-chain Publish / Package-ID in der App
- Lab/Galerie-UI (Schritt A.2)
- Variante B (Shared + IssuerCap)
