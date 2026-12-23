// Vòng bộ gen: gen, độ sâu đọc và contig của hai thuật toán.
import { GENES } from "../../data/phix.js";
import { $, esc, fmt } from "../dom.js";
import { state } from "../state.js";

function arcPath(cx, cy, r0, r1, a0, a1) {
  if (a1 - a0 > 1.9 * Math.PI) { const m = (a0 + a1) / 2; return arcPath(cx, cy, r0, r1, a0, m) + arcPath(cx, cy, r0, r1, m, a1); }
  const big = a1 - a0 > Math.PI ? 1 : 0, P = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)].map(v => v.toFixed(1)).join(" ");
  return `M${P(r1, a0)}A${r1} ${r1} 0 ${big} 1 ${P(r1, a1)}L${P(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a0)}Z`;
}

export function drawRing() {
  const s = $("ring"), W = s.clientWidth, H = s.clientHeight;
  if (!state.last || !W) return;
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 22, G = state.last.G, ang = pos => 2 * Math.PI * pos / G;
  const tr = { gene: [R * .9, R], depth: [R * .66, R * .86], dbg: [R * .56, R * .63], ov: [R * .46, R * .53] };
  let h = "";
  h += `<circle cx="${cx}" cy="${cy}" r="${R * .42}" fill="var(--surface)" stroke="var(--line)" stroke-width="1"/>`;
  h += `<circle cx="${cx}" cy="${cy}" r="${tr.depth[0]}" fill="none" stroke="var(--line-strong)" stroke-dasharray="2 3"/>`;
  if (state.last.genome.genes) {
    for (const [g, a, b, lane] of GENES) {
      const end = b < a ? b + G : b, r0 = tr.gene[0] + lane * R * .05, r1 = r0 + R * .045;
      const tip = `Gen ${g} · vị trí ${fmt(a)}–${fmt(b)} nt`;
      h += `<path d="${arcPath(cx, cy, r0, r1, ang(a - 1), ang(end))}" fill="var(--mute)" opacity="${lane ? .45 : .72}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></path>`;
      const mid = ang((a - 1 + end) / 2), rr = tr.gene[1] + 13;
      h += `<text x="${cx + rr * Math.sin(mid)}" y="${cy - rr * Math.cos(mid) + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink-soft)">${g}</text>`;
    }
  }
  if (state.last.genome.repeats) for (const a of state.last.genome.repeats) {
    const tip = `Đoạn lặp ${state.last.genome.repLen} nt tại vị trí ${fmt(a + 1)}`;
    h += `<path d="${arcPath(cx, cy, tr.gene[0], tr.gene[0] + R * .07, ang(a), ang(a + state.last.genome.repLen))}" fill="var(--bad)" data-tip="${esc(tip)}"><title>${esc(tip)}</title></path>`;
  }
  const dep = state.last.depth, maxD = Math.max(...dep.map(d => d[0]), 1), n = dep.length;
  dep.forEach(([d, mn], i) => {
    const r1 = tr.depth[0] + (tr.depth[1] - tr.depth[0]) * d / maxD;
    h += `<path d="${arcPath(cx, cy, tr.depth[0], Math.max(r1, tr.depth[0] + .5), 2 * Math.PI * i / n, 2 * Math.PI * (i + 1) / n)}" fill="${mn === 0 ? "var(--bad)" : "var(--dbg)"}" opacity="${mn === 0 ? .85 : .24}"/>`;
  });
  const arcs = (ev, [r0, r1], col, label) => {
    h += `<circle cx="${cx}" cy="${cy}" r="${(r0 + r1) / 2}" fill="none" stroke="var(--line)" stroke-width="${r1 - r0}" opacity=".7"/>`;
    // Neighbouring contigs overlap by about k-1 nt, so alternate shades by ring
    // position (three shades for an odd count) and outline every arc.
    const n = ev.arcs.length, byPos = ev.arcs.slice().sort((a, b) => a.start - b.start);
    const shade = new Map(byPos.map((a, i) => [a, n > 1 && n % 2 && i === n - 1 ? .5 : i % 2 ? .74 : 1]));
    ev.arcs.slice().sort((a, b) => b.length - a.length).forEach(a => {
      const gap = n > 1 ? Math.min(.012, ang(a.length) * .1) : 0;
      const tip = `${label} · Contig ${fmt(a.length)} nt · vị trí ${fmt(a.start + 1)} · đồng nhất ${fmt(a.identity, 1)}%`;
      h += `<path d="${arcPath(cx, cy, r0, r1, ang(a.start) + gap, ang(a.start + a.length) - gap)}" fill="${col}" fill-opacity="${shade.get(a)}" stroke="var(--panel)" stroke-width="${n > 1 ? 2 : 0}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></path>`;
    });
  };
  const dfin = state.last.dbg.clean || state.last.dbg.raw;
  arcs(dfin.eval, tr.dbg, "var(--dbg)", "De Bruijn");
  if (state.last.ov) arcs(state.last.ov.eval, tr.ov, "var(--ov)", "Chồng lấp");
  h += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="${Math.max(15, R * .095)}" font-weight="700" fill="var(--ink)">${fmt(G)} nt</text>`;
  h += `<text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="13" font-weight="500" fill="var(--mute)">${esc(state.last.genome.name.split(" (")[0])}</text>`;
  s.innerHTML = h;
  $("keys").innerHTML = [
    state.last.genome.genes ? `<span><i style="background:var(--mute)"></i>Gen A–K</span>` : state.last.genome.repeats ? `<span><i style="background:var(--bad)"></i>Đoạn lặp</span>` : "",
    `<span><i style="background:var(--dbg);opacity:.32"></i>Độ sâu đọc</span>`,
    state.last.uncovered > 0 ? `<span><i style="background:var(--bad)"></i>Thiếu độ phủ (${fmt(state.last.uncovered, 1)}%)</span>` : "",
    `<span><i style="background:var(--dbg)"></i>Contig De Bruijn</span>`,
    state.last.ov ? `<span><i style="background:var(--ov)"></i>Contig chồng lấp</span>` : ""].join("");
}

export function initRing() {
  new ResizeObserver(drawRing).observe($("ring"));
  $("ring").addEventListener("mousemove", e => {
    const tip = $("ringTip"), t = e.target.closest("[data-tip]");
    if (!t || !tip) { if (tip) tip.style.display = "none"; return; }
    const r = $("ringbox").getBoundingClientRect();
    tip.textContent = t.dataset.tip;
    tip.style.display = "block";
    tip.style.left = Math.max(8, Math.min(e.clientX - r.left + 12, r.width - 260)) + "px";
    tip.style.top = Math.max(8, e.clientY - r.top - 36) + "px";
  });
  $("ring").addEventListener("mouseleave", () => { $("ringTip").style.display = "none"; });
}
