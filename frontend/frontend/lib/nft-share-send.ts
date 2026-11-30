'use client'

/**
 * Mint MORGIMGE1 → Transfer an Kontakt → Enc-Chat mit MORG_NFTSHARE_V1.
 * Handshake Pflicht. Passphrase ≠ Chat-Session-Key.
 */

import { mintEvidenceImageNft } from '@/frontend/lib/evidence-image-mint'
import { transferEvidenceImageNft } from '@/frontend/lib/evidence-image-transfer'
import { generateEvidenceImageSharePassphrase } from '@/frontend/lib/evidence-image-crypto'
import { rememberEvidencePassphrase } from '@/frontend/lib/evidence-passphrase-local-store'
import { packNftShareV1Wire } from '@/frontend/lib/nft-share-wire'
import { sendEncryptedMailboxHybrid } from '@/frontend/lib/mailbox-send-hybrid'
import {
  encryptedHandshakeBlocksSend,
  isValidRecipient0x,
  normalizeRecipient0x,
  resolveEncryptedRecipientHandshakeStatusSync,
} from '@/frontend/lib/encrypted-recipient-handshake-status'
import { readCachedHandshakeOffers } from '@/frontend/lib/handshake-offers-cache'
import { readConnectedPeersSnapshot } from '@/frontend/lib/connected-peers-snapshot'
import { EVIDENCE_IMAGE_MAX_RAW_BYTES } from '@/frontend/lib/evidence-onchain-image'

export type SendEncryptedNftToContactInput = {
  plainBytes: Uint8Array
  contentType: string
  name: string
  description?: string
  recipientAddress: string
  /** false = nur Mint+Transfer+Wire zurück, kein Chat-Send */
  sendChat?: boolean
}

export type SendEncryptedNftToContactResult =
  | {
      ok: true
      objectId: string
      digest: string
      transferDigest?: string
      passphrase: string
      wire: string
      chatDigest?: string
      chatSkipped?: boolean
      chatSkipReason?: string
    }
  | { ok: false; error: string }

function handshakeReady(recipient: string): { ok: true } | { ok: false; error: string } {
  const addr = normalizeRecipient0x(recipient)
  if (!isValidRecipient0x(addr)) return { ok: false, error: 'Empfänger: volle 0x…-Adresse (64 Hex).' }
  const offers = readCachedHandshakeOffers()
  const connected = readConnectedPeersSnapshot()?.addresses ?? []
  const st = resolveEncryptedRecipientHandshakeStatusSync({
    recipient: addr,
    connectedAddresses: connected,
    incomingOffers: offers?.offers ?? [],
    outgoingOffers: offers?.outgoingOffers ?? [],
  })
  if (encryptedHandshakeBlocksSend(st) || st === 'idle') {
    return {
      ok: false,
      error:
        st === 'needs_handshake' || st === 'idle'
          ? 'Kein Handshake mit diesem Kontakt — zuerst Schlüsselaustausch, dann Enc-NFT senden.'
          : st === 'awaiting_peer'
            ? 'Handshake ausstehend — warte auf Annahme durch den Partner.'
            : 'Eingehenden Handshake zuerst annehmen.',
    }
  }
  return { ok: true }
}

export async function sendEncryptedNftToContact(
  input: SendEncryptedNftToContactInput
): Promise<SendEncryptedNftToContactResult> {
  const hs = handshakeReady(input.recipientAddress)
  if (!hs.ok) return hs

  if (!input.plainBytes.length) return { ok: false, error: 'Keine Datei.' }
  if (input.plainBytes.length > EVIDENCE_IMAGE_MAX_RAW_BYTES) {
    return {
      ok: false,
      error: `Datei zu groß (${input.plainBytes.length} B, max. ${EVIDENCE_IMAGE_MAX_RAW_BYTES} B Pure-Arg).`,
    }
  }

  const recipient = normalizeRecipient0x(input.recipientAddress)
  const passphrase = generateEvidenceImageSharePassphrase()

  const mint = await mintEvidenceImageNft({
    plainBytes: input.plainBytes,
    contentType: input.contentType || 'application/octet-stream',
    name: input.name.trim() || 'Shared NFT',
    description: input.description,
    encrypt: true,
    passphrase,
    autoResize: true,
  })
  if (!mint.ok) return { ok: false, error: mint.error }
  if (!mint.objectId) return { ok: false, error: 'Mint OK, aber keine Object-ID — später manuell transferieren.' }
  if (!mint.passphrase) return { ok: false, error: 'Keine Passphrase nach Enc-Mint.' }

  rememberEvidencePassphrase({ objectId: mint.objectId, passphrase: mint.passphrase })

  const tr = await transferEvidenceImageNft({
    objectId: mint.objectId,
    recipientAddress: recipient,
  })
  if (!tr.ok) {
    return {
      ok: false,
      error: `Mint OK (${mint.objectId.slice(0, 12)}…), Transfer fehlgeschlagen: ${tr.error}. NFT ist noch bei dir — Passphrase lokal gemerkt.`,
    }
  }

  let wire: string
  try {
    wire = packNftShareV1Wire({
      objectId: mint.objectId,
      passphrase: mint.passphrase,
      contentType: input.contentType,
      name: input.name,
    })
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }

  if (input.sendChat === false) {
    return {
      ok: true,
      objectId: mint.objectId,
      digest: mint.digest,
      transferDigest: tr.digest,
      passphrase: mint.passphrase,
      wire,
      chatSkipped: true,
      chatSkipReason: 'Chat-Send übersprungen.',
    }
  }

  const chat = await sendEncryptedMailboxHybrid(recipient, wire)
  if (!chat.ok) {
    return {
      ok: true,
      objectId: mint.objectId,
      digest: mint.digest,
      transferDigest: tr.digest,
      passphrase: mint.passphrase,
      wire,
      chatSkipped: true,
      chatSkipReason: chat.error || chat.message || 'Enc-Chat fehlgeschlagen — Wire unten kopieren und manuell senden.',
    }
  }

  return {
    ok: true,
    objectId: mint.objectId,
    digest: mint.digest,
    transferDigest: tr.digest,
    passphrase: mint.passphrase,
    wire,
    chatDigest: chat.txDigest,
  }
}
