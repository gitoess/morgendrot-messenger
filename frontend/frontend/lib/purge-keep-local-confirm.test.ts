import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  confirmChainPurgeStart,
  confirmKeepLocalCopyAfterChainPurge,
} from '@/frontend/lib/purge-keep-local-confirm'

describe('purge-keep-local-confirm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('confirmKeepLocalCopyAfterChainPurge: OK → behalten', () => {
    vi.stubGlobal('confirm', vi.fn(() => true))
    expect(confirmKeepLocalCopyAfterChainPurge()).toBe(true)
  })

  it('confirmKeepLocalCopyAfterChainPurge: Abbrechen → nicht behalten', () => {
    vi.stubGlobal('confirm', vi.fn(() => false))
    expect(confirmKeepLocalCopyAfterChainPurge()).toBe(false)
  })

  it('confirmChainPurgeStart stealth', () => {
    const c = vi.fn((_message?: string) => true)
    vi.stubGlobal('confirm', c)
    expect(confirmChainPurgeStart({ stealth: true })).toBe(true)
    expect(String(c.mock.calls[0]?.[0])).toMatch(/Tarnmodus/i)
  })
})
