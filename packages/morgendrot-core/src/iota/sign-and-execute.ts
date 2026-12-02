import type { IotaClient } from '@iota/iota-sdk/client'
import type { Signer } from '@iota/iota-sdk/cryptography'
import type { Transaction } from '@iota/iota-sdk/transactions'

export type DirectSignAndExecuteResult = {
  digest?: string
  status?: string
  /** Bei failure: MoveAbort / InsufficientGas / … aus effects.status.error */
  errorDetail?: string
  /** Aus effects.gasUsed — z. B. Burn-Toast Storage-Rebate. */
  gasSummary?: { storageRebate?: string; storageCost?: string; computationCost?: string }
  /** effects.created — beim Mint die neue Object-ID, ohne zweiten RPC. */
  createdObjectIds?: string[]
}

function parseEffectsStatus(resp: unknown): string | undefined {
  const e = (resp as { effects?: { status?: unknown } })?.effects?.status
  if (e == null) return undefined
  if (typeof e === 'string') return e.trim().toLowerCase()
  if (typeof e === 'object' && e !== null) {
    const o = e as Record<string, unknown>
    if (typeof o.status === 'string') return o.status.trim().toLowerCase()
    if (typeof o.type === 'string') return o.type.trim().toLowerCase()
  }
  return undefined
}

function parseEffectsErrorDetail(resp: unknown): string | undefined {
  const e = (resp as { effects?: { status?: unknown } })?.effects?.status
  if (!e || typeof e !== 'object') return undefined
  const o = e as Record<string, unknown>
  if (typeof o.error === 'string' && o.error.trim()) return o.error.trim()
  if (o.error != null) {
    try {
      return JSON.stringify(o.error)
    } catch {
      return String(o.error)
    }
  }
  return undefined
}

/** Erfolg wenn Digest da und Status fehlt, success oder submitted (IOTA-SDK-Varianten). */
export function isDirectChainExecutionSuccess(digest: string | undefined, status: string | undefined): boolean {
  const d = (digest ?? '').trim()
  if (!d) return false
  const st = (status ?? '').trim().toLowerCase()
  if (!st) return true
  return st === 'success' || st === 'submitted'
}

const HEX64 = /^0x[a-fA-F0-9]{64}$/

/** Object-IDs aus effects.created der signAndExecute-Antwort. */
export function createdObjectIdsFromExecuteResponse(resp: unknown): string[] {
  const created = (resp as { effects?: { created?: unknown[] } })?.effects?.created
  if (!Array.isArray(created)) return []
  const ids: string[] = []
  for (const item of created) {
    if (!item || typeof item !== 'object') continue
    const o = item as { objectId?: unknown; reference?: { objectId?: unknown } }
    const raw = o.reference?.objectId ?? o.objectId
    if (typeof raw === 'string' && HEX64.test(raw.trim())) ids.push(raw.trim().toLowerCase())
  }
  return ids
}

function parseEffectsGasSummary(resp: unknown): DirectSignAndExecuteResult['gasSummary'] | undefined {
  const gu = (resp as { effects?: { gasUsed?: Record<string, unknown> } })?.effects?.gasUsed
  if (!gu || typeof gu !== 'object') return undefined
  const out: NonNullable<DirectSignAndExecuteResult['gasSummary']> = {}
  if (gu.storageRebate != null) out.storageRebate = String(gu.storageRebate)
  if (gu.storageCost != null) out.storageCost = String(gu.storageCost)
  if (gu.computationCost != null) out.computationCost = String(gu.computationCost)
  if (out.storageRebate == null && out.storageCost == null && out.computationCost == null) return undefined
  return out
}

export async function signAndExecuteTransactionWithSigner(opts: {
  client: IotaClient
  transaction: Transaction
  signer: Signer
}): Promise<DirectSignAndExecuteResult> {
  const resp = await opts.client.signAndExecuteTransaction({
    transaction: opts.transaction,
    signer: opts.signer,
    options: { showEffects: true as const },
  })
  const digest = (resp as { digest?: string })?.digest
  const status = parseEffectsStatus(resp)
  const errorDetail = parseEffectsErrorDetail(resp)
  const gasSummary = parseEffectsGasSummary(resp)
  const createdObjectIds = createdObjectIdsFromExecuteResponse(resp)
  return {
    digest,
    status: status || (digest ? 'success' : undefined),
    ...(errorDetail ? { errorDetail } : {}),
    ...(gasSummary ? { gasSummary } : {}),
    ...(createdObjectIds.length ? { createdObjectIds } : {}),
  }
}
