/**
 * ASCII botanical field.
 *
 * Samples botanical illustrations (black background) into a character grid and
 * renders them on a canvas. Supports a "growth" intro, an idle shimmer, a
 * pointer-driven scramble and an optional HUD crosshair with grid coordinates.
 *
 * Performance model: the settled art is rendered once into an offscreen base
 * canvas; each frame blits the base and only redraws the few "active" cells.
 * The loop stops when the field is offscreen or the tab is hidden.
 */

export type Anchor = "top-right" | "bottom-left" | "left" | "right" | "bottom" | "center";

export interface LayerSpec {
  src: string;
  anchor: Anchor;
  /** Layer height as a fraction of the field height. */
  height: number;
  /** Caps the layer width as a fraction of the field width. */
  maxWidth?: number;
  /** Tile the layer horizontally across the field. */
  repeatX?: boolean;
  /** Growth origin in layer-normalised coordinates (0..1). */
  origin?: [number, number];
  /** Overrides applied when the field is narrower than 640px. */
  narrow?: Partial<Omit<LayerSpec, "src" | "narrow">>;
}

export interface FieldOptions {
  layers: LayerSpec[];
  /** Glyph size in px on wide screens (narrow screens use a smaller size). */
  fontSize?: number;
  intro?: boolean;
  /** Intro length in ms (growth spread across the layer). */
  introDuration?: number;
  interactive?: boolean;
  /** Blow the glyphs away as the field scrolls out of view (hero exit). */
  scatterOnScroll?: boolean;
  shimmer?: boolean;
  /** Pointer influence radius in px. */
  radius?: number;
  hud?: HTMLElement | null;
  /** Element that receives pointer events (defaults to the canvas parent). */
  pointerTarget?: HTMLElement | null;
}

const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace';
// Light -> dense. The dense end leans on "$" and "@": commerce in the foliage.
const RAMP = ".,:;+*#%$@";
const SCRAMBLE = "$@#%&*+=<>{}[]/\\|01;:";
const THRESHOLD = 0.09;
const SCRAMBLE_MS = 240;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function placeLayer(spec: LayerSpec, img: HTMLImageElement, W: number, H: number): Rect {
  const layer = W < 640 && spec.narrow ? { ...spec, ...spec.narrow } : spec;
  const ar = img.naturalWidth / img.naturalHeight;
  let h = H * layer.height;
  let w = h * ar;
  if (layer.maxWidth && w > W * layer.maxWidth) {
    w = W * layer.maxWidth;
    h = w / ar;
  }
  switch (layer.anchor) {
    case "top-right":
      return { x: W - w, y: 0, w, h };
    case "bottom-left":
      return { x: 0, y: H - h, w, h };
    case "left":
      return { x: 0, y: (H - h) / 2, w, h };
    case "right":
      return { x: W - w, y: (H - h) / 2, w, h };
    case "bottom":
      return { x: (W - w) / 2, y: H - h, w, h };
    default:
      return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }
}

