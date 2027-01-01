const messages = {
  waiting: 'En attente du signal USB…',
  active: 'Avata 2 · Données USB en direct',
  goggles: 'Goggles 3 · Casque seul',
  multiple: 'Plusieurs appareils DJI',
  unknown: 'Modèle DJI non reconnu',
  absent: 'Aucun appareil DJI détecté',
  busy: 'Liaison USB déjà utilisée',
  unavailable: 'Lecture USB indisponible',
  timeout: 'Aucune mesure reçue à temps',
  disconnected: 'Appareil déconnecté',
  stale: 'Signal interrompu',
  end: 'Session terminée',
  stopped: 'Lecture arrêtée',
  hidden: 'Lecture suspendue en arrière-plan',
  invalid: 'Données USB illisibles',
}

const guidance = {
  goggles: 'Le Mac détecte le casque seul. Pour lire la télémétrie, branchez l’Avata 2 au Mac par USB puis cliquez sur Relancer.',
  multiple: 'La source est ambiguë. Gardez uniquement l’Avata 2 connecté puis cliquez sur Relancer.',
  unknown: 'Le nom USB ne correspond à aucun profil connu. La lecture reste désactivée.',
}

const measures = {
  height: ['Hauteur relative', 'm'],
  horizontal: ['Vitesse horizontale', 'm/s'],
  vertical: ['Vitesse verticale', 'm/s'],
  north: ['Nord', 'm/s'],
  east: ['Est', 'm/s'],
  roll: ['Roulis', '°'],
  pitch: ['Tangage', '°'],
  yaw: ['Lacet', '°'],
}

function metric(key) {
  const [label, unit] = measures[key]
  return `<div><span>${label}</span><b data-reading="${key}">—</b><small>${unit}</small></div>`
}

function horizon() {
  let ladder = ''
  let ticks = ''
  for (let angle = -60; angle <= 60; angle += 5) {
    const minor = angle % 10 !== 0
    const width = minor ? 14 : 32
    ticks += `<path transform="rotate(${angle} 128 128)" d="M128 10v${minor ? 4 : 9}"/>`
    if (!angle) continue
    ladder += `<g transform="translate(128 ${128 - angle * 3})">
      <path d="M-${width} 0H${width}"/>
      ${minor ? '' : `<text x="40" y="4">${angle}</text><text x="-40" y="4" text-anchor="end">${angle}</text>`}
    </g>`
  }

  return `<svg class="live-dial" viewBox="0 0 256 256" aria-hidden="true">
    <defs>
      <clipPath id="live-disc"><circle cx="128" cy="128" r="104"/></clipPath>
      <linearGradient id="live-sky" x2="0" y2="1">
        <stop stop-color="#0d2940"/><stop offset="1" stop-color="#217f9b"/>
      </linearGradient>
      <linearGradient id="live-earth" x2="0" y2="1">
        <stop stop-color="#63534b"/><stop offset="1" stop-color="#282627"/>
      </linearGradient>
    </defs>
    <circle cx="128" cy="128" r="123" fill="#121619" stroke="#42484f"/>
    <g fill="none" stroke="#9eacb6" stroke-width="1.5">${ticks}</g>
    <circle cx="128" cy="128" r="105" fill="#1e2429" stroke="#364048" stroke-width="2"/>
    <g clip-path="url(#live-disc)">
      <g class="live-bank">
        <g class="live-pitch">
          <path fill="url(#live-sky)" d="M8 -282H248V128H8Z"/>
          <path fill="url(#live-earth)" d="M8 128H248V538H8Z"/>
          <path stroke="white" stroke-width="2" d="M8 128H248"/>
          <g fill="white" stroke="white" stroke-width="1.25">${ladder}</g>
        </g>
        <path fill="white" d="M128 25l-6 10h12Z"/>
      </g>
    </g>
    <path d="M128 22l-5-10h10Z" fill="currentColor"/>
    <g class="live-sight" stroke-linejoin="round" fill="none">
      <g stroke="#132028" stroke-width="7">
        <path id="live-wings" d="M41 128h43v11M215 128h-43v11M109 138l19-10 19 10"/>
      </g>
      <use href="#live-wings" stroke="currentColor" stroke-width="3"/>
    </g>
    <text class="live-idle" x="128" y="132" text-anchor="middle">SANS DONNÉES</text>
  </svg>`
}

