// Đồ thị De Bruijn: cùng cách làm với backend/genome_demo/assembly.py.
import { BASES } from "./random.js";
import { UnionFind } from "./union-find.js";

// Cạnh là k-mer phân biệt (khóa của Map, giá trị là số lần quan sát);
// đỉnh là (k-1)-mer, suy ra từ cạnh nên đỉnh cô lập tự biến mất khi xóa cạnh.
export function buildDBG(reads, k) {
  const E = new Map();
  let obs = 0;
  for (const r of reads) for (let i = 0; i + k <= r.length; i++) {
    const m = r.substr(i, k);
    E.set(m, (E.get(m) || 0) + 1); obs++;
  }
  return { E, obs };
}

export const tail = (e, rev) => rev ? e.slice(1) : e.slice(0, -1);
export const head = (e, rev) => rev ? e.slice(0, -1) : e.slice(1);
export function outEdges(E, x, rev) {
  const r = [];
  for (const c of BASES) { const m = rev ? c + x : x + c; if (E.has(m)) r.push(m); }
  return r;
}

export const outDeg = (E, x, rev) => outEdges(E, x, rev).length;
export const inDeg = (E, x, rev) => outEdges(E, x, !rev).length;

export function nodesOf(E) {
  const s = new Set();
  for (const m of E.keys()) { s.add(m.slice(0, -1)); s.add(m.slice(1)); }
  return s;
}

function walk(E, e, rev) {
  const path = [e], visited = new Set([tail(e, rev)]);
  let v = head(e, rev);
  while (inDeg(E, v, rev) === 1 && outDeg(E, v, rev) === 1 && !visited.has(v)) {
    visited.add(v);
    const e2 = outEdges(E, v, rev)[0];
    path.push(e2); v = head(e2, rev);
  }
  return path;
}

function spell(path) {
  let s = path[0];
  for (let i = 1; i < path.length; i++) s += path[i][path[i].length - 1];
  return s;
}

export function assembleDBG(E, k) {
  const used = new Set(), contigs = [];
  const nodes = [...nodesOf(E)].sort();
  for (const node of nodes) {
    if (inDeg(E, node) === 1 && outDeg(E, node) === 1) continue;
    for (const e of outEdges(E, node).sort()) {
      const path = walk(E, e);
      for (const x of path) used.add(x);
      contigs.push({ seq: spell(path), circular: false, path });
    }
  }
  for (const e of [...E.keys()].sort()) {
    if (used.has(e)) continue;
    const path = walk(E, e);
    for (const x of path) used.add(x);
    let seq = spell(path);
    const circular = head(path[path.length - 1]) === tail(path[0]);
    if (circular) seq = seq.slice(0, -(k - 1));
    contigs.push({ seq, circular, path });
  }
  return contigs;
}

export function dbgStats(E) {
  const nodes = [...nodesOf(E)], id = new Map(nodes.map((n, i) => [n, i])), uf = new UnionFind(nodes.length);
  for (const m of E.keys()) uf.join(id.get(m.slice(0, -1)), id.get(m.slice(1)));
  let branching = 0;
  for (const n of nodes) if (inDeg(E, n) > 1 || outDeg(E, n) > 1) branching++;
  return { nodes: nodes.length, edges: E.size, branching, components: uf.count() };
}

export function histogram(E) {
  const h = new Map();
  for (const w of E.values()) h.set(w, (h.get(w) || 0) + 1);
  return h;
}

// Chỗ trũng đầu tiên sau 1 trong biểu đồ tần suất k-mer; null nếu không có.
export function valley(h) {
  const top = Math.max(...h.keys()), g = c => h.get(c) || 0;
  for (let c = 2; c < top; c++) if (g(c) < g(c - 1) && g(c) <= g(c + 1)) return c;
  return null;
}

export function filterAbundance(E, min) {
  const F = new Map();
  for (const [m, w] of E) if (w >= min) F.set(m, w);
  return F;
}

// Cắt nhánh cụt ngắn và gộp bong bóng đơn giản, không dùng bộ gen tham chiếu.
export function cleanGraph(E0, maxLen, maxSupport) {
  const E = new Map(E0);
  let tips = 0, bubbles = 0;
  const weight = p => p.reduce((a, e) => a + E.get(e), 0) / p.length;
  for (let round = 0; round < 6; round++) {
    let changed = false;
    for (const rev of [false, true]) {
      for (const root of [...nodesOf(E)]) {
        if (outDeg(E, root, rev) < 2) continue;
        for (const e of outEdges(E, root, rev)) {
          if (!E.has(e)) continue;
          const path = walk(E, e, rev), end = head(path[path.length - 1], rev);
          if (path.length <= maxLen && outDeg(E, end, rev) === 0 && inDeg(E, end, rev) === 1 &&
              Math.max(...path.map(x => E.get(x))) <= maxSupport) {
            for (const x of path) E.delete(x);
            tips++; changed = true;
          }
        }
      }
    }
    for (const root of [...nodesOf(E)]) {
      if (outDeg(E, root) < 2) continue;
      const paths = outEdges(E, root).map(e => walk(E, e));
      for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) {
        const L = paths[i], R = paths[j];
        if (head(L[L.length - 1]) !== head(R[R.length - 1]) || Math.max(L.length, R.length) > maxLen) continue;
        const a = spell(L), b = spell(R);
        if (a.length !== b.length) continue;
        let same = 0;
        for (let t = 0; t < a.length; t++) if (a[t] === b[t]) same++;
        if (same / a.length < .9 || !L.concat(R).every(x => E.has(x))) continue;
        const wl = weight(L), wr = weight(R);
        const [weak, low, high] = wl < wr ? [L, wl, wr] : [R, wr, wl];
        if (low <= maxSupport && high >= 3 * low) { for (const x of weak) E.delete(x); bubbles++; changed = true; }
      }
    }
    if (!changed) break;
  }
  return { E, tips, bubbles };
}
