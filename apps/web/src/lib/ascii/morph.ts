/**
 * ASCII morph: renders a sequence of botanical frames as character fields and
 * morphs between consecutive frames. Each glyph travels from a cell of frame A
 * to a cell of frame B; pairing follows a Hilbert curve so particles move to a
 * spatially related spot instead of flying across the stage.
 *
 * The caller drives it with a continuous progress value in [0, frames - 1].
 */

const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace';
const RAMP = ".,:;+*#%$@";
const SCRAMBLE = "$@#%&*+=<>{}[]/\\|01;:";
const THRESHOLD = 0.09;

interface Pt {
  x: number;
  y: number;
  c: number; // ramp index
  r: number;
  g: number;
  b: number;
  a: number;
  h: number; // hilbert key
}

interface Transition {
  n: number;
  ax: Float32Array;
  ay: Float32Array;
  bx: Float32Array;
  by: Float32Array;
  ac: Uint8Array;
  bc: Uint8Array;
  ar: Uint8Array;
  ag: Uint8Array;
  ab: Uint8Array;
  br: Uint8Array;
  bg: Uint8Array;
  bb: Uint8Array;
  aa: Float32Array; // 0 when this particle is a duplicate on side A
  ba: Float32Array;
  delay: Float32Array;
  swirl: Float32Array;
}

function hilbert(n: number, x: number, y: number) {
  let d = 0;
  for (let s = n >> 1; s > 0; s >>= 1) {
    const rx = (x & s) > 0 ? 1 : 0;
    const ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      const t = x;
      x = y;
      y = t;
    }
  }
  return d;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export interface Morph {
  setProgress(p: number): void;
}

