import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pack, summarize } from '../tools/hobbits/verify.mjs'

const source = readFileSync(new URL('../tools/hobbits/chronologie.csv', import.meta.url), 'utf8')
const packed = pack(source)
// An independent split checks both the archive and the expected Hobbits column layout.
const times = packed.filter((_, n) => n % 5 !== 4)
const kinds = packed.filter((_, n) => n % 5 === 4)

test('chronologie publique du 12 novembre, sans identifiant ni message USB', () => {
  assert.equal(packed.length, 705)
  assert.deepEqual(summarize(packed, times, kinds), {
    receives: [124, 0, 15],
    hostIntentIntervalUs: 207207,
    stopIntentToNextReceiveUs: 2618,
    surroundingReceiveGapUs: 209982,
  })
})

test('la vérification refuse les extractions partielles ou altérées', () => {
  assert.throws(() => summarize(packed, times.subarray(4), kinds))
  const damaged = Buffer.from(kinds)
  damaged[0] ^= 1
  assert.throws(() => summarize(packed, times, damaged))
  assert.throws(() => pack('offset_us,event\n130,R\n100,U'))
  assert.throws(() => pack('offset_us,event\n100,R,extra'))
  assert.throws(() => pack('offset_us,event\n100,Z'))
})
