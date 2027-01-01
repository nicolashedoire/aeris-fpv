import { openLive } from './live.js'
import { setupMotorSimulation } from './motor.js'
import { Flight } from './flight.js'
import { controls } from './input.js'
import { makeScene } from './scene.js'
import { drawMap } from './map.js'
import { createMedia } from './media.js'
import { createCamera } from './camera.js'
import { decimal, duration, instruments } from './instruments.js'

const el = (id) => document.getElementById(id)
const all = (selector) => document.querySelectorAll(selector)
const icon = (name) =>
  '<svg class="i" aria-hidden="true"><use href="/public/icons.svg#' + name + '"></use></svg>'
for (const node of all('[data-icon]')) node.outerHTML = icon(node.dataset.icon)

const resetMotor = setupMotorSimulation(el('motor'))
const f = new Flight()
const meters = instruments()
const gallery = createMedia()
const statuses = {
  ground: 'Au sol',
  takeoff: 'Décollage',
  flight: 'En vol',
  return: 'Retour',
  landing: 'Atterrissage',
  demo: 'Vol démo',
}
let mode = 'normal',
  previousState = '',
  toastClock,
  renderScene
let trail = [],
  maxAltitude = 0,
  maxDistance = 0,
  demoFlight = false,
  journal = []
try {
  const history = JSON.parse(localStorage.getItem('aeris-flights') || '[]')
  if (Array.isArray(history))
    journal = history
      .filter((item) => item && [item.time, item.when, item.height, item.range].every(Number.isFinite))
      .slice(0, 30)
} catch {
  /* Le stockage peut être désactivé. */
}

function hint(message) {
  clearTimeout(toastClock)
  el('toast').textContent = message
  el('toast').hidden = false
  toastClock = setTimeout(() => {
    el('toast').hidden = true
  }, 2300)
}

function interrupt() {
  f.pause()
  camera.stop()
  sync()
}

const camera = createCamera(el('scene'), gallery, hint, icon, () =>
  renderScene?.(f, camera.zoom, el('tilt-toggle').checked, true),
)
const input = controls({
  flight: f,
  interrupt,
  hint,
  shortcut(key) {
    if (key === ' ') togglePause()
    if (key === 'c') el('capture').click()
    if (key === 'f') el('fullscreen').click()
  },
})
function sync() {
  const signature = f.status + f.paused
  if (previousState === signature) return
  previousState = signature
  const ground = f.status === 'ground'
  el('state').textContent = f.paused ? 'En pause' : statuses[f.status]
  el('demo').hidden = !ground
  el('pause').hidden = ground
  el('home').hidden = ground
  el('resume').hidden = !f.paused
  el('launch').innerHTML = ground
    ? icon('ArrowUpFromLine') + 'Décoller'
    : icon('ArrowDownToLine') + 'Atterrir'
  el('launch').disabled = f.paused || f.status === 'landing'
  const manual = ['demo', 'return'].includes(f.status)
  el('home').innerHTML = manual ? icon('Gamepad2') + 'Manuel' : icon('House') + 'Retour'
  el('home').disabled = f.paused || f.status === 'landing'
  el('pause').innerHTML = icon(f.paused ? 'Play' : 'Pause')
  el('pause').title = f.paused ? 'Reprendre' : 'Pause'
  el('pause').setAttribute('aria-label', el('pause').title)
}
function togglePause() {
  input.clear()
  if (f.paused) f.resume()
  else if (!f.pause()) hint('Le drone virtuel est au sol')
  if (f.paused) camera.stop()
  sync()
}
function fly(demo) {
  input.clear()
  if (!renderScene) {
    hint('Chargement du paysage…')
    return
  }
  if (!(demo ? f.demo() : f.takeoff())) {
    hint('Batterie vide. Réinitialisez la simulation dans Réglages.')
    return
  }
  demoFlight = demo
  maxAltitude = maxDistance = 0
  trail = [[f.x, f.y]]
  sync()
}
function landed() {
  input.clear()
  camera.stop()
  journal.unshift({
    when: Date.now(),
    time: f.time,
    height: maxAltitude,
    range: maxDistance,
    demo: demoFlight,
  })
  journal = journal.slice(0, 30)
  try {
    localStorage.setItem('aeris-flights', JSON.stringify(journal))
  } catch {
    /* Mémoire uniquement. */
  }
  hint('Vol terminé · ' + duration(f.time))
}
function showJournal() {
  const list = el('flights')
  list.replaceChildren()
  if (!journal.length)
    list.innerHTML = '<div class="empty">Vos vols apparaîtront ici après l’atterrissage.</div>'
  for (const item of journal) {
    const row = document.createElement('div')
    row.className = 'line'
    const date = new Date(item.when).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    row.innerHTML =
      '<div><b>' +
      (item.demo ? 'Vol démo' : 'Vol manuel') +
      ' · ' +
      duration(item.time) +
      '</b><small>' +
      date +
      '</small></div>' +
      '<span>Altitude max. ' +
      decimal(item.height) +
      ' m<br>Distance max. ' +
      decimal(item.range) +
      ' m</span>'
    list.append(row)
  }
}
el('launch').onclick = () => {
  if (f.status === 'ground') fly(false)
  else {
    input.clear()
    f.land()
    sync()
  }
}
el('demo').onclick = () => fly(true)
el('home').onclick = () => {
  input.clear()
  if (!f.manual()) f.home()
  sync()
}
el('resume').onclick = el('pause').onclick = togglePause
el('reset').onclick = () => {
  input.clear()
  f.reset()
  trail = []
  sync()
  el('settings').close()
  hint('Simulation réinitialisée')
}
el('cockpit').onclick = () => {
  if (f.paused) hint('Appuyez sur Reprendre pour poursuivre le vol')
  else
    hint(
      f.status === 'ground'
        ? 'Décollage manuel ou vol de démonstration'
        : 'Pilotage simulé · ' + statuses[f.status],
    )
}

