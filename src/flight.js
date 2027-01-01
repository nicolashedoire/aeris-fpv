// Simulation locale, en mètres et secondes. Cap 0° au nord, positif vers l'est.
const RAD = Math.PI / 180
const RADIUS = 180
const CEILING = 90
const TAKEOFF_HEIGHT = 2.5
const MODES = {
  cine: { speed: 4, climb: 2, turn: 45, response: 0.45 },
  normal: { speed: 9, climb: 4, turn: 90, response: 0.26 },
  sport: { speed: 16, climb: 6, turn: 150, response: 0.18 },
}

function axis(value) {
  if (!Number.isFinite(value) || Math.abs(value) <= 0.04) return 0
  return Math.max(-1, Math.min(1, value))
}

// Interpolation douce, avec une vitesse nulle aux deux extrémités.
function ease(time, start, end) {
  const u = Math.max(0, Math.min(1, (time - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

export class Flight {
  #east = 0
  #north = 0
  #turn = 0

  constructor() {
    this.reset()
  }

  reset() {
    this.x = this.y = this.heading = this.time = this.distance = 0
    this.battery = 100
    this.paused = false
    this.#touchdown()
  }

  #touchdown() {
    this.altitude = this.vertical = this.speed = this.pitch = this.roll = 0
    this.#east = this.#north = this.#turn = 0
    this.status = 'ground'
  }

  takeoff() {
    if (this.status !== 'ground' || this.paused || this.battery <= 0) return false
    this.time = 0
    this.status = 'takeoff'
    return true
  }

  demo() {
    if (this.status !== 'ground' || this.paused || this.battery <= 0) return false
    this.x = this.y = this.heading = this.time = this.distance = 0
    this.status = 'demo'
    return true
  }

  land() {
    if (this.status === 'ground' || this.status === 'landing' || this.paused) return false
    this.status = 'landing'
    return true
  }

  home() {
    if (this.paused || !['flight', 'demo', 'takeoff'].includes(this.status)) return false
    // Freiner une descente près du sol avant d'entamer le trajet de retour.
    this.vertical = Math.max(this.vertical, -3 * this.altitude)
    this.status = 'return'
    return true
  }

  manual() {
    if (this.paused || !['demo', 'return'].includes(this.status)) return false
    this.status = this.altitude > 0 ? 'flight' : 'takeoff'
    return true
  }

  pause() {
    if (this.paused || this.status === 'ground') return false
    this.paused = true
    return true
  }

  resume() {
    if (!this.paused) return false
    this.paused = false
    return true
  }

  step(dt, axes = {}, mode = 'normal') {
    if (this.paused || this.status === 'ground' || !Number.isFinite(dt) || dt <= 0) return
    const lift = axis(axes.lift)
    const yaw = axis(axes.yaw)
    const forward = axis(axes.forward)
    const right = axis(axes.right)
    if (lift || yaw || forward || right) this.manual()

    const profile = Object.hasOwn(MODES, mode) ? MODES[mode] : MODES.normal
    const scale = profile.speed / Math.max(1, Math.hypot(forward, right))
    // Petits pas pour conserver le même comportement à 30, 60 ou 120 images/s.
    while (dt > 1e-10 && this.status !== 'ground') {
      const h = Math.min(dt, 1 / 60)
      this.time += h
      if (this.status === 'demo') this.#demoStep(h)
      else
        this.#move(
          h,
          forward * scale,
          right * scale,
          lift * profile.climb,
          yaw * profile.turn,
          profile.response,
        )
      this.distance = Math.min(RADIUS, Math.hypot(this.x, this.y))
      this.speed = Math.hypot(this.#east, this.#north)
      this.#attitude(h)
      this.battery = Math.max(
        0,
        this.battery - (h * (1 + this.speed / 35 + Math.max(0, this.vertical) / 10)) / 12,
      )
      if (this.battery === 0) this.land()
      dt -= h
    }
  }

  #move(dt, forward, right, lift, yaw, response) {
    let east = 0
    let north = 0
    let climb = 0
    const manual = this.status === 'flight'
    this.#turn += ((manual ? yaw : 0) - this.#turn) * (1 - Math.exp(-dt / 0.12))
    this.heading = (this.heading + this.#turn * dt + 360) % 360
    const angle = this.heading * RAD
    if (manual) {
      east = forward * Math.sin(angle) + right * Math.cos(angle)
      north = forward * Math.cos(angle) - right * Math.sin(angle)
      climb = lift
    } else if (this.status === 'takeoff') {
      climb = Math.min(2, 2 * (TAKEOFF_HEIGHT - this.altitude))
    } else if (this.status === 'return') {
      // Freinage progressif à l'approche du point de départ.
      const factor = Math.min(1.3, 8 / Math.max(this.distance, 0.01))
      east = -this.x * factor
      north = -this.y * factor
      climb = Math.max(0, Math.min(2, 2 * (TAKEOFF_HEIGHT - this.altitude)))
      if (this.distance < 0.08 && this.speed < 0.2) {
        this.x = this.y = this.#east = this.#north = 0
        east = north = climb = 0
        this.land()
      }
    } else if (this.status === 'landing') {
      climb = -Math.min(2.5, 0.45 + this.altitude * 0.8)
    }

    const gain = 1 - Math.exp(-dt / (manual ? response : 0.2))
    this.#east += (east - this.#east) * gain
    this.#north += (north - this.#north) * gain
    this.vertical += (climb - this.vertical) * (1 - Math.exp(-dt / 0.16))
    this.x += this.#east * dt
    this.y += this.#north * dt
    this.altitude += this.vertical * dt
    this.#confine()

    if (this.status === 'takeoff' && this.altitude >= TAKEOFF_HEIGHT - 0.01) {
      this.altitude = TAKEOFF_HEIGHT
      this.vertical = 0
      this.status = 'flight'
    } else if (this.altitude <= 0) {
      this.#touchdown()
    }
  }

  #confine() {
    if (this.altitude >= CEILING) {
      this.altitude = CEILING
      this.vertical = Math.min(0, this.vertical)
    }
    const radius = Math.hypot(this.x, this.y)
    if (radius <= RADIUS) return
    // Retirer la composante sortante sans bloquer le déplacement tangent.
    const nx = this.x / radius
    const ny = this.y / radius
    const outward = Math.max(0, this.#east * nx + this.#north * ny)
    this.#east -= outward * nx
    this.#north -= outward * ny
    this.x = RADIUS * nx
    this.y = RADIUS * ny
  }

  #attitude(dt) {
    const angle = this.heading * RAD
    const forward = this.#north * Math.cos(angle) + this.#east * Math.sin(angle)
    const right = this.#east * Math.cos(angle) - this.#north * Math.sin(angle)
    const gain = 1 - Math.exp(-dt / 0.14)
    this.pitch += (-1.35 * forward - this.pitch) * gain
    this.roll += (1.35 * right + 0.04 * this.#turn - this.roll) * gain
  }

  #demoStep(dt) {
    const t = this.time
    const x = 17 * (ease(t, 8, 22) - ease(t, 22, 36))
    const y = 60 * (ease(t, 3, 18) - ease(t, 20, 38))
    const altitude = 4.5 * (ease(t, 0, 4) - ease(t, 38, 43)) + 12.5 * (ease(t, 4, 17) - ease(t, 20, 36))
    const heading = 24 * ease(t, 4, 16) - 46 * ease(t, 16, 28) + 22 * ease(t, 28, 38)
    this.#east = (x - this.x) / dt
    this.#north = (y - this.y) / dt
    this.vertical = (altitude - this.altitude) / dt
    this.#turn = (((heading - this.heading + 540) % 360) - 180) / dt
    this.x = x
    this.y = y
    this.altitude = altitude
    this.heading = (heading + 360) % 360
    if (t >= 43 - 1e-9) {
      this.time = 43
      this.#touchdown()
    }
  }
}
