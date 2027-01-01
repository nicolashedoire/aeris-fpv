import test from 'node:test'
import assert from 'node:assert/strict'
import { aerisServer } from '../server/index.mjs'
import http from 'node:http'

test('Le serveur se limite aux ressources publiques et au diagnostic local', async (t) => {
  let reads = 0
  const server = aerisServer(async () => {
    reads++
    return { status: 'absent', storage: false }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const { port } = server.address()
  const origin = 'http://127.0.0.1:' + port
  const get = (path, options) => fetch(origin + path, options)
  const headers = { 'X-Aeris': 'local' }
  assert.equal((await get('/')).status, 200)
  assert.equal((await get('/public/mark.svg')).status, 200)
  for (const path of ['/.git/config', '/server/usb.mjs', '/api/flight', '/src/../server/index.mjs']) {
    assert.equal((await get(path)).status, 404)
  }
  assert.equal((await get('/api/usb', { method: 'POST', headers })).status, 405)
  assert.equal((await get('/api/usb')).status, 403)
  assert.equal(
    (await get('/api/usb', { headers: { ...headers, origin: 'https://example.net' } })).status,
    403,
  )
  const code = await new Promise((resolve, reject) => {
    http
      .get(origin + '/api/usb', { headers: { ...headers, host: 'example.net:' + port } }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
      .on('error', reject)
  })
  assert.equal(code, 403)
  assert.equal(reads, 0)
  for (let i = 0; i < 2; ++i)
    assert.deepEqual(await (await get('/api/usb', { headers })).json(), { status: 'absent', storage: false })
  assert.equal(reads, 1)
})

import { filterSample } from '../server/telemetry.mjs'
test('La télémétrie exclut les identifiants, les positions GPS et les erreurs', () => {
  const sample = { height: 0, north: 0, east: 0, down: 0, pitch: 1.2, roll: -0.8, yaw: -90 }
  assert.deepEqual(
    filterSample(JSON.stringify({ ...sample, latitude: 4, longitude: 2, serial: 'example' })),
    sample,
  )
  for (const data of ['null', '{}', 'broken', JSON.stringify({ ...sample, yaw: null })])
    assert.equal(filterSample(data), null)
})
test('Le flux refuse les requêtes étrangères et ne lance pas une lecture sur HEAD', async (t) => {
  let starts = 0
  const server = aerisServer(undefined, (res) => {
    starts++
    res.end('{"error":"absent"}\n')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port + '/api/telemetry'
  const headers = { 'X-Aeris': 'local' }
  assert.equal((await fetch(url)).status, 403)
  assert.equal((await fetch(url, { headers: { ...headers, origin: 'https://example.net' } })).status, 403)
  assert.equal((await fetch(url, { headers, method: 'HEAD' })).status, 405)
  assert.equal((await fetch(url, { headers, method: 'POST' })).status, 405)
  assert.equal(starts, 0)
  assert.deepEqual(await (await fetch(url, { headers })).json(), { error: 'absent' })
  assert.equal(starts, 1)
})
