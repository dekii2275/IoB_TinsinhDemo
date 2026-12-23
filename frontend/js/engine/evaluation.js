// Đánh giá contig: tương ứng backend/genome_demo/evaluation.py.
// Căn chỉnh không gap trên bộ gen vòng (một chiều, đúng với mô hình đọc ở đây).
// Tìm vị trí ứng viên bằng các hạt 12-mer, rồi đếm số base khớp; cần ≥95%.
const SEED = 12;
export function refIndex(ref, circular = true) {
  const idx = new Map(), ext = circular ? ref + ref.slice(0, SEED - 1) : ref;
  for (let i = 0; i < (circular ? ref.length : ref.length - SEED + 1); i++) {
    const s = ext.substr(i, SEED), list = idx.get(s);
    if (s.includes("N")) continue;
    if (list) { if (list.length < 16) list.push(i); } else idx.set(s, [i]);
  }
  return idx;
}

export function align(seq, ref, idx, circular = true) {
  const G = ref.length, L = seq.length, votes = new Map();
  const step = Math.max(1, Math.floor((L - SEED) / 30));
  for (let o = 0; o + SEED <= L; o += step) {
    const hits = idx.get(seq.substr(o, SEED));
    if (!hits || hits.length > 8) continue;
    for (const p of hits) {
      const off = circular ? ((p - o) % G + G) % G : p - o;
      if (!circular && (off < 0 || off + L > G)) continue;
      votes.set(off, (votes.get(off) || 0) + 1);
    }
  }
  let best = null;
  for (const [off] of [...votes].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
    let m = 0;
    for (let i = 0; i < L; i++) if (seq.charCodeAt(i) === ref.charCodeAt((off + i) % G)) m++;
    if (!best || m > best.matches) best = { start: off, length: L, matches: m };
  }
  return best && best.matches / L >= .95 ? best : null;
}

export function evaluate(contigs, ref, idx, minLen, circular = true) {
  const G = ref.length, keep = contigs.filter(c => c.seq.length >= minLen).sort((a, b) => b.seq.length - a.seq.length);
  const lengths = keep.map(c => c.seq.length), total = lengths.reduce((a, b) => a + b, 0);
  let n50 = 0, cum = 0;
  for (const l of lengths) { cum += l; if (cum >= total / 2) { n50 = l; break; } }
  const covered = new Uint8Array(G), arcs = [];
  let matches = 0, aligned = 0, unaligned = 0;
  keep.forEach((c, i) => {
    const a = align(c.seq, ref, idx, circular);
    if (!a) { unaligned++; return; }
    for (let t = 0; t < Math.min(a.length, G); t++) covered[(a.start + t) % G] = 1;
    matches += a.matches; aligned += a.length;
    arcs.push({ rank: i, start: a.start, length: Math.min(a.length, G), identity: 100 * a.matches / a.length, circular: c.circular });
  });
  const cov = covered.reduce((a, b) => a + b, 0);
  return {
    contigs: keep.length, raw: contigs.length, n50, total, unaligned,
    fraction: 100 * cov / G, identity: aligned ? 100 * matches / aligned : null,
    arcs: arcs.slice(0, 600), lengths: lengths.slice(0, 40)
  };
}
