// Trình xem xoắn kép ADN 3D tương tác, dấu vân tay GC và hồ sơ sinh học riêng của bộ gen.
import { GENOME_PROFILES } from "../../data/catalog.js";
import { GENES } from "../../data/phix.js";
import { $, esc, fmt } from "../dom.js";
import { getActiveSequenceInfo } from "../form.js";

const COMP = { A: "T", T: "A", G: "C", C: "G", N: "N" };
const CODON_TABLE = {
  ATG:"Met",TGG:"Trp",TAA:"STOP",TAG:"STOP",TGA:"STOP",
  TTT:"Phe",TTC:"Phe",TTA:"Leu",TTG:"Leu",CTT:"Leu",CTC:"Leu",CTA:"Leu",CTG:"Leu",
  ATT:"Ile",ATC:"Ile",ATA:"Ile",GTT:"Val",GTC:"Val",GTA:"Val",GTG:"Val",
  TCT:"Ser",TCC:"Ser",TCA:"Ser",TCG:"Ser",AGT:"Ser",AGC:"Ser",
  CCT:"Pro",CCC:"Pro",CCA:"Pro",CCG:"Pro",ACT:"Thr",ACC:"Thr",ACA:"Thr",ACG:"Thr",
  GCT:"Ala",GCC:"Ala",GCA:"Ala",GCG:"Ala",TAT:"Tyr",TAC:"Tyr",CAT:"His",CAC:"His",
  CAA:"Gln",CAG:"Gln",AAT:"Asn",AAC:"Asn",AAA:"Lys",AAG:"Lys",GAT:"Asp",GAC:"Asp",
  GAA:"Glu",GAG:"Glu",TGT:"Cys",TGC:"Cys",CGT:"Arg",CGC:"Arg",CGA:"Arg",CGG:"Arg",
  AGA:"Arg",AGG:"Arg",GGT:"Gly",GGC:"Gly",GGA:"Gly",GGG:"Gly"
};
const WINDOW_BP = 32;
const TURN_BP = 10.5;

const st = {
  active: false,
  offset: 0,
  yaw: 0.45,
  pitch: 0.18,
  zoom: 1,
  autoSpin: true,
  walking: false,
  dragging: false,
  lastX: 0,
  lastY: 0,
  hoverIdx: -1,
  hitPoints: [],
  raf: 0,
  lastTime: 0,
  seq: "",
  genomeKey: "",
  gcBins: [],
  lastCodonStart: -1
};

function cssVar(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function baseColor(b, palette) {
  return palette[b] || palette.N;
}

function project(x, y, z, w, h, fov) {
  const cy = Math.cos(st.yaw), sy = Math.sin(st.yaw);
  const cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
  // Rotate around X (helix horizontal axis) by yaw, then tilt around Y by pitch
  const y1 = y * cy - z * sy;
  const z1 = y * sy + z * cy;
  const x2 = x * cp + z1 * sp;
  const z2 = -x * sp + z1 * cp;
  const scale = fov / (fov + z2 + 340);
  return {
    sx: w * 0.5 + x2 * scale * st.zoom,
    sy: h * 0.5 + y1 * scale * st.zoom,
    z: z2,
    scale: scale * st.zoom
  };
}

function findPhiXGene(pos1) {
  if ($("genome").value !== "phix") return "";
  for (const [name, a, b] of GENES) {
    if (a <= b ? (pos1 >= a && pos1 <= b) : (pos1 >= a || pos1 <= b)) return `Gen ${name}`;
  }
  return "";
}

function localGc(seq, center) {
  const s = Math.max(0, center - 15), e = Math.min(seq.length, center + 15);
  let gc = 0, n = 0;
  for (let i = s; i < e; i++) {
    const c = seq[i];
    if (c === "G" || c === "C") gc++;
    if (c !== "N") n++;
  }
  return n ? (100 * gc / n) : 0;
}

function computeGcBins(seq, bins = 96) {
  if (!seq.length) return [];
  const n = Math.min(bins, Math.max(12, Math.floor(seq.length / 20)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * seq.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * seq.length) / n));
    let gc = 0, valid = 0;
    for (let j = a; j < b; j++) {
      const c = seq[j];
      if (c === "G" || c === "C") gc++;
      if (c !== "N") valid++;
    }
    out.push(valid ? (100 * gc) / valid : 0);
  }
  return out;
}

