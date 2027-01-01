const el = (id) => document.getElementById(id)
const zero = () => ({ lift: 0, yaw: 0, forward: 0, right: 0 })
const bind = {
  s: 'down',
  d: 'right',
  arrowup: 'fwd',
  arrowdown: 'back',
  arrowleft: 'west',
  arrowright: 'east',
}

export function controls({ flight, interrupt, hint, shortcut }) {
  const sticks = [el('throttle'), el('motion')]
  const keys = new Map()
  const touch = new Map()
  let armed = false
  let padIndex = null
  let lastStick = ''

  function clear() {
    keys.clear()
    touch.clear()
    armed = false
    document.querySelectorAll('kbd.pressed').forEach((k) => k.classList.remove('pressed'))
  }
  function stop() {
    clear()
    interrupt()
  }
  function checkGround() {
    if (flight.status === 'ground') {
      hint('Appuyez sur Décoller pour commencer')
      return true
    }
    return flight.paused
  }
  document.addEventListener('keydown', (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      document.querySelector('dialog[open]') ||
      e.target.matches('input, textarea, select, [contenteditable=true]')
    )
      return
    const key = e.key.toLowerCase()
    const azerty = el('keys').value === 'AZERTY'
    const id = key === (azerty ? 'z' : 'w') ? 'up' : key === (azerty ? 'q' : 'a') ? 'left' : bind[key]
    if (id) {
      e.preventDefault()
      if (e.repeat || checkGround() || touch.size) return
      keys.set(e.code || key, id)
      el(id).classList.add('pressed')
    } else if ([' ', 'c', 'f'].includes(key)) {
      // Après le décollage le bouton actif devient « Atterrir ». Espace doit
      // toujours suspendre le vol, même si ce bouton conserve le focus.
      if (key === ' ' && flight.status === 'ground' && e.target.matches('button')) return
      e.preventDefault()
      if (!e.repeat) shortcut(key)
    }
  })
  document.addEventListener('keyup', (e) => {
    const code = e.code || e.key.toLowerCase()
    const id = keys.get(code)
    if (id) el(id).classList.remove('pressed')
    keys.delete(code)
  })

  sticks.forEach((s, index) => {
    for (let i = 0; i < 4; i++) {
      const arrow = document.createElement('b')
      arrow.style.setProperty('--angle', 90 * i + 'deg')
      s.querySelector('.axes').append(arrow)
    }
    function move(e) {
      const p = touch.get(index)
      if (!p || p.id !== e.pointerId) return
      const { left, top, width } = s.getBoundingClientRect()
      const x = e.clientX - left - width / 2,
        y = e.clientY - top - width / 2
      const length = Math.max(width * 0.27, Math.hypot(x, y))
      p.x = x / length
      p.y = -y / length
    }
    s.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || touch.has(index) || checkGround() || keys.size) return
      e.preventDefault()
      s.setPointerCapture(e.pointerId)
      touch.set(index, { id: e.pointerId, x: 0, y: 0 })
      move(e)
    })
    s.addEventListener('pointermove', move)
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      s.addEventListener(type, (e) => {
        if (touch.get(index)?.id !== e.pointerId) return
        touch.delete(index)
        if (type !== 'pointerup') stop()
      })
    }
    s.addEventListener('contextmenu', (e) => e.preventDefault())
  })
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  screen.orientation?.addEventListener('change', stop)
  window.addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index === padIndex) {
      padIndex = null
      stop()
    }
  })

  const norm = (n) => Math.sign(n) * Math.max(0, (Math.abs(n) - 0.14) / 0.86)
  const padHelp = el('pad-state').textContent
  function gamepad(blocked) {
    const enabled = el('pad').checked
    let pad
    if (enabled) {
      try {
        pad = Array.from(navigator.getGamepads()).find(
          (p) => p?.connected && p.mapping === 'standard' && p.axes.length >= 4,
        )
      } catch {
        /* Restriction du navigateur. */
      }
    }
    if (padIndex !== null && padIndex !== pad?.index) stop()
    padIndex = pad?.index ?? null
    const values = pad?.axes.slice(0, 4).map(norm) ?? []
    if (blocked || !pad) armed = false
    else if (values.every((v) => v === 0)) armed = true
    const label = !enabled
      ? padHelp
      : !pad
        ? 'En attente d’une manette standard. Appuyez sur un bouton pour la détecter.'
        : values.some((v) => v !== 0) && !armed
          ? 'Recentrez les deux sticks.'
          : 'Manette détectée. Manche gauche pour l’altitude et la rotation, droit pour les déplacements.'
    if (el('pad-state').textContent !== label) el('pad-state').textContent = label
    if (!armed) return zero()
    const [yaw, vertical, right, longitudinal] = values
    return { yaw, lift: -vertical, right, forward: -longitudinal }
  }

  function sample() {
    const blocked =
      flight.paused ||
      flight.status === 'ground' ||
      !document.hasFocus() ||
      document.querySelector('dialog[open]')
    let axes = gamepad(blocked || touch.size || keys.size)
    if (!blocked && touch.size) {
      axes = {
        yaw: touch.get(0)?.x ?? 0,
        lift: touch.get(0)?.y ?? 0,
        right: touch.get(1)?.x ?? 0,
        forward: touch.get(1)?.y ?? 0,
      }
    } else if (!blocked && keys.size) {
      const active = new Set(keys.values())
      const axis = (a, b) => Number(active.has(a)) - Number(active.has(b))
      axes = {
        lift: axis('up', 'down'),
        yaw: axis('right', 'left'),
        right: axis('east', 'west'),
        forward: axis('fwd', 'back'),
      }
    }
    const position = Object.values(axes).join()
    if (position !== lastStick) {
      lastStick = position
      const pairs = [
        [axes.yaw, -axes.lift],
        [axes.right, -axes.forward],
      ]
      sticks.forEach((s, i) => {
        const [x, y] = pairs[i]
        const d = 76 / Math.max(1, Math.hypot(x, y))
        s.classList.toggle('active', !!(x || y))
        s.querySelector('.knob').style.transform = 'translate(' + x * d + '%,' + y * d + '%)'
      })
    }
    const gain = Number(el('sensitivity').value)
    for (const k in axes) axes[k] *= gain
    return axes
  }
  return { sample, clear }
}
