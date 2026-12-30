import { ramp, waist, type TourFrame } from './tour'

// The 4K material covers x=64..960, y=0..896 in the camera's model space.
// Only the short-lived particle pass needs a low-resolution CPU readback.
const materialOrigin = 64
const materialExtent = 896

// Depth profile in texture pixels, shared by the grid and the camera target.
// Gradual falloffs maintain a continuous surface where the arms meet the back.
function depth(x: number, y: number) {
  const side = Math.abs(x - 502)
  const oval = (dx: number, dy: number) => Math.exp(-dx * dx - dy * dy)
  const head = 79 * oval((x - 533) / 78, (y - 99) / 110)
  const neck = 49 * oval((x - 495) / 61, (y - 197) / 86)
  const back = 101 * oval(side / 167, (y - 363) / 228) + 39 * oval(side / 136, (y - 565) / 150)
  const deltoid = 70 * oval((side - 151) / 69, (y - 313) / 77)
  const upper = 46 * oval((side - 187 - (y - 402) * .32) / 56, (y - 410) / 134)
  const lower = 40 * oval((side - 244 - (y - 568) * .23) / 48, (y - 565) / 110)
  const wrist = 21 * oval((side - 274) / 38, (y - 720) / 91)
  return head + neck + back + deltoid + upper + lower + wrist
}

function buildSurface() {
  const vertices: number[] = []
  const indices: number[] = []
  // Interpolate the broad depth curves independently of the 4K colour map.
  const spacing = 8
  const columns = 101
  for (let y = 0; y <= 888; y += spacing) {
    for (let j = 0; j < columns; j++) {
      const x = 108 + j * spacing
      const i = vertices.length / 3
      vertices.push(x, y, depth(x, y))
      if (j && y) indices.push(i - columns - 1, i - 1, i, i - columns - 1, i, i - columns)
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}

// The loose points exist only during the introductory assembly.
function sampleEntrance(image: HTMLImageElement) {
  const source = document.createElement('canvas')
  source.width = materialExtent
  source.height = waist
  const context = source.getContext('2d')!
  context.drawImage(image, 0, 0, materialExtent, materialExtent)
  const pixels = context.getImageData(0, 0, materialExtent, waist).data
  const points: number[] = []
  const density = window.innerWidth < 760 ? .16 : .34
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 1] > 224 || Math.random() > density) continue
    const x = (i / 4) % materialExtent + materialOrigin
    const y = Math.floor(i / 4 / materialExtent)
    points.push(x, y, Math.random())
  }
  return { pixels, points: new Float32Array(points) }
}

const vertexShader = `
  precision highp float;
  attribute vec3 point;
  uniform vec2 viewport, aim;
  uniform vec3 pivot, angles;
  uniform float zoom, perspective, gather, size, time;
  uniform bool entrance;
  varying vec2 uv;
  varying float intensity;

  vec2 rotate(vec2 p, float a) {
    float c = cos(a), s = sin(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }

  void main() {
    uv = (point.xy - vec2(${materialOrigin}., 0.)) / ${materialExtent}.;
    vec3 p = point - pivot;
    float w = 1.;
    vec2 pixel;
    if (entrance) {
      float seed = point.z;
      float delay = (point.y / 588. - .45) * 2.6 + (seed - .5) * 1.3;
      float spread = smoothstep(0., 1., gather + delay * gather * (1. - gather));
      float angle = 6.283185 * seed + spread * 4. + time * .16;
      float strand = mod(point.x, 3.) * 2.0944;
      float radius = .52 + .13 * sin(angle * 2. + strand);
      vec2 stream = vec2(radius * cos(angle), .43 * sin(angle + strand));
      stream += .066 * vec2(sin(point.y * 1.246), cos(point.x * .98));
      pixel = mix(aim + p.xy * zoom, viewport * .5 + stream * min(viewport.x, viewport.y), spread);
      gl_PointSize = max(1., size * (.68 + fract(seed * 61.7)));
      intensity = (1. - .54 * spread) * (.45 + .51 * seed);
    } else {
      p.xz = rotate(p.xz, -angles.x);
      p.yz = rotate(p.yz, angles.y);
      p.xy = rotate(p.xy, angles.z);
      w = max(.65, 1. - p.z * perspective);
      pixel = aim + p.xy * zoom / w;
      intensity = 1.;
      gl_PointSize = 1.;
    }
    gl_Position = vec4((pixel / viewport - .5) * vec2(2., -2.) * w, 0., w);
  }
`

const fragmentShader = `
  precision highp float;
  uniform sampler2D artwork;
  uniform bool entrance;
  uniform float alpha, fadeWaist;
  varying vec2 uv;
  varying float intensity;

  void main() {
    vec3 color = texture2D(artwork, uv).rgb;
    float opacity = alpha * intensity;
    if (entrance) {
      opacity *= 1. - smoothstep(.25, .5, length(gl_PointCoord - .5));
    } else {
      vec2 source = uv * ${materialExtent}. + vec2(${materialOrigin}., 0.);
      float torso = smoothstep(294., 326., source.x) * (1. - smoothstep(680., 707., source.x));
      opacity *= 1. - torso * smoothstep(588. - 88. * fadeWaist, 590., source.y);
    }
    gl_FragColor = vec4(clamp((color - .5) * 1.05 + .5, 0., 1.), opacity);
  }
`

