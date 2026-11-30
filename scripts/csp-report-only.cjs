/**
 * SEC.1 — Content-Security-Policy-Report-Only (gemeinsam Next + Electron).
 * Bewusst permissiv (Next Hydration, Lab-iframes, WASM, RPC) — Enforce erst nach Audit.
 */
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: data:",
  "connect-src 'self' http://127.0.0.1:* http://localhost:* https: ws: wss:",
].join('; ')

module.exports = { CSP_REPORT_ONLY }
