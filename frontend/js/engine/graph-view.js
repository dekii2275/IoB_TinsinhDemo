// Trích một phần đồ thị (tối đa `limit` đỉnh) quanh contig dài nhất để vẽ.
import { dbgStats, head, inDeg, nodesOf, outDeg, outEdges, tail } from "./debruijn.js";

function bfsSample(start, neighbours, limit = 140, pathNodes = []) {
  limit = Math.max(1, Math.floor(limit));
  const order = [], seen = new Set();
  // Reserve a continuous part of the contig before filling the remaining
  // space with neighbouring branches. A hub must not crowd out the route.
  const pathBudget = Math.min(limit, Math.max(2, Math.ceil(limit * .65)));
  for (const node of pathNodes) {
    if (!seen.has(node)) { seen.add(node); order.push(node); }
    if (order.length >= pathBudget) break;
  }
  if (!order.length) { order.push(start); seen.add(start); }
  for (let q = 0; q < order.length && order.length < limit; q++)
    for (const n of neighbours(order[q])) if (!seen.has(n) && order.length < limit) { seen.add(n); order.push(n); }
  return order;
}

function visibleRoute(pathNodes, id) {
  const route = [], routeNodes = [], L = pathNodes.length;
  // A circular contig repeats its first node at the end. When the sample only
  // holds part of the circle, start the route where the visible run begins so
  // the nodes just before the start are not left as a detached chain.
  if (L > 2 && pathNodes[0] === pathNodes[L - 1]) {
    let fwd = 0;
    while (fwd < L && id.has(pathNodes[fwd])) fwd++;
    if (fwd < L) {
      let b = L - 1;
      while (b - 1 > fwd && id.has(pathNodes[b - 1])) b--;
      pathNodes = [...pathNodes.slice(b, L - 1), ...pathNodes.slice(0, fwd)];
    }
  }
  for (const node of pathNodes) {
    const index = id.get(node);
    if (index === undefined) break;
    if (routeNodes.length) route.push([routeNodes[routeNodes.length - 1], index]);
    routeNodes.push(index);
  }
  return { route, routeNodes };
}

export function dbgView(E, contigs, limit) {
  const longest = contigs.slice().sort((a, b) => b.seq.length - a.seq.length)[0];
  const pathNodes = longest && longest.path.length ? [tail(longest.path[0]), ...longest.path.map(e => head(e))] : [];
  let start = pathNodes.length ? pathNodes[0] : null, bestDeg = -1;
  if (start === null) for (const n of nodesOf(E)) {
    const d = inDeg(E, n) + outDeg(E, n);
    if (d > bestDeg) { bestDeg = d; start = n; }
  }
  if (start === null) return null;
  const nb = x => [...outEdges(E, x).map(e => head(e)), ...outEdges(E, x, true).map(e => head(e, true))];
  const nodes = bfsSample(start, nb, limit, pathNodes), id = new Map(nodes.map((n, i) => [n, i]));
  const onPath = new Set(longest ? longest.path : []), edges = [];
  for (const n of nodes) for (const e of outEdges(E, n)) {
    const h = head(e);
    if (id.has(h)) edges.push([id.get(n), id.get(h), E.get(e), onPath.has(e) ? 1 : 0]);
  }
  return {
    labels: nodes, edges, ...visibleRoute(pathNodes, id), contigLength: longest ? longest.seq.length : 0, total: dbgStats(E).nodes,
    pathTotal: longest ? longest.path.length + (longest.circular ? 0 : 1) : 0, circular: !!(longest && longest.circular),
    branch: nodes.map(n => inDeg(E, n) > 1 || outDeg(E, n) > 1 ? 1 : 0)
  };
}

export function overlapView(g, asm, limit) {
  const n = g.uniq.length, adj = Array.from({ length: n }, () => []);
  const ind = new Int32Array(n), outd = new Int32Array(n);
  for (const [u, v] of g.edges) { adj[u].push(v); adj[v].push(u); outd[u]++; ind[v]++; }
  const longest = asm.contigs.slice().sort((a, b) => b.seq.length - a.seq.length)[0];
  if (!longest) return null;
  const pathNodes = longest.circular ? [...longest.nodes, longest.nodes[0]] : longest.nodes;
  const nodes = bfsSample(longest.nodes[0], x => adj[x], limit, pathNodes), id = new Map(nodes.map((x, i) => [x, i]));
  const edges = [];
  for (const [u, v, s] of g.edges) if (id.has(u) && id.has(v))
    edges.push([id.get(u), id.get(v), s, asm.succ[u] === v ? 1 : 0]);
  return {
    labels: nodes.map(x => g.uniq[x]), edges, ...visibleRoute(pathNodes, id), contigLength: longest.seq.length, total: n, pathTotal: longest.nodes.length, circular: !!longest.circular,
    branch: nodes.map(x => ind[x] > 1 || outd[x] > 1 ? 1 : 0)
  };
}
