export interface SlatConfig {
  gamma?: number;
  blackPoint?: number;
  whitePoint?: number;
  threshold?: number;
  xSquares?: number;
  ySquares?: number;
  minSquareWidth?: string | number;
  maxSquareWidth?: string | number;
  x?: string | number;
  y?: string | number;
  width?: string | number;
  height?: string | number;
  bgOpacity?: number;
  fillOpacity?: number;
}

export interface SlatLayer {
  type: 'image' | 'video' | 'canvas';
  src?: string;
  el?: HTMLCanvasElement | HTMLImageElement;
  flipX?: boolean;
  flipY?: boolean;
  loop?: boolean;
  cut?: number;
  fade?: number;
  config: SlatConfig;
}

export interface SlatController {
  render: () => void;
  destroy: () => void;
  ready: Promise<void>;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec4 uRect; // x, y(bottom), w, h in GL pixels
uniform vec2 uGrid;
uniform vec2 uMinMaxW; // in cells
uniform float uGamma;
uniform float uBlack;
uniform float uWhite;
uniform float uThreshold;
uniform float uCut;
uniform float uFade;
uniform float uFlipX;
uniform float uFlipY;
uniform vec3 uBg;
uniform vec3 uFill;
uniform float uBgOpacity;
uniform float uFillOpacity;

void main() {
  vec2 px = gl_FragCoord.xy;
  if (px.x < uRect.x || px.x > uRect.x + uRect.z ||
      px.y < uRect.y || px.y > uRect.y + uRect.w) {
    discard;
  }

  vec2 lc = (px - uRect.xy) / uRect.zw; // 0..1 inside rect (y up)
  vec2 cellPos = lc * uGrid;
  vec2 ci = floor(cellPos);
  vec2 cc0 = (ci + 0.5) / uGrid;

  vec2 uv = vec2(
    uFlipX > 0.5 ? 1.0 - cc0.x : cc0.x,
    uFlipY > 0.5 ? cc0.y : 1.0 - cc0.y
  );

  vec4 c = texture2D(uTex, uv);
  if (c.a < 0.01 || (c.r < uCut && c.g < uCut && c.b < uCut)) {
    discard;
  }

  // 8-neighbor erosion cut check
  vec2 ts = 1.0 / max(uGrid, vec2(1.0));
  for (int ox = -1; ox <= 1; ox++) {
    for (int oy = -1; oy <= 1; oy++) {
      if (ox == 0 && oy == 0) continue;
      vec2 nuv = uv + vec2(float(ox), float(oy)) * ts;
      if (nuv.x >= 0.0 && nuv.x <= 1.0 && nuv.y >= 0.0 && nuv.y <= 1.0) {
        vec4 nc = texture2D(uTex, nuv);
        if (nc.a < 0.01 || (nc.r < uCut && nc.g < uCut && nc.b < uCut)) {
          discard;
        }
      }
    }
  }

  vec3 rgb = c.rgb;
  if (abs(uGamma - 1.0) > 0.001) {
    rgb = pow(max(rgb, vec3(0.0001)), vec3(uGamma));
  }

  float denom = uWhite - uBlack;
  if (abs(denom) < 0.001) {
    denom = denom >= 0.0 ? 0.001 : -0.001;
  }
  rgb = clamp((rgb * 255.0 - uBlack) / denom, 0.0, 1.0);
  float br = ((rgb.r + rgb.g + rgb.b) / 3.0) * c.a;

  if (uFade > 0.001) {
    br = mix(br, 1.0, 1.0 - smoothstep(0.0, uFade, lc.y));
  }

  if (br > uThreshold / 255.0) {
    if (uBgOpacity <= 0.001) discard;
    gl_FragColor = vec4(uBg, uBgOpacity);
    return;
  }

  float lw = (1.0 - br) * (uMinMaxW.y - uMinMaxW.x) + uMinMaxW.x;
  float cellLocalX = fract(cellPos.x);
  if (abs(cellLocalX - 0.5) < lw * 0.5) {
    gl_FragColor = vec4(uFill, uFillOpacity);
  } else {
    if (uBgOpacity <= 0.001) discard;
    gl_FragColor = vec4(uBg, uBgOpacity);
  }
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function parseSize(v: string | number | undefined, ref: number, canvasCssW: number): number {
  if (v === undefined) return 0;
  if (typeof v === 'number') return v;
  const trimmed = v.trim();
  if (trimmed.endsWith('%')) {
    return (parseFloat(trimmed) / 100) * ref;
  }
  if (trimmed.endsWith('vw')) {
    return (parseFloat(trimmed) / 100) * canvasCssW;
  }
  return parseFloat(trimmed) || 0;
}

function parsePctNumber(v: string | number | undefined, fallback: number): number {
  if (v === undefined) return fallback;
  if (typeof v === 'number') return v;
  if (v.endsWith('%')) return parseFloat(v) / 100;
  return parseFloat(v) || fallback;
}

// Shared reference-counted video cache (1 <video> element per URL)
interface SharedVideoEntry {
  video: HTMLVideoElement;
  refs: number;
  loop: boolean;
  ended: boolean;
}

const sharedVideos = new Map<string, SharedVideoEntry>();

function acquireSharedVideo(url: string, loop: boolean): SharedVideoEntry {
  const existing = sharedVideos.get(url);
  if (existing) {
    if (loop) existing.loop = true;
    existing.video.loop = existing.loop;
    return existing;
  }
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.preload = 'auto';
  video.loop = loop;
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');

  const entry: SharedVideoEntry = { video, refs: 0, loop, ended: false };
  video.addEventListener('ended', () => {
    if (!entry.loop) {
      entry.ended = true;
    }
  });
  sharedVideos.set(url, entry);
  return entry;
}

function addVideoRef(entry: SharedVideoEntry) {
  entry.refs += 1;
  if (entry.refs === 1 && !entry.ended) {
    const p = entry.video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
}

function removeVideoRef(entry: SharedVideoEntry) {
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs === 0) {
    entry.video.pause();
  }
}

// Repeated-halving downsample onto black background for smooth averaged slat tones
function drawAveraged(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  scratchA: HTMLCanvasElement,
  scratchB: HTMLCanvasElement
): boolean {
  let sw = 0;
  let sh = 0;
  if (source instanceof HTMLVideoElement) {
    if (source.readyState < 2 || source.videoWidth === 0) return false;
    sw = source.videoWidth;
    sh = source.videoHeight;
  } else if (source instanceof HTMLImageElement) {
    if (!source.complete || source.naturalWidth === 0) return false;
    sw = source.naturalWidth;
    sh = source.naturalHeight;
  } else {
    sw = source.width;
    sh = source.height;
  }
  if (sw <= 0 || sh <= 0) return false;

  const tw = Math.max(2, Math.round(targetW));
  const th = Math.max(2, Math.round(targetH));

  if (targetCanvas.width !== tw || targetCanvas.height !== th) {
    targetCanvas.width = tw;
    targetCanvas.height = th;
  }

  let curSource: CanvasImageSource = source;
  let cw = sw;
  let ch = sh;
  let flip = false;

  while (cw * 0.5 > tw * 1.15 && ch * 0.5 > th * 1.15) {
    const nw = Math.max(tw, Math.floor(cw * 0.5));
    const nh = Math.max(th, Math.floor(ch * 0.5));
    const dst = flip ? scratchB : scratchA;
    if (dst.width !== nw || dst.height !== nh) {
      dst.width = nw;
      dst.height = nh;
    }
    const dctx = dst.getContext('2d');
    if (!dctx) break;
    dctx.fillStyle = '#000';
    dctx.fillRect(0, 0, nw, nh);
    dctx.imageSmoothingEnabled = true;
    dctx.imageSmoothingQuality = 'high';
    dctx.drawImage(curSource, 0, 0, cw, ch, 0, 0, nw, nh);
    curSource = dst;
    cw = nw;
    ch = nh;
    flip = !flip;
  }

  const tctx = targetCanvas.getContext('2d');
  if (!tctx) return false;
  tctx.fillStyle = '#000';
  tctx.fillRect(0, 0, tw, th);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(curSource, 0, 0, cw, ch, 0, 0, tw, th);
  return true;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

interface InternalLayer {
  def: SlatLayer;
  tex: WebGLTexture | null;
  avgCanvas: HTMLCanvasElement;
  scratchA: HTMLCanvasElement;
  scratchB: HTMLCanvasElement;
  img?: HTMLImageElement;
  videoEntry?: SharedVideoEntry;
  lastTime: number;
  uploaded: boolean;
  ready: boolean;
}

export function slatCanvas(
  canvas: HTMLCanvasElement,
  layers: SlatLayer[],
  options: { bg?: string; fill?: string; bgTransparent?: boolean } = {}
): SlatController {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
  });

  if (!gl) {
    return {
      render: () => {},
      destroy: () => {},
      ready: Promise.resolve(),
    };
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) {
    return {
      render: () => {},
      destroy: () => {},
      ready: Promise.resolve(),
    };
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const uTex = gl.getUniformLocation(prog, 'uTex');
  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uRect = gl.getUniformLocation(prog, 'uRect');
  const uGrid = gl.getUniformLocation(prog, 'uGrid');
  const uMinMaxW = gl.getUniformLocation(prog, 'uMinMaxW');
  const uGamma = gl.getUniformLocation(prog, 'uGamma');
  const uBlack = gl.getUniformLocation(prog, 'uBlack');
  const uWhite = gl.getUniformLocation(prog, 'uWhite');
  const uThreshold = gl.getUniformLocation(prog, 'uThreshold');
  const uCut = gl.getUniformLocation(prog, 'uCut');
  const uFade = gl.getUniformLocation(prog, 'uFade');
  const uFlipX = gl.getUniformLocation(prog, 'uFlipX');
  const uFlipY = gl.getUniformLocation(prog, 'uFlipY');
  const uBg = gl.getUniformLocation(prog, 'uBg');
  const uFill = gl.getUniformLocation(prog, 'uFill');
  const uBgOpacity = gl.getUniformLocation(prog, 'uBgOpacity');
  const uFillOpacity = gl.getUniformLocation(prog, 'uFillOpacity');

  const bgRgb = hexToRgb(options.bg ?? '#120c07');
  const fillRgb = hexToRgb(options.fill ?? '#f0e2d4');

  const internal: InternalLayer[] = [];
  const loadPromises: Promise<void>[] = [];

  for (const def of layers) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    const il: InternalLayer = {
      def,
      tex,
      avgCanvas: document.createElement('canvas'),
      scratchA: document.createElement('canvas'),
      scratchB: document.createElement('canvas'),
      lastTime: -1,
      uploaded: false,
      ready: false,
    };

    if (def.type === 'image' && def.src) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      il.img = img;
      const p = new Promise<void>((resolve) => {
        img.onload = () => {
          il.ready = true;
          resolve();
        };
        img.onerror = () => resolve();
      });
      img.src = def.src;
      loadPromises.push(p);
    } else if (def.type === 'video' && def.src) {
      const ve = acquireSharedVideo(def.src, def.loop !== false);
      il.videoEntry = ve;
      const p = new Promise<void>((resolve) => {
        if (ve.video.readyState >= 2) {
          il.ready = true;
          resolve();
          return;
        }
        const onLoaded = () => {
          il.ready = true;
          ve.video.removeEventListener('loadeddata', onLoaded);
          resolve();
        };
        ve.video.addEventListener('loadeddata', onLoaded);
        setTimeout(() => {
          ve.video.removeEventListener('loadeddata', onLoaded);
          resolve();
        }, 8000);
      });
      loadPromises.push(p);
    } else if (def.type === 'canvas' && def.el) {
      il.ready = true;
    }

    internal.push(il);
  }

