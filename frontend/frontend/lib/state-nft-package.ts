/**
 * Package-ID für Variante-A Zustands-NFTs (`move-state-nft`).
 * ImageNFT / messaging bleiben getrennt. Nach Publish: ID hier oder per LS setzen.
 */

const HEX64 = /^0x[a-fA-F0-9]{64}$/i

/** Stamm-Package (Objekt-Typ), Testnet-Publish 2026-11-30. Bleibt nach Upgrades. */
export const STATE_NFT_PACKAGE_ID_DEFAULT =
  '0x162888ee4910b1ec9ca9adb84414fa868725981f77a45fd7fec15745d219de29'

/** Call-Package für Move-Aufrufe. Upgrade 2026-12-02, Version 2 (`append_ui`). */
export const STATE_NFT_CALL_PACKAGE_ID_DEFAULT =
  '0xcfd4222d740c5978e524e1899cae92ffa9f7a8424e763f8c02b97caa2e702834'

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
  const o = readStateNftPackageIdOverride().trim().toLowerCase()
  const origin = STATE_NFT_PACKAGE_ID_DEFAULT.trim().toLowerCase()
  const call = STATE_NFT_CALL_PACKAGE_ID_DEFAULT.trim().toLowerCase()
  if (HEX64.test(o) && o !== call) return o
  return HEX64.test(origin) ? origin : ''
}

/**
 * MoveCall-Ziel. `append_ui` liegt nur auf dem Upgrade-Package.
 * Ein gespeicherter Stamm (`0x1628…`) darf den Aufruf nicht dorthin zurückbiegen.
 */
export function getStateNftCallPackageId(): string {
  const o = readStateNftPackageIdOverride().trim().toLowerCase()
  const origin = STATE_NFT_PACKAGE_ID_DEFAULT.trim().toLowerCase()
  const call = STATE_NFT_CALL_PACKAGE_ID_DEFAULT.trim().toLowerCase()
  if (HEX64.test(o) && o !== origin) return o
  return HEX64.test(call) ? call : origin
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
