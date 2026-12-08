/* ============================================================
   script.js — Campus de estudio · Unidad 4: FUNCIONES
   Motor de gráficos propio (canvas), sliders, quiz y matching.
   ============================================================ */
"use strict";

/* ---------- colores ---------- */
const C = {
  indigo: "#6366f1", amber: "#f59e0b", red: "#ef4444",
  green: "#10b981", slate: "#94a3b8", grid: "#eef1f6", axis: "#94a3b8",
  ink: "#475569"
};

/* ---------- utilidades numéricas ---------- */
const fmt = (v, d = 2) => {
  if (!isFinite(v)) return "∞";
  let s = v.toFixed(d);
  if (d > 0) s = s.replace(/\.?0+$/, "");
  return s.replace(".", ",");
};
function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return m * pow;
}

/* ---------- setup de canvas (resolución interna fija, nítido) ---------- */
function setup(cv, W = 640, H = 460) {
  const dpr = window.devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.aspectRatio = W + "/" + H;
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);
  return { ctx, W, H };
}

/* ---------- transformaciones mundo→pantalla ---------- */
function mkT(xr, yr, W, H, pad = 34) {
  const sx = x => pad + (x - xr[0]) / (xr[1] - xr[0]) * (W - 2 * pad);
  const sy = y => H - pad - (y - yr[0]) / (yr[1] - yr[0]) * (H - 2 * pad);
  return { sx, sy };
}

/* ---------- ejes con grilla y números ---------- */
function axes(ctx, xr, yr, W, H, pad = 34, xUnit = "x", yUnit = "y") {
  const { sx, sy } = mkT(xr, yr, W, H, pad);
  ctx.clearRect(0, 0, W, H);
  // grilla
  ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
  const stx = niceStep((xr[1] - xr[0]) / 8), sty = niceStep((yr[1] - yr[0]) / 6);
  ctx.font = "11px 'Segoe UI',sans-serif"; ctx.fillStyle = C.ink;
  for (let x = Math.ceil(xr[0] / stx) * stx; x <= xr[1]; x += stx) {
    ctx.beginPath(); ctx.moveTo(sx(x), sy(yr[0])); ctx.lineTo(sx(x), sy(yr[1])); ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillText(fmt(x, stx < 1 ? 1 : 0), sx(x), H - pad + 15);
  }
  for (let y = Math.ceil(yr[0] / sty) * sty; y <= yr[1]; y += sty) {
    ctx.beginPath(); ctx.moveTo(sx(xr[0]), sy(y)); ctx.lineTo(sx(xr[1]), sy(y)); ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(fmt(y, sty < 1 ? 1 : 0), pad - 6, sy(y) + 4);
  }
  // ejes
  ctx.strokeStyle = C.axis; ctx.lineWidth = 1.6;
  const y0 = Math.min(Math.max(sy(0), pad), H - pad), x0 = Math.min(Math.max(sx(0), pad), W - pad);
  ctx.beginPath(); ctx.moveTo(pad, y0); ctx.lineTo(W - pad, y0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x0, pad); ctx.lineTo(x0, H - pad); ctx.stroke();
  ctx.fillStyle = C.ink; ctx.textAlign = "left"; ctx.font = "italic 12px Georgia,serif";
  ctx.fillText(xUnit, W - pad + 4, y0 + 4);
  ctx.fillText(yUnit, x0 + 6, pad - 6);
  ctx.textAlign = "right"; ctx.font = "11px sans-serif";
  ctx.fillText("0", x0 - 5, y0 + 13);
  return { sx, sy };
}

/* ---------- trazador de curvas (corta en discontinuidades) ---------- */
function plot(ctx, f, xr, yr, W, H, color, opt = {}) {
  const { sx, sy } = mkT(xr, yr, W, H);
  const N = 700, spanY = yr[1] - yr[0];
  ctx.strokeStyle = color; ctx.lineWidth = opt.width || 2.6;
  ctx.setLineDash(opt.dash ? [7, 6] : []);
  let started = false, prevY = null;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const x = xr[0] + (xr[1] - xr[0]) * i / N;
    let y;
    try { y = f(x); } catch (e) { y = NaN; }
    if (!isFinite(y)) { started = false; prevY = null; continue; }
    const jump = prevY !== null && Math.abs(y - prevY) > spanY * 0.9;
    const out = y < yr[0] - spanY * 2 || y > yr[1] + spanY * 2;
    if (out || jump) { started = false; prevY = y; continue; }
    const px = sx(x), py = sy(Math.min(Math.max(y, yr[0] - spanY), yr[1] + spanY));
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
    prevY = y;
  }
  ctx.stroke(); ctx.setLineDash([]);
}

/* ---------- rectas auxiliares y puntos ---------- */
function hline(ctx, y, xr, yr, W, H, color) { plot(ctx, () => y, xr, yr, W, H, color, { dash: true, width: 1.8 }); }
function vline(ctx, x, xr, yr, W, H, color) {
  const { sx } = mkT(xr, yr, W, H);
  ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(sx(x), 34); ctx.lineTo(sx(x), H - 34); ctx.stroke(); ctx.setLineDash([]);
}
function dot(ctx, x, y, xr, yr, W, H, color, r = 5, hollow = false) {
  const { sx, sy } = mkT(xr, yr, W, H);
  ctx.beginPath(); ctx.arc(sx(x), sy(y), r, 0, 7);
  if (hollow) { ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.stroke(); }
  else { ctx.fillStyle = color; ctx.fill(); }
}
function label(ctx, txt, x, y, xr, yr, W, H, color, dy = -12) {
  const { sx, sy } = mkT(xr, yr, W, H);
  ctx.fillStyle = color; ctx.font = "bold 12px 'Segoe UI',sans-serif"; ctx.textAlign = "center";
  ctx.fillText(txt, sx(x), sy(y) + dy);
}

