// Đồ thị chồng lấp: so mọi cặp đoạn đọc rồi ghép tham lam theo chồng lấp dài nhất.
import { UnionFind } from "./union-find.js";

function overlapLength(a, b, min) {
  const suf = a.slice(-min);
  let best = 0, start = 0;
  for (;;) {
    const pos = b.indexOf(suf, start);
    if (pos < 0) return best;
    const size = pos + min;
    if (size <= a.length) {
      let ok = true;
      for (let i = 0, o = a.length - size; i < pos; i++) if (a.charCodeAt(o + i) !== b.charCodeAt(i)) { ok = false; break; }
      if (ok && size > best) best = size;
    }
    start = pos + 1;
  }
}

export function buildOverlap(reads, min, progress) {
  const uniq = [...new Set(reads)], n = uniq.length, edges = [];
  for (let i = 0; i < n; i++) {
    if (progress && i % 150 === 0) progress(i / n);
    const a = uniq[i];
    if (a.length < min) continue;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const size = overlapLength(a, uniq[j], min);
      if (size) edges.push([i, j, size]);
    }
  }
  return { uniq, edges, pairs: n * (n - 1) };
}

export function assembleOverlap(g) {
  const n = g.uniq.length, succ = new Int32Array(n).fill(-1), pred = new Int32Array(n).fill(-1), ov = new Map();
  const sorted = g.edges.slice().sort((x, y) => y[2] - x[2] || x[0] - y[0] || x[1] - y[1]);
  for (const [u, v, s] of sorted) if (succ[u] < 0 && pred[v] < 0) { succ[u] = v; pred[v] = u; ov.set(u, s); }
  const seen = new Uint8Array(n), contigs = [];
  const starts = [];
  for (let i = 0; i < n; i++) if (pred[i] < 0) starts.push(i);
  for (let i = 0; i < n; i++) starts.push(i);
  for (const first of starts) {
    if (seen[first]) continue;
    let seq = g.uniq[first], cur = first, circular = false;
    const nodes = [first];
    seen[first] = 1;
    while (succ[cur] >= 0) {
      const nxt = succ[cur], size = ov.get(cur);
      if (nxt === first) { seq = seq.slice(0, -size); circular = true; break; }
      if (seen[nxt]) break;
      seq += g.uniq[nxt].slice(size);
      seen[nxt] = 1; nodes.push(nxt); cur = nxt;
    }
    contigs.push({ seq, circular, nodes });
  }
  return { contigs, succ };
}

export function overlapStats(g) {
  const n = g.uniq.length, ind = new Int32Array(n), outd = new Int32Array(n), uf = new UnionFind(n);
  for (const [u, v] of g.edges) { outd[u]++; ind[v]++; uf.join(u, v); }
  let branching = 0;
  for (let i = 0; i < n; i++) if (ind[i] > 1 || outd[i] > 1) branching++;
  return { nodes: n, edges: g.edges.length, branching, components: uf.count() };
}
