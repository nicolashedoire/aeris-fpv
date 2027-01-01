const formats = {
  photo: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'heic', 'heif'],
  video: ['mp4', 'mov', 'm4v', 'webm'],
}

function element(tag, className, text) {
  const node = document.createElement(tag)
  node.className = className
  if (text) node.textContent = text
  return node
}

function action(icon, label, onClick, iconOnly = false) {
  const node = element(onClick ? 'button' : 'a', 'media-action')
  // Only internal icon names enter this template. File names use textContent.
  node.innerHTML = `<svg class="i" aria-hidden="true"><use href="/public/icons.svg#${icon}"></use></svg>`
  if (iconOnly) {
    node.title = label
    node.setAttribute('aria-label', label)
  } else node.append(label)
  if (onClick) {
    node.type = 'button'
    node.addEventListener('click', onClick)
  }
  return node
}

function download(item, compact = false) {
  const link = action('Download', compact ? `Télécharger ${item.name}` : 'Télécharger', null, compact)
  link.href = item.url
  link.download = item.name
  return link
}

function preview(item, large = false) {
  const frame = element('span', large ? 'media-screen' : 'media-thumb')
  const media = document.createElement(item.video ? 'video' : 'img')
  if (item.video) {
    media.controls = large
    media.muted = !large
    media.playsInline = true
    media.preload = large ? 'auto' : 'metadata'
    media.setAttribute('aria-label', item.name)
  } else {
    media.alt = large ? item.name : ''
    media.loading = large ? 'eager' : 'lazy'
  }
  media.addEventListener(
    'error',
    () => {
      frame.textContent = large
        ? 'Aperçu indisponible. Téléchargez le fichier pour l’ouvrir dans une autre application.'
        : 'Aperçu indisponible'
    },
    { once: true },
  )
  media.src = item.url + (item.video && !large ? '#t=0.1' : '')
  frame.append(media)
  if (item.video && !large) {
    const play = element('span', 'media-play')
    play.innerHTML = '<svg class="i" aria-hidden="true"><use href="/public/icons.svg#Play"></use></svg>'
    frame.append(play)
  }
  return frame
}

export function createMedia() {
  const dialog = document.querySelector('#media')
  const body = dialog.querySelector('#media-body')
  const items = []
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = Object.values(formats)
    .flat()
    .map((ext) => '.' + ext)
    .join(',')
  input.multiple = true
  input.hidden = true

  function add(blob, name = blob.name) {
    const ext = name?.split('.').pop().toLowerCase()
    const video = formats.video.includes(ext)
    if ((!video && !formats.photo.includes(ext)) || !blob.size) return false
    items.unshift({ name, video, url: URL.createObjectURL(blob) })
    return true
  }

  function clear() {
    body.querySelectorAll('video').forEach((player) => player.pause())
    body.replaceChildren()
    dialog.scrollTop = body.scrollTop = 0
  }

  function view(item) {
    clear()
    const bar = element('div', 'media-row')
    const back = action('ArrowLeft', 'Galerie', () => {
      render()
      body.querySelectorAll('.media-open')[items.indexOf(item)]?.focus()
    })
    bar.append(back)
    if (items.length > 1) {
      const index = items.indexOf(item)
      const previous = action('ChevronLeft', 'Média précédent', () => view(items[index - 1]), true)
      const next = action('ChevronRight', 'Média suivant', () => view(items[index + 1]), true)
      previous.disabled = index === 0
      next.disabled = index === items.length - 1
      bar.append(previous, element('span', 'media-counter', `${index + 1} / ${items.length}`), next)
    }
    const actions = element('div', 'media-row')
    const remove = action('Trash2', 'Retirer', () => {
      items.splice(items.indexOf(item), 1)
      URL.revokeObjectURL(item.url)
      render()
      body.querySelector('button').focus()
    })
    remove.title = 'Retirer de la galerie sans supprimer le fichier sur le disque'
    actions.append(element('strong', 'media-name', item.name), download(item), remove)
    body.append(bar, preview(item, true), actions)
    back.focus({ preventScroll: true })
  }

  function render() {
    clear()
    const pick = action('Import', 'Importer des fichiers', () => input.click())
    pick.classList.add('media-import')
    const note = element(
      'p',
      'media-note',
      'Les fichiers restent sur votre appareil. Téléchargez vos captures avant de fermer ou de recharger la page.',
    )
    body.append(input)
    if (!items.length) {
      const empty = element('div', 'media-empty')
      empty.innerHTML = '<svg class="i" aria-hidden="true"><use href="/public/icons.svg#Image"></use></svg>'
      empty.append(
        element('strong', '', 'Votre galerie est vide'),
        element('p', '', 'Glissez ici vos photos ou vidéos depuis le disque du drone ou votre ordinateur.'),
        pick,
      )
      body.append(empty, note)
      return
    }

    const bar = element('div', 'media-row')
    bar.append(element('strong', '', `${items.length} média${items.length > 1 ? 's' : ''}`), pick)
    const grid = element('div', 'media-grid')
    for (const item of items) {
      const card = element('div', 'media-card')
      const open = element('button', 'media-open')
      open.type = 'button'
      open.title = item.name
      open.setAttribute('aria-label', `Ouvrir ${item.video ? 'la vidéo' : 'la photo'} ${item.name}`)
      open.append(preview(item), element('span', 'media-name', item.name))
      open.addEventListener('click', () => view(item))
      card.append(open, download(item, true))
      grid.append(card)
    }
    body.append(bar, grid, note)
  }

  function importFiles(files) {
    let rejected = false
    for (const file of files) if (!add(file)) rejected = true
    render()
    if (rejected) {
      const warning = element(
        'p',
        'media-warning',
        'Fichier vide ou format non pris en charge. Essayez une photo JPEG ou une vidéo MP4.',
      )
      warning.setAttribute('role', 'alert')
      body.prepend(warning)
    }
  }

  input.addEventListener('change', () => {
    if (input.files.length) importFiles(input.files)
    input.value = ''
  })
  dialog.addEventListener('dragover', (event) => event.preventDefault())
  dialog.addEventListener('drop', (event) => {
    event.preventDefault()
    if (event.dataTransfer.files.length) importFiles(event.dataTransfer.files)
  })
  dialog.addEventListener('close', clear)

  return { add, render }
}