  let cssW = canvas.clientWidth || 1;
  let cssH = canvas.clientHeight || 1;
  let inView = false;
  let rafId = 0;
  let destroyed = false;
  let videoRefHeld = false;

  const resize = () => {
    if (destroyed) return;
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width || canvas.clientWidth || 1);
    cssH = Math.max(1, rect.height || canvas.clientHeight || 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    render();
  };

  const uploadLayerIfNeeded = (il: InternalLayer) => {
    if (!il.tex) return false;
    const xSq = Math.max(2, Math.round(il.def.config.xSquares ?? 100));
    const ySq = Math.max(2, Math.round(il.def.config.ySquares ?? 100));
    const targetW = Math.min(1024, xSq * 3);
    const targetH = Math.min(1024, ySq * 3);

    if (il.def.type === 'image' && il.img) {
      if (il.uploaded || !il.ready) return il.uploaded;
      if (drawAveraged(il.img, il.avgCanvas, targetW, targetH, il.scratchA, il.scratchB)) {
        gl.bindTexture(gl.TEXTURE_2D, il.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, il.avgCanvas);
        il.uploaded = true;
      }
      return il.uploaded;
    }

    if (il.def.type === 'canvas' && il.def.el) {
      if (il.uploaded) return true;
      if (drawAveraged(il.def.el, il.avgCanvas, targetW, targetH, il.scratchA, il.scratchB)) {
        gl.bindTexture(gl.TEXTURE_2D, il.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, il.avgCanvas);
        il.uploaded = true;
      }
      return il.uploaded;
    }

    if (il.def.type === 'video' && il.videoEntry) {
      const v = il.videoEntry.video;
      if (v.readyState < 2 || v.videoWidth === 0) return il.uploaded;
      if (!il.uploaded || Math.abs(v.currentTime - il.lastTime) > 0.004) {
        if (drawAveraged(v, il.avgCanvas, targetW, targetH, il.scratchA, il.scratchB)) {
          gl.bindTexture(gl.TEXTURE_2D, il.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, il.avgCanvas);
          il.uploaded = true;
          il.lastTime = v.currentTime;
        }
      }
      return il.uploaded;
    }

    return false;
  };

