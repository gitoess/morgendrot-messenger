/**
 * SEC.1 — Content-Security-Policy (gemeinsam Next + EXE-C Electron).
 *
 * Baseline-Enforce (2026-11-30): bewusst noch permissiv (Next Hydration, Lab-iframes,
 * WASM/Whisper, Direct-RPC). Kein starker XSS-Schild solange 'unsafe-inline'/'unsafe-eval'.
 *
 * Audit-Hinweis: Es gibt kein report-uri — „Report-Only war grün“ nur per DevTools/manuell.
 * Vor Enforce: LAN (http:) + Vercel Analytics Dev (va.vercel-scripts.com) ergänzt.
 */
const CSP_ENFORCE = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  /** unsafe-*: Next + Inline-Bootstrap in layout; blob: Lab/Worker. */
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: data:",
  /**
   * connect-src: https/ws für RPC & HF-Modelle; http: für LAN-Handy/QR (192.168/10.x)
   * — CSP kennt keine privaten Netz-CIDRs.
   */
  "connect-src 'self' http: https: ws: wss: blob:",
].join('; ')

/** @deprecated Alias — früher Report-Only; jetzt Enforce-String. */
const CSP_REPORT_ONLY = CSP_ENFORCE

module.exports = { CSP_ENFORCE, CSP_REPORT_ONLY }
