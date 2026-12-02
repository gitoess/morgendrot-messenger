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
import { getStateNftCallPackageId, getStateNftPackageId } from '@/frontend/lib/state-nft-package'
import {
  buildBurnStateNftTransaction,
  buildMintStateNftTransaction,
  buildUpdateStateNftFullTransaction,
  buildUpdateStateNftTransaction,
  buildUpdateStateNftUiTransaction,
  buildWriteStateNftUiTransaction,
} from '@/frontend/lib/state-nft-txb'
import { groupStateUiChunks, sealStateUi, splitStateUiChunks } from '@/frontend/lib/state-nft-blob'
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
    const packageId = getStateNftCallPackageId()
    if (!HEX64.test(packageId)) throw new Error('Keine state_nft Call-Package-ID.')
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

function isPackageId(id: string | undefined): boolean {
  if (!id) return true
  return id === getStateNftPackageId() || id === getStateNftCallPackageId()
}

function idFromEventField(raw: unknown): string | undefined {
  const direct = coerceHex64(raw)
  if (direct) return direct
  if (Array.isArray(raw) && raw.length === 32 && raw.every((n) => typeof n === 'number')) {
    const hex = raw.map((n) => (Number(n) & 255).toString(16).padStart(2, '0')).join('')
    return coerceHex64(hex)
  }
  return undefined
}

async function resolveCreatedStateNftIdOnce(
  client: ReturnType<typeof createDirectIotaClient>,
  digest: string
): Promise<string | undefined> {
  const tx = (await client.getTransactionBlock({
    digest,
    options: { showEvents: true, showObjectChanges: true, showEffects: true },
  } as Parameters<typeof client.getTransactionBlock>[0])) as {
    events?: Array<{ type?: string; parsedJson?: Record<string, unknown> }>
    objectChanges?: Array<{ type?: string; objectType?: string; objectId?: string }>
    effects?: { created?: Array<{ reference?: { objectId?: string }; objectId?: string }> }
  }
  for (const ev of tx.events || []) {
    if (!/::state_nft::StateNftMinted$/i.test(String(ev.type || ''))) continue
    const id = idFromEventField(ev.parsedJson?.id ?? ev.parsedJson?.object_id ?? ev.parsedJson?.objectId)
    if (!isPackageId(id)) return id
  }
  for (const ch of tx.objectChanges || []) {
    if (String(ch.type || '').toLowerCase() !== 'created') continue
    if (!/::state_nft::StateNft$/i.test(String(ch.objectType || ''))) continue
    const id = coerceHex64(ch.objectId)
    if (!isPackageId(id)) return id
  }
  for (const created of tx.effects?.created || []) {
    const id = coerceHex64(created.reference?.objectId ?? created.objectId)
    if (!isPackageId(id)) return id
  }
  return undefined
}

/** Der Indexer liefert die neue ID oft erst beim zweiten oder dritten Lesen. */
async function resolveCreatedStateNftId(
  client: ReturnType<typeof createDirectIotaClient>,
  digest: string
): Promise<string | undefined> {
  for (let i = 0; i < 5; i++) {
    try {
      const id = await resolveCreatedStateNftIdOnce(client, digest)
      if (id) return id
    } catch {
      /* nächster Versuch */
    }
    if (i < 4) await new Promise((r) => setTimeout(r, 400 * (i + 1)))
  }
  return undefined
}

/**
 * Wallet-Budget pro Stück. Die Wallet zeigt diesen Deckel, abgezogen wird nur der Nettobetrag.
 * Trockenlauf 16 KB an eine 128-KB-Karte: Netto 0,306 IOTA, Budget 0,4 IOTA reicht.
 * Deckel 0,5 IOTA.
 */
export function gasForStored(_bytesAfter: number): bigint {
  return 500_000_000n
}

