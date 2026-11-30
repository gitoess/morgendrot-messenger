/**
 * Direkt-RPC Actions für state_nft — ImageNFT-Mint-Pfad unberührt.
 */
import {
  attachGasPaymentForOwner,
  createDirectIotaClient,
  isDirectChainExecutionSuccess,
  signAndExecuteTransactionWithSigner,
} from '@morgendrot/core/iota'
import { getConfiguredDirectIotaRpcUrl } from '@/frontend/lib/direct-iota-rpc'
import { isIotaRelayOnlyMode } from '@/frontend/lib/direct-iota-plain-submit'
import {
  getDirectIotaSessionSigner,
  getDirectIotaSessionSignerAddress,
} from '@/frontend/lib/direct-iota-mnemonic-session'
import { formatDirectIotaSubmitError } from '@/frontend/lib/direct-iota-error-messages'
import { assertStateNftPackageId } from '@/frontend/lib/state-nft-package'
import {
  buildBurnStateNftTransaction,
  buildMintStateNftTransaction,
  buildUpdateStateNftTransaction,
  buildUpdateStateNftUiTransaction,
} from '@/frontend/lib/state-nft-txb'
import { fetchStateNftFields, type StateNftFields } from '@/frontend/lib/state-nft-view'

const GAS_BUDGET = 40_000_000n
const HEX64 = /^0x[a-fA-F0-9]{64}$/i

export type StateNftActionResult =
  | { ok: true; digest: string; objectId?: string }
  | { ok: false; error: string }

async function prepare(): Promise<
  | {
      ok: true
      client: ReturnType<typeof createDirectIotaClient>
      signer: NonNullable<ReturnType<typeof getDirectIotaSessionSigner>>
      sender: string
      packageId: string
    }
  | { ok: false; error: string }
> {
  if (isIotaRelayOnlyMode()) {
    return { ok: false, error: 'Braucht Direkt-RPC (nicht „Nur Morgendrot-API“).' }
  }
  const rpc = getConfiguredDirectIotaRpcUrl()
  if (!rpc) return { ok: false, error: 'Keine Direkt-RPC-URL.' }
  const signer = getDirectIotaSessionSigner()
  const sender = getDirectIotaSessionSignerAddress()
  if (!signer || !sender) return { ok: false, error: 'Kein Session-Signer — Tresor entsperren.' }
  try {
    const packageId = assertStateNftPackageId()
    return { ok: true, client: createDirectIotaClient({ rpcUrl: rpc }), signer, sender, packageId }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

function coerceHex64(raw: unknown): string | undefined {
  if (typeof raw === 'string') {
    let t = raw.trim().toLowerCase()
    if (!t.startsWith('0x') && /^[a-f0-9]{64}$/.test(t)) t = `0x${t}`
    return HEX64.test(t) ? t : undefined
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    return coerceHex64(o.id ?? o.objectId ?? o.bytes ?? o.value)
  }
  return undefined
}

async function resolveCreatedStateNftId(
  client: ReturnType<typeof createDirectIotaClient>,
  digest: string
): Promise<string | undefined> {
  try {
    const tx = (await client.getTransactionBlock({
      digest,
      options: { showEvents: true, showObjectChanges: true },
    } as Parameters<typeof client.getTransactionBlock>[0])) as {
      events?: Array<{ type?: string; parsedJson?: Record<string, unknown> }>
      objectChanges?: Array<{ type?: string; objectType?: string; objectId?: string }>
    }
    for (const ev of tx.events || []) {
      if (!/::state_nft::StateNftMinted$/i.test(String(ev.type || ''))) continue
      const id = coerceHex64(ev.parsedJson?.id ?? ev.parsedJson?.object_id ?? ev.parsedJson?.objectId)
      if (id) return id
    }
    for (const ch of tx.objectChanges || []) {
      if (String(ch.type || '').toLowerCase() !== 'created') continue
      if (!/::state_nft::StateNft$/i.test(String(ch.objectType || ''))) continue
      const id = coerceHex64(ch.objectId)
      if (id) return id
    }
  } catch {
    /* ignore */
  }
  return undefined
}

async function exec(
  build: (sender: string, packageId: string) => ReturnType<typeof buildMintStateNftTransaction>
): Promise<StateNftActionResult> {
  const prep = await prepare()
  if (!prep.ok) return prep
  try {
    const txb = build(prep.sender, prep.packageId)
    await attachGasPaymentForOwner(prep.client, txb, prep.sender, GAS_BUDGET)
    const out = await signAndExecuteTransactionWithSigner({
      client: prep.client,
      transaction: txb,
      signer: prep.signer,
    })
    if (!isDirectChainExecutionSuccess(out.digest, out.status)) {
      return {
        ok: false,
        error: `Chain-Status: ${out.status || 'kein Digest'}${out.errorDetail ? ` — ${out.errorDetail}` : ''}`,
      }
    }
    const objectId = await resolveCreatedStateNftId(prep.client, out.digest!)
    return { ok: true, digest: out.digest!, objectId }
  } catch (e) {
    return { ok: false, error: formatDirectIotaSubmitError(e) }
  }
}

export async function mintStateNft(input: {
  kind: string
  name: string
  stateValue: number
  statusCode: number
  note?: string
  uiText?: string
}): Promise<StateNftActionResult> {
  const uiBytes = new TextEncoder().encode(input.uiText || '')
  return exec((sender, packageId) =>
    buildMintStateNftTransaction({
      packageId,
      senderAddress: sender,
      kind: input.kind,
      name: input.name,
      uiBytes,
      stateValue: input.stateValue,
      statusCode: input.statusCode,
      note: input.note,
    })
  )
}

export async function updateStateNft(input: {
  objectId: string
  stateValue: number
  statusCode: number
  note?: string
}): Promise<StateNftActionResult> {
  return exec((sender, packageId) =>
    buildUpdateStateNftTransaction({
      packageId,
      senderAddress: sender,
      objectId: input.objectId,
      stateValue: input.stateValue,
      statusCode: input.statusCode,
      note: input.note,
    })
  )
}

export async function updateStateNftUi(input: {
  objectId: string
  uiText: string
}): Promise<StateNftActionResult> {
  const uiBytes = new TextEncoder().encode(input.uiText || '')
  return exec((sender, packageId) =>
    buildUpdateStateNftUiTransaction({
      packageId,
      senderAddress: sender,
      objectId: input.objectId,
      uiBytes,
    })
  )
}

export async function burnStateNft(objectId: string): Promise<StateNftActionResult> {
  return exec((sender, packageId) =>
    buildBurnStateNftTransaction({ packageId, senderAddress: sender, objectId })
  )
}

export async function loadStateNft(objectId: string): Promise<
  { ok: true; fields: StateNftFields } | { ok: false; error: string }
> {
  if (isIotaRelayOnlyMode()) {
    return { ok: false, error: 'Braucht Direkt-RPC (nicht „Nur Morgendrot-API“).' }
  }
  const rpc = getConfiguredDirectIotaRpcUrl()
  if (!rpc) return { ok: false, error: 'Keine Direkt-RPC-URL.' }
  return fetchStateNftFields(createDirectIotaClient({ rpcUrl: rpc }), objectId)
}
