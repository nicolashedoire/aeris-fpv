// Projection sur deux surfaces en coordonnées monde. Le relief lointain est
// porté par un cylindre et le premier plan par le plan horizontal de la mer.
const vertex = `
attribute vec2 a;
varying vec2 uv;
void main(){
  uv = a;
  gl_Position = vec4(a,0.,1.);
}`
const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D image;
uniform vec3 pos;
uniform vec3 angles;
uniform vec2 lens;
const float pi=3.14159265359;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main() {
  vec2 screen = rot(-angles.z)*(uv*lens);
  vec3 ray = vec3(screen.x,1.,screen.y);
  ray.yz = rot(angles.y)*ray.yz;
  ray.xy = rot(-angles.x)*ray.xy;
  ray /= max(length(ray.xy),0.001);
  float coast = 560.;
  float proj = dot(pos.xy,ray.xy);
  float farHit = sqrt(proj*proj + coast*coast - dot(pos.xy,pos.xy)) - proj;
  float seaHit = (pos.z+100.)/max(-ray.z,0.001);
  vec3 hit = pos + min(seaHit, farHit)*ray;
  float bearing = atan(hit.x,hit.y);
  float x = 0.5 + bearing/pi;
  float elevation = atan(hit.z,length(hit.xy));
  float y = .425 - elevation*1.12;
  // La texture couvre un demi-tour et se répète en miroir au sud.
  // Les portions extrêmes du ciel et de la mer sont prolongées en douceur.
  float fade = smoothstep(.96,1.55,y);
  vec3 color=texture2D(image,vec2(x,clamp(y,.001,.999))).rgb;
  gl_FragColor=vec4(mix(color,vec3(.025,.109,.148),fade*.72),1.);
}`

function setupGL(gl, image) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(a)
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  const loc = (name) => gl.getUniformLocation(program, name)
  const pos = loc('pos'),
    angles = loc('angles'),
    lens = loc('lens')
  return (f, zoom, tilt, aspect) => {
    const rad = Math.PI / 180
    const vertical = Math.min(0.38, 1.04 / aspect) / zoom
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
    gl.uniform3f(pos, f.x, f.y, f.altitude)
    gl.uniform3f(angles, f.heading * rad, (-3.6 + f.pitch * 0.42) * rad, (tilt ? f.roll * 0.55 : 0) * rad)
    gl.uniform2f(lens, vertical * aspect, vertical)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

// Sur les postes sans WebGL, vue panoramique cylindrique en bandes verticales.
function setupCanvas(ctx, image) {
  return (f, zoom, tilt, aspect) => {
    const { width: w, height: h } = ctx.canvas
    const scale = Math.min(0.38, 1.04 / aspect) / zoom
    const horizon = (0.5 - (0.062 - f.pitch * 0.0073) / (2 * scale)) * h
    const angle = (f.heading * Math.PI) / 180
    const stride = 2
    ctx.save()
    ctx.translate(w / 2, h / 2)
    if (tilt) ctx.rotate(-f.roll * 0.0096)
    for (let x = -w * 0.75; x < w * 0.75; x += stride) {
      const yaw = angle + Math.atan((2 * scale * x) / h)
      const dx = Math.sin(yaw),
        dy = Math.cos(yaw)
      const dot = dx * f.x + dy * f.y
      const d = Math.sqrt(560 * 560 + dot * dot - f.x * f.x - f.y * f.y) - dot
      const u = Math.atan2(f.x + dx * d, f.y + dy * d) / Math.PI
      const sx = (1 - Math.abs(0.5 - u)) * image.width
      const height = (((h * 0.91) / (2 * scale)) * Math.hypot(1, (2 * scale * x) / h) * 560) / d
      const top = horizon - h / 2 - (0.425 - f.altitude / 560) * height
      const src = Math.min(image.width - 2, Math.max(0, Math.abs(sx)))
      ctx.drawImage(image, src, 0, 2, image.height, x, top, stride + 0.2, height)
      ctx.drawImage(image, src, 0, 2, 1, x, top - h, stride + 0.2, h + 1)
      ctx.drawImage(image, src, image.height - 1, 2, 1, x, top + height - 1, stride + 0.2, h)
    }
    ctx.restore()
  }
}

export async function makeScene(canvas) {
  const image = new Image()
  image.src = '/public/atlantic.png'
  await image.decode()
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })
  const draw = gl ? setupGL(gl, image) : setupCanvas(canvas.getContext('2d'), image)
  let previous
  return (flight, zoom, tilt, force = false) => {
    const ratio = Math.min(1.75, devicePixelRatio, 2400 / canvas.clientWidth)
    const w = Math.round(canvas.clientWidth * ratio),
      h = Math.round(canvas.clientHeight * ratio)
    const key = [
      w,
      h,
      zoom,
      tilt,
      flight.x,
      flight.y,
      flight.altitude,
      flight.heading,
      flight.pitch,
      flight.roll,
    ].join()
    if (!w || !h || (previous === key && !force)) return
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    draw(flight, zoom, tilt, w / h)
    previous = key
  }
}
