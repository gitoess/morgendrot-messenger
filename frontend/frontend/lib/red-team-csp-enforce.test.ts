/**
 * Red-Team: CSP-Enforce-String (SSOT scripts/csp.cjs) — Header-Inhalte, die Live gesetzt werden.
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const cspPath = path.resolve(process.cwd(), '..', 'scripts', 'csp.cjs')
const { CSP_ENFORCE } = require(cspPath) as { CSP_ENFORCE: string }

describe('red-team CSP enforce baseline', () => {
  it('exports enforceable CSP with hard denies', () => {
    expect(CSP_ENFORCE).toMatch(/object-src 'none'/)
    expect(CSP_ENFORCE).toMatch(/frame-ancestors 'self'/)
    expect(CSP_ENFORCE).toMatch(/base-uri 'self'/)
    expect(CSP_ENFORCE).toMatch(/default-src 'self'/)
  })

  it('allows LAN + Analytics needed for desk messenger', () => {
    expect(CSP_ENFORCE).toMatch(/connect-src[^;]*http:/)
    expect(CSP_ENFORCE).toMatch(/va\.vercel-scripts\.com/)
  })

  it('does not grant allow-same-origin via CSP frame-src wildcards alone', () => {
    // frame-src limited; same-origin for sandboxed iframes is an HTML sandbox concern
    expect(CSP_ENFORCE).toMatch(/frame-src 'self' blob: data:/)
  })
})