  const render = () => {
    if (destroyed) return;
    const W = canvas.width;
    const H = canvas.height;
    if (W <= 0 || H <= 0) return;

    gl.viewport(0, 0, W, H);
    if (options.bgTransparent) {
      gl.clearColor(0, 0, 0, 0);
    } else {
      gl.clearColor(bgRgb[0], bgRgb[1], bgRgb[2], 1);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(prog);
    gl.uniform2f(uRes, W, H);
    gl.uniform3f(uBg, bgRgb[0], bgRgb[1], bgRgb[2]);
    gl.uniform3f(uFill, fillRgb[0], fillRgb[1], fillRgb[2]);

    const scaleX = W / cssW;
    const scaleY = H / cssH;

    for (const il of internal) {
      const ok = uploadLayerIfNeeded(il);
      if (!ok || !il.tex) continue;

      const c = il.def.config;
      const rx = parseSize(c.x ?? 0, cssW, cssW) * scaleX;
      const ryTop = parseSize(c.y ?? 0, cssH, cssW) * scaleY;
      const rw = parseSize(c.width ?? '100%', cssW, cssW) * scaleX;
      const rh = parseSize(c.height ?? '100%', cssH, cssW) * scaleY;
      const ryBottom = H - ryTop - rh;

      const xSq = c.xSquares ?? 100;
      const ySq = c.ySquares ?? 100;
      const minW = parsePctNumber(c.minSquareWidth, -0.02);
      const maxW = parsePctNumber(c.maxSquareWidth, 1.02);

      const defaultCut = il.def.type === 'video' ? 0.01 : il.def.type === 'canvas' ? 0.005 : 0.035;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, il.tex);
      gl.uniform1i(uTex, 0);
      gl.uniform4f(uRect, rx, ryBottom, rw, rh);
      gl.uniform2f(uGrid, xSq, ySq);
      gl.uniform2f(uMinMaxW, minW, maxW);
      gl.uniform1f(uGamma, c.gamma ?? 1);
      gl.uniform1f(uBlack, c.blackPoint ?? 0);
      gl.uniform1f(uWhite, c.whitePoint ?? 255);
      gl.uniform1f(uThreshold, c.threshold ?? 255);
      gl.uniform1f(uCut, il.def.cut ?? defaultCut);
      gl.uniform1f(uFade, il.def.fade ?? 0);
      gl.uniform1f(uFlipX, il.def.flipX ? 1 : 0);
      gl.uniform1f(uFlipY, il.def.flipY ? 1 : 0);
      gl.uniform1f(uBgOpacity, c.bgOpacity ?? 1);
      gl.uniform1f(uFillOpacity, c.fillOpacity ?? 1);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  };

  const tick = () => {
    if (destroyed || !inView) {
      rafId = 0;
      return;
    }
    render();
    rafId = requestAnimationFrame(tick);
  };

  const syncVideoRefs = (want: boolean) => {
    if (want === videoRefHeld) return;
    videoRefHeld = want;
    for (const il of internal) {
      if (il.videoEntry) {
        if (want) addVideoRef(il.videoEntry);
        else removeVideoRef(il.videoEntry);
      }
    }
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      inView = visible;
      syncVideoRefs(visible);
      if (visible && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    },
    { rootMargin: '20% 0px 20% 0px' }
  );
  io.observe(canvas);

  const ready = Promise.all(loadPromises).then(() => {
    if (!destroyed) render();
  });

  // Initial pass
  resize();

  return {
    render,
    ready,
    destroy: () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      syncVideoRefs(false);
      for (const il of internal) {
        if (il.tex) gl.deleteTexture(il.tex);
      }
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}

// Seeded LCG generator (×16807 mod 2147483647)
export function makeSeededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Build 2400×440 dripping slat wordmark texture
export function buildWordmarkTexture(text: string, cols: number): HTMLCanvasElement {
  const W = 2400;
  const H = 440;
  const src = document.createElement('canvas');
  src.width = W;
  src.height = H;
  const ctx = src.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = '700 300px "Syncopate", Arial, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  const measured = ctx.measureText(text).width || 1;
  const scaleX = (W * 0.98) / measured;
  ctx.translate(W / 2, 352);
  ctx.scale(scaleX, 1.08);
  ctx.fillText(text, 0, 0);
  ctx.restore();

  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const octx = out.getContext('2d')!;
  octx.fillStyle = '#000';
  octx.fillRect(0, 0, W, H);

  const rand = makeSeededRand(7);
  const colW = W / cols;

  for (let i = 0; i < cols; i++) {
    const x0 = Math.floor(i * colW);
    const x1 = Math.floor((i + 1) * colW);
    const midX = Math.min(W - 1, Math.floor((x0 + x1) / 2));

    let topY = -1;
    let botY = -1;
    for (let y = 0; y < H; y++) {
      if (d[(y * W + midX) * 4] > 120) {
        if (topY === -1) topY = y;
        botY = y;
      }
    }

    if (topY === -1) continue;

    const br = Math.round((0.7 + rand() * 0.2) * 255);
    const color = `rgb(${br},${br},${br})`;
    octx.fillStyle = color;

    // Draw the letter pixels within this column
    for (let y = topY; y <= botY; y++) {
      if (d[(y * W + midX) * 4] > 120) {
        octx.fillRect(x0, y, Math.max(1, x1 - x0), 1);
      }
    }

    // Random vertical drips: centred stripe 34% of column wide
    const rTop = rand();
    const rBot = rand();
    const dripTop = Math.floor(rTop * rTop * 60);
    const dripBot = Math.floor(rBot * rBot * 90);
    const stripeW = Math.max(1, colW * 0.34);
    const stripeX = x0 + (colW - stripeW) / 2;

    if (dripTop > 1) {
      octx.fillRect(stripeX, Math.max(0, topY - dripTop), stripeW, dripTop);
    }
    if (dripBot > 1) {
      octx.fillRect(stripeX, botY, stripeW, Math.min(H - botY, dripBot));
    }
  }

  return out;
}

// Build 600×200 wavy slat band transition texture
export function buildBandStripTexture(): HTMLCanvasElement {
  const W = 600;
  const H = 200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(11);

  for (let i = 0; i < W; i++) {
    const lift = 0.5 + 0.3 * Math.sin((i / W) * Math.PI * 2.2 + 1.3) + rand() * 0.12;
    const waveStop = Math.max(0.08, Math.min(0.92, 0.6 - lift * 0.4));
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgb(4,4,4)');
    g.addColorStop(waveStop, 'rgb(60,60,60)');
    g.addColorStop(1, 'rgb(255,255,255)');
    ctx.fillStyle = g;
    ctx.fillRect(i, 0, 1, H);
  }
  return c;
}