function estimateOrfCount(seq) {
  let count = 0;
  for (let frame = 0; frame < 3; frame++) {
    let inOrf = false, start = 0;
    for (let i = frame; i + 2 < seq.length; i += 3) {
      const cod = seq.slice(i, i + 3);
      if (!inOrf && cod === "ATG") { inOrf = true; start = i; }
      else if (inOrf && (cod === "TAA" || cod === "TAG" || cod === "TGA")) {
        if (i - start >= 150) count++;
        inOrf = false;
      }
    }
  }
  return count;
}

function renderGenomeProfile() {
  const box = $("genomeProfile");
  const key = $("genome").value;
  const info = getActiveSequenceInfo();
  const seq = st.seq;
  const prof = GENOME_PROFILES[key];

  let gCount = 0, cCount = 0;
  for (let i = 0; i < seq.length; i++) {
    if (seq[i] === "G") gCount++;
    else if (seq[i] === "C") cCount++;
  }
  const gcPct = seq.length ? (100 * (gCount + cCount)) / seq.length : 0;
  const gcSkew = (gCount + cCount) ? (gCount - cCount) / (gCount + cCount) : 0;
  const orfs = estimateOrfCount(seq);

  if (prof) {
    box.innerHTML =
      `<div>` +
        `<div class="gp-kicker">Hồ sơ sinh học</div>` +
        `<div class="gp-species">${esc(prof.species)}</div>` +
        `<div class="gp-group">${esc(prof.group)}</div>` +
      `</div>` +
      `<div class="gp-grid">` +
        `<div class="gp-row"><span>Dạng phân tử</span><strong>${esc(prof.type)}</strong></div>` +
        `<div class="gp-row"><span>Vật chủ / Nguồn</span><strong>${esc(prof.host)}</strong></div>` +
        `<div class="gp-row"><span>GC-skew (G−C)/(G+C)</span><strong class="mono num">${gcSkew >= 0 ? "+" : ""}${fmt(gcSkew, 3)}</strong></div>` +
        `<div class="gp-row"><span>ORF ≥ 150 nt (ước lượng)</span><strong class="mono num">${fmt(orfs)}</strong></div>` +
      `</div>` +
      `<div class="gp-traits">${prof.traits.map(t => `<span class="gp-trait">${esc(t)}</span>`).join("")}</div>` +
      `<div class="gp-note"><strong>Đặc điểm nổi bật:</strong> ${esc(prof.status)}. ${esc(prof.note)}</div>`;
  } else {
    box.innerHTML =
      `<div>` +
        `<div class="gp-kicker">Phân tích trình tự người dùng</div>` +
        `<div class="gp-species">${esc(info.name)}</div>` +
        `<div class="gp-group">${esc(info.source)}</div>` +
      `</div>` +
      `<div class="gp-grid">` +
        `<div class="gp-row"><span>Cấu trúc</span><strong>${info.circular ? "ADN vòng" : "ADN thẳng"}</strong></div>` +
        `<div class="gp-row"><span>Hàm lượng GC</span><strong class="mono num">${fmt(gcPct, 1)}%</strong></div>` +
        `<div class="gp-row"><span>GC-skew (G−C)/(G+C)</span><strong class="mono num">${gcSkew >= 0 ? "+" : ""}${fmt(gcSkew, 3)}</strong></div>` +
        `<div class="gp-row"><span>ORF ≥ 150 nt (ước lượng)</span><strong class="mono num">${fmt(orfs)}</strong></div>` +
      `</div>` +
      `<div class="gp-note">Hệ thống tự quét hàm lượng GC, độ lệch mạch (GC-skew) và các khung đọc mở tiềm năng trực tiếp trên trình tự bạn vừa nạp.</div>`;
  }
}

