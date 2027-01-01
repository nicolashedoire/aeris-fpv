import test from 'node:test'
import assert from 'node:assert/strict'
import { controls } from '../src/input.js'
import { Flight } from '../src/flight.js'

// Le jeu d’événements minimal évite d’imposer un moteur de navigateur aux tests.
class Element extends EventTarget {
  value = ''
  style = { setProperty() {} }
  classList = { add() {}, remove() {}, toggle() {} }
  querySelector() {
    return this
  }
  append() {}
}
class Key extends Event {
  constructor(type, key, props = {}) {
    super(type, { cancelable: true })
    this.key = key
    Object.assign(this, props)
  }
}

test('Commandes de vol, raccourcis clavier et perte de focus', (t) => {
  const elements = new Map()
  const byId = (id) => {
    if (!elements.has(id)) elements.set(id, new Element())
    return elements.get(id)
  }
  byId('keys').value = 'AZERTY'
  byId('sensitivity').value = '1'
  const doc = Object.assign(new EventTarget(), {
    getElementById: byId,
    createElement: () => new Element(),
    querySelector: () => null,
    querySelectorAll: () => [],
    hasFocus: () => true,
    matches: (selector) => selector.startsWith('button'),
  })
  const win = new EventTarget()
  for (const [k, v] of Object.entries({ document: doc, window: win, screen: {} })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, k)
    Object.defineProperty(globalThis, k, { configurable: true, value: v })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, k, original)
      else delete globalThis[k]
    })
  }
  const flight = new Flight()
  const shortcuts = []
  const input = controls({
    flight,
    hint: () => {},
    interrupt: () => flight.pause(),
    shortcut: (key) => shortcuts.push(key),
  })
  const down = (key, opts) => doc.dispatchEvent(new Key('keydown', key, opts))
  down('z')
  assert.equal(input.sample().lift, 0)
  flight.takeoff()
  flight.step(4)
  down('z')
  down('ArrowRight')
  assert.deepEqual(input.sample(), { lift: 1, yaw: 0, right: 1, forward: 0 })
  doc.dispatchEvent(new Key('keyup', 'z'))
  assert.equal(input.sample().lift, 0)
  // Même lorsque le bouton interverti « Décoller / Atterrir » conserve le focus.
  assert.equal(down(' '), false)
  down(' ', { repeat: true })
  down('c', { ctrlKey: true })
  assert.deepEqual(shortcuts, [' '])
  win.dispatchEvent(new Event('blur'))
  assert.equal(flight.paused, true)
  flight.resume()
  assert.equal(input.sample().right, 0)
  byId('keys').value = 'QWERTY'
  down('z')
  assert.equal(input.sample().lift, 0)
  down('w')
  assert.equal(input.sample().lift, 1)
  input.clear()
  assert.equal(input.sample().lift, 0)
})
