import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inspectUsb } from './usb.mjs'
import { telemetryStream } from './telemetry.mjs'

const root = new URL('../', import.meta.url)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}
const files = new Map([['/', new URL('index.html', root)]])
for (const dir of ['src', 'public']) {
  for (const file of await readdir(new URL(dir, root), { withFileTypes: true })) {
    if (file.isFile() && extname(file.name) in types) {
      files.set('/' + dir + '/' + file.name, new URL(dir + '/' + file.name, root))
    }
  }
}

export function aerisServer(scan = inspectUsb, stream = telemetryStream()) {
  let lastScan = 0
  let result
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=(), serial=()')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
    )
    res.setHeader('Cache-Control', 'no-store')
    const stop = (code) => {
      res.writeHead(code)
      res.end()
    }
    const hosts = ['localhost', '127.0.0.1'].map((name) => name + ':' + req.socket.localPort)
    if (!hosts.includes(req.headers.host)) return stop(403)
    if (!['GET', 'HEAD'].includes(req.method)) return stop(405)
    const path = req.url.split('?')[0]
    try {
      if (path === '/api/usb' || path === '/api/telemetry') {
        // A same-origin request is required even for the presence bit.
        const origin = req.headers.origin
        if (origin && origin !== 'http://' + req.headers.host) return stop(403)
        if (req.headers['x-aeris'] !== 'local') return stop(403)
        if (path === '/api/telemetry') {
          if (req.method !== 'GET') return stop(405)
          // Never rely on the cached presence check when opening a stream.
          const { status, source } = await scan()
          if (res.destroyed) return
          if (status === 'detected' && (source === 'avata' || source === 'both')) return stream(res)
          const error = status === 'absent' ? 'absent'
            : ['goggles', 'multiple', 'unknown'].includes(source) ? source : 'unavailable'
          res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
          return res.end(JSON.stringify({ error }) + '\n')
        }
        if (Date.now() - lastScan > 2500) {
          result = scan()
          lastScan = Date.now()
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(await result))
      } else if (files.has(path)) {
        const file = files.get(path)
        res.setHeader('Content-Type', types[extname(file.pathname)])
        res.end(await readFile(file))
      } else stop(404)
    } catch {
      stop(500)
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4287)
  const server = aerisServer()
  server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? 'Port occupé. Choisissez un autre PORT.' : error.message)
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => console.log('AERIS • http://127.0.0.1:' + server.address().port))
}
