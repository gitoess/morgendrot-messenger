/**
 * Red-Team d): RPC 429 / Timeout / Offline → lesbare Fehler, kein Crash.
 */
import { describe, expect, it } from 'vitest'
import {
  formatDirectIotaSubmitError,
  mergeDirectThenRelayErrors,
} from '@/frontend/lib/direct-iota-error-messages'

describe('red-team RPC / offline resilience', () => {
  it('HTTP 429 / rate limit → saubere Meldung (kein Throw aus Formatter)', () => {
    expect(() => formatDirectIotaSubmitError('HTTP 429 Too Many Requests')).not.toThrow()
    expect(formatDirectIotaSubmitError('HTTP 429 Too Many Requests')).toMatch(/Rate-Limit|limitiert/i)
    expect(formatDirectIotaSubmitError(new Error('rate limit exceeded'))).toMatch(/Rate-Limit|limitiert/i)
  })

  it('Timeout / Failed to fetch → saubere Meldung', () => {
    expect(formatDirectIotaSubmitError(new Error('TimeoutError: timed out'))).toMatch(
      /Zeitüberschreitung|Fullnode/i
    )
    expect(formatDirectIotaSubmitError('Failed to fetch')).toMatch(/nicht erreichbar|Netzwerk/i)
    expect(formatDirectIotaSubmitError(new TypeError('NetworkError when attempting to fetch'))).toMatch(
      /nicht erreichbar|Netzwerk/i
    )
  })

  it('merge Direct+Relay bleibt stabil bei leeren/undefined', () => {
    expect(mergeDirectThenRelayErrors(undefined, undefined)).toMatch(/fehlgeschlagen/i)
    expect(mergeDirectThenRelayErrors('429 rate limit', 'offline')).toMatch(/Direkt-RPC/)
    expect(mergeDirectThenRelayErrors('429 rate limit', 'offline')).toMatch(/Relay/)
  })

  it('Formatter liefert immer string und crasht nicht auf Objekten', () => {
    const weird = { code: 429, message: 'rate limit' }
    const out = formatDirectIotaSubmitError(weird)
    expect(typeof out).toBe('string')
    expect(out.length).toBeGreaterThan(0)
  })
})
