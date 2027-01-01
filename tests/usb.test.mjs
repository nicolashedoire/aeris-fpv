import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectUsb } from '../server/usb.mjs'

function device(id, children = '') {
  return `+-o Device  <class IOUSBHostDevice, registered>
  | {
  |   "idVendor" = ${id}
  |   "USB Serial Number" = "private-fixture"
  | }
${children}`
}

function usbInterface(type, id) {
  return `  +-o Interface  <class IOUSBHostInterface, registered>
    {
      "bInterfaceClass" = ${type}
      ${id === undefined ? '' : `"idVendor" = ${id}`}
    }
`
}

test('reports only the two public fields for a composite DJI device', async () => {
  const tree = device(11427, usbInterface(224) + usbInterface(8, 11427) + usbInterface(255))
  assert.deepEqual(await inspectUsb(() => tree), { status: 'detected', storage: true })
})

test('handles hex values and an interface without a repeated vendor ID', async () => {
  const tree = device('0x2ca3', usbInterface('0x08'))
  assert.deepEqual(await inspectUsb(() => tree), { status: 'detected', storage: true })
})

test('a different device’s disk cannot prove DJI storage', async () => {
  const disk = device(123, usbInterface(8, 123))
  const dji = device(11427, usbInterface(10, 11427))
  for (const tree of [disk + dji, dji + disk, device(11427, usbInterface(8, 123))]) {
    assert.deepEqual(await inspectUsb(() => tree), { status: 'detected', storage: false })
  }
})

test('ignores a storage class on a non-interface child', async () => {
  const tree = device(11427, usbInterface(8).replace('IOUSBHostInterface', 'USBClient'))
  assert.deepEqual(await inspectUsb(() => tree), { status: 'detected', storage: false })
})

test('reports absence for no devices or only other vendors', async () => {
  for (const tree of ['', device(123, usbInterface(8)), device(114270)]) {
    assert.deepEqual(await inspectUsb(() => tree), { status: 'absent', storage: false })
  }
})

test('does not expose errors, invalid output or unavailable platforms', async () => {
  const failure = async () => {
    throw new Error('private-fixture')
  }
  for (const read of [failure, () => 'invalid registry', () => null]) {
    assert.deepEqual(await inspectUsb(read), { status: 'unavailable', storage: false })
  }
})
