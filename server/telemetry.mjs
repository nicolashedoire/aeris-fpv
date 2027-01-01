import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const program = fileURLToPath(new URL('../.local/receive', import.meta.url))
const errors = ['timeout', 'unavailable', 'absent', 'busy', 'disconnected', 'timeout', 'goggles', 'unknown', 'multiple']
const fields = ['height', 'north', 'east', 'down', 'pitch', 'roll', 'yaw']
export function filterSample(line) {
  try {
    const data = JSON.parse(line)
    if (!fields.every((k) => Number.isFinite(data?.[k]))) return null
    return Object.fromEntries(fields.map((k) => [k, data[k]]))
  } catch {
    return null
  }
}

export function telemetryStream(start = () => spawn(program, [], { stdio: ['ignore', 'pipe', 'ignore'] })) {
  let active = false
  return function stream(res) {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
    res.flushHeaders()
    const finish = (error) => {
      if (!res.destroyed && !res.writableEnded) res.end(JSON.stringify({ error }) + '\n')
    }
    if (active) return finish('busy')
    if (process.platform !== 'darwin') return finish('unavailable')
    const child = start()
    active = true
    const watchdog = setTimeout(() => child.kill('SIGTERM'), 123_000)
    res.on('close', () => {
      if (child.exitCode === null) child.kill('SIGTERM')
    })
    child.on('error', () => finish('unavailable'))
    child.once('close', (code) => {
      clearTimeout(watchdog)
      active = false
      finish(errors[code] ?? 'unavailable')
    })
    const reader = createInterface({ input: child.stdout, crlfDelay: Infinity })
    reader.on('line', (line) => {
      const sample = filterSample(line)
      if (!sample || res.destroyed || res.writableEnded) return
      if (!res.write(JSON.stringify(sample) + '\n')) {
        finish('disconnected')
        child.kill('SIGTERM')
      }
    })
  }
}
