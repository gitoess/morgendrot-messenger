/**
 * Nach Chain-Purge: lokale „Kopien“ (Optimistic / Cache-Zwillinge) derselben Nachricht finden.
 */
import { isPendingMailboxOptimisticRow } from '@/frontend/lib/group-inbox-optimistic'
import { isStealthInboxMessage } from '@/frontend/lib/mailbox-purge-routing'
import type { Message } from '@/frontend/lib/types'

function norm(s: string): string {
  return s.trim().toLowerCase()
}

function contentKey(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

/** Gleiche Unterhaltung + gleicher Text — typisch Opti neben stealth:tag:n. */
export function isInboxPurgeLocalSibling(purged: Message, other: Message): boolean {
  if (other.id === purged.id) return true
  if (contentKey(other.content) !== contentKey(purged.content)) return false
  if (!contentKey(purged.content)) return false
  const pFrom = norm(purged.from)
  const oFrom = norm(other.from)
  if (pFrom !== oFrom) return false
  const pTo = norm(purged.recipient ?? '')
  const oTo = norm(other.recipient ?? '')
  if (pTo && oTo && pTo !== oTo) return false
  if (isPendingMailboxOptimisticRow(other)) return true
  if (isStealthInboxMessage(purged) && isStealthInboxMessage(other)) return true
  /** Zeitfenster 15 Min — Cache-Zwilling ohne gleiche inboxKey. */
  return Math.abs((other.timestamp || 0) - (purged.timestamp || 0)) < 15 * 60 * 1000
}

export function collectInboxPurgeLocalSiblingIds(purged: Message, rows: readonly Message[]): string[] {
  const ids = new Set<string>()
  for (const m of rows) {
    if (isInboxPurgeLocalSibling(purged, m)) ids.add(m.id)
  }
  ids.add(purged.id)
  return [...ids]
}

/** Nach Purge lokal behalten: nicht mehr chain-purgebar. */
export function toLocalKeptAfterChainPurge(msg: Message): Message {
  return {
    ...msg,
    id: `local-kept:${msg.id}`,
    chainPurgeable: false,
    chainPurgeKind: undefined,
    chainNonce: undefined,
    dedupKey: `local-kept|${msg.dedupKey || msg.id}`,
  }
}
