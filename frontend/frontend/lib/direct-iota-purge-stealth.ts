'use client'

/**
 * Direct-IOTA: `purge_stealth_entry` (Tarnmodus) — kein API-Relay, kein Diskret-Send-Toggle nötig.
 */
import type { Transaction } from '@iota/iota-sdk/transactions'
import {
  attachGasPaymentForOwner,
  buildPurgeStealthEntryTransaction,
  isDirectChainExecutionSuccess,
  signAndExecuteTransactionWithSigner,
  validateMessagingMailboxObjectForPackage,
} from '@morgendrot/core/iota'
import { deriveSharedSecret } from '@morgendrot/shared/morgendrot-crypto'
import { getDirectChatEcdhMaterialForRecipient } from '@/frontend/lib/direct-chat-ecdh-session'
import { formatDirectIotaSubmitError } from '@/frontend/lib/direct-iota-error-messages'
import { canTryDirectPurgeHandshakeSubmit } from '@/frontend/lib/direct-iota-purge-handshake'
import { resolveDirectIotaSubmitContext } from '@/frontend/lib/direct-iota-submit-context'
import { getStealthCallPackageId } from '@/frontend/lib/stealth-call-package'
import {
  deriveStealthDeleteSecret,
  stealthSlotTagFromHex,
} from '@/frontend/lib/stealth-slot-tag'

export function canTryDirectPurgeStealthSubmit(): boolean {
  return canTryDirectPurgeHandshakeSubmit()
}

export type TryPurgeStealthEntryViaDirectIotaInput = {
  mailboxObjectId: string
  slotTagHex: string
  entryId: string
  peerAddress: string
}

export async function tryPurgeStealthEntryViaDirectIota(
  opts: TryPurgeStealthEntryViaDirectIotaInput
): Promise<
  | { ok: true; digest?: string; gasSummary?: { storageRebate?: string } }
  | { ok: false; error: string }
> {
  const peer = opts.peerAddress.trim()
  const ctx = resolveDirectIotaSubmitContext({
    relayBlockedMessage:
      'Modus „Nur Morgendrot-API“: Tarnmodus-Purge braucht Direkt-IOTA — in den Puls-Einstellungen auf „Direkt“ stellen.',
    requireRecipient: peer,
  })
  if (!ctx.ok) return ctx

  const mat = getDirectChatEcdhMaterialForRecipient(peer)
  if (!mat) {
    return {
      ok: false,
      error: 'ECDH-Material für den Peer fehlt — Handshake/Kontakt prüfen, sonst kein delete_secret.',
    }
  }

  let entryId: bigint
  try {
    entryId = BigInt(String(opts.entryId).trim())
  } catch {
    return { ok: false, error: 'Ungültige Stealth-entryId.' }
  }

  let slotTag: Uint8Array
  try {
    slotTag = stealthSlotTagFromHex(opts.slotTagHex)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'slot_tag ungültig' }
  }

  try {
    const shared = await deriveSharedSecret(mat.ecdhPrivateKey, mat.peerPubRaw)
    const deleteSecret = deriveStealthDeleteSecret(shared)
    const mailboxObjectId = opts.mailboxObjectId.trim()
    const callPackageId = getStealthCallPackageId()

    const mailboxCheck = await validateMessagingMailboxObjectForPackage(
      ctx.client,
      mailboxObjectId,
      ctx.snap.packageId,
      'mailbox'
    )
    if (!mailboxCheck.ok) {
      return { ok: false, error: `Stealth-Purge braucht Shared/Haupt-Mailbox: ${mailboxCheck.error}` }
    }

    const txb: Transaction = buildPurgeStealthEntryTransaction({
      callPackageId,
      mailboxObjectId,
      senderAddress: ctx.snap.senderAddress.trim(),
      slotTag,
      entryId,
      deleteSecret,
    })
    await attachGasPaymentForOwner(ctx.client, txb, ctx.snap.senderAddress.trim())
    const out = await signAndExecuteTransactionWithSigner({
      client: ctx.client,
      transaction: txb,
      signer: ctx.signer,
    })
    if (isDirectChainExecutionSuccess(out.digest, out.status)) {
      return { ok: true, digest: out.digest, gasSummary: out.gasSummary }
    }
    return { ok: false, error: `Chain-Status: ${out.status || 'kein Digest'}.` }
  } catch (e) {
    return { ok: false, error: formatDirectIotaSubmitError(e) }
  }
}
