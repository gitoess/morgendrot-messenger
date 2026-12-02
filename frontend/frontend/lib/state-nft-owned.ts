/**
 * Eigene StateNfts per getOwnedObjects (StructType) — getrennt von ImageNFT-Galerie.
 */
import { createDirectIotaClient } from '@morgendrot/core/iota'
import { getConfiguredDirectIotaRpcUrl } from '@/frontend/lib/direct-iota-rpc'
import { isIotaRelayOnlyMode } from '@/frontend/lib/direct-iota-plain-submit'
import { getDirectIotaSessionSignerAddress } from '@/frontend/lib/direct-iota-mnemonic-session'
import { getStateNftCallPackageId, getStateNftPackageId, stateNftStructType } from '@/frontend/lib/state-nft-package'
import { parseStateNftFields, type StateNftFields } from '@/frontend/lib/state-nft-view'

const HEX64 = /^0x[a-fA-F0-9]{64}$/i
const LS_LAST = 'morgendrot.stateNft.lastObjectId.v1'

export function readLastStateNftObjectId(): string {
  if (typeof window === 'undefined') return ''
  try {
    const t = window.localStorage.getItem(LS_LAST)?.trim() ?? ''
    return HEX64.test(t) ? t.toLowerCase() : ''
  } catch {
    return ''
  }
}

export function writeLastStateNftObjectId(id: string): void {
  if (typeof window === 'undefined') return
  try {
    const t = id.trim().toLowerCase()
    if (!HEX64.test(t)) window.localStorage.removeItem(LS_LAST)
    else window.localStorage.setItem(LS_LAST, t)
  } catch {
    /* ignore */
  }
}

export type OwnedStateNftRow = Pick<StateNftFields, 'objectId' | 'name' | 'kind' | 'stateValue' | 'version'>

export async function listOwnedStateNfts(limit = 20): Promise<
  { ok: true; items: OwnedStateNftRow[] } | { ok: false; error: string }
> {
  if (isIotaRelayOnlyMode()) {
    return { ok: false, error: 'Braucht Direkt-RPC (nicht „Nur Morgendrot-API“).' }
  }
  const rpc = getConfiguredDirectIotaRpcUrl()
  if (!rpc) return { ok: false, error: 'Keine Direkt-RPC-URL.' }
  const owner = getDirectIotaSessionSignerAddress()
  if (!owner || !HEX64.test(owner)) {
    return { ok: false, error: 'Kein Session-Signer — Tresor entsperren.' }
  }
  let structType: string
  try {
    structType = stateNftStructType()
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
  try {
    const client = createDirectIotaClient({ rpcUrl: rpc })
    const callPkg = getStateNftCallPackageId()
    const typePkg = getStateNftPackageId()
    const types = [structType]
    if (callPkg && typePkg && callPkg !== typePkg) types.push(`${callPkg}::state_nft::StateNft`)
    const pages = await Promise.all(
      types.map((type) =>
        client.getOwnedObjects({
          owner,
          limit: Math.max(1, Math.min(50, limit)),
          filter: { StructType: type },
          options: { showContent: true, showType: true },
        })
      )
    )
    const page = { data: pages.flatMap((p) => p.data || []) }
    const items: OwnedStateNftRow[] = []
    const seen = new Set<string>()
    for (const row of page.data || []) {
      const d = row.data as
        | {
            objectId?: string
            type?: string
            content?: { fields?: Record<string, unknown>; type?: string }
          }
        | undefined
      if (!d?.objectId || seen.has(d.objectId)) continue
      seen.add(d.objectId)
      const parsed = parseStateNftFields(
        d.objectId,
        d.type || d.content?.type || '',
        d.content?.fields
      )
      if (!parsed) continue
      items.push({
        objectId: parsed.objectId,
        name: parsed.name,
        kind: parsed.kind,
        stateValue: parsed.stateValue,
        version: parsed.version,
      })
    }
    return { ok: true, items }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
