export function createCamera(canvas, gallery, hint, icon, refresh) {
  const shutter = document.querySelector('#capture')
  const swap = document.querySelector('#swap')
  const timer = document.querySelector('#recording')
  let video = false,
    recorder,
    clock,
    zoom = 1
  const label = (btn, s) => {
    btn.title = s
    btn.setAttribute('aria-label', s)
  }
  const stamp = () => 'Aeris-sim-' + new Date().toISOString().replaceAll(':', '-')
  function ready() {
    shutter.classList.toggle('video', video)
    shutter.classList.remove('recording')
    timer.hidden = true
    label(shutter, video ? 'Filmer la simulation' : 'Prendre une photo')
    label(swap, video ? 'Passer en photo' : 'Passer en vidéo')
    swap.innerHTML = icon(video ? 'Camera' : 'Video')
    swap.disabled = false
  }
  const stop = () => {
    if (recorder?.state === 'recording') recorder.stop()
  }

  function save(blob, name) {
    if (blob && gallery.add(blob, name)) {
      hint('Capture ajoutée aux médias')
      if (document.querySelector('#media').open) gallery.render()
    } else hint('Capture impossible sur ce navigateur')
  }
  function start() {
    let stream
    try {
      stream = canvas.captureStream(30)
      const format = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      )
      if (!format) throw Error()
      const parts = []
      recorder = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 5_000_000 })
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      recorder.onstop = () => {
        clearInterval(clock)
        stream.getTracks().forEach((t) => t.stop())
        save(new Blob(parts, { type: format }), stamp() + (format.startsWith('video/mp4') ? '.mp4' : '.webm'))
        ready()
        recorder = null
      }
      recorder.start(1000)
      refresh()
      let elapsed = 0
      timer.hidden = false
      timer.textContent = 'REC 0 s'
      clock = setInterval(() => {
        timer.textContent = 'REC ' + ++elapsed + ' s'
        refresh()
        if (elapsed >= 120) stop()
      }, 1000)
      shutter.classList.add('recording')
      label(shutter, 'Arrêter la vidéo')
      swap.disabled = true
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      recorder = null
      ready()
      hint('Vidéo indisponible sur ce navigateur')
    }
  }
  shutter.onclick = () => {
    if (video) {
      if (recorder) stop()
      else start()
    } else {
      refresh()
      canvas.toBlob((b) => save(b, stamp() + '.png'))
    }
  }
  swap.onclick = () => {
    video = !video
    ready()
    hint(video ? 'Mode vidéo · 2 min maximum' : 'Mode photo')
  }
  document.querySelector('#zoom').onclick = (e) => {
    zoom = (zoom % 3) + 1
    e.currentTarget.textContent = zoom + '×'
    refresh()
  }
  return {
    stop,
    get zoom() {
      return zoom
    },
  }
}
