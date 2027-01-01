import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { summarize, verifyArchive } from '../tools/verify-skymind.mjs'

// Synthetic records contain an arbitrary counter and filler, no device messages.
function fixture() {
  const logs = [0, 1, 2].map((n) => ({
    schema: 1,
    started_utc: '2026-11-12T00:0' + n + ':00Z',
    finished_utc: '2026-11-12T00:0' + n + ':01Z',
    identity: 'private-fixture',
    events: [],
    results: [],
    completed: n !== 1,
  }))
  const trial = logs[1]
  Object.assign(trial, {
    start_attempted: true, stop_attempted: true,
    stop_intent_delay_seconds: 0.21, physical_stop_verified: false,
  })
  for (const log of logs) {
    for (let i = 0; i < (log === trial ? 10 : 8); i++) {
      const t = i === 9 ? 0.61 : i * 0.05
      const hex = 'aa'.repeat(6) + '000' + i
      if (log === trial) {
        log.events.push({ kind: 'tx-intent', monotonic: t, hex })
        log.events.push({ kind: 'tx-complete', monotonic: t + 0.001, hex })
      } else {
        log.events.push({ kind: 'tx', hex })
      }
      if (i === 8) continue
      const payload = 'bb'.repeat(5) + '00'.repeat(4)
      const reply = hex + payload + 'aaaa'
      log.events.push({ kind: 'rx', monotonic: t + 0.003, hex: reply })
      log.events.push({ kind: 'frame', matched: true, hex: reply })
      log.results.push({ response_hex: reply, payload_hex: payload, status: 0 })
    }
  }
  return logs
}

test('host timings are separate from physical evidence and raw identifiers', () => {
  const report = summarize(...fixture())
  assert.deepEqual(report.host, {
    intentIntervalMs: 210, startReplyRecorded: false, stopReplyRecorded: true,
    stopIntentToReceiveMs: 3,
  })
  assert.equal(report.after.zeroValues, 4)
  assert.equal(report.physicalStopVerified, false)
  assert.equal(report.rotationDurationMs, null)
  assert.doesNotMatch(JSON.stringify(report), /private-fixture|hex|aaaa|bbbb/)
})

test('a late reply to the first request does not confirm the second one', () => {
  const logs = fixture()
  const { events, results } = logs[1]
  const reply = events.at(-1).hex.replace('0009', '0008')
  events.at(-2).hex = events.at(-1).hex = results.at(-1).response_hex = reply
  const report = summarize(...logs)
  assert.equal(report.host.startReplyRecorded, true)
  assert.equal(report.host.stopReplyRecorded, false)
  assert.equal(report.host.stopIntentToReceiveMs, null)
})

test('counts possible sequence matches in discarded frames without treating them as proof', () => {
  const logs = fixture()
  const { events } = logs[1]
  const hex = events.at(-6).hex
  events.push({ kind: 'rx', monotonic: 0.62, hex }, { kind: 'frame', matched: false, hex })
  const report = summarize(...logs)
  assert.equal(report.unpairedFrames, 1)
  assert.equal(report.unpairedWithMatchingSequence, 1)
  assert.equal(report.host.startReplyRecorded, false)
})

test('counts receives without inferring what happened during an unobserved interval', () => {
  const logs = fixture()
  assert.deepEqual(summarize(...logs).hostReceives, { beforeStart: 8, betweenIntents: 0, afterStopIntent: 1 })
  const hex = 'cd'.repeat(10)
  logs[1].events.splice(-4, 0,
    { kind: 'rx', monotonic: 0.45, hex }, { kind: 'frame', matched: false, hex })
  assert.equal(summarize(...logs).hostReceives.betweenIntents, 1)
  logs[1].events.splice(-5, 1)
  assert.throws(() => summarize(...logs))
})

test('missing replies leave the rotation duration unknown', () => {
  const logs = fixture()
  logs[1].events.splice(-2)
  logs[1].results.pop()
  const report = summarize(...logs)
  assert.equal(report.host.stopReplyRecorded, false)
  assert.equal(report.rotationDurationMs, null)
})

test('rejects inconsistent timings, sequence numbers and incomplete readings', () => {
  for (const alter of [
    (trial) => { trial.events.at(-4).monotonic = 0 },
    (trial) => { trial.stop_intent_delay_seconds = 0.7 },
    (trial) => { trial.events.at(-3).hex = trial.events[0].hex },
    (trial) => { trial.results[1].status = 1 },
    (trial) => { trial.events.at(-2).monotonic = 0 },
    (trial) => { trial.events.at(-1).hex = 'unrelated' },
  ]) {
    const logs = fixture()
    alter(logs[1])
    assert.throws(() => summarize(...logs))
  }
})

test('checks manifest integrity before parsing the archived logs', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'aeris-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await mkdir(join(dir, 'preuves'))
  const names = ['lectures-initiales', 'essai-moteur1-01', 'lectures-apres-essai-01']
  const files = []
  const logs = fixture()
  for (const [i, log] of logs.entries()) {
    const path = 'preuves/' + names[i] + '.json'
    const bytes = Buffer.from(JSON.stringify(log))
    await writeFile(join(dir, path), bytes)
    files.push({ path, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  await writeFile(join(dir, 'MANIFEST.json'), JSON.stringify({ files }))
  assert.deepEqual(await verifyArchive(dir), summarize(...logs))
  logs[0].identity = 'changed-fixture'
  await writeFile(join(dir, files[0].path), JSON.stringify(logs[0]))
  await assert.rejects(verifyArchive(dir), /incohérentes/)
})