function makeProgram(gl: WebGLRenderingContext) {
  const program = gl.createProgram()
  if (!program) return
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(type)
    if (!shader) { gl.deleteProgram(program); return }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return }
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return program
}

// Keep the entrance on browsers that disable WebGL. After assembly the
// native image handles all panning and zooming, with no canvas work at rest.
function canvasEntrance(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  const { pixels, points } = sampleEntrance(image)
  let clear = true
  return {
    nativeSurface: true,
    resize() {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
    },
    draw(view: TourFrame, seconds: number) {
      if (!clear) context.clearRect(0, 0, canvas.width, canvas.height)
      clear = !view.particles
      if (clear) return
      const span = Math.min(canvas.width, canvas.height)
      const size = span / 295
      const stride = 3 * Math.max(1, Math.round(points.length / 54000))
      context.globalAlpha = view.particles * .78
      for (let i = 0; i < points.length; i += stride) {
        const x = points[i], y = points[i + 1], seed = points[i + 2]
        const pixel = (y * materialExtent + x - materialOrigin) * 4
        context.fillStyle = pixels[pixel] - pixels[pixel + 1] > 40 ? '#ff5400' : '#111'
        const angle = seed * 2 * Math.PI + view.gather * 4 + seconds * .16
        const spread = ramp(0, 1, view.gather + (seed - .5) * view.gather * (1 - view.gather))
        const targetX = view.aimX + (x - view.pivotX) * view.zoom
        const targetY = view.aimY + (y - view.pivotY) * view.zoom
        const u = canvas.width * .5 + Math.cos(angle) * .53 * span
        const v = canvas.height * .5 + Math.sin(angle + x % 3 * 2.0944) * .45 * span
        context.fillRect(targetX + (u - targetX) * spread, targetY + (v - targetY) * spread, size, size)
      }
    },
    dispose() { context.clearRect(0, 0, canvas.width, canvas.height) },
  }
}

export function createPointCloud(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false })
  if (!gl) return canvasEntrance(canvas, image)
  const maximumSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
  if (image.naturalWidth > maximumSize) return
  const program = makeProgram(gl)
  if (!program) return
  const { points } = sampleEntrance(image)
  const { vertices, indices } = buildSurface()
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  // Upload the original power-of-two texture, never the particle sampler.
  // Mip levels prevent fine strands from shimmering as the camera pulls back.
  const updateMaterial = () => {
    if (image.naturalWidth > maximumSize) return
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  updateMaterial()
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
  if (anisotropy) {
    const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number
    gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, max))
  }
  function upload(context: WebGLRenderingContext, target: number, data: Float32Array | Uint16Array) {
    const buffer = context.createBuffer()
    context.bindBuffer(target, buffer)
    context.bufferData(target, data, context.STATIC_DRAW)
    return buffer
  }
  const surface = upload(gl, gl.ARRAY_BUFFER, vertices)
  const triangles = upload(gl, gl.ELEMENT_ARRAY_BUFFER, indices)
  const particles = upload(gl, gl.ARRAY_BUFFER, points)
  const point = gl.getAttribLocation(program, 'point')
  gl.enableVertexAttribArray(point)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const viewport = uniform('viewport'), aim = uniform('aim'), pivot = uniform('pivot')
  const angles = uniform('angles'), zoom = uniform('zoom'), perspective = uniform('perspective')
  const size = uniform('size'), entrance = uniform('entrance'), time = uniform('time')
  const alpha = uniform('alpha'), gather = uniform('gather'), fadeWaist = uniform('fadeWaist')
  return {
    nativeSurface: false, updateMaterial,
    resize() {
      const pixels = Math.max(1, canvas.clientWidth * canvas.clientHeight)
      const scale = Math.max(1, Math.min(window.devicePixelRatio, 3, Math.sqrt(9_000_000 / pixels)))
      const width = Math.round(canvas.clientWidth * scale)
      const height = Math.round(canvas.clientHeight * scale)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(viewport, canvas.clientWidth, canvas.clientHeight)
      gl.uniform1f(size, Math.min(canvas.width, canvas.height) / Math.sqrt(points.length / 3))
    },
    draw(view: TourFrame, seconds: number) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (!view.surface && !view.particles) return
      gl.uniform2f(aim, view.aimX, view.aimY)
      gl.uniform3f(pivot, view.pivotX, view.pivotY, depth(view.pivotX, view.pivotY))
      gl.uniform3f(angles, view.yaw, view.pitch, view.roll)
      gl.uniform1f(zoom, view.zoom)
      gl.uniform1f(perspective, view.approach / 940)
      gl.uniform1f(fadeWaist, view.approach)
      if (view.surface > 0) {
        gl.uniform1i(entrance, 0)
        gl.uniform1f(alpha, view.surface)
        gl.bindBuffer(gl.ARRAY_BUFFER, surface)
        gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 0, 0)
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
      }
      if (view.particles > 0) {
        gl.uniform1i(entrance, 1)
        gl.uniform1f(time, seconds)
        gl.uniform1f(alpha, view.particles)
        gl.uniform1f(gather, view.gather)
        gl.bindBuffer(gl.ARRAY_BUFFER, particles)
        gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 0, 0)
        gl.drawArrays(gl.POINTS, 0, points.length / 3)
      }
    },
    dispose() {
      gl.deleteTexture(texture)
      for (const buffer of [particles, surface, triangles]) gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
  }
}
