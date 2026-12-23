// Đồ thị lắp ráp trên canvas và hoạt ảnh đi theo contig dài nhất.
import { $, css, esc, fmt } from "../dom.js";
import { state } from "../state.js";

let gview = null, gkey = "dbg", layout = null, walkT = null, walkFrame = 0, noteKey = "", selectedNode = -1, stepIndex = -1;
function setWalkLabel(running) {
  const b = $("walkBtn");
  b.textContent = running ? "Đang đi theo contig… (bấm chạy lại)" : walkT != null ? "Đi lại theo contig dài nhất" : "Đi theo contig dài nhất";
  b.setAttribute("aria-pressed", String(running));
}

function nodeDegrees(v, idx) {
  let inD = 0, outD = 0, nexts = [];
  for (const [a, b, w] of v.edges) {
    if (b === idx) inD++;
    if (a === idx) { outD++; nexts.push([b, w]); }
  }
  return { inD, outD, nexts };
}

function renderGraphInspector(focusIdx = -1, routeStep = -1) {
  const box = $("graphInspector");
  if (!box || !gview) return;
  const kVal = state.last && state.last.params ? state.last.params.k : 31;
  const isOv = gkey === "ov";
  const nb = gview.branch.reduce((a, b) => a + b, 0);

  if (focusIdx >= 0 && focusIdx < gview.labels.length) {
    const lab = gview.labels[focusIdx];
    const { inD, outD, nexts } = nodeDegrees(gview, focusIdx);
    const kind = gview.branch[focusIdx]
      ? "Đỉnh rẽ nhánh (contig buộc dừng tại đây)"
      : (inD === 0 || outD === 0)
        ? "Đầu mút / Nhánh cụt"
        : "Đỉnh tuyến tính (1 vào → 1 ra)";
    let transHtml = "";
    if (!isOv && nexts.length) {
      const [nxt, w] = nexts[0];
      const nxtLab = gview.labels[nxt] || "";
      const newBase = nxtLab ? nxtLab[nxtLab.length - 1] : "";
      const tail = lab.length > 18 ? "…" + lab.slice(-18) : lab;
      transHtml =
        `<div class="gi-step-box">` +
          `<strong>Cách ghép 1 bước cạnh (độ phủ ${w}×):</strong><br>` +
          `Giữ đuôi <span class="mono">${esc(tail)}</span> + nối thêm base <strong class="mono b${newBase}">${esc(newBase)}</strong> → sang đỉnh tiếp theo.` +
        `</div>`;
    } else if (routeStep >= 0 && gview.routeNodes.length) {
      transHtml = `<div class="gi-step-box">Đang đứng tại bước <strong>${routeStep + 1} / ${gview.routeNodes.length}</strong> trên đường đi của contig dài nhất.</div>`;
    }
    box.innerHTML =
      `<div><div class="gi-kicker">${isOv ? "Đỉnh đồ thị chồng lấp" : `Đỉnh (${kVal - 1})-mer`}</div><div class="gi-title">${esc(kind)}</div></div>` +
      `<div class="gi-card">` +
        `<div class="gi-row"><span>Bậc vào / Bậc ra</span><strong class="mono num">${inD} vào · ${outD} ra</strong></div>` +
        `<div class="gi-row"><span>Vai trò</span><strong>${gview.branch[focusIdx] ? "Điểm chia nhánh" : "Đoạn nối liên tục"}</strong></div>` +
      `</div>` +
      `<div><div class="small" style="margin-bottom:4px;font-weight:600">Trình tự của đỉnh:</div><div class="gi-seq mono">${esc(lab)}</div></div>` +
      transHtml +
      `<div class="small">Mẹo: Bấm <strong>Đi từng bước (+1 cạnh)</strong> để quan sát từng base được nối thêm vào contig.</div>`;
    return;
  }

  box.innerHTML =
    `<div><div class="gi-kicker">Cách đọc đồ thị này</div><div class="gi-title">${isOv ? "Đồ thị chồng lấp (Overlap)" : `Đồ thị De Bruijn (k = ${kVal})`}</div></div>` +
    `<div class="gi-card">` +
      `<div class="gi-row"><span>Số đỉnh hiển thị</span><strong class="mono num">${fmt(gview.labels.length)} / ${fmt(gview.total)}</strong></div>` +
      `<div class="gi-row"><span>Đỉnh rẽ nhánh (đỏ)</span><strong class="mono num" style="color:${nb ? "var(--bad)" : "var(--dbg-strong)"}">${fmt(nb)}</strong></div>` +
      `<div class="gi-row"><span>Contig dài nhất</span><strong class="mono num">${fmt(gview.contigLength || 0)} nt</strong></div>` +
    `</div>` +
    `<ul class="gi-guide">` +
      (isOv
        ? `<li><strong>Mỗi chấm</strong> là 1 đoạn đọc hoàn chỉnh.</li><li><strong>Mỗi mũi tên</strong> nối 2 đoạn đọc có phần chồng lấp đủ dài.</li><li>Khi độ phủ cao, số cặp phải so tăng theo <strong>O(N²)</strong> nên đồ thị rất dày.</li>`
        : `<li><strong>Mỗi chấm</strong> là 1 tiền tố/hậu tố dài <strong>${kVal - 1} nt</strong>.</li><li><strong>Mỗi mũi tên</strong> là 1 k-mer dài <strong>${kVal} nt</strong> — đi qua 1 mũi tên sẽ <strong>nối thêm đúng 1 base</strong> vào contig.</li><li><strong>Đỉnh đỏ (rẽ nhánh)</strong> xuất hiện do đoạn lặp hoặc lỗi đọc; contig buộc phải dừng khi gặp đỉnh đỏ.</li>`) +
    `</ul>` +
    `<div class="small">Di chuột hoặc <strong>bấm vào bất kỳ đỉnh nào</strong> trên đồ thị để soi trình tự và bước ghép cạnh.</div>`;
}

