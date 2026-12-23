// Biểu đồ tần suất k-mer.
import { $, fmt } from "../dom.js";
import { state } from "../state.js";

export function drawHist() {
  const s = $("hsv"), W = s.clientWidth, H = s.clientHeight;
  if (!state.last || !W) return;
  const bars = state.last.dbg.hist.bars, n = bars.length, thr = state.last.dbg.threshold || (state.last.params.err > 0 ? state.last.dbg.valley : null);
  const m = { l: 56, r: 14, t: 14, b: 40 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const top = Math.max(...bars, 1), ly = v => v > 0 ? m.t + ih - ih * Math.log10(v + 1) / Math.log10(top + 1) : m.t + ih;
  const bw = iw / n;
  let h = "";
  for (let e = 0; 10 ** e <= top; e++) { const y = ly(10 ** e); h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="${e ? "3 4" : ""}"/><text x="${m.l - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--mute)">${fmt(10 ** e)}</text>`; }
  bars.forEach((v, i) => {
    if (!v) return;
    const c = i + 1, y = ly(v), cut = state.last.dbg.threshold && c < state.last.dbg.threshold;
    h += `<rect x="${m.l + i * bw + 1}" y="${y}" width="${Math.max(1.5, bw - 2)}" height="${m.t + ih - y}" fill="${cut ? "var(--bad)" : "var(--dbg)"}" opacity="${cut ? .88 : .9}" data-c="${c}" data-v="${v}"/>`;
  });
  const every = W < 520 ? 10 : 5;
  for (let c = 1; c <= n; c++) if (c === 1 || c % every === 0) h += `<text x="${m.l + (c - .5) * bw}" y="${H - m.b + 18}" text-anchor="middle" font-size="12" fill="var(--mute)">${c}</text>`;
  h += `<text x="${m.l + iw / 2}" y="${H - 4}" text-anchor="middle" font-size="12" font-weight="500" fill="var(--mute)">số lần một k-mer xuất hiện${state.last.dbg.hist.over ? `; thêm ${fmt(state.last.dbg.hist.over)} k-mer gặp hơn ${n} lần` : ""}</text>`;
  if (thr) { const x = m.l + (thr - 1) * bw; h += `<line x1="${x}" x2="${x}" y1="${m.t}" y2="${m.t + ih}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${x + 7}" y="${m.t + 15}" font-size="12" font-weight="600" fill="var(--ink)" style="paint-order:stroke;stroke:var(--panel);stroke-width:4px">ngưỡng chỗ trũng: ${thr}</text>`; }
  s.innerHTML = h;
}

export function initHistogram() {
  new ResizeObserver(drawHist).observe($("hsv"));
  $("hsv").addEventListener("mousemove", e => {
    const t = e.target, tip = $("htip");
    if (!t.dataset || !t.dataset.c) { tip.style.display = "none"; return; }
    const r = $("hfig").getBoundingClientRect();
    tip.textContent = `${fmt(+t.dataset.v)} k-mer gặp đúng ${t.dataset.c} lần`;
    tip.style.display = "block"; tip.style.left = Math.min(e.clientX - r.left + 10, r.width - 200) + "px"; tip.style.top = (e.clientY - r.top - 34) + "px";
  });
  $("hsv").addEventListener("mouseleave", () => { $("htip").style.display = "none"; });
}
