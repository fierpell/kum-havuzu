import { rasterizeWorld, VIEW_THERMAL } from './colors.js'

const VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`

const FRAG_EXTRACT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
out vec4 fragColor;
void main() {
  vec4 c = texture(uScene, vec2(vUv.x, 1.0 - vUv.y));
  float e = c.a;
  fragColor = vec4(c.rgb * (e * 1.35), 1.0);
}
`

const FRAG_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 fragColor;
void main() {
  vec3 acc = texture(uTex, vUv).rgb * 0.227027;
  vec2 off1 = uDir * 1.384615;
  vec2 off2 = uDir * 3.230769;
  acc += texture(uTex, vUv + off1).rgb * 0.316216;
  acc += texture(uTex, vUv - off1).rgb * 0.316216;
  acc += texture(uTex, vUv + off2).rgb * 0.070270;
  acc += texture(uTex, vUv - off2).rgb * 0.070270;
  fragColor = vec4(acc, 1.0);
}
`

const FRAG_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
out vec4 fragColor;
void main() {
  vec4 base = texture(uScene, vec2(vUv.x, 1.0 - vUv.y));
  vec3 glow = texture(uBloom, vUv).rgb * uBloomStrength;
  vec3 col = base.rgb + glow;
  col = col / (1.0 + col * 0.14);
  fragColor = vec4(col, 1.0);
}
`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s)
    gl.deleteShader(s)
    throw new Error(info || 'Shader compile error')
  }
  return s
}

function linkProgram(gl, vsSrc, fsSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc)
  const p = gl.createProgram()
  gl.attachShader(p, vs)
  gl.attachShader(p, fs)
  gl.linkProgram(p)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(p)
    gl.deleteProgram(p)
    throw new Error(info || 'Program link error')
  }
  return p
}

function makeTex(gl, w, h, filter) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  return tex
}

function makeFbo(gl, tex) {
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  return fbo
}

export function createRenderer(canvas, width, height) {
  const pixels = new Uint8Array(width * height * 4)
  let gl = null
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    })
  } catch {
    gl = null
  }

  if (gl) {
    try {
      const vao = gl.createVertexArray()
      const progExtract = linkProgram(gl, VERT, FRAG_EXTRACT)
      const progBlur = linkProgram(gl, VERT, FRAG_BLUR)
      const progComp = linkProgram(gl, VERT, FRAG_COMPOSITE)

      const bw = Math.max(32, width >> 1)
      const bh = Math.max(32, height >> 1)

      const sceneTex = makeTex(gl, width, height, gl.NEAREST)
      const bloomTexA = makeTex(gl, bw, bh, gl.LINEAR)
      const bloomTexB = makeTex(gl, bw, bh, gl.LINEAR)
      const fboA = makeFbo(gl, bloomTexA)
      const fboB = makeFbo(gl, bloomTexB)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)

      const uExtractScene = gl.getUniformLocation(progExtract, 'uScene')
      const uBlurTex = gl.getUniformLocation(progBlur, 'uTex')
      const uBlurDir = gl.getUniformLocation(progBlur, 'uDir')
      const uCompScene = gl.getUniformLocation(progComp, 'uScene')
      const uCompBloom = gl.getUniformLocation(progComp, 'uBloom')
      const uCompStrength = gl.getUniformLocation(progComp, 'uBloomStrength')

      return {
        backend: 'WebGL2',
        render(world, view) {
          rasterizeWorld(world, pixels, view)

          gl.bindVertexArray(vao)
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, sceneTex)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)

          gl.bindFramebuffer(gl.FRAMEBUFFER, fboA)
          gl.viewport(0, 0, bw, bh)
          gl.useProgram(progExtract)
          gl.uniform1i(uExtractScene, 0)
          gl.drawArrays(gl.TRIANGLES, 0, 3)

          gl.useProgram(progBlur)
          gl.uniform1i(uBlurTex, 0)
          for (let pass = 0; pass < 2; pass++) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, fboB)
            gl.bindTexture(gl.TEXTURE_2D, bloomTexA)
            gl.uniform2f(uBlurDir, 1 / bw, 0)
            gl.drawArrays(gl.TRIANGLES, 0, 3)

            gl.bindFramebuffer(gl.FRAMEBUFFER, fboA)
            gl.bindTexture(gl.TEXTURE_2D, bloomTexB)
            gl.uniform2f(uBlurDir, 0, 1 / bh)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
          }

          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.useProgram(progComp)
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, sceneTex)
          gl.activeTexture(gl.TEXTURE1)
          gl.bindTexture(gl.TEXTURE_2D, bloomTexA)
          gl.uniform1i(uCompScene, 0)
          gl.uniform1i(uCompBloom, 1)
          gl.uniform1f(uCompStrength, view === VIEW_THERMAL ? 0.35 : 0.78)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
        },
      }
    } catch {
      gl = null
    }
  }

  const off = document.createElement('canvas')
  off.width = width
  off.height = height
  const offCtx = off.getContext('2d')
  const imgData = offCtx.createImageData(width, height)
  const ctx = canvas.getContext('2d')

  return {
    backend: 'Canvas2D',
    render(world, view) {
      rasterizeWorld(world, pixels, view)
      const dst = imgData.data
      for (let i = 0; i < pixels.length; i += 4) {
        dst[i] = pixels[i]
        dst[i + 1] = pixels[i + 1]
        dst[i + 2] = pixels[i + 2]
        dst[i + 3] = 255
      }
      offCtx.putImageData(imgData, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height)
    },
  }
}
