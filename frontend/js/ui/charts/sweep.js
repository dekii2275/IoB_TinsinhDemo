// Biểu đồ quét tham số; bấm vào một điểm để áp dụng giá trị đó.
import { $, fmt } from "../dom.js";
import { asmSignature, getForm, setForm } from "../form.js";
import { run, startSweep } from "../simulation.js";
import { state } from "../state.js";

const UNIT = { k: "", cov: "x", err: "%", len: " nt" };
const METRICS = [["contigs", "Số contig", v => fmt(v)], ["n50", "N50 (nt)", v => fmt(v)], ["fraction", "Phủ bộ gen (%)", v => fmt(v, 1)], ["time", "Thời gian (ms)", v => fmt(v, v < 10 ? 1 : 0)]];

export function drawSweep() {
  const box = $("multi");
  if (!state.sweep) return;
  if (box.children.length !== METRICS.length) box.innerHTML = METRICS.map(m => `<div><h3>${m[1]}</h3><div class="fig sweep-figure"><svg role="img" aria-label="${m[1]} theo tham số quét"></svg></div></div>`).join("");
  const pts = state.sweep.points.filter(p => p && !p.skip), vals = state.sweep.values, param = state.sweep.param;
  METRICS.forEach(([key, , f], mi) => {
    const s = box.children[mi].querySelector("svg"), W = s.clientWidth, H = s.clientHeight;
    if (!W) return;
    const m = { l: 52, r: 12, t: 10, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const ys = pts.flatMap(p => [p.dbg[key], p.ov ? p.ov[key] : null]).filter(v => v != null);
    const top = Math.max(...ys, key === "fraction" ? 100 : 1) * 1.05;
    const X = i => m.l + iw * i / Math.max(1, vals.length - 1), Y = v => m.t + ih - ih * v / top;
    let h = `<line x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}" stroke="var(--line-strong)"/>`;
    for (const v of [0, top / 2 / 1.05, top / 1.05]) {
      const y = Y(v);
      if (v > 0) h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="3 4"/>`;
      h += `<text x="${m.l - 6}" y="${y + 4}" text-anchor="end" font-size="11.5" fill="var(--mute)">${f(v)}</text>`;
    }
    vals.forEach((v, i) => { if (W >= 520 || i % 2 === 0) h += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="11.5" fill="var(--mute)">${String(v).replace(".", ",")}${UNIT[param]}</text>`; });
    const curVal = state.last && state.last.params ? state.last.params[param] : null;
    const curIdx = curVal != null ? vals.indexOf(curVal) : -1;
    if (curIdx >= 0) {
      const cxm = X(curIdx);
      h += `<line x1="${cxm}" x2="${cxm}" y1="${m.t}" y2="${m.t + ih}" stroke="var(--ink)" stroke-width="1.2" stroke-dasharray="3 3" opacity=".55"/>`;
    }
    for (const [alg, color] of [["ov", "var(--ov)"], ["dbg", "var(--dbg)"]]) {
      const line = pts.filter(p => p[alg]).map(p => [X(p.i), Y(p[alg][key]), p]);
      if (!line.length) continue;
      if (line.length > 1) {
        const area = `${line[0][0]},${m.t + ih} ` + line.map(q => q[0] + "," + q[1]).join(" ") + ` ${line[line.length - 1][0]},${m.t + ih}`;
        h += `<polygon points="${area}" fill="${color}" opacity=".10"/>`;
      }
      h += `<polyline points="${line.map(q => q[0] + "," + q[1]).join(" ")}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      h += line.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="${color}" stroke="var(--panel)" stroke-width="2" style="cursor:pointer" data-sweep-param="${param}" data-sweep-val="${q[2].v}"><title>${alg === "ov" ? "Chồng lấp" : "De Bruijn"}, ${String(q[2].v).replace(".", ",")}${UNIT[param]}: ${f(q[2][alg][key])} (Click để áp dụng giá trị này)</title></circle>`).join("");
    }
    s.innerHTML = h;
  });
}

export function initSweep() {
  new ResizeObserver(drawSweep).observe($("multi"));
  $("sweepBtn").addEventListener("click", () => startSweep());
  $("multi").addEventListener("click", e => {
    const pt = e.target.closest("[data-sweep-param]");
    if (!pt) return;
    const param = pt.dataset.sweepParam, val = +pt.dataset.sweepVal;
    if (!Number.isFinite(val)) return;
    setForm(Object.assign(getForm(), { [param]: val }));
    state.lastAsmSig = asmSignature(getForm());
    run();
  });
}