async function pinGasPrice(
  client: ReturnType<typeof createDirectIotaClient>,
  txb: { setGasPrice: (price: bigint) => void }
): Promise<void> {
  let last = 'leer'
  for (let i = 0; i < 3; i++) {
    try {
      const price = await client.getReferenceGasPrice()
      if (price != null) {
        txb.setGasPrice(BigInt(price))
        return
      }
    } catch (e) {
      last = e instanceof Error ? e.message : String(e)
    }
    if (i < 2) await new Promise((r) => setTimeout(r, 250 * (i + 1)))
  }
  throw new Error(`Gas-Preis nicht lesbar (${last}).`)
}

async function exec(
  build: (sender: string, packageId: string) => ReturnType<typeof buildMintStateNftTransaction>,
  gas: bigint = GAS_BUDGET
): Promise<StateNftActionResult> {
  const prep = await prepare()
  if (!prep.ok) return prep
  try {
    const txb = build(prep.sender, prep.packageId)
    await attachGasPaymentForOwner(prep.client, txb, prep.sender, gas)
    await pinGasPrice(prep.client, txb)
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
    const immediate = (out.createdObjectIds || []).find((id) => !isPackageId(id))
    const objectId = immediate || (await resolveCreatedStateNftId(prep.client, out.digest!))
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
  uiBytes?: Uint8Array
}): Promise<StateNftActionResult> {
  const uiBytes = input.uiBytes ?? new TextEncoder().encode(input.uiText || '')
  return exec(
    (sender, packageId) =>
      buildMintStateNftTransaction({
        packageId,
        senderAddress: sender,
        kind: input.kind,
        name: input.name,
        uiBytes,
        stateValue: input.stateValue,
        statusCode: input.statusCode,
        note: input.note,
      }),
    gasForStored(uiBytes.length)
  )
}

