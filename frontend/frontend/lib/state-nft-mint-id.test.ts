import { describe, expect, it } from 'vitest'
import { createdObjectIdsFromExecuteResponse } from '@morgendrot/core/iota'

describe('created object ids from mint effects', () => {
  it('liest die Object-ID aus effects.created', () => {
    const id = `0x${'ab'.repeat(32)}`
    const ids = createdObjectIdsFromExecuteResponse({
      effects: { created: [{ reference: { objectId: id } }] },
    })
    expect(ids).toEqual([id])
  })

  it('ignoriert leere Effekte', () => {
    expect(createdObjectIdsFromExecuteResponse({ effects: {} })).toEqual([])
  })
})