function renderGcMap() {
  const svg = $("gcMapSvg");
  const bins = st.gcBins;
  if (!svg || !bins.length) return;
  const W = 600, H = 48;
  const step = W / Math.max(1, bins.length - 1);
  const pts = bins.map((v, i) => `${(i * step).toFixed(1)},${(H - 4 - (v / 100) * (H - 8)).toFixed(1)}`);
  const area = `M0,${H} L${pts.join(" L")} L${W},${H} Z`;
  const line = `M${pts.join(" L")}`;

  const maxStart = Math.max(1, st.seq.length);
  const x0 = (Math.floor(st.offset) / maxStart) * W;
  const xw = Math.max(4, (WINDOW_BP / maxStart) * W);

  let marks = "";
  if ($("genome").value === "repeat") {
    for (const p of [300, 900, 1500]) {
      const rx = (p / maxStart) * W, rw = Math.max(4, (60 / maxStart) * W);
      marks += `<rect x="${rx.toFixed(1)}" y="0" width="${rw.toFixed(1)}" height="${H}" fill="var(--bad)" opacity=".22"/>`;
    }
  }
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.innerHTML =
    `<line x1="0" y1="${H * 0.5}" x2="${W}" y2="${H * 0.5}" stroke="var(--line)" stroke-dasharray="3 3"/>` +
    marks +
    `<path d="${area}" fill="var(--dbg)" opacity=".14"/>` +
    `<path d="${line}" fill="none" stroke="var(--dbg)" stroke-width="1.8"/>` +
    `<rect x="${x0.toFixed(1)}" y="0" width="${xw.toFixed(1)}" height="${H}" fill="var(--ov)" opacity=".35"/>` +
    `<line x1="${x0.toFixed(1)}" y1="0" x2="${x0.toFixed(1)}" y2="${H}" stroke="var(--ov)" stroke-width="2"/>`;
}

function renderCodonStrip(idx) {
  if (idx === st.lastCodonStart) return;
  st.lastCodonStart = idx;
  const slice = st.seq.slice(idx, idx + WINDOW_BP);
  let gc = 0;
  for (let i = 0; i < slice.length; i++) if (slice[i] === "G" || slice[i] === "C") gc++;
  $("helixWindowGc").textContent = slice.length ? `GC vùng xem: ${fmt((100 * gc) / slice.length, 0)}%` : "GC vùng xem: –";

  const chips = [];
  for (let i = 0; i + 2 < slice.length; i += 3) {
    const cod = slice.slice(i, i + 3);
    const aa = CODON_TABLE[cod] || "?";
    const cls = cod === "ATG" ? " is-start" : aa === "STOP" ? " is-stop" : "";
    chips.push(`<span class="codon-chip${cls}" title="Vị trí ${fmt(idx + i + 1)}–${fmt(idx + i + 3)}">${cod}<span class="codon-aa">→${aa}</span></span>`);
  }
  $("helixCodonStrip").innerHTML = `<span class="small" style="font-weight:600;margin-right:4px">Codon (+1):</span>` + (chips.join("") || `<span class="small">–</span>`);
}

function syncScrubber() {
  const slider = $("helixPos");
  const maxStart = Math.max(0, st.seq.length - WINDOW_BP);
  slider.max = String(maxStart);
  const idx = Math.max(0, Math.min(maxStart, Math.floor(st.offset)));
  slider.value = String(idx);
  const pct = maxStart ? (100 * idx / maxStart) : 0;
  slider.style.setProperty("--pct", pct.toFixed(1) + "%");
  const end = Math.min(st.seq.length, idx + WINDOW_BP);
  $("helixPosLabel").textContent = st.seq.length
    ? `${fmt(idx + 1)}–${fmt(end)} / ${fmt(st.seq.length)} nt`
    : "0 nt";
  renderGcMap();
  renderCodonStrip(idx);
}

