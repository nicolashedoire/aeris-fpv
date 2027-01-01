// Carte fictive. Les coordonnées sont en mètres, nord vers le haut.
const LIME = '#cefc68'
const DENSITY = 1.5
let chart

// Champ de bruit déterministe pour retrouver le même relief à chaque vol.
function makeNoise() {
  const cells = new Float32Array(256 * 256)
  let seed = 1153
  for (let i = 0; i < cells.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    cells[i] = seed / 2147483648 - 1
  }
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y)
    const a = i & 255,
      b = (i + 1) & 255
    const c = (j & 255) * 256,
      d = ((j + 1) & 255) * 256
    let u = x - i,
      v = y - j
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    const top = cells[c + a] * (1 - u) + cells[c + b] * u
    const bottom = cells[d + a] * (1 - u) + cells[d + b] * u
    return top * (1 - v) + bottom * v
  }
}

function rock(x, y, radius) {
  return radius - Math.sqrt(x * x + y * y)
}

// Adoucir la rencontre des pentes en profondeur, tout en préservant les récifs.
function merge(a, b) {
  const top = Math.max(a, b)
  const width = -top * 0.65
  const overlap = width - Math.abs(a - b)
  return overlap > 0 ? top + (overlap * overlap) / (4 * width) : top
}

// La même carte ombrée est mise en cache pour les deux niveaux de zoom.
function relief() {
  const layer = document.createElement('canvas')
  const w = (layer.width = 900 * DENSITY)
  const h = (layer.height = 840 * DENSITY)
  const ctx = layer.getContext('2d')
  const image = ctx.createImageData(w, h)
  const pixels = image.data
  const noise = makeNoise()
  const row = new Float32Array(w)
  let pixel = 0
  for (let j = 0; j < h; j++) {
    const y = (h / 2 - j) / DENSITY
    const shore = -134 + 0.39 * y + 14 * Math.sin(y / 23) - 8 * Math.cos(y / 12)
    let left = 0
    for (let i = 0; i < w; i++) {
      const x = (i - w / 2) / DENSITY
      const ridge = noise(x / 64, y / 48)
      const slope = noise(x / 23, y / 15)
      const ledge = noise(x / 8, y / 6)
      const grit = noise(x / 2.4, y / 1.9)
      let land = shore - x + 23 * ridge
      land = merge(land, rock(x + 135, (y - 55) * 1.6, 79))
      land = merge(land, rock(x + 169, (y + 22) * 1.35, 57))
      land = merge(land, rock(x + 56, (y - 16) * 1.3, 7))
      land = merge(land, rock(x - 64, (y - 53) * 1.15, 9))
      land = merge(land, rock(x - 114, (y - 70) * 1.5, 23))
      land = merge(land, rock(x - 152, (y - 77) * 1.6, 8))
      const z = land + 8 * slope + 4.5 * ledge + 2.2 * grit
      const height =
        land + 8 * slope + 1.5 * ledge + Math.min(1, Math.max(0, z / 32)) * (27 * ridge + 9 * slope)
      if (z > 0) {
        const shade = Math.max(-28, Math.min(28, (height - left + height - row[i]) * 13))
        const contour = Math.max(0, 1 - Math.abs(height - 11 * Math.round(height / 11)) / 1.3)
        const light = shade + 14 * ridge + 9 * grit + contour * 33
        const grass = Math.min(1, z / 8)
        pixels[pixel++] = 70 + 14 * grass + light
        pixels[pixel++] = 77 + 25 * grass + light
        pixels[pixel++] = 69 + 7 * grass + light * 0.75
      } else {
        const depth = z + Math.min(1, -z / 30) * (12 * ridge - slope - 2.5 * ledge - 2.2 * grit)
        const shoal = 1 / (1 - depth / 16)
        const contour = Math.abs(depth - Math.round(depth / 24) * 24)
        const line = z > -1.5 ? 90 : Math.max(0, 1 - contour / 1.2) * 18
        const light = line + 2.5 * ridge + 1.2 * slope
        pixels[pixel++] = 18 + 22 * shoal + light
        pixels[pixel++] = 39 + 59 * shoal + light
        pixels[pixel++] = 51 + 58 * shoal + light
      }
      pixels[pixel++] = 255
      row[i] = left = height
    }
  }
  ctx.putImageData(image, 0, 0)
  return layer
}