export function setupGraph() {
  if (walkFrame) cancelAnimationFrame(walkFrame);
  walkFrame = 0;
  const views = [["dbg", state.last.dbg.rawView ? "De Bruijn sau làm sạch" : "De Bruijn", state.last.dbg.view], ["dbgRaw", "De Bruijn trước làm sạch", state.last.dbg.rawView], ["ov", "Chồng lấp", state.last.ov && state.last.ov.view]];
  if (!views.find(v => v[0] === gkey && v[2])) gkey = "dbg";
  $("gtabs").innerHTML = views.filter(v => v[0] !== "dbgRaw" || v[2]).map(v => `<button type="button" data-k="${v[0]}" aria-pressed="${v[0] === gkey}" ${v[2] ? "" : "disabled"}>${v[1]}</button>`).join("");
  gview = views.find(v => v[0] === gkey)[2];
  const hasRoute = !!(gview && gview.routeNodes.length);
  $("walkBtn").disabled = !hasRoute;
  if ($("walkStepBtn")) $("walkStepBtn").disabled = !hasRoute;
  layout = gview ? forceLayout(gview) : null; walkT = null; selectedNode = -1; stepIndex = -1; noteKey = ""; setWalkLabel(false);
  renderGraphInspector(-1);
  drawGraph();
}

