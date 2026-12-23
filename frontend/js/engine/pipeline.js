// Một lượt chạy đầy đủ: mô phỏng → dựng đồ thị → làm sạch → lắp ráp → đánh giá.
import { assembleDBG, buildDBG, cleanGraph, dbgStats, filterAbundance, histogram, valley } from "./debruijn.js";
import { evaluate, refIndex } from "./evaluation.js";
import { dbgView, overlapView } from "./graph-view.js";
import { assembleOverlap, buildOverlap, overlapStats } from "./overlap.js";
import { getGenome } from "./reference.js";
import { binDepth, packSequencing, simulate } from "./sequencing.js";

export function runOnce(p, opts, progress) {
  const say = progress || (() => {});
  const gen = getGenome(p), ref = gen.seq, G = ref.length, k = p.k;
  if (k > p.len) throw new Error("k phải nhỏ hơn hoặc bằng độ dài đoạn đọc.");
  say("Đang mô phỏng đoạn đọc", 0);
  const circular = gen.circular !== false;
  const sim = simulate(ref, p.cov, p.len, p.seed, p.err / 100, circular);
  const idx = refIndex(ref, circular), minLen = Math.min(100, Math.floor(G / 5));
  const out = { G, genome: gen, reads: sim.reads.length, unique: new Set(sim.reads).size, minLen };
  let zeroDepth = 0;
  for (const d of sim.depth) if (!d) zeroDepth++;
  out.uncovered = 100 * zeroDepth / G;
  if (opts.full) out.depth = binDepth(sim.depth, 360);
  if (opts.includeSeq) out.sequencing = packSequencing(gen, ref, sim, p);

  say("Đang dựng đồ thị De Bruijn", .05);
  let t0 = performance.now();
  const { E, obs } = buildDBG(sim.reads, k);
  const rawContigs = assembleDBG(E, k);
  const dbgTime = performance.now() - t0;
  const dbg = { time: dbgTime, obs, distinct: E.size, raw: { stats: dbgStats(E), eval: evaluate(rawContigs, ref, idx, minLen, circular) } };
  const h = histogram(E);
  dbg.valley = valley(h);
  if (opts.full) {
    const maxC = Math.min(Math.max(...h.keys()), 80), bars = [];
    for (let c = 1; c <= maxC; c++) bars.push(h.get(c) || 0);
    let over = 0;
    for (const [c, v] of h) if (c > maxC) over += v;
    dbg.hist = { bars, over };
  }
  let finalE = E, finalContigs = rawContigs;
  if (p.filter !== "off" || p.clean) {
    say("Đang làm sạch đồ thị", .2);
    t0 = performance.now();
    if (p.filter !== "off") {
      const thr = p.filter === "auto" ? dbg.valley : +p.filter;
      dbg.threshold = thr;
      if (thr) finalE = filterAbundance(finalE, thr);
    }
    if (p.clean) {
      const c = cleanGraph(finalE, 2 * k, 3);
      finalE = c.E; dbg.tips = c.tips; dbg.bubbles = c.bubbles;
    }
    finalContigs = assembleDBG(finalE, k);
    dbg.cleanTime = performance.now() - t0;
    dbg.clean = { stats: dbgStats(finalE), eval: evaluate(finalContigs, ref, idx, minLen, circular) };
  }
  if (opts.full) {
    dbg.view = dbgView(finalE, finalContigs, opts.limit);
    if (finalE !== E) dbg.rawView = dbgView(E, rawContigs, opts.limit);
    if (opts.includeSeq) {
      dbg.contigsList = finalContigs
        .filter(c => c.seq.length >= minLen)
        .sort((a, b) => b.seq.length - a.seq.length)
        .slice(0, 100)
        .map((c, i) => ({ id: i + 1, length: c.seq.length, circular: !!c.circular, seq: c.seq }));
    }
  }
  out.dbg = dbg;

  if (p.overlap && sim.reads.length > 4000) out.overlapSkipped = "Không chạy chồng lấp vì có hơn 4.000 đoạn đọc; giảm độ phủ hoặc tăng độ dài đoạn đọc để so sánh hai thuật toán.";
  if (p.overlap && !out.overlapSkipped) {
    say("Đang so từng cặp đoạn đọc", .3);
    t0 = performance.now();
    const g = buildOverlap(sim.reads, p.minOv, f => say("Đang so từng cặp đoạn đọc", .3 + .65 * f));
    const asm = assembleOverlap(g);
    const time = performance.now() - t0;
    out.ov = { time, pairs: g.pairs, stats: overlapStats(g), eval: evaluate(asm.contigs, ref, idx, minLen, circular) };
    if (opts.full && asm.contigs.length) out.ov.view = overlapView(g, asm, opts.limit);
  }
  say("Xong", 1);
  return out;
}
