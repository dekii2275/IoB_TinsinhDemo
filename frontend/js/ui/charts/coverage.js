// Độ sâu phủ toàn bộ gen và sơ đồ xếp chồng đoạn đọc có hiệu ứng bắn read trực quan.
import { $, fmt } from "../dom.js";
import { state } from "../state.js";

function windowBounds() {
  const G = state.lastSeq.G;
  const winSize = Math.min(G, Math.max(state.lastSeq.readLen * 3, 400));
  const slider = $("tilePos"), maxStart = Math.max(0, G - winSize);
  const wStart = Math.min(+(slider && slider.value) || 0, maxStart);
  return { G, winSize, maxStart, wStart, wEnd: wStart + winSize };
}

export function drawCovProfile(animate = false) {
  const svg = $("covProfileSvg");
  if (!svg || !state.lastSeq || !state.lastSeq.depthBins) return;
  const W = svg.clientWidth || 720, H = svg.clientHeight || 78;
  const bins = state.lastSeq.depthBins, n = bins.length;
  const maxD = Math.max(...bins.map(b => b[0]), 1);
  const pad = { l: 30, r: 8, t: 8, b: 14 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const bw = iw / n;
  const { G, wStart, wEnd } = windowBounds();

  let h = `<line x1="${pad.l}" x2="${W - pad.r}" y1="${pad.t + ih}" y2="${pad.t + ih}" stroke="var(--line-strong)"/>`;
  // Y-axis reference ticks & mean depth dashed line
  const meanY = pad.t + ih - (ih * state.lastSeq.meanDepth / maxD);
  h += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${meanY.toFixed(1)}" y2="${meanY.toFixed(1)}" stroke="var(--ov)" stroke-dasharray="3 3" opacity=".65"/>`;
  h += `<text x="${pad.l - 4}" y="${pad.t + 6}" text-anchor="end" font-size="9.5" fill="var(--mute)" class="mono">${Math.round(maxD)}x</text>`;
  h += `<text x="${pad.l - 4}" y="${pad.t + ih}" text-anchor="end" font-size="9.5" fill="var(--mute)" class="mono">0x</text>`;

  // Highlight active tiling window
  const wx0 = pad.l + (wStart / Math.max(1, G)) * iw;
  const wxw = Math.max(4, ((wEnd - wStart) / Math.max(1, G)) * iw);
  h += `<rect x="${wx0.toFixed(1)}" y="${pad.t}" width="${wxw.toFixed(1)}" height="${ih}" fill="var(--ov)" opacity=".14"/>`;
  h += `<line x1="${wx0.toFixed(1)}" x2="${wx0.toFixed(1)}" y1="${pad.t}" y2="${pad.t + ih}" stroke="var(--ov)" stroke-width="1.5" opacity=".8"/>`;

  bins.forEach(([avg, mn], i) => {
    const bh = Math.max(1.5, ih * avg / maxD);
    const x = pad.l + i * bw, y = pad.t + ih - bh;
    const isGap = mn === 0;
    const delay = Math.round((i / Math.max(1, n)) * 320);
    h += `<rect class="cov-bar" style="--d:${delay}ms" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - .4).toFixed(1)}" height="${bh.toFixed(1)}" fill="${isGap ? "var(--bad)" : "var(--dbg)"}" opacity="${isGap ? .88 : .62}"><title>Vùng ${fmt(Math.round(i * G / n) + 1)}–${fmt(Math.round((i + 1) * G / n))} nt · độ sâu TB: ${fmt(avg, 1)}x · thấp nhất: ${mn}x</title></rect>`;
  });
  h += `<text x="${pad.l + 2}" y="${H - 3}" font-size="10" fill="var(--mute)" class="mono">1 nt</text>`;
  h += `<text x="${W - pad.r - 2}" y="${H - 3}" text-anchor="end" font-size="10" fill="var(--mute)" class="mono">${fmt(G)} nt</text>`;
  svg.innerHTML = h;
  if (svg.classList) {
    svg.classList.remove("is-anim");
    if (animate) { void svg.clientWidth; svg.classList.add("is-anim"); }
  }
  const theoryPct = 100 * Math.exp(-state.lastSeq.meanDepth);
  $("covTheoryNote").textContent = `Thực tế chưa phủ: ${fmt(state.lastSeq.uncoveredPct, 2)}% · Lý thuyết Lander–Waterman (e⁻ᶜ): ${fmt(theoryPct, 2)}%`;
}

export function drawTile(animate = false) {
  const svg = $("tileSvg");
  if (!svg || !state.lastSeq) return;
  const W = svg.clientWidth || 720, H = svg.clientHeight || 175;
  const { G, winSize, maxStart, wStart, wEnd } = windowBounds();
  const slider = $("tilePos");
  slider.max = String(maxStart);
  $("tileWindowLabel").textContent = `${fmt(wStart + 1)}–${fmt(wEnd)} nt`;

  const visible = [];
  for (const r of state.lastSeq.readRecords) {
    const rEnd = r.start + r.seq.length;
    if (rEnd > wStart && r.start < wEnd) visible.push(r);
    if (visible.length >= 110) break;
  }
  visible.sort((a, b) => a.start - b.start);
  const laneEnds = [];
  const placed = [];
  for (const r of visible) {
    let lane = laneEnds.findIndex(e => e + 4 <= r.start);
    if (lane < 0) { if (laneEnds.length >= 16) continue; lane = laneEnds.length; laneEnds.push(0); }
    laneEnds[lane] = r.start + r.seq.length;
    placed.push({ r, lane });
  }
  const pad = { l: 16, r: 16, t: 24, b: 12 }, iw = W - pad.l - pad.r;
  const X = pos => pad.l + ((pos - wStart) / Math.max(1, winSize)) * iw;
  let h = `<rect x="${pad.l}" y="12" width="${iw}" height="5" rx="2" fill="var(--line-strong)"/>`;
  for (let i = 0; i <= 4; i++) {
    const pos = Math.round(wStart + (winSize * i) / 4), x = X(pos);
    h += `<line x1="${x}" x2="${x}" y1="18" y2="${H - 8}" stroke="var(--line)" stroke-dasharray="2 3"/>`;
    h += `<text x="${x}" y="10" text-anchor="${i === 0 ? "start" : i === 4 ? "end" : "middle"}" font-size="10.5" fill="var(--mute)" class="mono">${fmt(pos + 1)}</text>`;
  }
  const rowH = Math.min(11, Math.max(6, (H - pad.t - pad.b) / Math.max(1, laneEnds.length) - 2.5));
  for (let idx = 0; idx < placed.length; idx++) {
    const { r, lane } = placed[idx];
    const x0 = Math.max(pad.l, X(r.start)), x1 = Math.min(W - pad.r, X(r.start + r.seq.length));
    const y = pad.t + lane * (rowH + 2.5);
    const hasErr = r.errors && r.errors.length > 0;
    const delay = Math.min(520, Math.round(lane * 28 + ((r.start - wStart) / Math.max(1, winSize)) * 220));
    h += `<rect class="tile-read" style="--d:${Math.max(0, delay)}ms" x="${x0.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, x1 - x0).toFixed(1)}" height="${rowH.toFixed(1)}" rx="2" fill="${hasErr ? "var(--ov)" : "var(--dbg)"}" opacity=".82"><title>read_${r.id} · vị trí ${fmt(r.start + 1)}–${fmt(r.start + r.seq.length)} · ${r.errors.length} lỗi</title></rect>`;
    if (hasErr) {
      for (const [ep, rb, nb] of r.errors) {
        const ex = X(r.start + ep);
        if (ex >= pad.l && ex <= W - pad.r) {
          h += `<rect class="tile-err" style="--d:${Math.max(0, delay + 140)}ms" x="${(ex - 1.3).toFixed(1)}" y="${(y - .5).toFixed(1)}" width="2.8" height="${(rowH + 1).toFixed(1)}" rx="1" fill="var(--bad)"><title>Lỗi tại vị trí ${fmt(r.start + ep + 1)}: ${rb} → ${nb}</title></rect>`;
        }
      }
    }
  }
  if (!placed.length) h += `<text x="${W / 2}" y="${H / 2 + 8}" text-anchor="middle" font-size="12.5" fill="var(--mute)">Không có đoạn đọc nào rơi vào cửa sổ này.</text>`;
  svg.innerHTML = h;
  if (svg.classList) {
    svg.classList.remove("is-anim");
    if (animate) { void svg.clientWidth; svg.classList.add("is-anim"); }
  }
}

export function playSequencingEffect() {
  drawCovProfile(true);
  drawTile(true);
  const scan = $("tileScan");
  if (scan) {
    scan.classList.remove("is-scanning");
    void scan.offsetWidth;
    scan.classList.add("is-scanning");
  }
}

export function initCoverage() {
  $("tilePos").addEventListener("input", () => { drawTile(false); drawCovProfile(false); });
  $("covBox").addEventListener("click", e => {
    if (!state.lastSeq) return;
    const rect = $("covBox").getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 30) / Math.max(1, rect.width - 38)));
    const { G, winSize, maxStart } = windowBounds();
    const target = Math.max(0, Math.min(maxStart, Math.round(ratio * G - winSize * 0.5)));
    $("tilePos").value = String(target);
    drawTile(true);
    drawCovProfile(false);
  });
  $("replaySeqAnimBtn").addEventListener("click", playSequencingEffect);
  new ResizeObserver(() => drawTile(false)).observe($("tileSvg"));
  new ResizeObserver(() => drawCovProfile(false)).observe($("covProfileSvg"));
}
