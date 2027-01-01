export const decimal = (value) => (Math.abs(value) < 0.05 ? 0 : value).toFixed(1).replace('.', ',')
export const duration = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':')

const el = (id) => document.getElementById(id)
const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' }

function marks(parent, count) {
  return Array.from({ length: count }, () => {
    const line = document.createElement('div')
    line.append(document.createElement('span'))
    parent.append(line)
    return line
  })
}
function tape(id, step) {
  const scale = el(id).querySelector('.scale')
  const rows = marks(scale, 25)
  const value = el(id).querySelector('strong')
  return (n) => {
    value.textContent = decimal(n)
    const rounded = Math.floor(n / step)
    rows.forEach((line, i) => {
      const tick = rounded + 12 - i
      const offset = (n / step - tick) * 10
      const large = tick % 5 === 0
      line.style.transform = 'translateY(' + offset + 'px)'
      line.className = large ? 'big' : ''
      line.hidden = Math.abs(offset) < 7
      line.firstChild.textContent = large && tick >= 0 && Math.abs(offset) > 40 ? Math.round(tick * step) : ''
    })
  }
}
export function instruments() {
  const compass = marks(el('directions'), 49)
  const alt = tape('altitude', 1),
    speed = tape('speed', 0.2)
  let last
  return (f) => {
    const stamp = [f.heading, f.time, f.altitude, f.speed, f.vertical, f.distance, f.battery].join()
    if (stamp === last) return
    last = stamp
    alt(f.altitude)
    speed(f.speed)
    el('battery').textContent = Math.ceil(f.battery) + ' %'
    document.querySelector('.cell span').style.width = f.battery + '%'
    el('timer').textContent = duration(f.time)
    el('distance').textContent = decimal(f.distance)
    el('vertical').textContent = decimal(f.vertical)
    el('heading').textContent = String(Math.round(f.heading) % 360).padStart(3, '0') + '°'
    compass.forEach((line, i) => {
      const angle = Math.floor(f.heading / 3) * 3 + (i - 24) * 3
      const dir = (angle + 360) % 360
      line.style.transform = 'translateX(' + (angle - f.heading) * 3.95 + 'px)'
      const long = dir % 15 === 0
      line.className = long ? 'long' : ''
      const label = line.firstChild
      label.className = labels[dir] ? 'cardinal' : ''
      label.textContent = long ? labels[dir] || dir : ''
    })
  }
}
