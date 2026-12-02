'use client'

/**
 * Fotos für Zustands-NFTs. ImageNFT und der Chat-Anhang bleiben bei ~12–16 KB.
 * 48 KB sind drei Stücke: Mint und eine Änderung bleiben zusammen bei etwa 2 IOTA.
 * Schärfer wird jedes Speichern fast so teuer wie das erste Mint.
 */
import { isEvidenceRasterImageMime } from '@/frontend/lib/evidence-onchain-image'
import { encodeImageDataToWebp } from '@/frontend/lib/image-encode/wasm-webp'
import { dataUrlToImageBitmap } from '@/frontend/lib/image-encode/wasm-lora-canvas'

/** Drei Stücke à 16 KB. Darüber wird eine Änderung unverhältnismäßig teuer. */
export const STATE_NFT_PHOTO_MAX_BYTES = 48_000

const DIMS = [1600, 1280, 960, 720, 640, 480] as const
const QUALITIES = [90, 82, 74, 64] as const

export type StateNftPhotoFit = {
  bytes: Uint8Array
  contentType: string
  resized: boolean
}

function bytesToDataUrl(bytes: Uint8Array, contentType: string): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return `data:${contentType || 'image/jpeg'};base64,${btoa(binary)}`
}

async function encodeFit(bmp: ImageBitmap, maxDim: number, quality: number): Promise<Uint8Array> {
  const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height, 1))
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D nicht verfügbar.')
  ctx.drawImage(bmp, 0, 0, w, h)
  return encodeImageDataToWebp(ctx.getImageData(0, 0, w, h), quality)
}

/**
 * Datei unter dem Ziel bleibt bytegenau (PNG, JPEG, WebP, GIF).
 * Darüber wird sie zu WebP verkleinert. Audio geht hier nicht durch.
 */
export async function prepareStateNftRaster(
  plainBytes: Uint8Array,
  contentType: string,
  maxBytes = STATE_NFT_PHOTO_MAX_BYTES
): Promise<StateNftPhotoFit> {
  const ct = (contentType || 'image/jpeg').toLowerCase()
  if (!plainBytes.length) throw new Error('Leeres Bild.')
  if (!isEvidenceRasterImageMime(ct)) {
    throw new Error('Zustands-Foto: nur PNG, JPEG, WebP oder GIF.')
  }
  if (plainBytes.length <= maxBytes) {
    return { bytes: plainBytes, contentType: ct, resized: false }
  }
  const bmp = await dataUrlToImageBitmap(bytesToDataUrl(plainBytes, ct))
  try {
    let best: Uint8Array | null = null
    for (const dim of DIMS) {
      for (const q of QUALITIES) {
        const enc = await encodeFit(bmp, dim, q)
        if (!best || enc.length < best.length) best = enc
        if (enc.length <= maxBytes) {
          return { bytes: enc, contentType: 'image/webp', resized: true }
        }
      }
    }
    throw new Error(
      `Foto nach WebP-Anpassung noch zu groß (${best?.length ?? plainBytes.length} B, max. ${maxBytes}).`
    )
  } finally {
    bmp.close()
  }
}