/* ---------- registro de gráficos interactivos ---------- */
const registry = {}; // id -> { xr, yr, f }
function register(id, xr, yr, f) { registry[id] = { xr, yr, f }; }

/* ---------- tooltip ---------- */
function attachTip(cvId) {
  const cv = document.getElementById(cvId);
  const wrap = cv.parentElement;
  const tip = document.createElement("div"); tip.id = "tip"; tip.style.display = "none";
  wrap.appendChild(tip);
  cv.addEventListener("mousemove", e => {
    const reg = registry[cvId]; if (!reg) return;
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * 640;
    const pad = 34, xr = reg.xr;
    let x = xr[0] + (px - pad) / (640 - 2 * pad) * (xr[1] - xr[0]);
    let y; try { y = reg.f(x); } catch (err) { y = NaN; }
    if (!isFinite(y) || y < reg.yr[0] - 1 || y > reg.yr[1] + 1) { tip.style.display = "none"; return; }
    tip.style.display = "block";
    tip.textContent = `(${fmt(x, 2)} ; ${fmt(y, 2)})`;
    tip.style.left = ((px / 640) * r.width) + "px";
    tip.style.top = (((1 - (y - reg.yr[0]) / (reg.yr[1] - reg.yr[0])) * (460 - 68) + 34) / 460 * r.height) + "px";
  });
  cv.addEventListener("mouseleave", () => tip.style.display = "none");
}

/* ============================================================
   GRÁFICOS DE LA PÁGINA
   ============================================================ */

