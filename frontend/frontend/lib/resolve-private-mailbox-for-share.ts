/**
 * Welche Private-Mailbox-ID für Visitenkarte / „Ich“-Status sinnvoll ist.
 * Aktiv-Sendziel ≠ „ich habe eine Private-Mailbox“.
 */

import { readActiveSendMailbox } from '@/frontend/lib/my-mailbox-active'
import { readMyPrivateMailboxes } from '@/frontend/lib/my-private-mailbox-store'

export type PrivateMailboxShareResolution = {
  /** Object-ID zum Teilen (aktiv, sonst erste gespeicherte). */
  objectId: string
  /** Es gibt mindestens eine lokal gespeicherte Private-Mailbox. */
  hasStored: boolean
  /** Aktives Sendziel ist gerade diese Private-Mailbox. */
  activeIsPrivate: boolean
  /** Kurztext für UI. */
  statusHint: string
}

export function resolvePrivateMailboxForShare(): PrivateMailboxShareResolution {
  const stored = readMyPrivateMailboxes()
  const hasStored = stored.length > 0
  const active = readActiveSendMailbox()
  const activeIsPrivate = active.kind === 'private'
  const activeId = activeIsPrivate ? active.objectId.trim() : ''
  const firstStored = (stored[0]?.objectId ?? '').trim()
  const objectId = activeId || firstStored

  if (!objectId) {
    return {
      objectId: '',
      hasStored: false,
      activeIsPrivate: false,
      statusHint: 'Keine private Mailbox — unter Einstellungen → Meine Mailboxen anlegen.',
    }
  }

  if (activeIsPrivate) {
    return {
      objectId,
      hasStored,
      activeIsPrivate: true,
      statusHint: 'Als aktives Sendziel gesetzt.',
    }
  }

  return {
    objectId,
    hasStored,
    activeIsPrivate: false,
    statusHint: hasStored
      ? 'Vorhanden — Senden läuft über Hauptpostfach (nicht „keine Mailbox“).'
      : 'Als aktives Sendziel gesetzt.',
  }
}
