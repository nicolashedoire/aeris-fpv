import test from 'node:test'
import assert from 'node:assert/strict'
import { setupMotorSimulation } from '../src/motor.js'

function simulation() {
  const document = Object.assign(new EventTarget(), { hidden: false, activeElement: null })
  const win = Object.assign(new EventTarget(), { document })
  const elements = new Map()
  for (const id of ['start', 'stop', 'state', 'time', 'level']) {
    elements.set(
      '#motor-' + id,
      Object.assign(new EventTarget(), {
        style: {},
        focus() {
          document.activeElement = this
        },
      }),
    )
  }
  const dialog = Object.assign(new EventTarget(), {
    open: true,
    dataset: {},
    querySelector: (selector) => elements.get(selector),
  })

  // Les échéances et performance.now() partagent la même horloge monotone.
  let now = 0
  const timers = new Map()
  win.performance = { now: () => now }
  win.setTimeout = (callback, delay) => {
    const key = Symbol()
    timers.set(key, { callback, at: now + delay })
    return key
  }
  win.clearTimeout = (key) => timers.delete(key)
  function advance(ms) {
    const target = now + ms
    while (timers.size) {
      const [key, next] = [...timers].sort((a, b) => a[1].at - b[1].at)[0]
      if (next.at > target) break
      assert.ok(next.at > now)
      now = next.at
      timers.delete(key)
      next.callback()
    }
    now = target
  }

  const reset = setupMotorSimulation(dialog, win)
  reset()
  const start = elements.get('#motor-start')
  const stop = elements.get('#motor-stop')
  function checkRunning(running) {
    assert.equal(dialog.dataset.running, String(running))
    assert.equal(start.disabled, running)
    assert.equal(stop.disabled, !running)
    if (!running) assert.equal(timers.size, 0)
  }
  return { win, dialog, reset, start, stop, advance, checkRunning, time: elements.get('#motor-time') }
}

test('le moteur simulé s’arrête à cinq secondes, même après un second clic', () => {
  const { start, advance, checkRunning, time } = simulation()
  checkRunning(false)
  assert.equal(time.textContent, '5,0')
  start.dispatchEvent(new Event('click'))
  checkRunning(true)
  advance(250)
  start.dispatchEvent(new Event('click'))
  advance(2250)
  assert.match(time.textContent, /^2,[56]$/)
  advance(2499)
  checkRunning(true)
  advance(1)
  checkRunning(false)
  assert.equal(time.textContent, '0,0')
})

test('l’arrêt manuel est immédiat et le prochain essai dispose de cinq secondes', () => {
  const { win, start, stop, advance, checkRunning } = simulation()
  start.focus()
  start.dispatchEvent(new Event('click'))
  assert.equal(win.document.activeElement, stop)
  advance(1250)
  stop.dispatchEvent(new Event('click'))
  checkRunning(false)
  assert.equal(win.document.activeElement, start)
  start.dispatchEvent(new Event('click'))
  advance(4999)
  checkRunning(true)
  advance(1)
  checkRunning(false)
})

for (const event of ['close', 'cancel', 'blur', 'pagehide', 'visibilitychange']) {
  test('interruption sans reprise automatique du moteur simulé sur ' + event, () => {
    const { win, dialog, start, advance, checkRunning, reset, time } = simulation()
    start.dispatchEvent(new Event('click'))
    advance(500)
    checkRunning(true)
    if (event === 'close') dialog.open = false
    if (event === 'visibilitychange') win.document.hidden = true
    const target = { close: dialog, cancel: dialog, visibilitychange: win.document }[event] ?? win
    target.dispatchEvent(new Event(event))
    checkRunning(false)
    dialog.open = true
    win.document.hidden = false
    win.document.dispatchEvent(new Event('visibilitychange'))
    win.dispatchEvent(new Event('focus'))
    advance(1000)
    checkRunning(false)
    reset()
    checkRunning(false)
    assert.equal(time.textContent, '5,0')
  })
}