export async function createAsciiMorph(
  canvas: HTMLCanvasElement,
  sources: string[],
  opts: { fontSize?: number } = {},
): Promise<Morph | null> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const host = canvas.parentElement as HTMLElement;
  const images = await Promise.all(sources.map(loadImage));

  let W = 0;
  let H = 0;
  let cw = 0;
  let ch = 0;
  let frames: Pt[][] = [];
  let transitions: Transition[] = [];
  let bitmaps: HTMLCanvasElement[] = [];
  let progress = 0;
  let drawn = -1;
  let raf = 0;

  function sample(img: HTMLImageElement, cols: number, rows: number, box: { x: number; y: number; s: number }): Pt[] {
    const c = document.createElement("canvas");
    c.width = cols;
    c.height = rows;
    const sctx = c.getContext("2d", { willReadFrequently: true })!;
    sctx.imageSmoothingQuality = "high";
    sctx.fillStyle = "#000";
    sctx.fillRect(0, 0, cols, rows);
    sctx.drawImage(img, box.x / cw, box.y / ch, box.s / cw, box.s / ch);
    const data = sctx.getImageData(0, 0, cols, rows).data;
    const lum = new Float32Array(cols * rows);
    for (let i = 0; i < lum.length; i++) {
      lum[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
    }
    const order = 1 << Math.ceil(Math.log2(Math.max(cols, rows, 2)));
    const pts: Pt[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const l = lum[i];
        if (l <= THRESHOLD) continue;
        const lN = row > 0 ? lum[i - cols] : 0;
        const lS = row < rows - 1 ? lum[i + cols] : 0;
        const lW = col > 0 ? lum[i - 1] : 0;
        const lE = col < cols - 1 ? lum[i + 1] : 0;
        const edge = Math.abs(l - (lN + lS + lW + lE) / 4);
        const tone = Math.min(1, (l - THRESHOLD) / (0.75 - THRESHOLD));
        // Deterministic per-cell jitter breaks up flat fills (e.g. kraft paper)
        // that would otherwise render as uniform rows of one glyph.
        const jitter = ((((col * 73856093) ^ (row * 19349663)) >>> 0) % 1000) / 1000 - 0.5;
        const t = Math.max(0, Math.min(1, 0.7 * Math.pow(tone, 1.05) + 1.6 * edge + jitter * 0.22));
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        const boost = Math.min(1.8, 235 / Math.max(r, g, b, 1));
        pts.push({
          x: col * cw,
          y: row * ch,
          c: Math.min(RAMP.length - 1, Math.floor(t * RAMP.length)),
          r: Math.min(255, r * boost),
          g: Math.min(255, g * boost),
          b: Math.min(255, b * boost),
          a: 0.42 + 0.58 * Math.min(1, l * 1.7),
          h: hilbert(order, col, row),
        });
      }
    }
    return pts.sort((p, q) => p.h - q.h);
  }

  function pair(A: Pt[], B: Pt[]): Transition {
    const nA = A.length;
    const nB = B.length;
    const n = Math.max(nA, nB, 1);
    const t: Transition = {
      n,
      ax: new Float32Array(n),
      ay: new Float32Array(n),
      bx: new Float32Array(n),
      by: new Float32Array(n),
      ac: new Uint8Array(n),
      bc: new Uint8Array(n),
      ar: new Uint8Array(n),
      ag: new Uint8Array(n),
      ab: new Uint8Array(n),
      br: new Uint8Array(n),
      bg: new Uint8Array(n),
      bb: new Uint8Array(n),
      aa: new Float32Array(n),
      ba: new Float32Array(n),
      delay: new Float32Array(n),
      swirl: new Float32Array(n),
    };
    let prevA = -1;
    let prevB = -1;
    for (let k = 0; k < n; k++) {
      const ia = nA ? Math.floor((k * nA) / n) : -1;
      const ib = nB ? Math.floor((k * nB) / n) : -1;
      const a = A[ia];
      const b = B[ib];
      if (a) {
        t.ax[k] = a.x;
        t.ay[k] = a.y;
        t.ac[k] = a.c;
        t.ar[k] = a.r;
        t.ag[k] = a.g;
        t.ab[k] = a.b;
        t.aa[k] = ia !== prevA ? a.a : 0;
      }
      if (b) {
        t.bx[k] = b.x;
        t.by[k] = b.y;
        t.bc[k] = b.c;
        t.br[k] = b.r;
        t.bg[k] = b.g;
        t.bb[k] = b.b;
        t.ba[k] = ib !== prevB ? b.a : 0;
      }
      if (!a && b) {
        t.ax[k] = b.x;
        t.ay[k] = b.y;
      }
      if (!b && a) {
        t.bx[k] = a.x;
        t.by[k] = a.y;
      }
      prevA = ia;
      prevB = ib;
      t.delay[k] = Math.random();
      t.swirl[k] = (Math.random() - 0.5) * 2;
    }
    return t;
  }

  function build() {
    const rect = host.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    const fs = W < 480 ? Math.max(7, (opts.fontSize ?? 9) - 2) : (opts.fontSize ?? 9);
    const font = `${fs}px ${MONO}`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.font = font;
    ctx!.textBaseline = "top";
    cw = ctx!.measureText("M").width;
    ch = Math.ceil(fs * 1.18);
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);
    const s = Math.min(W, H);
    const box = { x: (W - s) / 2, y: (H - s) / 2, s };

    frames = images.map((img) => sample(img, cols, rows, box));
    transitions = frames.slice(0, -1).map((f, i) => pair(f, frames[i + 1]));

    // Settled frames are cached so resting on a step costs one blit.
    bitmaps = frames.map((pts) => {
      const c = document.createElement("canvas");
      c.width = canvas.width;
      c.height = canvas.height;
      const bctx = c.getContext("2d")!;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.font = font;
      bctx.textBaseline = "top";
      for (const p of pts) {
        bctx.fillStyle = `rgba(${p.r | 0},${p.g | 0},${p.b | 0},${p.a.toFixed(2)})`;
        bctx.fillText(RAMP[p.c], p.x, p.y);
      }
      return c;
    });
    drawn = -1;
  }

  function render() {
    raf = 0;
    const last = frames.length - 1;
    const p = Math.max(0, Math.min(last, progress));
    const i = Math.min(last - 1, Math.floor(p));
    const t = p - i;
    const key = Math.round(p * 1000);
    if (key === drawn) return;
    drawn = key;

    ctx!.clearRect(0, 0, W, H);
    if (t < 0.001 || t > 0.999 || last === 0) {
      ctx!.drawImage(bitmaps[t > 0.5 ? i + 1 : i], 0, 0, W, H);
      return;
    }

    const tr = transitions[i];
    const tick = Math.floor(t * 40);
    const lift = Math.min(W, H) * 0.06;
    for (let k = 0; k < tr.n; k++) {
      const local = Math.max(0, Math.min(1, (t - tr.delay[k] * 0.35) / 0.65));
      const e = ease(local);
      const arc = Math.sin(Math.PI * e);
      const x = tr.ax[k] + (tr.bx[k] - tr.ax[k]) * e + tr.swirl[k] * lift * arc;
      const y = tr.ay[k] + (tr.by[k] - tr.ay[k]) * e - lift * 0.6 * arc;
      let alpha = tr.aa[k] + (tr.ba[k] - tr.aa[k]) * e;
      // Glyphs in flight stay visible even if one side is a duplicate.
      alpha = Math.max(alpha, 0.5 * arc * Math.max(tr.aa[k], tr.ba[k], 0.6));
      if (alpha < 0.02) continue;
      const glyph =
        local < 0.1 ? RAMP[tr.ac[k]] : local > 0.9 ? RAMP[tr.bc[k]] : SCRAMBLE[(k * 7 + tick) % SCRAMBLE.length];
      const r = tr.ar[k] + (tr.br[k] - tr.ar[k]) * e;
      const g = tr.ag[k] + (tr.bg[k] - tr.ag[k]) * e;
      const b = tr.ab[k] + (tr.bb[k] - tr.ab[k]) * e;
      // Flash toward cream mid-flight, like the hero's growth.
      const m = arc * 0.45;
      ctx!.fillStyle = `rgba(${(r + (240 - r) * m) | 0},${(g + (237 - g) * m) | 0},${(b + (232 - b) * m) | 0},${alpha.toFixed(2)})`;
      ctx!.fillText(glyph, x, y);
    }
  }

  build();
  canvas.dataset.ready = "true";

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const r = host.getBoundingClientRect();
      if (Math.round(r.width) === W && Math.round(r.height) === H) return;
      build();
      render();
    }, 140);
  }).observe(host);

  return {
    setProgress(p: number) {
      progress = p;
      if (!raf) raf = requestAnimationFrame(render);
    },
  };
}