export function forceLayout(v) {
  const n = v.labels.length, rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7);
  if (n < 2) return Array.from({ length: n }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  const P = v.labels.map((_, i) => ({ x: Math.cos(i * .5) * (1 + i * .02) + rnd() * .1, y: Math.sin(i * .5) * (1 + i * .02) + rnd() * .1, vx: 0, vy: 0 }));
  // The longest contig is a stretch of the genome, so its visible nodes sit on
  // an arc of a circle in contig order; only the side branches are free.
  const R = v.routeNodes || [], pinned = new Uint8Array(n);
  let arc = null;
  if (R.length >= 2) {
    const closed = R[0] === R[R.length - 1], m = closed ? R.length - 1 : R.length;
    const total = Math.max(v.pathTotal || m, m), full = closed || m >= total;
    const sweep = closed ? 2 * Math.PI : full ? .7 * Math.PI : Math.min(1.6 * Math.PI, Math.max(.75 * Math.PI, 2 * Math.PI * m / total));
    const step = sweep / (closed ? m : Math.max(1, m - 1)), rad = .12 / (2 * Math.sin(Math.min(step, 3) / 2) || 1);
    const a0 = -Math.PI / 2 - (closed ? 0 : sweep / 2);
    for (let t = 0; t < m; t++) {
      const i = R[t], a = a0 + step * t;
      if (pinned[i]) continue;
      pinned[i] = 1; P[i].x = rad * Math.cos(a); P[i].y = rad * Math.sin(a);
    }
    arc = { cx: 0, cy: 0, r: rad, a0, a1: a0 + step * (m - 1), rest: full ? 0 : total - m, circular: !!v.circular };
    // Seed every free node next to an already placed neighbour, outside the arc.
    const adj = Array.from({ length: n }, () => []);
    for (const [i, j] of v.edges) { adj[i].push(j); adj[j].push(i); }
    const placed = Uint8Array.from(pinned), queue = R.filter((x, k) => R.indexOf(x) === k);
    for (let q = 0; q < queue.length; q++) for (const j of adj[queue[q]]) if (!placed[j]) {
      const b = P[queue[q]], d = Math.hypot(b.x, b.y) || 1;
      P[j].x = b.x + b.x / d * .14 + (rnd() - .5) * .06; P[j].y = b.y + b.y / d * .14 + (rnd() - .5) * .06;
      placed[j] = 1; queue.push(j);
    }
  }
  const degree = new Float64Array(n);
  for (const [i, j] of v.edges) { degree[i]++; degree[j]++; }
  for (let it = 0; it < 320; it++) {
    const maxStep = .15 * (1 - it / 320) + .005;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = P[i], b = P[j]; let dx = a.x - b.x, dy = a.y - b.y; const d2 = dx * dx + dy * dy + .01, f = .02 / d2;
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    for (const [i, j] of v.edges) {
      // Dense overlap graphs can have dozens of springs pulling each node.
      // Normalize their combined pull so high degree cannot amplify velocity.
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) + 1e-6;
      const f = (d - .12) * .25 / Math.max(1, Math.sqrt(degree[i] * degree[j]));
      a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f;
    }
    for (let k = 0; k < n; k++) {
      const p = P[k];
      if (pinned[k]) { p.vx = p.vy = 0; continue; }
      p.vx = (p.vx - (arc ? 0 : p.x * .01)) * .5; p.vy = (p.vy - (arc ? 0 : p.y * .01)) * .5;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > maxStep) { p.vx *= maxStep / speed; p.vy *= maxStep / speed; }
      p.x += p.vx; p.y += p.vy;
    }
  }
  P.arc = arc;
  return P;
}

export const redrawGraph = () => drawGraph(walkT);

export function stopWalk() {
  if (!walkFrame) return;
  cancelAnimationFrame(walkFrame);
  walkFrame = 0;
  setWalkLabel(false);
}

