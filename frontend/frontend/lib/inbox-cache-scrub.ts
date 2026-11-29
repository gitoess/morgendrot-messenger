/**
 * Nach Chain-Purge: gebannte IDs aus Offline-Inbox-Caches entfernen,
 * sonst holt der nächste Merge/Reload die Zeile in den Postausgang zurück.
 */
import { isInboxCacheStorageKey } from '@/frontend/lib/inbox-cache-key'
import type { Message } from '@/frontend/lib/types'

type CacheEnvelope = {
  savedAtMs?: number
  messageCount?: number
  unreadCountEstimate?: number
  messages?: Message[]
  liveSource?: 'rpc' | 'api'
}

export function scrubIdsFromAllInboxCaches(ids: readonly string[]): number {
  if (typeof window === 'undefined' || ids.length === 0) return 0
  const want = new Set(ids.map((x) => x.trim()).filter(Boolean))
  if (want.size === 0) return 0

  let removed = 0
  const keys: string[] = []
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && isInboxCacheStorageKey(k)) keys.push(k)
    }
  } catch {
    return 0
  }

  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw) as CacheEnvelope
      if (!Array.isArray(parsed.messages) || parsed.messages.length === 0) continue
      const next = parsed.messages.filter((m) => {
        const id = typeof m?.id === 'string' ? m.id : ''
        if (want.has(id)) {
          removed += 1
          return false
        }
        return true
      })
      if (next.length === parsed.messages.length) continue
      const payload: CacheEnvelope = {
        ...parsed,
        savedAtMs: Date.now(),
        messageCount: next.length,
        messages: next,
      }
      window.localStorage.setItem(key, JSON.stringify(payload))
    } catch {
      /* ignore one key */
    }
  }
  return removed
}