function drawFrame() {
  const cv = $("helixCanvas");
  const box = $("helixStage");
  if (!cv || !box || !st.active) return;
  const rect = box.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = rect.width, h = rect.height;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const seq = st.seq;
  if (!seq.length) return;

  const palette = {
    A: cssVar("--A", "#16a34a"),
    C: cssVar("--C", "#d97706"),
    G: cssVar("--G", "#2563eb"),
    T: cssVar("--T", "#dc2626"),
    N: cssVar("--mute", "#6b7280"),
    bb1: cssVar("--dbg", "#0f766e"),
    bb2: cssVar("--ov", "#4f46e5"),
    ink: cssVar("--ink", "#111827"),
    surface: cssVar("--surface", "#ffffff"),
    mute: cssVar("--mute", "#6b7280")
  };

  const maxStart = Math.max(0, seq.length - WINDOW_BP);
  const baseIdx = Math.max(0, Math.min(maxStart, Math.floor(st.offset)));
  const frac = st.offset - Math.floor(st.offset);
  const count = Math.min(WINDOW_BP, seq.length - baseIdx);

  const spanX = Math.min(w * 0.84, 820);
  const stepX = spanX / Math.max(1, count - 1);
  const radius = Math.min(h * 0.27, 94);
  const fov = 560;

  const strand1 = [];
  const strand2 = [];
  const items = [];
  st.hitPoints = [];

  for (let i = 0; i < count; i++) {
    const gPos = baseIdx + i;
    const b1 = seq[gPos] || "N";
    const b2 = COMP[b1] || "N";
    const x = -spanX * 0.5 + (i - frac) * stepX;
    const theta = (gPos / TURN_BP) * Math.PI * 2;
    const y1 = Math.sin(theta) * radius;
    const z1 = Math.cos(theta) * radius;
    const y2 = -y1;
    const z2 = -z1;

    const p1 = project(x, y1, z1, w, h, fov);
    const p2 = project(x, y2, z2, w, h, fov);
    const pm = project(x, 0, 0, w, h, fov);
    strand1.push(p1);
    strand2.push(p2);

    const isHover = gPos === st.hoverIdx;
    st.hitPoints.push({ gPos, b1, b2, sx: pm.sx, sy: pm.sy, r: Math.max(12, 16 * pm.scale) });

    // Base pair halves + hydrogen bonds
    items.push({
      z: (p1.z + pm.z) * 0.5,
      draw() {
        const alpha = Math.max(0.32, Math.min(1, 0.72 - p1.z / 320));
        ctx.save();
        ctx.globalAlpha = isHover ? 1 : alpha;
        ctx.strokeStyle = baseColor(b1, palette);
        ctx.lineWidth = Math.max(2.2, (isHover ? 5.2 : 3.6) * pm.scale);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p1.sx + (pm.sx - p1.sx) * 0.84, p1.sy + (pm.sy - p1.sy) * 0.84);
        ctx.stroke();
        ctx.restore();
      }
    });

    items.push({
      z: (p2.z + pm.z) * 0.5,
      draw() {
        const alpha = Math.max(0.32, Math.min(1, 0.72 - p2.z / 320));
        ctx.save();
        ctx.globalAlpha = isHover ? 1 : alpha;
        ctx.strokeStyle = baseColor(b2, palette);
        ctx.lineWidth = Math.max(2.2, (isHover ? 5.2 : 3.6) * pm.scale);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p2.sx, p2.sy);
        ctx.lineTo(p2.sx + (pm.sx - p2.sx) * 0.84, p2.sy + (pm.sy - p2.sy) * 0.84);
        ctx.stroke();
        ctx.restore();
      }
    });

    // Hydrogen bond dots in the middle (2 for A-T, 3 for G-C)
    const bonds = (b1 === "G" || b1 === "C") ? 3 : 2;
    items.push({
      z: pm.z,
      draw() {
        const alpha = Math.max(0.25, Math.min(0.9, 0.65 - pm.z / 340));
        ctx.save();
        ctx.globalAlpha = isHover ? 1 : alpha;
        ctx.fillStyle = isHover ? palette.ink : palette.mute;
        const dx = p2.sx - p1.sx, dy = p2.sy - p1.sy;
        for (let k = 0; k < bonds; k++) {
          const t = bonds === 2 ? (k === 0 ? 0.45 : 0.55) : (0.42 + k * 0.08);
          ctx.beginPath();
          ctx.arc(p1.sx + dx * t, p1.sy + dy * t, Math.max(1.2, 1.8 * pm.scale), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });

    // Backbone nucleotide beads
    const drawNode = (pt, base, bbCol) => {
      const r = Math.max(4.5, (isHover ? 11.5 : 8.8) * pt.scale);
      const alpha = Math.max(0.38, Math.min(1, 0.8 - pt.z / 320));
      ctx.save();
      ctx.globalAlpha = isHover ? 1 : alpha;
      ctx.fillStyle = baseColor(base, palette);
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = isHover ? 2 : 1.2;
      ctx.strokeStyle = isHover ? palette.ink : bbCol;
      ctx.stroke();
      if (r >= 7.2) {
        ctx.fillStyle = "#ffffff";
        ctx.font = `700 ${Math.round(r * 1.1)}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(base, pt.sx, pt.sy + 0.5);
      }
      ctx.restore();
    };
    items.push({ z: p1.z - 2, draw: () => drawNode(p1, b1, palette.bb1) });
    items.push({ z: p2.z - 2, draw: () => drawNode(p2, b2, palette.bb2) });
  }

  // Backbone curve segments (depth-sorted with nodes)
  for (let i = 0; i < count - 1; i++) {
    const a1 = strand1[i], b1 = strand1[i + 1];
    const a2 = strand2[i], b2 = strand2[i + 1];
    items.push({
      z: (a1.z + b1.z) * 0.5 + 1,
      draw() {
        const alpha = Math.max(0.25, Math.min(0.9, 0.72 - (a1.z + b1.z) / 600));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = palette.bb1;
        ctx.lineWidth = Math.max(2, 3.2 * a1.scale);
        ctx.beginPath();
        ctx.moveTo(a1.sx, a1.sy);
        ctx.lineTo(b1.sx, b1.sy);
        ctx.stroke();
        ctx.restore();
      }
    });
    items.push({
      z: (a2.z + b2.z) * 0.5 + 1,
      draw() {
        const alpha = Math.max(0.25, Math.min(0.9, 0.72 - (a2.z + b2.z) / 600));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = palette.bb2;
        ctx.lineWidth = Math.max(2, 3.2 * a2.scale);
        ctx.beginPath();
        ctx.moveTo(a2.sx, a2.sy);
        ctx.lineTo(b2.sx, b2.sy);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  // Painter's algorithm: far -> near
  items.sort((u, v) => v.z - u.z);
  for (const item of items) item.draw();
}

function tick(now) {
  if (!st.active) { st.raf = 0; return; }
  const dt = st.lastTime ? Math.min(0.05, (now - st.lastTime) / 1000) : 0.016;
  st.lastTime = now;
  if (st.autoSpin && !st.dragging) st.yaw += dt * 0.55;
  if (st.walking && st.seq.length > WINDOW_BP) {
    const maxStart = st.seq.length - WINDOW_BP;
    st.offset += dt * 7;
    if (st.offset >= maxStart) st.offset = 0;
    syncScrubber();
  }
  drawFrame();
  st.raf = requestAnimationFrame(tick);
}

function ensureLoop() {
  if (st.active && !st.raf) {
    st.lastTime = 0;
    st.raf = requestAnimationFrame(tick);
  }
}

export function setHelixActive(active) {
  st.active = active;
  if (active) {
    refreshHelixSequence();
    ensureLoop();
  } else if (st.raf) {
    cancelAnimationFrame(st.raf);
    st.raf = 0;
  }
}

export function refreshHelixSequence() {
  const info = getActiveSequenceInfo();
  const key = info.header + "|" + (info.seq ? info.seq.length : 0);
  st.seq = info.seq || "";
  if (key !== st.genomeKey) {
    st.genomeKey = key;
    st.offset = 0;
    st.hoverIdx = -1;
    st.lastCodonStart = -1;
    st.gcBins = computeGcBins(st.seq);
    renderGenomeProfile();
  }
  syncScrubber();
  if (st.active) drawFrame();
}

export function jumpHelixTo(pos) {
  const maxStart = Math.max(0, st.seq.length - WINDOW_BP);
  st.offset = Math.max(0, Math.min(maxStart, pos));
  syncScrubber();
  if (st.active) drawFrame();
}

export function initHelix3D() {
  const cv = $("helixCanvas");
  const tip = $("helixTip");

  $("helixPos").addEventListener("input", e => {
    st.offset = +e.target.value;
    syncScrubber();
    drawFrame();
  });

  $("gcMapBox").addEventListener("click", e => {
    if (!st.seq.length) return;
    const rect = $("gcMapBox").getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    jumpHelixTo(Math.floor(ratio * Math.max(0, st.seq.length - WINDOW_BP)));
  });

  $("helixSpinBtn").addEventListener("click", () => {
    st.autoSpin = !st.autoSpin;
    $("helixSpinBtn").setAttribute("aria-pressed", String(st.autoSpin));
  });

  $("helixWalkBtn").addEventListener("click", () => {
    st.walking = !st.walking;
    $("helixWalkBtn").setAttribute("aria-pressed", String(st.walking));
    $("helixWalkBtn").textContent = st.walking ? "Tạm dừng" : "Chạy dọc gen";
  });

  $("helixResetBtn").addEventListener("click", () => {
    st.yaw = 0.45;
    st.pitch = 0.18;
    st.zoom = 1;
    drawFrame();
  });

  cv.addEventListener("pointerdown", e => {
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    cv.setPointerCapture(e.pointerId);
    tip.style.display = "none";
  });

  cv.addEventListener("pointermove", e => {
    const rect = cv.getBoundingClientRect();
    if (st.dragging) {
      const dx = e.clientX - st.lastX, dy = e.clientY - st.lastY;
      st.lastX = e.clientX; st.lastY = e.clientY;
      st.pitch = Math.max(-1.05, Math.min(1.05, st.pitch + dx * 0.008));
      st.yaw += dy * 0.012;
      drawFrame();
      return;
    }
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let best = null, bestD = 18;
    for (const hp of st.hitPoints) {
      const d = Math.hypot(mx - hp.sx, my - hp.sy);
      if (d < bestD) { bestD = d; best = hp; }
    }
    if (best) {
      st.hoverIdx = best.gPos;
      const bonds = (best.b1 === "G" || best.b1 === "C") ? 3 : 2;
      const gene = findPhiXGene(best.gPos + 1);
      const gc = localGc(st.seq, best.gPos);
      tip.innerHTML =
        `<strong>Vị trí #${fmt(best.gPos + 1)}</strong>${gene ? ` · ${gene}` : ""}<br>` +
        `Cặp base: <span class="mono">${best.b1} — ${best.b2}</span> (${bonds} liên kết H)<br>` +
        `GC cục bộ (±15 nt): ${fmt(gc, 0)}%`;
      tip.style.display = "block";
      tip.style.left = Math.min(rect.width - 210, Math.max(8, mx + 14)) + "px";
      tip.style.top = Math.max(8, my - 56) + "px";
    } else if (st.hoverIdx !== -1) {
      st.hoverIdx = -1;
      tip.style.display = "none";
    }
  });

  const endDrag = () => { st.dragging = false; };
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);
  cv.addEventListener("pointerleave", () => {
    st.dragging = false;
    st.hoverIdx = -1;
    tip.style.display = "none";
  });

  cv.addEventListener("wheel", e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    st.zoom = Math.max(0.65, Math.min(1.85, st.zoom * factor));
    drawFrame();
  }, { passive: false });
}
