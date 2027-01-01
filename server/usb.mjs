import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const DJI_VENDOR = 0x2ca3
const MASS_STORAGE = 0x08

async function readRegistry() {
  if (process.platform !== 'darwin') return null

  // Only the USB devices and their immediate children. Never open a volume or port.
  const { stdout } = await run(
    '/usr/sbin/ioreg',
    ['-r', '-c', 'IOUSBHostDevice', '-d', '2', '-l', '-w', '0'],
    { timeout: 2000, maxBuffer: 1024 * 1024, encoding: 'utf8' },
  )
  return stdout
}

function vendor(record) {
  const value = record.match(/^[ |]*"idVendor"\s*=\s*(0x[\da-f]+|\d+)[ \t]*$/im)
  return value ? Number(value[1]) : null
}

function isStorage(record) {
  if (!/^[^\n]*<class IOUSBHostInterface,/.test(record)) return false
  const id = vendor(record)
  if (id !== null && id !== DJI_VENDOR) return false
  const value = record.match(/^[ |]*"bInterfaceClass"\s*=\s*(0x[\da-f]+|\d+)[ \t]*$/im)
  return value !== null && Number(value[1]) === MASS_STORAGE
}

// The Avata 2 and Goggles 3 observed here share the USB vendor and product IDs.
// Product strings can contain a serial suffix. Return known categories only.
function profile(record) {
  const product = record.match(/^[ |]*"USB Product Name"\s*=\s*"([^"\r\n]*)"/im)?.[1] ?? ''
  if (/^(?:e3t|Avata2)(?:-|$)/i.test(product)) return 'avata'
  if (/^Goggles3(?:-|$)/i.test(product)) return 'goggles'
  return 'unknown'
}

export async function inspectUsb(read = readRegistry) {
  const unavailable = { status: 'unavailable', storage: false }
  let tree
  try {
    tree = await read()
  } catch {
    // Error objects can contain raw registry data, including serial numbers.
    return unavailable
  }
  if (typeof tree !== 'string') return unavailable

  // With ioreg -r each root starts at column zero, children two columns deeper.
  const devices = tree.split(/^\+-o /m).slice(1)
  if (tree.trim() && !devices.length) return unavailable
  const profiles = []
  let storage = false
  for (const block of devices) {
    const [device, ...children] = block.split(/^  \+-o /m)
    if (vendor(device) !== DJI_VENDOR) continue
    profiles.push(profile(device))
    storage ||= children.some(isStorage)
  }
  if (!profiles.length) return { status: 'absent', storage: false }
  const both = profiles.length === 2 && profiles.includes('avata') && profiles.includes('goggles')
  const source = profiles.length === 1 ? profiles[0] : both ? 'both' : 'multiple'
  return { status: 'detected', storage, source }
}