export function createAsciiField(canvas: HTMLCanvasElement, opts: FieldOptions) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const host = canvas.parentElement as HTMLElement;
  // The canvas sits under the content, so listen on the enclosing section.
  const pointerTarget =
    opts.pointerTarget ?? (canvas.closest("section, footer") as HTMLElement | null) ?? host;
  const base = document.createElement("canvas");
  const bctx = base.getContext("2d")!;

  const still = reducedMotion();
  const wantIntro = (opts.intro ?? true) && !still;
  const interactive = (opts.interactive ?? true) && !still;
  const shimmer = (opts.shimmer ?? true) && !still;
  const introDuration = opts.introDuration ?? 1100;
  const R = opts.radius ?? 90;
  const scatter = (opts.scatterOnScroll ?? false) && !still;
  let scatterAmt = 0;
  let wasScattering = false;

  let images: HTMLImageElement[] = [];
  let W = 0;
  let H = 0;
  let dpr = 1;
  let cw = 0;
  let ch = 0;
  let cols = 0;
  let rows = 0;
  let fs = 11;

  // Cell storage (struct of arrays).
  let n = 0;
  let cCol = new Int16Array(0);
  let cRow = new Int16Array(0);
  let cR = new Uint8Array(0);
  let cG = new Uint8Array(0);
  let cB = new Uint8Array(0);
  let cA = new Float32Array(0);
  let cChar = new Uint8Array(0);
  let cReveal = new Float32Array(0);
  let cHeat = new Float32Array(0);
  let cGlyph = new Uint8Array(0);
  let cVx = new Float32Array(0);
  let cVy = new Float32Array(0);
  let gridIndex = new Int32Array(0);
  let active: number[] = [];
  let isActive = new Uint8Array(0);
  let introEnd = 0;

  let phase: "waiting" | "intro" | "idle" = "waiting";
  let introStart = 0;
  let introPlayed = false;
  let raf = 0;
  let visible = false;
  let dirty = true;
  let pointer = { x: 0, y: 0, inside: false, burst: 0 };

  function build() {
    const rect = host.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [canvas, base]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    fs = W < 640 ? Math.max(8, (opts.fontSize ?? 11) - 2) : (opts.fontSize ?? 11);
    const font = `${fs}px ${MONO}`;
    for (const c of [ctx!, bctx]) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.font = font;
      c.textBaseline = "top";
    }
    cw = ctx!.measureText("M").width;
    ch = Math.ceil(fs * 1.18);
    cols = Math.ceil(W / cw);
    rows = Math.ceil(H / ch);

    // Sample every layer at grid resolution; keep the brightest per cell.
    const lum = new Float32Array(cols * rows);
    const rgb = new Uint8Array(cols * rows * 3);
    const owner = new Int8Array(cols * rows).fill(-1);
    const placements: Rect[] = [];
    const sample = document.createElement("canvas");
    sample.width = cols;
    sample.height = rows;
    const sctx = sample.getContext("2d", { willReadFrequently: true })!;
    sctx.imageSmoothingQuality = "high";

    opts.layers.forEach((layer, li) => {
      const img = images[li];
      if (!img) return;
      const p = placeLayer(layer, img, W, H);
      placements.push(p);
      sctx.fillStyle = "#000";
      sctx.fillRect(0, 0, cols, rows);
      if (layer.repeatX) {
        const start = p.x - Math.ceil(p.x / p.w) * p.w;
        for (let x = start; x < W; x += p.w) {
          sctx.drawImage(img, x / cw, p.y / ch, p.w / cw, p.h / ch);
        }
      } else {
        sctx.drawImage(img, p.x / cw, p.y / ch, p.w / cw, p.h / ch);
      }
      const data = sctx.getImageData(0, 0, cols, rows).data;
      for (let i = 0; i < cols * rows; i++) {
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (l > lum[i]) {
          lum[i] = l;
          rgb[i * 3] = r;
          rgb[i * 3 + 1] = g;
          rgb[i * 3 + 2] = b;
          owner[i] = li;
        }
      }
    });

    let count = 0;
    for (let i = 0; i < lum.length; i++) if (lum[i] > THRESHOLD) count++;
    n = count;
    cCol = new Int16Array(n);
    cRow = new Int16Array(n);
    cR = new Uint8Array(n);
    cG = new Uint8Array(n);
    cB = new Uint8Array(n);
    cA = new Float32Array(n);
    cChar = new Uint8Array(n);
    cReveal = new Float32Array(n);
    cHeat = new Float32Array(n);
    cGlyph = new Uint8Array(n);
    cVx = new Float32Array(n);
    cVy = new Float32Array(n);
    isActive = new Uint8Array(n);
    active = [];
    gridIndex = new Int32Array(cols * rows).fill(-1);

    // Max distance per layer, for normalising the growth spread.
    const origins = opts.layers.map((layer, li) => {
      const p = placements[li];
      if (!p) return { x: 0, y: 0, max: 1 };
      const o = layer.origin ?? [0.5, 0.5];
      const ox = p.x + o[0] * p.w;
      const oy = p.y + o[1] * p.h;
      const corners = [
        [p.x, p.y],
        [p.x + p.w, p.y],
        [p.x, p.y + p.h],
        [p.x + p.w, p.y + p.h],
      ];
      const max = Math.max(...corners.map(([x, y]) => Math.hypot(x - ox, y - oy)), 1);
      return { x: ox, y: oy, max };
    });

    let k = 0;
    introEnd = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const l = lum[i];
        if (l <= THRESHOLD) continue;
        const r = rgb[i * 3];
        const g = rgb[i * 3 + 1];
        const b = rgb[i * 3 + 2];
        const maxc = Math.max(r, g, b, 1);
        const boost = Math.min(1.8, 235 / maxc);
        cCol[k] = col;
        cRow[k] = row;
        cR[k] = Math.min(255, r * boost);
        cG[k] = Math.min(255, g * boost);
        cB[k] = Math.min(255, b * boost);
        cA[k] = 0.42 + 0.58 * Math.min(1, l * 1.7);
        // Engraving look: density follows edges (outlines, veins, ridges) more
        // than raw brightness, so flat fills stay airy and contours read.
        const lN = row > 0 ? lum[i - cols] : 0;
        const lS = row < rows - 1 ? lum[i + cols] : 0;
        const lW = col > 0 ? lum[i - 1] : 0;
        const lE = col < cols - 1 ? lum[i + 1] : 0;
        const edge = Math.abs(l - (lN + lS + lW + lE) / 4);
        const tone = Math.min(1, (l - THRESHOLD) / (0.75 - THRESHOLD));
        const t = Math.min(1, 0.7 * Math.pow(tone, 1.05) + 1.6 * edge);
        cChar[k] = Math.min(RAMP.length - 1, Math.floor(t * RAMP.length));
        cGlyph[k] = (Math.random() * SCRAMBLE.length) | 0;
        // Scatter velocity: away from the centre and upward, with jitter.
        cVx[k] = ((col * cw) / W - 0.5) * 1.4 + (Math.random() - 0.5) * 0.7;
        cVy[k] = -(0.25 + Math.random() * 0.9);
        const o = origins[owner[i]] ?? origins[0];
        const d = Math.hypot(col * cw - o.x, row * ch - o.y) / o.max;
        cReveal[k] = 120 + d * introDuration + Math.random() * 260;
        introEnd = Math.max(introEnd, cReveal[k] + SCRAMBLE_MS);
        gridIndex[i] = k;
        k++;
      }
    }

    // Settled art, rendered once.
    bctx.clearRect(0, 0, W, H);
    for (let j = 0; j < n; j++) drawCell(bctx, j, RAMP[cChar[j]], cR[j], cG[j], cB[j], cA[j], 0, 0);
    dirty = true;
  }

  function drawCell(
    c: CanvasRenderingContext2D,
    j: number,
    glyph: string,
    r: number,
    g: number,
    b: number,
    a: number,
    dx: number,
    dy: number,
  ) {
    c.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(2)})`;
    c.fillText(glyph, cCol[j] * cw + dx, cRow[j] * ch + dy);
  }

  function activate(j: number, heat: number) {
    if (heat > cHeat[j]) cHeat[j] = heat;
    if (!isActive[j]) {
      isActive[j] = 1;
      active.push(j);
    }
  }

  function heatAround(px: number, py: number, radius: number, strength: number) {
    const c0 = Math.max(0, Math.floor((px - radius) / cw));
    const c1 = Math.min(cols - 1, Math.ceil((px + radius) / cw));
    const r0 = Math.max(0, Math.floor((py - radius) / ch));
    const r1 = Math.min(rows - 1, Math.ceil((py + radius) / ch));
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const j = gridIndex[row * cols + col];
        if (j < 0) continue;
        const d = Math.hypot(col * cw - px, row * ch - py);
        if (d > radius) continue;
        const f = 1 - d / radius;
        activate(j, f * f * (3 - 2 * f) * strength);
      }
    }
  }

  function renderIntro(t: number) {
    ctx!.clearRect(0, 0, W, H);
    for (let j = 0; j < n; j++) {
      const rv = cReveal[j];
      if (t < rv) continue;
      if (t < rv + SCRAMBLE_MS) {
        if (Math.random() < 0.35) cGlyph[j] = (Math.random() * SCRAMBLE.length) | 0;
        // Freshly "grown" cells flash toward cream before settling into their colour.
        const k = 1 - (t - rv) / SCRAMBLE_MS;
        drawCell(
          ctx!,
          j,
          SCRAMBLE[cGlyph[j]],
          cR[j] + (240 - cR[j]) * k,
          cG[j] + (237 - cG[j]) * k,
          cB[j] + (232 - cB[j]) * k,
          Math.min(1, cA[j] + 0.4 * k),
          0,
          0,
        );
      } else {
        drawCell(ctx!, j, RAMP[cChar[j]], cR[j], cG[j], cB[j], cA[j], 0, 0);
      }
    }
  }

  function renderIdle() {
    if (interactive && pointer.inside) heatAround(pointer.x, pointer.y, R, 1);
    if (pointer.burst > 0) {
      heatAround(pointer.x, pointer.y, R * 1.4, pointer.burst);
      pointer.burst = 0;
    }
    if (shimmer && n > 0) {
      const sparks = Math.max(1, Math.round(n * 0.0012));
      for (let s = 0; s < sparks; s++) activate((Math.random() * n) | 0, 0.3);
    }

    if (!active.length && !dirty) return;
    ctx!.clearRect(0, 0, W, H);
    ctx!.drawImage(base, 0, 0, W, H);
    dirty = false;

    const next: number[] = [];
    for (const j of active) {
      const heat = cHeat[j];
      const x = cCol[j] * cw;
      const y = cRow[j] * ch;
      ctx!.clearRect(x, y, cw, ch);
      let dx = 0;
      let dy = 0;
      if (interactive && pointer.inside) {
        const vx = x - pointer.x;
        const vy = y - pointer.y;
        const d = Math.hypot(vx, vy);
        if (d < R && d > 0.1) {
          dx = (vx / d) * heat * 7;
          dy = (vy / d) * heat * 7;
        }
      }
      if (heat > 0.12 && Math.random() < 0.3) cGlyph[j] = (Math.random() * SCRAMBLE.length) | 0;
      const glyph = heat > 0.12 ? SCRAMBLE[cGlyph[j]] : RAMP[cChar[j]];
      const m = heat * 0.6;
      drawCell(
        ctx!,
        j,
        glyph,
        cR[j] + (240 - cR[j]) * m,
        cG[j] + (237 - cG[j]) * m,
        cB[j] + (232 - cB[j]) * m,
        Math.min(1, cA[j] + heat * 0.5),
        dx,
        dy,
      );
      cHeat[j] = heat * 0.9;
      if (cHeat[j] > 0.02) next.push(j);
      else {
        cHeat[j] = 0;
        isActive[j] = 0;
        dirty = true; // one more frame to restore the settled glyph
      }
    }
    active = next;
  }

  function renderScatter(s: number, now: number) {
    ctx!.clearRect(0, 0, W, H);
    const e = s * s;
    const tick = Math.floor(now / 60);
    const fade = 1 - s * 1.05;
    for (let j = 0; j < n; j++) {
      const a = cA[j] * fade;
      if (a < 0.02) continue;
      const glyph = s > 0.06 && (j + tick) % 4 === 0 ? SCRAMBLE[(j + tick) % SCRAMBLE.length] : RAMP[cChar[j]];
      drawCell(ctx!, j, glyph, cR[j], cG[j], cB[j], a, cVx[j] * e * W * 0.35, cVy[j] * e * H * 0.55);
    }
  }

  function frame(now: number) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (phase === "intro") {
      const t = now - introStart;
      renderIntro(t);
      if (t >= introEnd) {
        phase = "idle";
        dirty = true;
      }
    } else if (phase === "idle") {
      if (scatter) {
        const top = host.getBoundingClientRect().top;
        scatterAmt = Math.max(0, Math.min(1, -top / (H * 0.75)));
      }
      if (scatterAmt > 0.002) {
        renderScatter(scatterAmt, now);
        wasScattering = true;
      } else {
        if (wasScattering) {
          wasScattering = false;
          dirty = true;
        }
        renderIdle();
      }
    }
    schedule();
  }

  function schedule() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (phase !== "waiting") return;
    if (wantIntro && !introPlayed) {
      introPlayed = true;
      phase = "intro";
      introStart = performance.now();
    } else {
      phase = "idle";
      dirty = true;
    }
    if (still) {
      // Reduced motion: paint the settled art once and stay put.
      ctx!.clearRect(0, 0, W, H);
      ctx!.drawImage(base, 0, 0, W, H);
      return;
    }
    schedule();
  }

  // HUD crosshair with grid coordinates.
  const hud = opts.hud;
  const hudLabel = hud?.querySelector<HTMLElement>("[data-hud-label]");
  const pad = (v: number) => String(Math.max(0, v)).padStart(3, "0");
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  function onMove(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= W && pointer.y <= H;
    if (hud && finePointer && !still) {
      hud.style.setProperty("--hx", `${pointer.x}px`);
      hud.style.setProperty("--hy", `${pointer.y}px`);
      if (hudLabel && cw) {
        hudLabel.textContent = `x: ${pad(Math.floor(pointer.x / cw))}  y: ${pad(Math.floor(pointer.y / ch))}`;
      }
      hud.dataset.on = pointer.inside ? "true" : "false";
    }
    schedule();
  }

  if (interactive) {
    pointerTarget.addEventListener("pointermove", onMove, { passive: true });
    pointerTarget.addEventListener("pointerleave", () => {
      pointer.inside = false;
      if (hud) hud.dataset.on = "false";
    });
    pointerTarget.addEventListener(
      "pointerdown",
      (e) => {
        onMove(e);
        pointer.burst = 1;
        schedule();
      },
      { passive: true },
    );
  }

  let resizeTimer = 0;
  const ro = new ResizeObserver(() => {
    if (!images.length) return;
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const r = host.getBoundingClientRect();
      if (Math.round(r.width) === W && Math.round(r.height) === H) return;
      build();
      if (phase === "intro") phase = "idle";
      if (still) {
        ctx!.clearRect(0, 0, W, H);
        ctx!.drawImage(base, 0, 0, W, H);
      }
      schedule();
    }, 140);
  });

  let loading: Promise<void> | null = null;
  function load() {
    if (!loading) {
      loading = Promise.all(opts.layers.map((l) => loadImage(l.src))).then((imgs) => {
        images = imgs;
        build();
        ro.observe(host);
        canvas.dataset.ready = "true";
      });
    }
    return loading;
  }

  // Preload a little before the field scrolls in; animate only while visible.
  const preload = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        load();
        preload.disconnect();
      }
    },
    { rootMargin: "400px 0px" },
  );
  preload.observe(host);

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) load().then(() => (phase === "waiting" ? start() : schedule()));
    },
    { threshold: 0.15 },
  );
  io.observe(host);

  document.addEventListener("visibilitychange", schedule);
  if (scatter) window.addEventListener("scroll", schedule, { passive: true });
}
