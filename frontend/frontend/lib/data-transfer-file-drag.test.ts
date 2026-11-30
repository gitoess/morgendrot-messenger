import { describe, expect, it } from 'vitest'
import { dataTransferLooksLikeFileDrag } from '@/frontend/lib/data-transfer-file-drag'

function fakeDt(types: string[]): DataTransfer {
  return { types } as unknown as DataTransfer
}

describe('dataTransferLooksLikeFileDrag', () => {
  it('null / leer → false', () => {
    expect(dataTransferLooksLikeFileDrag(null)).toBe(false)
    expect(dataTransferLooksLikeFileDrag(fakeDt([]))).toBe(false)
  })

  it('Files → true', () => {
    expect(dataTransferLooksLikeFileDrag(fakeDt(['Files']))).toBe(true)
    expect(dataTransferLooksLikeFileDrag(fakeDt(['text/plain', 'Files']))).toBe(true)
  })

  it('ohne Files → false', () => {
    expect(dataTransferLooksLikeFileDrag(fakeDt(['text/plain']))).toBe(false)
  })
})
