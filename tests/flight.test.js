import test from 'node:test'
import assert from 'node:assert/strict'
import { Flight } from '../src/flight.js'

function airborne() {
  const f = new Flight()
  assert.equal(f.takeoff(), true)
  f.step(3)
  assert.equal(f.status, 'flight')
  assert.equal(f.altitude, 2.5)
  return f
}

test('Au sol les axes sont inactifs, le décollage et la pose sont explicites', () => {
  const f = new Flight()
  f.step(5, { lift: 1, yaw: 1, right: 1 })
  assert.deepEqual(f, new Flight())
  assert.equal(f.takeoff(), true)
  assert.equal(f.takeoff(), false)
  f.step(1)
  assert.equal(f.status, 'takeoff')
  assert.ok(f.altitude > 0 && f.altitude < 2.5)
  assert.equal(f.demo(), false)
  f.step(3)
  assert.equal(f.land(), true)
  f.step(8, { lift: 1 })
  assert.equal(f.status, 'ground')
  assert.equal(f.altitude, 0)
  assert.equal(f.vertical, 0)
  const duration = f.time
  f.step(1)
  assert.equal(f.time, duration)
  assert.ok(f.battery < 100)
  f.reset()
  assert.deepEqual(f, new Flight())
})

test('Translation dans le repère du drone et virage vers l’est', () => {
  const f = airborne()
  f.step(2, { forward: 1, right: 1, lift: 0.5 })
  assert.ok(f.x > 0 && Math.abs(f.x - f.y) < 1e-6)
  assert.ok(f.roll > 0 && f.pitch < 0 && f.vertical > 0)
  f.reset()
  f.takeoff()
  f.step(3)
  f.step(1, { yaw: 1 })
  f.step(2)
  assert.ok(Math.abs(f.heading - 90) < 0.01)
  f.step(2, { forward: 1 })
  assert.ok(f.x > 12 && Math.abs(f.y) < 0.01)
  f.step(5, { yaw: -1 })
  assert.ok(f.heading >= 0 && f.heading < 360)
})

test('Vitesses par mode, y compris en diagonale, puis freinage', () => {
  for (const [mode, limit] of [
    ['cine', 4],
    ['normal', 9],
    ['sport', 16],
  ]) {
    const f = airborne()
    f.step(4, { forward: 3, right: -1 }, mode)
    assert.ok(f.speed <= limit + 1e-6 && f.speed > limit - 0.01)
    f.step(5, {}, mode)
    assert.ok(f.speed < 0.001)
  }
})

test('Plafond et rayon de vol, puis retour avec atterrissage à l’origine', () => {
  const f = airborne()
  f.step(25, { lift: 1, forward: 1 }, 'sport')
  assert.equal(f.altitude, 90)
  assert.equal(f.distance, 180)
  assert.equal(f.vertical, 0)
  f.step(1, { right: 1 })
  assert.ok(f.x > 0 && f.distance <= 180 + 1e-9)
  assert.equal(f.home(), true)
  f.step(5)
  assert.equal(f.status, 'return')
  assert.ok(f.distance < 160)
  f.step(65)
  assert.equal(f.status, 'ground')
  assert.equal(f.distance, 0)
  assert.equal(f.altitude, 0)
})

test('Le retour interrompt une descente proche du sol avant de rejoindre la base', () => {
  const f = airborne()
  f.step(2, { forward: 1 })
  f.step(0.75, { lift: -1 })
  assert.ok(f.altitude < 0.2 && f.vertical < -3)
  f.home()
  f.step(1)
  assert.equal(f.status, 'return')
  assert.ok(f.altitude > 1)
  f.step(15)
  assert.equal(f.status, 'ground')
  assert.equal(f.distance, 0)
})

test('Démo de 43 s avec déplacement vers le nord, virage et pose', () => {
  const f = new Flight()
  assert.equal(f.demo(), true)
  let maxNorth = 0
  let maxTurn = 0
  for (let frame = 0; frame < 43 * 30; frame++) {
    f.step(1 / 30)
    maxNorth = Math.max(f.y, maxNorth)
    maxTurn = Math.max(Math.min(f.heading, 360 - f.heading), maxTurn)
    assert.ok(f.speed < 8 && Math.abs(f.vertical) < 2)
    assert.ok(f.altitude >= 0 && f.altitude < 20)
  }
  assert.ok(maxNorth >= 59.9 && maxTurn > 15 && maxTurn <= 35)
  assert.equal(f.status, 'ground')
  assert.equal(f.time, 43)
  assert.equal(f.distance, 0)
  assert.equal(f.altitude, 0)
})

test('Reprise manuelle de la démo et du retour, sans effet de la dérive au neutre', () => {
  const f = new Flight()
  f.demo()
  f.step(15, { yaw: -0.02 })
  assert.equal(f.status, 'demo')
  f.step(0.1, { lift: -0.3 })
  assert.equal(f.status, 'flight')
  f.home()
  f.step(1)
  assert.equal(f.manual(), true)
  assert.equal(f.status, 'flight')
  f.home()
  f.step(0.1, { right: 0.2 })
  assert.equal(f.status, 'flight')
})

test('Pause totale sans reprise sur saisie et entrées invalides ignorées', () => {
  const f = airborne()
  f.step(1, { forward: 1 })
  assert.equal(f.pause(), true)
  const snapshot = { ...f }
  f.step(10, { yaw: 1 })
  assert.equal(f.land(), false)
  assert.deepEqual({ ...f }, snapshot)
  assert.equal(f.resume(), true)
  f.step(NaN)
  f.step(Infinity)
  f.step(-1)
  assert.equal(f.time, snapshot.time)
  f.step(1, { yaw: NaN, lift: Infinity })
  assert.equal(f.heading, 0)
  assert.equal(f.altitude, 2.5)
  assert.ok(f.time > snapshot.time)
})

test('Une batterie épuisée entraîne la pose et interdit le redécollage', () => {
  const f = airborne()
  f.battery = 0.01
  f.step(0.2)
  assert.equal(f.status, 'landing')
  f.step(5)
  assert.equal(f.status, 'ground')
  assert.equal(f.battery, 0)
  assert.equal(f.takeoff(), false)
})