function drawGraph(progress) {
  const cv = $("gcv"), W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
  if (!W) return;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  if (!gview || !layout || !layout.length) { g.fillStyle = css("--mute"); g.font = "15px 'Be Vietnam Pro'"; g.fillText("Chưa có đồ thị để vẽ.", 16, 30); return; }
  const arc = layout.arc, xs = layout.map(p => p.x), ys = layout.map(p => p.y);
  const restArc = arc && arc.rest > 0 && arc.circular ? [arc.a1, arc.a0 + 2 * Math.PI] : null;
  if (restArc) for (let t = 0; t <= 48; t++) { const a = restArc[0] + (restArc[1] - restArc[0]) * t / 48; xs.push(arc.r * Math.cos(a)); ys.push(arc.r * Math.sin(a)); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sc = Math.min((W - 40) / (x1 - x0 || 1), (H - 40) / (y1 - y0 || 1));
  const X = p => 20 + (p.x - x0) * sc + (W - 40 - (x1 - x0) * sc) / 2, Y = p => 20 + (p.y - y0) * sc + (H - 40 - (y1 - y0) * sc) / 2;
  gview.px = layout.map(p => [X(p), Y(p)]);
  const C = { mute: css("--mute"), bad: css("--bad"), bg: css("--panel"), ink: css("--ink") };
  const col = gkey === "ov" ? css("--ov") : css("--dbg");
  let maxW = 1; for (const e of gview.edges) if (e[2] > maxW) maxW = e[2];
  g.lineCap = "round";
  if (arc && arc.rest > 0) {
    const cx = X({ x: arc.cx, y: arc.cy }), cy = Y({ x: arc.cx, y: arc.cy }), r = arc.r * sc;
    g.save(); g.setLineDash([4, 6]); g.strokeStyle = C.mute; g.globalAlpha = .6; g.lineWidth = 1.5;
    g.beginPath();
    if (restArc) g.arc(cx, cy, r, restArc[0], restArc[1]);
    else { const d = .25; g.arc(cx, cy, r, arc.a0 - d, arc.a0); g.moveTo(cx + r * Math.cos(arc.a1), cy + r * Math.sin(arc.a1)); g.arc(cx, cy, r, arc.a1, arc.a1 + d); }
    g.stroke(); g.restore();
    if (restArc) {
      const mid = (restArc[0] + restArc[1]) / 2, lr = Math.max(0, r - 18);
      g.fillStyle = C.mute; g.font = "12px 'Be Vietnam Pro', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(`… ${fmt(arc.rest)} đỉnh còn lại của contig (không vẽ)`, cx + lr * Math.cos(mid), cy + lr * Math.sin(mid));
      g.textAlign = "start"; g.textBaseline = "alphabetic";
    }
  }
  for (const [i, j, w, chosen] of gview.edges) {
    const [xA, yA] = gview.px[i], [xB, yB] = gview.px[j];
    g.strokeStyle = chosen ? col : C.mute; g.globalAlpha = chosen ? .55 : (gkey === "ov" ? .12 : .35);
    g.lineWidth = gkey === "ov" ? (chosen ? 2 : 1) : .8 + 2.2 * w / maxW;
    g.beginPath(); g.moveTo(xA, yA); g.lineTo(xB, yB); g.stroke();
    if (chosen || gkey !== "ov") {
      const dx = xB - xA, dy = yB - yA, dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const ux = dx / dist, uy = dy / dist, tx = xB - ux * 6.5, ty = yB - uy * 6.5, sz = 4.2;
        g.beginPath();
        g.moveTo(tx - ux * sz - uy * sz * .55, ty - uy * sz + ux * sz * .55);
        g.lineTo(tx, ty);
        g.lineTo(tx - ux * sz + uy * sz * .55, ty - uy * sz - ux * sz * .55);
        g.stroke();
      }
    }
  }
  g.globalAlpha = 1;
  gview.px.forEach(([x, y], i) => {
    const isSel = i === selectedNode;
    g.beginPath(); g.arc(x, y, isSel ? 7.5 : (gview.branch[i] ? 5.5 : 3.5), 0, 7);
    g.fillStyle = gview.branch[i] ? C.bad : col; g.fill();
    g.lineWidth = isSel ? 2.5 : 1.5; g.strokeStyle = isSel ? C.ink : C.bg; g.stroke();
  });
  if (gview.routeNodes.length && gview.px.length) {
    const sPt = gview.px[gview.routeNodes[0]];
    if (sPt) {
      g.fillStyle = C.ink; g.font = "600 10.5px 'Be Vietnam Pro', system-ui, sans-serif";
      g.fillText("Bắt đầu", sPt[0] + 9, sPt[1] - 6);
    }
  }
  if (progress != null && gview.routeNodes.length) {
    const upto = Math.min(gview.route.length, Math.floor(progress * gview.route.length)), ink = C.ink;
    g.strokeStyle = ink; g.lineWidth = 4;
    g.beginPath();
    for (let t = 0; t < upto; t++) { const [a, b] = gview.route[t]; g.moveTo(...gview.px[a]); g.lineTo(...gview.px[b]); }
    g.stroke();
    {
      const p = gview.px[gview.routeNodes[upto]];
      g.beginPath(); g.arc(p[0], p[1], 8, 0, 7); g.fillStyle = C.bg; g.fill();
      g.lineWidth = 3; g.strokeStyle = ink; g.stroke();
    }
    renderGraphInspector(gview.routeNodes[upto], upto);
    const spellEl = $("walkSpell");
    if (spellEl) {
      spellEl.hidden = false;
      if (gkey !== "ov") {
        let seq = gview.labels[gview.routeNodes[0]] || "";
        for (let t = 1; t <= upto; t++) {
          const lb = gview.labels[gview.routeNodes[t]] || "";
          if (lb.length) seq += lb[lb.length - 1];
        }
        const tailStr = seq.length > 72 ? "…" + seq.slice(-72) : seq;
        const colored = tailStr.split("").map(ch => "ACGT".includes(ch) ? `<b class="b${ch}">${ch}</b>` : ch).join("");
        spellEl.innerHTML = `<span class="walk-spell-label">Đang ghép contig (${upto + 1}/${gview.routeNodes.length} đỉnh · ${seq.length} nt):</span>${colored}`;
      } else {
        spellEl.innerHTML = `<span class="walk-spell-label">Đang nối đọc chồng lấp (${upto + 1}/${gview.routeNodes.length} đoạn đọc)</span>`;
      }
    }
  } else {
    $("walkSpell").hidden = true;
  }
  const walking = progress != null;
  if (noteKey === gkey + "|" + walking) return;
  noteKey = gkey + "|" + walking;
  const nb = gview.branch.reduce((a, b) => a + b, 0);
  const contigNote = gview.contigLength ? ` Contig dài nhất: ${fmt(gview.contigLength)} nt${gview.contigLength < state.last.minLen ? ` (ngắn hơn ngưỡng thống kê ${state.last.minLen} nt)` : ""}.` : "";
  $("gnote").textContent = `${fmt(gview.labels.length)} trên ${fmt(gview.total)} đỉnh, ${fmt(nb)} đỉnh rẽ nhánh trong phần này.` + contigNote +
    (progress != null ? (gview.route.length ? ` Đang tô sáng ${fmt(gview.route.length)} cạnh liên tiếp của contig.` : " Contig gồm một đỉnh; đỉnh này đang được tô sáng.") :
      (gkey === "ov" ? " Cạnh đậm là chồng lấp được chọn tham lam." : " Cạnh càng dày, k-mer càng được đọc nhiều lần."));
}

