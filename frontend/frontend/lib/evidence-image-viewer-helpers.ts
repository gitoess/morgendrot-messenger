/**
 * F2: reine Helfer für den Evidence-Image-Viewer (kein Mint/RPC).
 */

import {
  unpackEvidenceDescription,
  type EvidenceAttrPair,
} from '@/frontend/lib/evidence-image-attrs'
import {
  isEvidenceRasterImageMime,
  type EvidenceOwnerListItem,
} from '@/frontend/lib/evidence-onchain-image'

export type EvidenceGalleryPreviewItem = Pick<EvidenceOwnerListItem, 'parsed'> & {
  previewMime?: string
}

export function galleryItemPreviewMime(it: EvidenceGalleryPreviewItem): string {
  return (it.previewMime || it.parsed?.mime || '').trim().toLowerCase()
}

export function galleryPreviewIsRasterOrSvg(mime: string): boolean {
  return isEvidenceRasterImageMime(mime) || mime === 'image/svg+xml'
}

export function metaFromDescription(description?: string): {
  body?: string
  attrs: EvidenceAttrPair[]
} {
  if (!description) return { attrs: [] }
  const u = unpackEvidenceDescription(description)
  return { body: u.body || undefined, attrs: u.attrs }
}

export function isRevocableObjectUrl(u: string): boolean {
  return u.startsWith('blob:') || u.startsWith('object:')
}

export function revokeIfObjectUrl(u: string | null | undefined) {
  if (!u || !isRevocableObjectUrl(u)) return
  try {
    URL.revokeObjectURL(u)
  } catch {
    /* ignore */
  }
}

export function revokeAll(urls: string[]) {
  for (const u of urls) revokeIfObjectUrl(u)
}
