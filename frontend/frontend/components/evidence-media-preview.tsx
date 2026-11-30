'use client'

/**
 * Gemeinsame Bild-/HTML-Vorschau (Mint + Detail) — F2-Extraktion aus dem Evidence-Viewer.
 * Kein Verhaltenswechsel: object-contain / sandboxed iframe.
 */

import { isEvidenceRasterImageMime } from '@/frontend/lib/evidence-onchain-image'

export type EvidenceMediaPreviewProps = {
  src: string
  mime: string
  alt?: string
  title?: string
  /** Raster/SVG onError (z. B. IPFS-Gateway-Fallback). */
  onImgError?: () => void
  classNameImg?: string
  classNameIframe?: string
}

const DEFAULT_IMG =
  'max-h-[min(55vh,28rem)] w-full rounded-md border border-border object-contain bg-muted/20'
const DEFAULT_IFRAME =
  'h-[min(60vh,32rem)] w-full rounded-md border border-border bg-white'

export function EvidenceMediaPreview(p: EvidenceMediaPreviewProps) {
  const mime = (p.mime || '').trim().toLowerCase()
  if (isEvidenceRasterImageMime(mime) || mime === 'image/svg+xml') {
    return (
      <img
        src={p.src}
        alt={p.alt || 'Vorschau'}
        className={p.classNameImg || DEFAULT_IMG}
        onError={p.onImgError}
      />
    )
  }
  if (mime === 'text/html') {
    return (
      <iframe
        title={p.title || p.alt || 'HTML-Vorschau'}
        className={p.classNameIframe || DEFAULT_IFRAME}
        sandbox="allow-scripts"
        src={p.src}
      />
    )
  }
  return null
}