const number = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const fields = ['height', 'north', 'east', 'down', 'pitch', 'roll', 'yaw']
let dispose

export function openLive() {
  dispose?.()
  const dialog = document.getElementById('live')
  const body = document.getElementById('live-body')
  body.innerHTML = `
    <div class="live-bar">
      <span role="status"></span>
      <button type="button"></button>
    </div>
    <div class="live-board">
      ${horizon()}
      <div class="live-velocity">
        ${metric('height')}${metric('horizontal')}${metric('vertical')}
        <div class="live-components">${metric('north')}${metric('east')}</div>
      </div>
    </div>
    <div class="live-angles">${metric('roll')}${metric('pitch')}${metric('yaw')}</div>
    <div class="live-foot"><strong>Lecture seule</strong><span>Batterie indisponible</span></div>
    <p></p>`

  const state = body.querySelector('[role="status"]')
  const button = body.querySelector('button')
  const bank = body.querySelector('.live-bank')
  const pitch = body.querySelector('.live-pitch')
  const values = body.querySelectorAll('[data-reading]')
  let request, expiry, lastRoll

  function status(key) {
    if (body.dataset.state === key && state.textContent) return
    body.dataset.state = key
    state.textContent = messages[key]
    body.querySelector('p').textContent = guidance[key] ??
      'Télémétrie USB expérimentale, non certifiée pour le pilotage. Aucune commande envoyée au drone.'
    button.textContent = request && key !== 'stale' ? 'Arrêter' : 'Relancer'
    if (key === 'active') return
    for (const value of values) value.textContent = '—'
    bank.style.transform = pitch.style.transform = ''
    lastRoll = undefined
  }

  function stop(reason) {
    clearTimeout(expiry)
    request?.abort()
    request = undefined
    status(reason)
  }

  function update(data) {
    if (data?.error) {
      const known = ['absent', 'busy', 'unavailable', 'timeout', 'disconnected', 'goggles', 'multiple', 'unknown']
      stop(known.includes(data.error) ? data.error : 'unavailable')
      return
    }
    if (!fields.every((key) => Number.isFinite(data?.[key]))) return stop('invalid')
    const readings = { ...data, horizontal: Math.hypot(data.north, data.east), vertical: -data.down }
    for (const value of values) {
      const n = readings[value.dataset.reading]
      value.textContent = number.format(Math.abs(n) < 0.05 ? 0 : n)
    }
    // Interpolate across ±180° by the shorter arc.
    lastRoll = data.roll + 360 * Math.round(((lastRoll ?? data.roll) - data.roll) / 360)
    bank.style.transform = `rotate(${-lastRoll}deg)`
    pitch.style.transform = `translateY(${3 * data.pitch}px)`
    status('active')
    clearTimeout(expiry)
    expiry = setTimeout(() => status('stale'), 2500)
  }

  async function start() {
    stop('stopped')
    if (!dialog.open || document.hidden) return status('hidden')
    request = new AbortController()
    const { signal } = request
    status('waiting')
    expiry = setTimeout(() => stop('timeout'), 12000)
    try {
      const response = await fetch('/api/telemetry', { headers: { 'X-Aeris': 'local' }, signal })
      if (signal.aborted) return
      if (!response.body) return stop('unavailable')
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let pending = ''
      while (!signal.aborted) {
        const { done, value } = await reader.read()
        if (signal.aborted) return
        const lines = (pending + decoder.decode(value, { stream: !done })).split('\n')
        pending = done ? '' : lines.pop()
        if (pending.length > 1024) return stop('invalid')
        for (const line of lines) {
          if (!line.trim()) continue
          if (line.length > 1024) return stop('invalid')
          update(JSON.parse(line))
          if (signal.aborted) return
        }
        if (done) return stop(response.ok ? 'end' : 'unavailable')
      }
    } catch (error) {
      if (!signal.aborted) stop(error instanceof SyntaxError ? 'invalid' : 'unavailable')
    }
  }

  const suspend = () => stop('hidden')
  const visibility = () => {
    if (document.hidden) suspend()
  }
  dispose = () => {
    stop('stopped')
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', suspend)
    dialog.removeEventListener('close', dispose)
    button.onclick = null
    dispose = undefined
  }
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', suspend)
  dialog.addEventListener('close', dispose)
  button.onclick = () => (request && body.dataset.state !== 'stale' ? stop('stopped') : start())
  start()
}