/** Mint, und wenn die Karte nicht in ein Stück passt, die Reststücke anhängen. */
export async function mintStateNftChunked(input: {
  kind: string
  name: string
  stateValue: number
  statusCode: number
  note?: string
  uiBytes: Uint8Array
  onPiece?: (index: number, total: number) => void
}): Promise<StateNftActionResult> {
  let stored: Uint8Array
  try {
    stored = await sealStateUi(input.uiBytes)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
  const chunks = splitStateUiChunks(stored)
  input.onPiece?.(1, chunks.length)
  const minted = await mintStateNft({ ...input, uiBytes: chunks[0] })
  if (!minted.ok || chunks.length === 1) return minted
  if (!minted.objectId) {
    return {
      ok: false,
      error: `Mint ist auf der Chain, die Object-ID für die weiteren Stücke fehlt. Digest ${minted.digest.slice(0, 18)}…. Unter Zustand „Meine laden“ — das erste Stück liegt schon da und ist unvollständig.`,
    }
  }
  const rest = await appendChunks(
    minted.objectId,
    groupStateUiChunks(chunks.slice(1)),
    false,
    chunks[0]!.length,
    (index) => input.onPiece?.(index, chunks.length)
  )
  if (!rest.ok) {
    return { ok: false, error: `Erstes Stück liegt auf ${minted.objectId}. ${rest.error}` }
  }
  return { ok: true, digest: rest.digest, objectId: minted.objectId }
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

async function waitForOwnedRef(
  client: ReturnType<typeof createDirectIotaClient>,
  objectId: string,
  previousVersion?: string
): Promise<{ objectId: string; version: string; digest: string }> {
  let last = 'noch ohne Version'
  for (let i = 0; i < 8; i++) {
    try {
      const res = await client.getObject({ id: objectId, options: { showOwner: true } })
      const data = res.data as { objectId?: string; version?: string | number; digest?: string } | null | undefined
      const version = data?.version != null ? String(data.version) : ''
      if (data?.objectId && data.digest && version && version !== previousVersion) {
        return { objectId: data.objectId, version, digest: data.digest }
      }
      last = res.error ? String((res.error as { code?: string }).code || res.error) : 'Version steht noch nicht'
    } catch (e) {
      last = e instanceof Error ? e.message : String(e)
    }
    await new Promise((r) => setTimeout(r, 400 * (i + 1)))
  }
  throw new Error(`Objekt ${objectId.slice(0, 10)}… noch nicht lesbar (${last}).`)
}

async function appendChunks(
  objectId: string,
  groups: Uint8Array[][],
  replaceFirst: boolean,
  bytesAlready = 0,
  onPiece?: (index: number) => void
): Promise<StateNftActionResult> {
  let last: StateNftActionResult = { ok: false, error: 'Nichts zu schreiben.' }
  let seenVersion: string | undefined
  let filled = Math.max(0, bytesAlready)
  for (let i = 0; i < groups.length; i++) {
    const chunks = groups[i]!
    const added = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
    const bytesAfter = replaceFirst && i === 0 ? chunks[0]!.length : filled + added
    onPiece?.(bytesAlready > 0 ? i + 2 : i + 1)
    const prep = await prepare()
    if (!prep.ok) return prep
    let objectRef: { objectId: string; version: string; digest: string }
    try {
      objectRef = await waitForOwnedRef(prep.client, objectId, seenVersion)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      return {
        ok: false,
        error: `${msg} Die Karte ist unvollständig, bis alle Stücke geschrieben sind.`,
      }
    }
    seenVersion = objectRef.version
    last = await exec(
      (sender, packageId) =>
        buildWriteStateNftUiTransaction({
          packageId,
          senderAddress: sender,
          objectId,
          objectRef,
          chunks,
          replace: replaceFirst && i === 0,
        }),
      gasForStored(bytesAfter)
    )
    if (last.ok) filled = bytesAfter
    if (!last.ok) {
      const more =
        chunks.length > 1 || !replaceFirst
          ? ' Die Karte ist unvollständig, bis alle Stücke geschrieben sind.'
          : ''
      return { ok: false, error: `${last.error}${more}` }
    }
  }
  return last
}

/** Kleine Karte: ein update_ui. Große Karte: Rahmen, dann Stücke. */
export async function writeStateNftUi(input: {
  objectId: string
  uiBytes: Uint8Array
}): Promise<StateNftActionResult> {
  let stored: Uint8Array
  try {
    stored = await sealStateUi(input.uiBytes)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
  const groups = groupStateUiChunks(splitStateUiChunks(stored))
  return appendChunks(input.objectId, groups, true)
}

export async function updateStateNftUi(input: {
  objectId: string
  uiText?: string
  uiBytes?: Uint8Array
}): Promise<StateNftActionResult> {
  const uiBytes = input.uiBytes ?? new TextEncoder().encode(input.uiText || '')
  return exec(
    (sender, packageId) =>
      buildUpdateStateNftUiTransaction({
        packageId,
        senderAddress: sender,
        objectId: input.objectId,
        uiBytes,
      }),
    gasForStored(uiBytes.length)
  )
}

/** Speichern: update_state + update_ui in einer TX. */
export async function saveStateNftFull(input: {
  objectId: string
  stateValue: number
  statusCode?: number
  note: string
  uiText?: string
  uiBytes?: Uint8Array
}): Promise<StateNftActionResult> {
  const oid = input.objectId.trim().toLowerCase()
  if (oid === getStateNftPackageId() || oid === getStateNftCallPackageId()) {
    return {
      ok: false,
      error: 'Das ist die Package-ID, keine NFT-Object-ID. „Meine laden“ oder neu erstellen.',
    }
  }
  const uiBytes = input.uiBytes ?? new TextEncoder().encode(input.uiText || '')
  return exec((sender, packageId) =>
    buildUpdateStateNftFullTransaction({
      packageId,
      senderAddress: sender,
      objectId: input.objectId,
      stateValue: input.stateValue,
      statusCode: input.statusCode ?? 0,
      note: input.note,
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
