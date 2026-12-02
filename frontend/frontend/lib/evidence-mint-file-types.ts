/**
 * Mint-Dateitypen. ImageNFT bleibt ein Chain-Argument (max. 16 KB).
 * Zustands-NFT-Fotos bis 48 KB. EXE/Wasm/PDF/Audio: hier nicht.
 */

import {
  isEvidenceLabPayloadMime,
  isEvidenceRasterImageMime,
} from '@/frontend/lib/evidence-onchain-image'

/** &lt;input accept&gt; für Mint-Datei. */
export const EVIDENCE_MINT_FILE_ACCEPT =
  'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg,text/html,.html,.htm,text/plain,.txt,text/markdown,.md,application/json,.json,.abc'

export function guessEvidenceMintContentType(file: File): string {
  const name = file.name.toLowerCase()
  const t = (file.type || '').split(';')[0].trim().toLowerCase()
  if (t && (isEvidenceRasterImageMime(t) || isEvidenceLabPayloadMime(t) || t === 'image/svg+xml')) {
    return t
  }
  if (/\.svg$/i.test(name)) return 'image/svg+xml'
  if (/\.html?$/i.test(name)) return 'text/html'
  if (/\.md$/i.test(name)) return 'text/markdown'
  if (/\.json$/i.test(name)) return 'application/json'
  if (/\.abc$/i.test(name)) return 'text/vnd.abc'
  if (/\.txt$/i.test(name)) return 'text/plain'
  if (/\.gif$/i.test(name)) return 'image/gif'
  if (/\.webp$/i.test(name)) return 'image/webp'
  if (/\.png$/i.test(name)) return 'image/png'
  if (/\.jpe?g$/i.test(name)) return 'image/jpeg'
  return t || 'application/octet-stream'
}

export function isAllowedEvidenceMintFile(file: File): boolean {
  const ct = guessEvidenceMintContentType(file)
  if (isEvidenceRasterImageMime(ct) || isEvidenceLabPayloadMime(ct)) return true
  if (ct === 'image/svg+xml') return true
  return false
}

export const EVIDENCE_MINT_FILE_HINT =
  'Bild-NFT: PNG/JPEG/WebP/GIF auf ~12 KB (ein Argument, max. 16 KB). Zustands-NFT: Foto bis 48 KB, HTML/SVG bis 199 955 B. Kein Audio, kein EXE/PDF.'