export function initGraph() {
  new ResizeObserver(redrawGraph).observe($("gcv"));
  $("gtabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.disabled) return; gkey = b.dataset.k; setupGraph(); });
  $("walkBtn").addEventListener("click", () => {
    if (!gview || !gview.routeNodes.length || !layout) return;
    if (walkFrame) cancelAnimationFrame(walkFrame);
    walkFrame = 0;
    const fig = $("gfig");
    if (fig && fig.getBoundingClientRect && fig.scrollIntoView) { const r = fig.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) fig.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    const activeView = gview;
    const dur = Math.min(6000, 1500 + gview.route.length * 25);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let t0 = null;
    walkT = 0; noteKey = ""; drawGraph(0); setWalkLabel(true);
    const step = now => {
      if (gview !== activeView) return;
      if (t0 === null) t0 = now;
      walkT = reduce ? 1 : Math.min(1, (now - t0) / dur); drawGraph(walkT);
      walkFrame = walkT < 1 ? requestAnimationFrame(step) : 0;
      if (!walkFrame) setWalkLabel(false);
    };
    walkFrame = requestAnimationFrame(step);
  });
  if ($("walkStepBtn")) {
    $("walkStepBtn").addEventListener("click", () => {
      if (!gview || !gview.routeNodes.length || !layout) return;
      stopWalk();
      const maxStep = Math.max(0, gview.route.length);
      stepIndex = stepIndex < maxStep ? stepIndex + 1 : 0;
      walkT = maxStep ? stepIndex / maxStep : 0;
      selectedNode = gview.routeNodes[stepIndex];
      drawGraph(walkT);
    });
  }
  $("gcv").addEventListener("click", e => {
    if (!gview || !gview.px) return;
    const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = 196;
    gview.px.forEach(([px, py], i) => { const d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = i; } });
    selectedNode = best;
    renderGraphInspector(best);
    drawGraph(walkT);
  });
  $("gcv").addEventListener("mousemove", e => {
    const tip = $("gtip");
    if (!gview || !gview.px) return;
    const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = 144;
    gview.px.forEach(([px, py], i) => { const d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = i; } });
    if (best < 0) { tip.style.display = "none"; return; }
    if (selectedNode < 0 && walkT == null) renderGraphInspector(best);
    const lab = gview.labels[best];
    tip.innerHTML = `<span style="opacity:.75">${gkey === "ov" ? "Đoạn đọc" : "Đỉnh (k−1)-mer"}${gview.branch[best] ? " · rẽ nhánh" : ""}</span><br><span class="mono">${esc(lab.length > 60 ? lab.slice(0, 60) + "…" : lab)}</span>`;
    tip.style.display = "block"; tip.style.left = Math.max(8, Math.min(x + 12, r.width - 310)) + "px"; tip.style.top = Math.max(8, Math.min(y + 12, r.height - 64)) + "px";
  });
  $("gcv").addEventListener("mouseleave", () => { $("gtip").style.display = "none"; if (selectedNode < 0 && walkT == null) renderGraphInspector(-1); });
}
