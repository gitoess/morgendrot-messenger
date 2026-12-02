import { beforeEach, describe, expect, it } from 'vitest'
import {
  STATE_NFT_CALL_PACKAGE_ID_DEFAULT,
  STATE_NFT_PACKAGE_ID_DEFAULT,
  getStateNftCallPackageId,
  getStateNftPackageId,
  writeStateNftPackageIdOverride,
} from '@/frontend/lib/state-nft-package'

describe('state nft package ids', () => {
  beforeEach(() => writeStateNftPackageIdOverride(''))

  it('ruft append_ui auf dem Upgrade-Package, auch wenn der Stamm gespeichert ist', () => {
    writeStateNftPackageIdOverride(STATE_NFT_PACKAGE_ID_DEFAULT)
    expect(getStateNftPackageId()).toBe(STATE_NFT_PACKAGE_ID_DEFAULT)
    expect(getStateNftCallPackageId()).toBe(STATE_NFT_CALL_PACKAGE_ID_DEFAULT)
  })
})
