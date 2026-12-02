/**
 * Lesen/Parsen von `state_nft::StateNft` via getObject — getrennt von ImageNFT-Parsern.
 */

const HEX64 = /^0x[a-fA-F0-9]{64}$/i

export type StateNftFields = {
  objectId: string
  typeString: string
  kind: string
  name: string
  uiText: string
  stateValue: number
  statusCode: number
  note: string
  version: number
  /** Rohbytes von ui_bytes. Bild/SVG nicht über UTF-8 zurückschreiben. */
  uiBytes: Uint8Array
}

function isU8(raw: unknown): raw is Uint8Array {
  if (raw instanceof Uint8Array) return true
  return Object.prototype.toString.call(raw) === '[object Uint8Array]'
}

export function bytesFromChainField(raw: unknown): Uint8Array | null {
  if (raw == null) return null
  if (isU8(raw)) return raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBufferView as Uint8Array)
  if (Array.isArray(raw) && raw.every((n) => typeof n === 'number')) {
    return Uint8Array.from(raw.map((n) => Number(n) & 0xff))
  }
  if (typeof raw === 'string') {
    const t = raw.trim()
    if (/^[0-9a-fA-F]+$/.test(t) && t.length % 2 === 0) {
      const out = new Uint8Array(t.length / 2)
      for (let i = 0; i < out.length; i++) out[i] = parseInt(t.slice(i * 2, i * 2 + 2), 16)
      return out
    }
    try {
      const bin = atob(t)
      const out = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
      return out
    } catch {
      return new TextEncoder().encode(t)
    }
  }
  return null
}

export function utf8FromChainField(raw: unknown): string {
  const b = bytesFromChainField(raw)
  if (!b) return typeof raw === 'string' ? raw : ''
  try {
    return new TextDecoder().decode(b)
  } catch {
    return ''
  }
}

function numField(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'bigint') return Number(raw)
  if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) return Number(raw)
  return 0
}

export function isStateNftTypeString(typeString: string): boolean {
  return /::state_nft::statenft$/i.test(String(typeString || '').trim())
}

/** Felder aus getObject `content.fields` (camel oder snake). */
export function parseStateNftFields(
  objectId: string,
  typeString: string,
  fields: Record<string, unknown> | null | undefined
): StateNftFields | null {
  if (!fields || !HEX64.test(objectId.trim())) return null
  if (typeString && !isStateNftTypeString(typeString) && !/StateNft/i.test(typeString)) {
    return null
  }
  return {
    objectId: objectId.trim().toLowerCase(),
    typeString: typeString || '',
    kind: utf8FromChainField(fields.kind),
    name: utf8FromChainField(fields.name),
    uiText: utf8FromChainField(fields.ui_bytes ?? fields.uiBytes),
    stateValue: numField(fields.state_value ?? fields.stateValue),
    statusCode: numField(fields.status_code ?? fields.statusCode),
    note: utf8FromChainField(fields.note),
    version: numField(fields.version),
    uiBytes: bytesFromChainField(fields.ui_bytes ?? fields.uiBytes) ?? new Uint8Array(0),
  }
}

export type GetObjectLike = {
  getObject: (input: {
    id: string
    options?: { showContent?: boolean; showType?: boolean }
  }) => Promise<unknown>
}

export async function fetchStateNftFields(
  client: GetObjectLike,
  objectId: string
): Promise<{ ok: true; fields: StateNftFields } | { ok: false; error: string }> {
  const id = objectId.trim().toLowerCase()
  if (!HEX64.test(id)) return { ok: false, error: 'Ungültige Object-ID.' }
  try {
    const res = (await client.getObject({
      id,
      options: { showContent: true, showType: true },
    })) as {
      data?: {
        objectId?: string
        type?: string
        content?: { dataType?: string; fields?: Record<string, unknown>; type?: string }
      }
      error?: unknown
    }
    if (res.error) {
      return { ok: false, error: typeof res.error === 'string' ? res.error : 'getObject Fehler.' }
    }
    const data = res.data
    if (!data) return { ok: false, error: 'Objekt nicht gefunden.' }
    const typeString = data.type || data.content?.type || ''
    const fields = data.content?.fields
    const parsed = parseStateNftFields(data.objectId || id, typeString, fields)
    if (!parsed) {
      return {
        ok: false,
        error: typeString
          ? `Kein StateNft (Typ: ${typeString}).`
          : 'Kein StateNft / leere Felder.',
      }
    }
    return { ok: true, fields: parsed }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
