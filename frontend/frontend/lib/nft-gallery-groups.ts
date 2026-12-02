/**
 * Galerie: eine Serie („Name #1“ … „Name #100“) ist eine Zeile.
 * Die Art (Bild / Zustand) steht am Eintrag, nicht im vom Nutzer vergebenen Namen.
 */

export type NftGalleryItemLike = {
  objectId: string
  name?: string
  classification?: string
  source?: string
}

export type NftGalleryGroup<T extends NftGalleryItemLike> = {
  key: string
  title: string
  kindLabel: string
  items: T[]
}

export function nftSeriesBaseName(name: string): string {
  const t = name.trim()
  const m = t.match(/^(.*?)(?:\s+#\d+)$/)
  return (m?.[1] || t).trim()
}

export function nftKindLabel(input: { classification?: string; source?: string }): string {
  const c = (input.classification || '').trim().toLowerCase()
  if (c === 'zustand') return 'Zustands-NFT'
  if (input.source === 'url') return 'URL-NFT'
  return 'Bild-NFT'
}

function seriesIndex(name: string | undefined): number {
  const m = (name || '').trim().match(/#(\d+)$/)
  return m ? Number(m[1]) : 0
}

export function groupNftGalleryItems<T extends NftGalleryItemLike>(items: T[]): Array<NftGalleryGroup<T>> {
  const order: string[] = []
  const map = new Map<string, T[]>()
  for (const it of items) {
    const base = nftSeriesBaseName(it.name || '')
    const kind = nftKindLabel(it)
    const key = `${kind}\u0000${base.toLowerCase()}`
    if (!map.has(key)) {
      map.set(key, [])
      order.push(key)
    }
    map.get(key)!.push(it)
  }
  return order.map((key) => {
    const list = [...map.get(key)!].sort((a, b) => seriesIndex(a.name) - seriesIndex(b.name))
    const base = nftSeriesBaseName(list[0].name || '')
    return {
      key,
      title: base || (list[0].source === 'url' ? 'URL-NFT' : 'NFT'),
      kindLabel: nftKindLabel(list[0]),
      items: list,
    }
  })
}
