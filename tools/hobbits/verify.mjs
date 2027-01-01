// Reanalyse the public, redacted timeline. No access to USB or private files.
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

export function pack(csv) {
  const [header, ...rows] = csv.trimEnd().split(/\r?\n/)
  assert.equal(header, 'offset_us,event')
  const buf = Buffer.alloc(rows.length * 5)
  let previous = 0
  for (const [i, row] of rows.entries()) {
    assert.match(row, /^\d{1,10},[ABRU]$/)
    const [offset, kind] = row.split(',')
    assert.ok(Number(offset) >= previous)
    previous = Number(offset)
    buf.writeUInt32BE(previous, 5 * i)
    buf.writeUInt8(kind.charCodeAt(0), 5 * i + 4)
  }
  return buf
}

function extract(runner, dir, pattern, prefix) {
  // One fixed Take Skip action per column. No imported scripts or user plugins.
  const input = '{459892e1-23ad-4418-84cf-cfbec79d3170}'
  const batch = { steps: [
    { id: input, inputs: [], action: { name: 'Batch Input', type: 6, state: {} } },
    { id: '{c720f379-6184-4d01-a8e3-d1ddbb25d834}',
      inputs: [{ stepId: input, outputPosition: 0 }],
      action: { name: 'Take Skip', type: 2, state: {
        take_skip_string: pattern, deinterleave_channels: 1, frame_based: false, interleaved: false,
      } },
    },
  ] }
  const file = join(dir, prefix + '.hbat')
  writeFileSync(file, JSON.stringify(batch))
  execFileSync(runner, ['run', '-i', join(dir, 'events.bin'), '-b', file, '-o', join(dir, prefix)],
    { timeout: 30000, stdio: 'pipe' })
  return readFileSync(join(dir, prefix + '1'))
}

export function summarize(packed, times, kinds) {
  assert.equal(times.length, 4 * kinds.length)
  assert.equal(packed.length, 5 * kinds.length)
  for (let i = 0; i < kinds.length; i++) {
    assert.equal(times.readUInt32BE(i * 4), packed.readUInt32BE(i * 5))
    assert.equal(kinds[i], packed[5 * i + 4])
  }
  const sequence = kinds.toString('latin1')
  assert.match(sequence, /^[RU]+A[RU]*B[RU]+$/)
  const a = sequence.indexOf('A')
  const b = sequence.indexOf('B')
  const time = (i) => times.readUInt32BE(4 * i)
  return {
    receives: [a, b - a - 1, kinds.length - b - 1],
    hostIntentIntervalUs: time(b) - time(a),
    stopIntentToNextReceiveUs: time(b + 1) - time(b),
    surroundingReceiveGapUs: time(b + 1) - time(a - 1),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = pack(readFileSync(new URL('chronologie.csv', import.meta.url), 'utf8'))
  const dir = mkdtempSync(join(tmpdir(), 'aeris-hobbits-'))
  try {
    writeFileSync(join(dir, 'events.bin'), data)
    const runner = process.argv[2] ?? 'hobbits-runner'
    const times = extract(runner, dir, 't32s8', 'time_')
    const kinds = extract(runner, dir, 's32t8', 'kind_')
    console.log(JSON.stringify(summarize(data, times, kinds), null, 2))
  } catch {
    console.error('Échec de la vérification hors ligne. Vérifiez le chemin de hobbits-runner et le module Take Skip.')
    process.exitCode = 1
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
