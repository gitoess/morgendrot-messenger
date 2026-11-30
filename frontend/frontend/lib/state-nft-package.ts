/**
 * Package-ID für Variante-A Zustands-NFTs (`move-state-nft`).
 * ImageNFT / messaging bleiben getrennt. Nach Publish: ID hier oder per LS setzen.
 */

const HEX64 = /^0x[a-fA-F0-9]{64}$/i

/** Testnet-Publish 2026-11-30 (`move-state-nft`). LS-Override bleibt möglich. */
export const STATE_NFT_PACKAGE_ID_DEFAULT =
  '0x162888ee4910b1ec9ca9adb84414fa868725981f77a45fd7fec15745d219de29'

const LS_OVERRIDE = 'morgendrot.stateNft.packageId.v1'

export function readStateNftPackageIdOverride(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(LS_OVERRIDE)?.trim() ?? ''
  } catch {
    return ''
  }
}

export function writeStateNftPackageIdOverride(id: string): void {
  if (typeof window === 'undefined') return
  try {
    const t = id.trim()
    if (!t) window.localStorage.removeItem(LS_OVERRIDE)
    else window.localStorage.setItem(LS_OVERRIDE, t)
  } catch {
    /* ignore */
  }
}

/** Gültige Package-ID oder leer (noch nicht published / nicht gesetzt). */
export function getStateNftPackageId(): string {
  const o = readStateNftPackageIdOverride()
  if (HEX64.test(o)) return o.toLowerCase()
  const d = STATE_NFT_PACKAGE_ID_DEFAULT.trim()
  if (HEX64.test(d)) return d.toLowerCase()
  return ''
}

export function assertStateNftPackageId(explicit?: string): string {
  const raw = (explicit || getStateNftPackageId()).trim().toLowerCase()
  if (!HEX64.test(raw)) {
    throw new Error(
      'Keine state_nft Package-ID. Nach `iota client publish` die ID unter Zustands-NFT eintragen (localStorage).'
    )
  }
  return raw
}

export function stateNftStructType(packageId?: string): string {
  const pkg = assertStateNftPackageId(packageId)
  return `${pkg}::state_nft::StateNft`
}