all('[data-mode]').forEach((btn, idx) => {
  const bars = ['<b></b>', '<b></b>', '<b></b>'].map((b, j) => (j <= idx ? '<b class="on"></b>' : b))
  btn.insertAdjacentHTML(
    'afterbegin',
    '<span aria-hidden="true" class="profile-icon">' + bars.join('') + '</span>',
  )
  btn.onclick = () => {
    mode = btn.dataset.mode
    all('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
    hint('Mode ' + btn.textContent + ' · ' + btn.title)
  }
})
function layout() {
  const azerty = el('keys').value === 'AZERTY'
  el('layout').textContent = 'Clavier ' + el('keys').value
  el('up').textContent = el('key-up').textContent = azerty ? 'Z' : 'W'
  el('left').textContent = el('key-left').textContent = azerty ? 'Q' : 'A'
}
el('keys').onchange = layout
layout()
el('grid-toggle').onchange = (e) => {
  el('grid').hidden = !e.target.checked
}
el('hud-toggle').onchange = (e) => el('view').classList.toggle('minimal', !e.target.checked)
el('tilt-toggle').checked = !matchMedia('(prefers-reduced-motion: reduce)').matches

function immersive(on) {
  document.body.classList.toggle('immersive', on)
  const btn = el('fullscreen')
  btn.innerHTML = icon(on ? 'Minimize' : 'Maximize')
  btn.title = on ? 'Quitter le plein écran' : 'Plein écran'
  btn.setAttribute('aria-label', btn.title)
}
el('fullscreen').onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen()
  const on = !document.body.classList.contains('immersive')
  immersive(on)
  if (on && document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      /* Affichage compact. */
    }
  }
}
document.onfullscreenchange = () => immersive(!!document.fullscreenElement)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !document.fullscreenElement)
    immersive(false)
})
for (const btn of all('[data-panel]')) {
  btn.onclick = () => {
    input.clear()
    interrupt()
    const name = btn.dataset.panel
    if (name === 'chart') drawMap(document.querySelector('#chart canvas'), f, trail, true)
    if (name === 'journal') showJournal()
    if (name === 'media') gallery.render()
    if (name === 'device') checkUsb()
    if (name === 'motor') resetMotor()
    btn.closest('dialog')?.close()
    el(name).showModal()
    if (name === 'live') openLive()
  }
}
all('[data-close]').forEach((btn) => {
  btn.onclick = () => btn.closest('dialog').close()
})
all('dialog').forEach((panel) => {
  panel.addEventListener('click', (e) => {
    if (e.target !== panel) return
    const box = panel.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      panel.close()
  })
})

