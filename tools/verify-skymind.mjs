// Local, offline extraction for the three SkyMind v1 logs of 12 November 2026.
// Nothing in the archive is imported or executed. Never print raw input or paths.
import { createHash } from 'node:crypto'
import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const logs = [
  'preuves/lectures-initiales.json',
  'preuves/essai-moteur1-01.json',
  'preuves/lectures-apres-essai-01.json',
]

function check(condition) {
  if (!condition) throw new Error('Données SkyMind incohérentes.')
}

async function load(path) {
  const stat = await lstat(path)
  check(stat.isFile() && stat.size <= 2_000_000)
  return readFile(path)
}

export async function verifyArchive(dir) {
  const manifest = JSON.parse(await load(join(dir, 'MANIFEST.json')))
  check((await lstat(join(dir, 'preuves'))).isDirectory())
  const data = []
  for (const name of logs) {
    // Use fixed local names, never a path supplied by the manifest.
    const entries = manifest.files.filter((file) => file.path === name)
    check(entries.length === 1)
    const bytes = await load(join(dir, name))
    check(bytes.length === entries[0].size)
    check(createHash('sha256').update(bytes).digest('hex') === entries[0].sha256)
    data.push(JSON.parse(bytes))
  }
  return summarize(...data)
}

function sequence(hex) {
  check(typeof hex === 'string' && /^(?:[0-9a-f]{2}){8,1024}$/i.test(hex))
  return hex.slice(12, 16).toLowerCase()
}

// Correlate transport sequence numbers only. No command construction or replay.
function replies(log, requests) {
  const seq = requests.map((event) => sequence(event.hex))
  check(new Set(seq).size === seq.length)
  const found = new Map()
  let next = 0
  for (const [i, frame] of log.events.entries()) {
    if (frame.kind !== 'frame' || frame.matched !== true) continue
    const result = log.results[next++]
    const rx = log.events[i - 1]
    check(rx?.kind === 'rx' && rx.hex === frame.hex && frame.hex === result?.response_hex)
    const index = seq.indexOf(sequence(frame.hex))
    check(index >= 0 && !found.has(index) && log.events.indexOf(requests[index]) < i)
    found.set(index, { result, time: rx.monotonic })
  }
  check(next === log.results.length)
  return found
}

function readings(found) {
  let zeros = 0
  for (let i = 0; i < 8; i++) {
    const row = found.get(i)?.result
    check(row?.status === 0)
    // Each pair in this archive contains metadata followed by a parameter read.
    if (i % 2 === 0) continue
    check(/^[0-9a-f]{18}$/i.test(row.payload_hex))
    check(row.response_hex.slice(-22, -4) === row.payload_hex)
    if (row.payload_hex.endsWith('00000000')) zeros++
  }
  return { successfulReads: 8, zeroValues: zeros }
}

function separateReads(log) {
  const requests = log.events.filter((e) => e.kind === 'tx')
  check(log.completed === true && requests.length === 8)
  return readings(replies(log, requests))
}

const ms = (seconds) => Math.round(seconds * 10000) / 10

// This specific journal logged one complete frame for each receive event.
function receptionWindows(events, start, stop) {
  const counts = { beforeStart: 0, betweenIntents: 0, afterStopIntent: 0 }
  let previous = -Infinity
  for (const [i, event] of events.entries()) {
    if (event.kind === 'frame') check(events[i - 1]?.kind === 'rx')
    if (event.kind !== 'rx') continue
    check(events[i + 1]?.kind === 'frame' && events[i + 1].hex === event.hex)
    const time = event.monotonic
    check(Number.isFinite(time) && time >= previous)
    previous = time
    if (time < start) counts.beforeStart++
    else if (time < stop) counts.betweenIntents++
    else counts.afterStopIntent++
  }
  return counts
}

export function summarize(before, trial, after) {
  for (const log of [before, trial, after]) {
    check(log.schema === 1 && log.started_utc.startsWith('2026-11-12T'))
    check(Date.parse(log.started_utc) <= Date.parse(log.finished_utc))
  }
  check(Date.parse(before.finished_utc) < Date.parse(trial.started_utc))
  check(Date.parse(trial.finished_utc) < Date.parse(after.started_utc))
  check(trial.start_attempted === true && trial.stop_attempted === true)
  check(trial.completed === false && trial.physical_stop_verified === false)
  const writes = trial.events.filter((e) => ['tx-intent', 'tx-complete'].includes(e.kind))
  check(writes.length === 20)
  for (const [i, e] of writes.entries()) {
    check(Number.isFinite(e.monotonic))
    if (i > 0) check(e.monotonic >= writes[i - 1].monotonic)
    if (i % 2 === 0) check(e.kind === 'tx-intent')
    else check(e.kind === 'tx-complete' && e.hex === writes[i - 1].hex)
  }
  const found = replies(trial, writes.filter((e) => e.kind === 'tx-complete'))
  // Check for other candidate responses among frames discarded by the old program.
  const unpaired = trial.events.filter((e) => e.kind === 'frame' && e.matched !== true)
  const ids = new Set([sequence(writes[16].hex), sequence(writes[18].hex)])
  const candidates = unpaired.filter((frame) => ids.has(sequence(frame.hex)))
  const start = writes[16].monotonic
  const stop = writes[18].monotonic
  check(stop > start && Number.isFinite(trial.stop_intent_delay_seconds))
  check(ms(stop - start) === ms(trial.stop_intent_delay_seconds))
  for (const i of [8, 9]) {
    if (found.has(i)) {
      const t = found.get(i).time
      check(Number.isFinite(t) && t >= writes[2 * i + 1].monotonic)
    }
  }
  return {
    dateUTC: '2026-11-12',
    before: separateReads(before),
    preflight: readings(found),
    host: {
      intentIntervalMs: ms(stop - start),
      startReplyRecorded: found.has(8),
      stopReplyRecorded: found.has(9),
      stopIntentToReceiveMs: found.has(9) ? ms(found.get(9).time - stop) : null,
    },
    hostReceives: receptionWindows(trial.events, start, stop),
    unpairedFrames: unpaired.length,
    unpairedWithMatchingSequence: candidates.length,
    completed: trial.completed,
    after: separateReads(after),
    physicalStopVerified: trial.physical_stop_verified,
    rotationDurationMs: null,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) {
    console.error('Usage: node tools/verify-skymind.mjs <dossier-SkyMind-reprise>')
    process.exitCode = 2
  } else {
    try {
      console.log(JSON.stringify(await verifyArchive(process.argv[2]), null, 2))
    } catch {
      console.error('Vérification impossible. Contrôlez les trois journaux et leur manifeste.')
      process.exitCode = 1
    }
  }
}
