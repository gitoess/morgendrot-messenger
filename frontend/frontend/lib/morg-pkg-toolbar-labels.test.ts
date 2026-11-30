import { describe, expect, it } from 'vitest'
import {
  morgPkgDeviceTitle,
  morgPkgImportDisabled,
  morgPkgImportTitle,
} from '@/frontend/lib/morg-pkg-toolbar-labels'

describe('morg-pkg-toolbar-labels', () => {
  it('import disabled nur bei locked', () => {
    expect(morgPkgImportDisabled({ locked: true })).toBe(true)
    expect(morgPkgImportDisabled({ locked: false })).toBe(false)
    expect(morgPkgImportDisabled(null)).toBe(false)
  })

  it('import title je Status', () => {
    expect(morgPkgImportTitle({ locked: true })).toMatch(/Tresor entsperren/)
    expect(morgPkgImportTitle({ locked: false, connected: false })).toMatch(/Handshake/)
    expect(morgPkgImportTitle({ locked: false, connected: true })).toMatch(/Posteingang/)
  })

  it('device title busy / locked / ohne Partner', () => {
    expect(morgPkgDeviceTitle(null, true)).toMatch(/erstellt/)
    expect(morgPkgDeviceTitle({ locked: true }, false)).toMatch(/entsperren/)
    expect(morgPkgDeviceTitle({ locked: false, connectedAddresses: [] }, false)).toMatch(/Partner/)
    expect(
      morgPkgDeviceTitle({ locked: false, connectedAddresses: ['0x' + 'ab'.repeat(32)] }, false)
    ).toMatch(/Dateien/)
  })
})