async function checkUsb() {
  if (document.hidden) return
  let info
  try {
    const r = await fetch('/api/usb', { headers: { 'X-Aeris': 'local' }, signal: AbortSignal.timeout(3500) })
    if (r.ok) info = await r.json()
  } catch {
    /* Le simulateur fonctionne sans diagnostic matériel. */
  }
  const found = info?.status === 'detected'
  const sources = {
    avata: 'Avata 2 · USB',
    goggles: 'DJI Goggles 3',
    both: 'Avata 2 + Goggles 3',
    multiple: 'Plusieurs appareils DJI',
    unknown: 'DJI · USB détecté',
  }
  const label = found
    ? (sources[info.source] ?? sources.unknown)
    : info?.status === 'absent'
      ? 'DJI non détecté'
      : 'USB indisponible'
  el('usb').textContent = label
  el('usb-detail').textContent = label
  el('usb').parentElement.classList.toggle('found', found)
}

let then = 0,
  lastDisplay = -Infinity,
  mapStamp = ''
function update(now) {
  const dt = Math.max(0, Math.min(0.1, (now - then) / 1000))
  then = now
  const wasFlying = f.status !== 'ground'
  const axes = input.sample()
  const wasAtLimit = f.distance >= 179.99 || f.altitude >= 89.99
  f.step(dt, axes, mode)
  if (!wasAtLimit && f.distance >= 179.99) hint('Rayon maximal atteint · 180 m')
  else if (!wasAtLimit && f.altitude >= 89.99) hint('Plafond atteint · 90 m')
  if (wasFlying) {
    maxAltitude = Math.max(maxAltitude, f.altitude)
    maxDistance = Math.max(maxDistance, f.distance)
    const [x, y] = trail.at(-1)
    if (Math.hypot(f.x - x, f.y - y) > 1 || f.status === 'ground') trail.push([f.x, f.y])
    if (f.status === 'ground') landed()
  }
  sync()
  renderScene?.(f, camera.zoom, el('tilt-toggle').checked)
  if (now - lastDisplay >= 80 || !wasFlying) {
    lastDisplay = now
    meters(f)
    const stamp = [f.x, f.y, f.heading, trail.length].join()
    if (mapStamp !== stamp) {
      mapStamp = stamp
      drawMap(document.querySelector('#minimap canvas'), f, trail)
    }
  }
  requestAnimationFrame(update)
}

checkUsb()
setInterval(checkUsb, 12000)
document.addEventListener('visibilitychange', checkUsb)
makeScene(el('scene'))
  .then((draw) => {
    renderScene = draw
  })
  .catch((error) => {
    console.error(error)
    hint('Paysage indisponible. Rechargez la page.')
  })
requestAnimationFrame(update)

const panelsByHash = new Map([
  ['#usb', 'live'],
  ['#moteur', 'motor'],
])
function openDiagnostic() {
  const name = panelsByHash.get(location.hash)
  if (!name || el(name).open) return
  const current = document.querySelector('dialog[open]')
  if (current && !['live', 'motor'].includes(current.id)) return
  current?.close()
  document.querySelector('[data-panel="' + name + '"]').click()
}
window.addEventListener('hashchange', openDiagnostic)
for (const [hash, name] of panelsByHash) {
  el(name).addEventListener('close', () => {
    if (location.hash === hash) history.replaceState(null, '', location.pathname + location.search)
  })
}
openDiagnostic()
