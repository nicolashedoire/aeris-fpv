// A purely visual test. No connection to telemetry, flight controls or hardware.
const duration = 5000

export function setupMotorSimulation(dialog, win = window) {
  const start = dialog.querySelector('#motor-start')
  const stop = dialog.querySelector('#motor-stop')
  const state = dialog.querySelector('#motor-state')
  const time = dialog.querySelector('#motor-time')
  const level = dialog.querySelector('#motor-level')
  const doc = win.document
  let deadline = null
  let timer

  function display(ms) {
    time.textContent = (Math.ceil(ms / 100) / 10).toFixed(1).replace('.', ',')
    level.style.transform = 'scaleX(' + ms / duration + ')'
  }

  function finish(label, reset = false) {
    if (deadline === null && !reset) return
    const refocus = doc.activeElement === stop && dialog.open && !doc.hidden
    win.clearTimeout(timer)
    deadline = null
    dialog.dataset.running = 'false'
    state.textContent = label
    display(reset ? duration : 0)
    start.disabled = false
    stop.disabled = true
    if (refocus) start.focus({ preventScroll: true })
  }

  function tick() {
    if (deadline === null) return
    if (!dialog.open || doc.hidden) return interrupt()
    const remaining = deadline - win.performance.now()
    if (remaining <= 0) return finish('Arrêt automatique')
    display(remaining)
    timer = win.setTimeout(tick, Math.min(50, Math.ceil(remaining)))
  }

  start.addEventListener('click', () => {
    if (deadline !== null || !dialog.open || doc.hidden) return
    const refocus = doc.activeElement === start
    deadline = win.performance.now() + duration
    dialog.dataset.running = 'true'
    state.textContent = 'En rotation'
    start.disabled = true
    stop.disabled = false
    if (refocus) stop.focus({ preventScroll: true })
    tick()
  })
  stop.addEventListener('click', () => finish('Arrêt manuel'))
  dialog.addEventListener('keydown', (event) => {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
  })
  const interrupt = () => finish('Interrompu')
  dialog.addEventListener('close', interrupt)
  dialog.addEventListener('cancel', interrupt)
  win.addEventListener('blur', interrupt)
  win.addEventListener('pagehide', interrupt)
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) interrupt()
  })
  return () => finish('Prêt', true)
}
