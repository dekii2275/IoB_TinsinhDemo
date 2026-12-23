// Mô phỏng giải trình tự shotgun: đọc một mạch, chỉ có lỗi thay thế.
import { BASES, mulberry32 } from "./random.js";
import { getGenome } from "./reference.js";

export function simulate(ref, cov, len, seed, err, circular = true) {
  const G = ref.length, rnd = mulberry32(seed), noise = mulberry32(seed + 1000);
  len = Math.min(len, G);
  const n = Math.max(1, Math.round(G * cov / len)), dbl = circular ? ref + ref : ref;
  const span = circular ? G : G - len + 1;
  let eligible = null;
  if (ref.includes("N")) {
    const prefix = new Int32Array(dbl.length + 1);
    for (let i = 0; i < dbl.length; i++) prefix[i + 1] = prefix[i] + (dbl[i] === "N" ? 1 : 0);
    eligible = [];
    for (let i = 0; i < span; i++) if (prefix[i + len] === prefix[i]) eligible.push(i);
    if (!eligible.length) throw new Error("Mẫu không có đoạn A/C/G/T đủ dài để sinh đoạn đọc.");
  }
  const starts = [];
  for (let i = 0; i < n; i++) starts.push(eligible ? eligible[Math.floor(rnd() * eligible.length)] : Math.floor(rnd() * span));
  let totalErrors = 0;
  const errorMaps = [];
  const reads = starts.map(s => {
    const read = dbl.substr(s, len);
    if (!err) { for (let i = 0; i < len; i++) { noise(); noise(); } errorMaps.push([]); return read; }
    let out = "";
    const errs = [];
    for (let i = 0; i < read.length; i++) {
      const b = read[i];
      const d = noise(), alt = Math.floor(noise() * 3);
      if (d < err) {
        const nb = BASES.replace(b, "")[alt];
        out += nb; errs.push([i, b, nb]); totalErrors++;
      } else out += b;
    }
    errorMaps.push(errs);
    return out;
  });
  const order = reads.map((_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const depth = new Int32Array(G);
  for (const s of starts) for (let i = 0; i < len; i++) depth[(s + i) % G]++;
  return { reads: order.map(i => reads[i]), starts: order.map(i => starts[i]), errors: order.map(i => errorMaps[i]), totalErrors, depth };
}

export function binDepth(depth, bins) {
  const G = depth.length, out = [];
  for (let b = 0; b < bins; b++) {
    const lo = Math.floor(b * G / bins), hi = Math.max(lo + 1, Math.floor((b + 1) * G / bins));
    let s = 0, mn = Infinity;
    for (let i = lo; i < hi; i++) { s += depth[i]; mn = Math.min(mn, depth[i]); }
    out.push([s / (hi - lo), mn]);
  }
  return out;
}

export function packSequencing(gen, ref, sim, p) {
  const G = ref.length, len = Math.min(p.len, G), n = sim.reads.length;
  let minDepth = Infinity, maxDepth = 0, sumDepth = 0, zeroDepth = 0;
  for (let i = 0; i < G; i++) {
    const d = sim.depth[i];
    if (d < minDepth) minDepth = d;
    if (d > maxDepth) maxDepth = d;
    sumDepth += d;
    if (!d) zeroDepth++;
  }
  const cap = Math.min(n, 6000);
  const readRecords = [];
  for (let i = 0; i < cap; i++) {
    readRecords.push({ id: i + 1, start: sim.starts[i], seq: sim.reads[i], errors: sim.errors[i] });
  }
  return {
    G, genomeName: gen.name, circular: gen.circular !== false,
    readLen: len, totalReads: n, uniqueReads: new Set(sim.reads).size,
    totalErrors: sim.totalErrors, errorRatePct: n * len ? 100 * sim.totalErrors / (n * len) : 0,
    minDepth: minDepth === Infinity ? 0 : minDepth, maxDepth, meanDepth: G ? sumDepth / G : 0,
    uncoveredBases: zeroDepth, uncoveredPct: G ? 100 * zeroDepth / G : 0,
    depthBins: binDepth(sim.depth, 180),
    readRecords, truncated: n > cap
  };
}

export function runSequencing(p) {
  const gen = getGenome(p), ref = gen.seq;
  if (!ref || ref.length < 1) throw new Error("Chưa có trình tự bộ gen hợp lệ để giải trình tự.");
  const circular = gen.circular !== false;
  const sim = simulate(ref, p.cov, p.len, p.seed, p.err / 100, circular);
  return packSequencing(gen, ref, sim, p);
}