function grid(ctx, x, y, scale, large) {
  const { width, height } = ctx.canvas
  const pitch = (large ? 50 : 75) * scale
  ctx.beginPath()
  for (let i = x % pitch; i < width; i += pitch) {
    ctx.moveTo(i, 0)
    ctx.lineTo(i, height)
  }
  for (let j = y % pitch; j < height; j += pitch) {
    ctx.moveTo(0, j)
    ctx.lineTo(width, j)
  }
  ctx.lineWidth = 1
  ctx.strokeStyle = '#dbfaff24'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, y, 180 * scale, 0, Math.PI * 2)
  ctx.setLineDash([9, 8])
  ctx.lineWidth = 2
  ctx.strokeStyle = large ? '#e5faff69' : '#e5faff35'
  ctx.stroke()
  ctx.setLineDash([])
}

function ruler(ctx, scale) {
  const x = ctx.canvas.width - 40
  const y = ctx.canvas.height - 36
  const length = 50 * scale
  ctx.save()
  ctx.strokeStyle = ctx.fillStyle = '#f1f8fb'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(x - length, y - 10)
  ctx.lineTo(x - length, y)
  ctx.lineTo(x, y)
  ctx.lineTo(x, y - 10)
  ctx.stroke()
  ctx.font = '600 21px JetBrains, monospace'
  ctx.textAlign = 'center'
  ctx.fillText('50 m', x - length / 2, y - 16)
  ctx.restore()
}

function home(ctx, x, y, droneX, droneY, size) {
  const dx = x - droneX,
    dy = y - droneY
  const distance = Math.hypot(dx, dy)
  const offset = 48 * size
  ctx.save()
  ctx.strokeStyle = '#e2eff1db'
  ctx.lineWidth = 2 * size
  // Décaler le repère avec un trait de rappel quand la flèche le masquerait.
  if (distance < offset) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    x = droneX + (distance > 1 ? dx / distance : 0) * offset
    y = droneY + (distance > 1 ? dy / distance : 1) * offset
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(x, y, 15 * size, 0, Math.PI * 2)
  ctx.fillStyle = '#112029'
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#eefbff'
  ctx.font = '800 ' + 19 * size + 'px Manrope, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('H', x, y)
  ctx.restore()
}

function arrow(ctx, x, y, heading, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.rotate((heading * Math.PI) / 180)
  const cone = ctx.createRadialGradient(0, 0, 10, 0, 0, 110)
  cone.addColorStop(0, '#cefc6890')
  cone.addColorStop(1, '#cefc6800')
  ctx.fillStyle = cone
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, 110, -Math.PI / 2 - 0.59, -Math.PI / 2 + 0.59)
  ctx.fill()
  ctx.shadowColor = '#040f16cc'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  ctx.beginPath()
  ctx.moveTo(0, -25)
  ctx.lineTo(19, 18)
  ctx.lineTo(0, 10)
  ctx.lineTo(-19, 18)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 6
  ctx.strokeStyle = '#15232c'
  ctx.stroke()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = LIME
  ctx.fill()
  ctx.restore()
}

export function drawMap(canvas, flight, trail = [], large = false) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const scale = large ? height / 440 : Math.min(0.96, 103 / Math.max(1, Math.abs(flight.y)))
  const dx = flight.x * scale,
    dy = -flight.y * scale
  const x = width / 2 - (large ? 0 : dx)
  const y = height / 2 - (large ? 0 : dy)
  const size = large ? 1.4 : 1
  chart ??= relief()
  const w = (chart.width * scale) / DENSITY,
    h = (chart.height * scale) / DENSITY
  ctx.save()
  ctx.drawImage(chart, x - w / 2, y - h / 2, w, h)
  grid(ctx, x, y, scale, large)
  if (trail.length) {
    ctx.beginPath()
    for (const [east, north] of trail) ctx.lineTo(x + east * scale, y - north * scale)
    ctx.lineTo(x + dx, y + dy)
    ctx.lineJoin = 'round'
    ctx.lineWidth = 6 * size
    ctx.strokeStyle = '#10242f90'
    ctx.stroke()
    ctx.lineWidth = 3 * size
    ctx.strokeStyle = LIME
    ctx.stroke()
  }
  home(ctx, x, y, x + dx, y + dy, size)
  arrow(ctx, x + dx, y + dy, flight.heading, size)
  if (large) ruler(ctx, scale)
  ctx.restore()
}