/* --- Sección 2: f(x) = 1/(x-h) con slider h --- */
function drawRac() {
  const cv = document.getElementById("g-rac"); if (!cv) return;
  const h = parseFloat(document.getElementById("sl-h").value);
  const { ctx } = setup(cv);
  const xr = [-6, 6], yr = [-6, 6];
  const f = x => 1 / (x - h);
  register("g-rac", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  hline(ctx, 0, xr, yr, 640, 460, C.green);
  vline(ctx, h, xr, yr, 640, 460, C.red);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  label(ctx, "x = " + fmt(h, 1), h, 5.6, xr, yr, 640, 460, C.red, 0);
  label(ctx, "y = 0", 5.4, 0, xr, yr, 640, 460, C.green, -10);
}

/* --- Sección 3: función a trozos x² / 1−x --- */
function drawPiezas() {
  const cv = document.getElementById("g-piezas"); if (!cv) return;
  const { ctx } = setup(cv);
  const xr = [-3, 4.5], yr = [-3, 5];
  axes(ctx, xr, yr, 640, 460);
  plot(ctx, x => (x <= 1 ? x * x : NaN), xr, yr, 640, 460, C.indigo);
  plot(ctx, x => (x > 1 ? 1 - x : NaN), xr, yr, 640, 460, C.amber);
  dot(ctx, 1, 1, xr, yr, 640, 460, C.indigo, 5.5, false);
  dot(ctx, 1, 0, xr, yr, 640, 460, C.amber, 5.5, true);
  label(ctx, "(1 ; 1) lleno", 1, 1, xr, yr, 640, 460, C.indigo, -14);
  label(ctx, "(1 ; 0) hueco", 1, 0, xr, yr, 640, 460, C.amber, 20);
  label(ctx, "y = x²", -1.7, 3.2, xr, yr, 640, 460, C.indigo);
  label(ctx, "y = 1 − x", 3.4, -2.4, xr, yr, 640, 460, C.amber);
}

/* --- Sección 5: recta horizontal sobre x² o x³ --- */
let injMode = "x2";
function drawInj() {
  const cv = document.getElementById("g-inj"); if (!cv) return;
  const { ctx } = setup(cv);
  const xr = [-2.4, 2.4], yr = [-3.5, 4.5];
  const f = injMode === "x2" ? (x => x * x) : (x => x * x * x);
  register("g-inj", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  const yh = 1.5;
  hline(ctx, yh, xr, yr, 640, 460, C.red);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  // intersecciones de y=1.5 con f
  const hits = [];
  if (injMode === "x2") { const s = Math.sqrt(yh); hits.push(-s, s); }
  else hits.push(Math.cbrt(yh));
  hits.forEach(x => dot(ctx, x, yh, xr, yr, 640, 460, C.amber, 6));
  label(ctx, "y = 1,5", 2.1, yh, xr, yr, 640, 460, C.red, -8);
  label(ctx, injMode === "x2" ? "2 puntos → NO inyectiva" : "1 punto → inyectiva", 0, 4.1, xr, yr, 640, 460, injMode === "x2" ? C.red : C.green, 0);
}

/* --- Sección 6: f, f⁻¹ y eje y=x --- */
function drawInv() {
  const cv = document.getElementById("g-inv"); if (!cv) return;
  const { ctx } = setup(cv);
  const xr = [-4, 6], yr = [-4, 6];
  axes(ctx, xr, yr, 640, 460);
  plot(ctx, x => x, xr, yr, 640, 460, C.slate, { dash: true });
  plot(ctx, x => 4 * x - 3, xr, yr, 640, 460, C.indigo);
  plot(ctx, x => 0.25 * x + 0.75, xr, yr, 640, 460, C.amber);
  dot(ctx, 1, 1, xr, yr, 640, 460, C.ink, 4.5);
  label(ctx, "f(x) = 4x − 3", 0.9, 4.2, xr, yr, 640, 460, C.indigo);
  label(ctx, "f⁻¹(x) = ¼x + ¾", 5.2, 0.4, xr, yr, 640, 460, C.amber);
  label(ctx, "y = x", 5.4, 5.6, xr, yr, 640, 460, C.slate);
}

/* --- 7.1 lineal --- */
function drawLine() {
  const cv = document.getElementById("g-line"); if (!cv) return;
  const a = parseFloat(document.getElementById("sl-a").value);
  const b = parseFloat(document.getElementById("sl-b").value);
  const { ctx } = setup(cv);
  const xr = [-6, 6], yr = [-10, 10];
  const f = x => a * x + b;
  register("g-line", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  dot(ctx, 0, b, xr, yr, 640, 460, C.amber, 6);
  label(ctx, "(0 ; " + fmt(b, 1) + ")", 0, b, xr, yr, 640, 460, C.amber, 18);
  label(ctx, "pendiente a = " + fmt(a, 1), -4.8, a > 0 ? -7 : 8.5, xr, yr, 640, 460, C.indigo);
}

/* --- 7.2 cuadrática --- */
function drawQuad() {
  const cv = document.getElementById("g-quad"); if (!cv) return;
  const a = parseFloat(document.getElementById("sl-qa").value);
  const b = parseFloat(document.getElementById("sl-qb").value);
  const c = parseFloat(document.getElementById("sl-qc").value);
  const { ctx } = setup(cv);
  const xr = [-8, 8], yr = [-10, 10];
  const f = x => a * x * x + b * x + c;
  register("g-quad", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  if (Math.abs(a) < 1e-9) {           // a = 0 → recta
    plot(ctx, x => b * x + c, xr, yr, 640, 460, C.indigo);
    label(ctx, "Con a = 0 ya NO es cuadrática: queda la recta y = " + fmt(b, 1) + "x + " + fmt(c, 1), 0, 9.2, xr, yr, 640, 460, C.red, 0);
    return;
  }
  const xv = -b / (2 * a), yv = f(xv);
  const disc = b * b - 4 * a * c;
  vline(ctx, xv, xr, yr, 640, 460, C.slate);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  dot(ctx, xv, yv, xr, yr, 640, 460, C.amber, 6);
  label(ctx, "V(" + fmt(xv, 2) + " ; " + fmt(yv, 2) + ")", xv, yv, xr, yr, 640, 460, C.amber, yv >= 0 ? -14 : 22);
  if (disc >= 0) {
    const r = Math.sqrt(disc);
    const x1 = (-b - r) / (2 * a), x2 = (-b + r) / (2 * a);
    dot(ctx, x1, 0, xr, yr, 640, 460, C.green, 5.5);
    if (Math.abs(x2 - x1) > 0.15) dot(ctx, x2, 0, xr, yr, 640, 460, C.green, 5.5);
    label(ctx, "raíces", (x1 + x2) / 2, 0, xr, yr, 640, 460, C.green, 20);
  }
  label(ctx, "eje de simetría x = " + fmt(xv, 2), xv, 9.3, xr, yr, 640, 460, C.slate, 0);
}

/* --- 7.3 racional estática 1/(x−2) --- */
function drawRac2() {
  const cv = document.getElementById("g-rac2"); if (!cv) return;
  const { ctx } = setup(cv);
  const xr = [-5, 8], yr = [-5, 5];
  const f = x => 1 / (x - 2);
  register("g-rac2", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  vline(ctx, 2, xr, yr, 640, 460, C.red);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  label(ctx, "asíntota x = 2", 2, 4.4, xr, yr, 640, 460, C.red, 0);
  label(ctx, "Dom f = ℝ − {2}", 5.6, -3.6, xr, yr, 640, 460, C.ink);
}

/* --- 7.4 exponencial --- */
function drawExp() {
  const cv = document.getElementById("g-exp"); if (!cv) return;
  const a = parseFloat(document.getElementById("sl-ea").value);
  const k = parseFloat(document.getElementById("sl-ek").value);
  const b = parseFloat(document.getElementById("sl-eb").value);
  const { ctx } = setup(cv);
  const xr = [-3, 3], yr = [-6, 10];
  const f = x => k * Math.pow(a, x) + b;
  register("g-exp", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  hline(ctx, b, xr, yr, 640, 460, C.red);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  dot(ctx, 0, k + b, xr, yr, 640, 460, C.amber, 5.5);
  label(ctx, "f(0) = k + b = " + fmt(k + b, 2), 0, k + b, xr, yr, 640, 460, C.amber, k + b >= 0 ? -13 : 20);
  label(ctx, "asíntota y = " + fmt(b, 1), 2.6, b, xr, yr, 640, 460, C.red, -9);
}

/* --- 7.5 logarítmica --- */
function drawLog() {
  const cv = document.getElementById("g-log"); if (!cv) return;
  const b = parseFloat(document.getElementById("sl-lb").value);
  const c = parseFloat(document.getElementById("sl-lc").value);
  const d = parseFloat(document.getElementById("sl-ld").value);
  const { ctx } = setup(cv);
  const xr = [-4, 9], yr = [-5, 5];
  const f = x => (x > c ? Math.log(x - c) / Math.log(b) + d : NaN);
  register("g-log", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  vline(ctx, c, xr, yr, 640, 460, C.red);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  const x1 = c + Math.pow(b, -d); // raíz: log_b(x−c)+d = 0
  dot(ctx, x1, 0, xr, yr, 640, 460, C.green, 5.5);
  label(ctx, "raíz", x1, 0, xr, yr, 640, 460, C.green, -12);
  label(ctx, "asíntota x = " + fmt(c, 1), c, 4.3, xr, yr, 640, 460, C.red, 0);
  label(ctx, "b = " + fmt(b, 2) + (b > 1 ? " (creciente)" : " (decreciente)"), 6.4, -3.8, xr, yr, 640, 460, C.ink);
}

/* --- 7.6 logística --- */
function drawLogi() {
  const cv = document.getElementById("g-logi"); if (!cv) return;
  const L = parseFloat(document.getElementById("sl-gL").value);
  const a = parseFloat(document.getElementById("sl-ga").value);
  const k = parseFloat(document.getElementById("sl-gk").value);
  const { ctx } = setup(cv);
  const xr = [0, 140], yr = [0, 170];
  const f = t => L / (1 + k * Math.exp(-a * t));
  register("g-logi", xr, yr, f);
  axes(ctx, xr, yr, 640, 460);
  hline(ctx, L, xr, yr, 640, 460, C.red);
  plot(ctx, f, xr, yr, 640, 460, C.indigo);
  dot(ctx, 0, L / (1 + k), xr, yr, 640, 460, C.amber, 5.5);
  label(ctx, "P(0) = L/(1+k) = " + fmt(L / (1 + k), 1), 0, L / (1 + k), xr, yr, 640, 460, C.amber, 20);
  label(ctx, "capacidad de carga y = L = " + fmt(L, 0), 70, L, xr, yr, 640, 460, C.red, -10);
  // fases de la S
  ctx.fillStyle = "#94a3b8"; ctx.font = "11px sans-serif"; ctx.textAlign = "center";
  const ph = [["① lento", 12], ["② rápido", 45], ["③④ frena", 85], ["⑤ estable", 125]];
  ph.forEach(([t, x]) => ctx.fillText(t, x, 40));
}

/* ============================================================
   MINI-GRÁFICOS DE LA ACTIVIDAD 2 (emparejar)
   ============================================================ */
const miniDefs = {
  lineal03:  { f: x => 0.03 * x + 25, xr: [0, 250], yr: [0, 40], color: C.indigo, note: "y en m · x en m" },
  cuadDown:  { f: x => -2 * (x - 1) * (x - 3), xr: [-0.5, 3.5], yr: [-7, 3], color: C.indigo },
  rac:       { f: x => (Math.abs(x - 2) < 1e-9 ? NaN : 1 / (x - 2)), xr: [-4, 8], yr: [-5, 5], color: C.indigo },
  exp2:      { f: x => Math.pow(2, x), xr: [-3, 3], yr: [-1, 9], color: C.indigo },
  log2:      { f: x => (x > 0 ? Math.log(x) / Math.log(2) : NaN), xr: [-2, 9], yr: [-4, 4], color: C.indigo },
  logi:      { f: t => 1000000 / (1 + 999 * Math.exp(-0.02 * t)), xr: [0, 900], yr: [0, 1150000], color: C.indigo,
               yfmt: v => fmt(v / 1e6, 1) + "M" },
  cubo:      { f: x => x * x * x, xr: [-2.2, 2.2], yr: [-8, 8], color: C.indigo },
  cuadUp:    { f: x => 2 * x * x + 8 * x + 3, xr: [-5, 1.5], yr: [-6, 14], color: C.indigo }
};
function drawMini(cvId) {
  const cv = document.getElementById(cvId); if (!cv) return;
  const d = miniDefs[cv.dataset.fn];
  const { ctx, W, H } = setup(cv, 300, 300);
  const axesR = axes(ctx, d.xr, d.yr, W, H, 30);
  plot(ctx, d.f, d.xr, d.yr, W, H, d.color);
  if (cv.dataset.fn === "rac") vline(ctx, 2, d.xr, d.yr, W, H, C.red);
  if (cv.dataset.fn === "logi") hline(ctx, 1000000, d.xr, d.yr, W, H, C.red);
  if (cv.dataset.fn === "cuadDown") {
    dot(ctx, 2, 2, d.xr, d.yr, W, H, C.amber, 4.5);
    dot(ctx, 1, 0, d.xr, d.yr, W, H, C.green, 4); dot(ctx, 3, 0, d.xr, d.yr, W, H, C.green, 4);
  }
  if (cv.dataset.fn === "lineal03") {
    dot(ctx, 0, 25, d.xr, d.yr, W, H, C.amber, 4.5);
    ctx.fillStyle = C.ink; ctx.font = "10px sans-serif"; ctx.textAlign = "left";
    ctx.fillText(d.note, 34, 284);
  }
  if (cv.dataset.fn === "log2") vline(ctx, 0, d.xr, d.yr, W, H, C.red);
  if (cv.dataset.fn === "exp2") hline(ctx, 0, d.xr, d.yr, W, H, C.red);
}

/* ============================================================
   SLIDERS
   ============================================================ */
function initSliders() {
  document.querySelectorAll('input[type=range]').forEach(sl => {
    const dec = parseInt(sl.dataset.dec || "0", 10);
    const lb = document.getElementById(sl.id.replace("sl-", "lb-"));
    const upd = () => {
      if (lb) lb.textContent = fmt(parseFloat(sl.value), dec);
      const map = {
        "sl-h": drawRac, "sl-a": drawLine, "sl-b": drawLine,
        "sl-qa": drawQuad, "sl-qb": drawQuad, "sl-qc": drawQuad,
        "sl-ea": drawExp, "sl-ek": drawExp, "sl-eb": drawExp,
        "sl-lb": drawLog, "sl-lc": drawLog, "sl-ld": drawLog,
        "sl-gL": drawLogi, "sl-ga": drawLogi, "sl-gk": drawLogi
      };
      if (map[sl.id]) map[sl.id]();
    };
    sl.addEventListener("input", upd);
    upd(); // etiqueta inicial con coma decimal
  });
}

/* ============================================================
   CUESTIONARIO (Actividad 1) — todo desde los PDFs
   ============================================================ */
const QUIZ = [
  { q: "Según la definición de la cátedra, una función f : A → B es una relación que…",
    opts: ["asocia a cada elemento x de A uno y solo un elemento y de B, llamado su imagen",
           "asocia cada elemento de A con varios elementos de B, para cubrir todo el codominio",
           "asigna a cada elemento de B un único elemento de A"],
    correct: 0,
    fb: "Es la definición textual: «una función de A en B es una relación que asocia a cada elemento x del conjunto A uno y solo un elemento y del conjunto B llamado su imagen». La segunda condición prohíbe que un mismo x tenga dos imágenes distintas; la tercera invierte los conjuntos.",
    src: "4.1 FUNCIONES definiciones generales.pdf" },

  { q: "Gráficamente, ¿qué prueba permite decidir si una relación ES función?",
    opts: ["Que toda recta paralela al eje y corta la gráfica en un solo punto",
           "Que toda recta paralela al eje x corta la gráfica en un solo punto",
           "Que la gráfica pasa por el origen (0 ; 0)"],
    correct: 0,
    fb: "«Gráficamente una relación es función, si cualquier recta paralela al eje y que corta a la gráfica de la función, lo hace en un solo punto.» La recta horizontal se usa recién en la sección de funciones inyectivas — ¡no las confundas!",
    src: "4.1 FUNCIONES definiciones generales.pdf" },

  { q: "¿Cuál es el dominio de f(x) = 1/(x − 2)?",
    opts: ["Dom f = ℝ − {2}", "Dom f = ℝ", "Dom f = (2 ; +∞)"],
    correct: 0,
    fb: "El denominador de una expresión racional no puede ser cero: planteamos x − 2 ≠ 0, de donde x ≠ 2. Luego Dom f = ℝ − {2}.",
    src: "4.1 FUNCIONES definiciones generales.pdf · regla del denominador" },

  { q: "¿Cuál es el dominio de h(x) = √(3x + 2)?",
    opts: ["Dom h = [−2/3 ; +∞)", "Dom h = (−2/3 ; +∞)", "Dom h = ℝ − {−2/3}"],
    correct: 0,
    fb: "La raíz tiene índice par, entonces el radicando no puede ser negativo: 3x + 2 ≥ 0 → x ≥ −2/3. Como se permite la igualdad (radicando cero), el intervalo es cerrado: [−2/3 ; +∞).",
    src: "4.1 FUNCIONES definiciones generales.pdf · regla del radical" },

  { q: "¿Cuál es el dominio de g(x) = log(x − 5)?",
    opts: ["Dom g = (5 ; +∞)", "Dom g = [5 ; +∞)", "Dom g = ℝ − {5}"],
    correct: 0,
    fb: "Los logaritmos solo están definidos para cantidades positivas: x − 5 > 0 → x > 5. ¡Es estrictamente mayor (abierto), porque el argumento no puede valer 0!",
    src: "4.1 FUNCIONES definiciones generales.pdf · regla del logaritmo" },

  { q: "Si f(x) = 3x + 1 y g(x) = x², entonces (f∘g)(x) = f(g(x)) vale…",
    opts: ["3x² + 1, y la composición NO es conmutativa", "(3x + 1)², y la composición es conmutativa", "3x² + 1, y la composición es conmutativa"],
    correct: 0,
    fb: "(f∘g)(x) = f(x²) = 3x² + 1. En el otro orden, (g∘f)(x) = g(3x+1) = (3x+1)². Como 3x²+1 ≠ (3x+1)², la composición de funciones no es conmutativa: el orden importa.",
    src: "4.1 FUNCIONES definiciones generales.pdf · composición" },

  { q: "El dominio de la composición (f∘g) está formado por…",
    opts: ["los x del dominio de g tales que g(x) pertenece al dominio de f",
           "la unión del dominio de f y el dominio de g",
           "los x del dominio de f tales que f(x) pertenece al dominio de g"],
    correct: 0,
    fb: "«El dominio de f∘g es el conjunto de los números reales x del dominio de g tales que g(x) está en el dominio de f.» Primero actúa g y su resultado tiene que «entrar» en f.",
    src: "4.1 FUNCIONES definiciones generales.pdf" },

  { q: "La prueba de la recta horizontal establece que una función es inyectiva si y solo si…",
    opts: ["ninguna recta horizontal interseca su gráfica en más de un punto",
           "toda recta horizontal interseca su gráfica exactamente una vez",
           "ninguna recta vertical interseca su gráfica en más de un punto"],
    correct: 0,
    fb: "«Una función es inyectiva si y solo si, ninguna recta horizontal interseca su gráfica en más de un punto.» Que CADA horizontal corte una vez sería además sobreyectiva. La recta vertical corresponde a la condición de ser función.",
    src: "4.1 FUNCIONES definiciones generales.pdf · funciones inyectivas" },

  { q: "La función g : ℝ → ℝ, g(x) = x², NO es inyectiva porque…",
    opts: ["g(1) = 1 = g(−1): dos elementos distintos tienen la misma imagen",
           "su imagen [0 ; +∞) no es todo ℝ",
           "su gráfica corta al eje y en un solo punto"],
    correct: 0,
    fb: "Fallan dos elementos distintos del dominio con la misma imagen (1 ≠ −1 pero g(1) = g(−1)); gráficamente, la recta horizontal corta la parábola en dos puntos. La opción b describe que no es SOBREyectiva. Si se restringe el dominio a [0 ; +∞), g sí se vuelve inyectiva.",
    src: "4.1 FUNCIONES definiciones generales.pdf · CLASE UNIDAD 4.1" },

  { q: "f : A → B es sobreyectiva cuando…",
    opts: ["la imagen o rango es igual al codominio (Im f = B)",
           "cada elemento del dominio tiene una imagen distinta",
           "es inyectiva y además creciente"],
    correct: 0,
    fb: "«f es sobreyectiva cuando la imagen o rango es igual al codominio: todos los elementos del conjunto de llegada son imagen de, por menos, un elemento del dominio.» Ejemplo del PDF: f(x) = x² − 1 con codominio ℝ NO es sobreyectiva, porque Im f = [−1 ; +∞) ≠ ℝ.",
    src: "4.1 FUNCIONES definiciones generales.pdf · funciones sobreyectivas" },

  { q: "Una función es biyectiva cuando…",
    opts: ["es inyectiva y sobreyectiva al mismo tiempo",
           "es inyectiva o sobreyectiva (basta una de las dos)",
           "su gráfica es simétrica respecto de y = x"],
    correct: 0,
    fb: "«f es biyectiva si es inyectiva y sobreyectiva»: todos y cada uno de los elementos del conjunto de llegada es imagen a lo sumo de un elemento del conjunto de partida. La simetría respecto de y = x es la propiedad de la INVERSA, no la definición de biyectiva.",
    src: "4.1 FUNCIONES definiciones generales.pdf · funciones biyectivas" },

  { q: "Aplicando el procedimiento del PDF, la inversa de f(x) = 4x − 3 es…",
    opts: ["f⁻¹(x) = ¼x + ¾", "f⁻¹(x) = 1/(4x − 3)", "f⁻¹(x) = 4x + 3"],
    correct: 0,
    fb: "Pasos: 1°) y = 4x − 3; 2°) despejar x: (y+3)/4 = x; 3°) intercambiar variables: ¼x + ¾ = y; 4°) f⁻¹(x) = ¼x + ¾. La opción b es el recíproco 1/f(x) — ¡la función inversa NO es la inversa de la función! Ambas gráficas quedan simétricas respecto de y = x.",
    src: "4.1 FUNCIONES definiciones generales.pdf · función inversa" },

  { q: "El dominio de f⁻¹ (inversa de f) coincide con…",
    opts: ["el codominio de f", "el dominio de f", "la imagen de f⁻¹"],
    correct: 0,
    fb: "«El dominio de f⁻¹ es el codominio de f y el codominio de f⁻¹ es el dominio de f»: la inversa recorre los pares (y, x), «dando vuelta» los conjuntos. La condición de inyectividad garantiza que f⁻¹(y) sea única.",
    src: "4.1 FUNCIONES definiciones generales.pdf" },

  { q: "En la función exponencial f(x) = aˣ, la base debe cumplir…",
    opts: ["a > 0 y a ≠ 1", "a ≥ 1", "a ≠ 0, cualquier otro valor sirve"],
    correct: 0,
    fb: "Si a < 0, potencias pares dan positivo e impares negativo (función oscilante) y potencias fraccionarias como (−2)^(1/2) no existen. Si a = 0, f(x) = 0ˣ; si a = 1, f(x) = 1 constante: no crece ni decrece. Por eso a > 0 y a ≠ 1.",
    src: "Capítulo 6 · funciones y ecuaciones exponenciales y logarítmicas" },

  { q: "Para f(x) = aˣ (a > 0, a ≠ 1): dominio, imagen y asíntota son…",
    opts: ["Dom = ℝ, Im = (0 ; +∞), asíntota horizontal y = 0",
           "Dom = (0 ; +∞), Im = ℝ, asíntota vertical x = 0",
           "Dom = ℝ, Im = ℝ, sin asíntotas"],
    correct: 0,
    fb: "«El dominio son todos los valores reales, ya que x es un exponente y admite cualquier valor real. La función tiene por imagen (0 ; ∞) y la gráfica tiene una asíntota horizontal en y = 0.» La opción b describe justamente a la LOGARÍTMICA, que intercambia los roles.",
    src: "Capítulo 6" },

  { q: "Ana coloca $5.000 al 19,5% anual. La expresión D(t) = 5 · 1,195ᵗ usa a = 1,195 porque…",
    obs: false,
    opts: ["con un incremento del p% la base es a = 1 + p/100 (1 + 19,5/100 = 1,195)",
           "porque la tasa se divide por el capital inicial",
           "porque 1,195 es el valor del número e"],
    correct: 0,
    fb: "El parámetro a indica crecimiento o decrecimiento: con incremento p% → a = 1 + p/100; con disminución p% → a = 1 − p/100 (ej.: desvalorización del 5% → 0,95; pérdida del 27% → 0,73). Y con $17.400 (5·1,195ᵗ = 17,4) se resuelve por logaritmo: t ≈ 7 años.",
    src: "Capítulo 6 · función exponencial y porcentaje" },

  { q: "Para la función logarítmica f(x) = log_b x: dominio, imagen y asíntota son…",
    opts: ["Dom = (0 ; +∞), Im = ℝ, asíntota vertical x = 0",
           "Dom = ℝ, Im = (0 ; +∞), asíntota horizontal y = 0",
           "Dom = ℝ − {0}, Im = ℝ − {0}"],
    correct: 0,
    fb: "«El dominio está formado por todos los valores reales mayores que cero, ya que x es el argumento y solo admite valores reales positivos, así la gráfica tiene una asíntota vertical en x = 0» y «la función tiene por imagen el conjunto ℝ». Es el «espejo» de la exponencial.",
    src: "Capítulo 6" },

  { q: "La función logística P(t) = L/(1 + k·e^(−a·t)) se caracteriza por…",
    opts: ["una curva en forma de S que se estabiliza en la capacidad de carga L",
           "un crecimiento exponencial sin límite",
           "una recta de pendiente constante"],
    correct: 0,
    fb: "El crecimiento logístico tiene fase de establecimiento lento (1), aceleración rápida (2), frenado al acercarse a la capacidad de carga (3 y 4) y estabilización (5). La capacidad de carga K es «el número de individuos que el ambiente es capaz de soportar» (alimento, espacio…). Ejemplo: estornino pinto con L = 1.000.000.",
    src: "4.6 Función logística.pdf" },

  { q: "En la forma canónica f(x) = a(x − xᵥ)² + yᵥ, ¿qué elemento de la parábola se lee directo?",
    opts: ["El vértice V = (xᵥ ; yᵥ) y el eje de simetría x = xᵥ",
           "Las raíces x₁ y x₂",
           "La ordenada al origen c"],
    correct: 0,
    fb: "La canónica muestra el vértice directo; la FACTORIZADA f(x) = a(x−x₁)(x−x₂) muestra las raíces; la POLINÓMICA ax²+bx+c muestra c = ordenada al origen (f(0) = c). En todas, a indica la concavidad (a>0 cóncava, a<0 convexa).",
    src: "Capítulo 4 · funciones y ecuaciones cuadráticas" },

  { q: "En un sistema mixto (recta y parábola), el discriminante Δ = b² − 4ac permite…",
    opts: ["saber cuántas soluciones (puntos de corte) tiene el sistema",
           "calcular la pendiente de la recta",
           "hallar el vértice de la parábola sin evaluar"],
    correct: 0,
    fb: "Δ > 0: dos soluciones (ej. del PDF: Δ = 25 → S = {(−4;−7); (1;3)}); Δ = 0: una única solución; Δ < 0: ninguna solución real. Se obtiene de la cuadrática que surge al igualar ambas ecuaciones.",
    src: "Capítulo 4 · sistemas de ecuaciones mixtos" },

  { q: "Campo a 25 m s.n.m., apto para siembra con pendiente máxima del 3%. El modelo que cumple la aptitud es…",
    opts: ["y = 0,03·x + 25", "y = 3·x + 25", "y = 25·x + 0,03"],
    correct: 0,
    fb: "Pendiente 3% = subir 3 m cada 100 m horizontales → a = 3/100 = 0,03. La altura inicial (25 m sobre el nivel del mar) es la ordenada al origen b = 25. Recordá: en y = a·x + b, a es la pendiente y b la ordenada al origen.",
    src: "CLASE UNIDAD 4.2 Tipos de Funciones.pdf · función lineal" },

  { q: "La ordenada al origen de una función es…",
    opts: ["el único punto donde la gráfica corta al eje y; se obtiene evaluando f(0)",
           "cada punto donde la gráfica corta al eje x",
           "el valor mínimo o máximo de la función"],
    correct: 0,
    fb: "«Cada función solo tiene una ordenada al origen y en ese punto la coordenada x vale cero» (si cortara dos veces al eje y, fallaría la prueba de la recta vertical). Los cortes con el eje x son las raíces o ceros: valores que cumplen f(x) = 0, y puede haber más de una.",
    src: "4.1 FUNCIONES definiciones generales.pdf · intersección con los ejes" }
];

function renderQuiz() {
  const box = document.getElementById("quiz");
  box.innerHTML = "";
  let answered = 0, correct = 0;
  const score = document.getElementById("quiz-score");
  score.style.display = "none";

  QUIZ.forEach((item, qi) => {
    const div = document.createElement("div");
    div.className = "q-item";
    div.innerHTML = `<div class="q-num">Pregunta ${qi + 1} de ${QUIZ.length}</div><div class="q-text">${item.q}</div>`;
    const opts = document.createElement("div"); opts.className = "q-opts";
    const fb = document.createElement("div");
    item.opts.forEach((txt, oi) => {
      const b = document.createElement("button");
      b.className = "q-opt"; b.textContent = txt;
      b.addEventListener("click", () => {
        if (div.classList.contains("answered")) return;
        div.classList.add("answered");
        answered++;
        const ok = oi === item.correct;
        if (ok) correct++;
        [...opts.children].forEach((btn, i) => {
          btn.disabled = true;
          if (i === item.correct) btn.classList.add("correct");
          else if (i === oi) btn.classList.add("wrong");
        });
        fb.className = "fb " + (ok ? "ok" : "bad");
        fb.innerHTML = (ok ? "✔ ¡Correcto! " : "✘ La correcta es la marcada en verde. ") + item.fb +
          `<span class="src">📚 Fuente: ${item.src}</span>`;
        if (answered === QUIZ.length) {
          const pct = Math.round(correct / QUIZ.length * 100);
          score.style.display = "block";
          score.textContent = `🏁 Resultado: ${correct} de ${QUIZ.length} correctas (${pct}%). ` +
            (pct >= 80 ? "¡Excelente! Estás listo para el final. 🎓" :
             pct >= 60 ? "Bien, pero repasá las secciones de las preguntas falladas antes del examen." :
             "Repasá la teoría de arriba con calma y volvé a intentar: ¡el proceso importa más que el resultado!");
          score.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
      opts.appendChild(b);
    });
    div.appendChild(opts); div.appendChild(fb);
    box.appendChild(div);
  });
}

/* ============================================================
   ACTIVIDAD 2: emparejar gráfica ↔ fórmula
   ============================================================ */
const MATCH_FORMULAS = [
  "y = 0,03·x + 25",
  "f(x) = −2(x − 1)(x − 3)",
  "f(x) = 1/(x − 2)",
  "f(x) = 2ˣ",
  "f(x) = log₂(x)",
  "f(t) = 1.000.000 / (1 + 999·e^(−0,02t))",
  "f(x) = x³",
  "f(x) = 2x² + 8x + 3"
];
const MATCH_ITEMS = [
  { fn: "lineal03", correct: 0, fb: "Recta con pendiente 0,03 (3%) y ordenada al origen 25: el campo apto para siembra de la CLASE 4.2." },
  { fn: "cuadDown", correct: 1, fb: "Parábola convexa (a<0) con raíces 1 y 3 y vértice (2 ; 2): forma factorizada del Capítulo 4." },
  { fn: "rac", correct: 2, fb: "Hipérbola con asíntota vertical x = 2: dominio ℝ − {2}." },
  { fn: "exp2", correct: 3, fb: "Crecimiento exponencial: pasa por (0 ; 1) = 2⁰, se duplica en x = 1, 2, 3… (¡la Hidra!), asíntota y = 0." },
  { fn: "log2", correct: 4, fb: "Crece lentamente, definida solo para x > 0, con asíntota vertical x = 0: la inversa de la exponencial." },
  { fn: "logi", correct: 5, fb: "Curva en S que se estabiliza en 1.000.000 (capacidad de carga del estornino pinto, PDF 4.6)." }
];

function renderMatch() {
  const box = document.getElementById("match");
  box.innerHTML = "";
  const score = document.getElementById("match-score");
  score.style.display = "none";
  const optsHtml = MATCH_FORMULAS.map((f, i) => `<option value="${i}">— elegí —</option>`).join("");
  MATCH_ITEMS.forEach((it, i) => {
    const div = document.createElement("div");
    div.className = "match-item";
    div.innerHTML = `<canvas data-fn="${it.fn}" id="mini-${i}"></canvas>
      <select id="sel-${i}"><option value="-1">— elegí la fórmula —</option>${MATCH_FORMULAS.map((f, j) => `<option value="${j}">${String.fromCharCode(65 + j)}) ${f}</option>`).join("")}</select>`;
    box.appendChild(div);
  });
  MATCH_ITEMS.forEach((_, i) => drawMini("mini-" + i));

  document.getElementById("match-check").onclick = () => {
    let ok = 0, done = 0;
    MATCH_ITEMS.forEach((it, i) => {
      const sel = document.getElementById("sel-" + i);
      sel.classList.remove("ok", "bad");
      if (sel.value === "-1") return;
      done++;
      if (parseInt(sel.value, 10) === it.correct) { sel.classList.add("ok"); ok++; }
      else sel.classList.add("bad");
    });
    score.style.display = "block";
    score.textContent = done === 0 ? "Elegí al menos una fórmula antes de verificar." :
      `✔ ${ok} de ${MATCH_ITEMS.length} correctas (${done} respondidas). ` +
      MATCH_ITEMS.filter((it, i) => { const s = document.getElementById("sel-" + i); return s.value !== "-1" && parseInt(s.value, 10) !== it.correct; })
        .map(it => "Pista: " + it.fb).join(" ");
    if (ok === MATCH_ITEMS.length) score.textContent = `🎓 ¡Perfecto! ${ok} de ${MATCH_ITEMS.length}. Sabés leer una gráfica y reconocer su modelo.`;
  };
  document.getElementById("match-reset").onclick = renderMatch;
}

/* ============================================================
   NAVEGACIÓN, PROGRESO Y REVEAL
   ============================================================ */
function initChrome() {
  // barra de progreso
  const bar = document.getElementById("progress");
  const upd = () => {
    const h = document.documentElement;
    const p = h.scrollTop / (h.scrollHeight - h.clientHeight) * 100;
    bar.style.width = p + "%";
  };
  document.addEventListener("scroll", upd, { passive: true }); upd();

  // menú móvil
  const tg = document.getElementById("nav-toggle"), menu = document.getElementById("nav-menu");
  if (tg) tg.addEventListener("click", () => menu.classList.toggle("open"));
  menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => menu.classList.remove("open")));

  // reveal suave
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
  }), { threshold: 0.06 });
  document.querySelectorAll(".card, .sec-head, .tipo").forEach(el => {
    el.classList.add("reveal"); io.observe(el);
  });
  // red de seguridad: si algo queda sin revelar (ej. captura completa), se muestra a los 2,5 s
  setTimeout(() => document.querySelectorAll(".reveal:not(.visible)").forEach(el => el.classList.add("visible")), 2500);
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  initChrome();
  drawRac(); drawPiezas(); drawInj(); drawInv();
  drawLine(); drawQuad(); drawRac2(); drawExp(); drawLog(); drawLogi();
  initSliders();

  const b2 = document.getElementById("btn-x2"), b3 = document.getElementById("btn-x3");
  if (b2 && b3) {
    b2.addEventListener("click", () => { injMode = "x2"; b2.classList.add("on"); b3.classList.remove("on"); drawInj(); });
    b3.addEventListener("click", () => { injMode = "x3"; b3.classList.add("on"); b2.classList.remove("on"); drawInj(); });
  }
  attachTip("g-rac"); attachTip("g-line"); attachTip("g-quad");
  attachTip("g-exp"); attachTip("g-log"); attachTip("g-logi"); attachTip("g-inj");

  renderQuiz();
  renderMatch();
});
