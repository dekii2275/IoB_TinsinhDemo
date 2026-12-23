// Regression: dense overlap graphs must not send every canvas point to NaN.
import assert from 'node:assert/strict';
import test from 'node:test';
import { dbgView, overlapView } from '../js/engine/graph-view.js';
import { forceLayout, initGraph, setupGraph } from '../js/ui/charts/graph.js';
import { state } from '../js/ui/state.js';
import { fakeDocument, fakeElement, simulate } from './helpers.js';

function check(name, view) {
  assert.ok(view, name + ': graph data exists');
  const points = forceLayout(view);
  assert.equal(points.length, view.labels.length, name + ': every node has a position');
  for (const p of points) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), name + ': finite coordinates');
    assert.ok(Math.abs(p.x) < 100 && Math.abs(p.y) < 100, name + ': positions stay bounded');
  }
  if (points.length > 1) assert.ok(new Set(points.map(p => p.x.toFixed(5) + ',' + p.y.toFixed(5))).size > 1, name + ': nodes do not all collapse');
  if (view.total === undefined) return;
  assert.ok(points.length <= 140, name + ': graph respects the sample limit');
  assert.ok(view.routeNodes.length, name + ': longest contig has a visible node');
  assert.equal(view.routeNodes.length, view.route.length + 1, name + ': route is continuous');
  view.route.forEach(([a, b], i) => {
    assert.equal(a, view.routeNodes[i]); assert.equal(b, view.routeNodes[i + 1]);
    assert.ok(view.edges.some(e => e[0] === a && e[1] === b), name + ': each route step is a real edge');
  });
}

for (const [name, options] of Object.entries({
  'baseline': {}, 'short k': { k: 5 }, 'read errors': { err: 1, overlap: false },
  'cleaned errors': { err: 1, filter: 'auto', clean: true, overlap: false },
})) test(`layout: ${name}`, () => {
  const result = simulate(options);
  check('De Bruijn', result.dbg.view);
  if (result.dbg.rawView) check('raw De Bruijn', result.dbg.rawView);
  if (result.ov) check('overlap', result.ov.view);
});

test('layout: empty, single and complete dense graphs', () => {
  check('empty graph', { labels: [], edges: [] });
  check('single node', { labels: ['A'], edges: [] });
  const dense = { labels: Array.from({ length: 140 }, (_, i) => String(i)), edges: [] };
  for (let i = 0; i < 140; i++) for (let j = i + 1; j < 140; j++) dense.edges.push([i, j, 1, 0]);
  check('complete dense graph', dense);
});

// The densest component is disconnected from the longest De Bruijn contig.
const E = new Map(['AAAT', 'AATT', 'ATTT'].map(e => [e, 10]));
for (const a of 'CG') for (const b of 'CG') for (const c of 'CG') for (const d of 'CG') E.set(a + b + c + d, 1);
const disconnected = dbgView(E, [{ seq: 'AAATTT', path: ['AAAT', 'AATT', 'ATTT'] }], 140);
// A high-degree overlap hub used to fill the sample before its chosen successor.
const hub = { uniq: Array.from({ length: 200 }, (_, i) => 'read-' + i), edges: [] };
for (let i = 1; i < 200; i++) hub.edges.push([0, i, 31]);
const crowded = overlapView(hub, { contigs: [{ seq: 'A'.repeat(101), nodes: [0, 199] }], succ: Array(200).fill(-1) }, 140);
const singleton = overlapView({ uniq: ['ACGT'], edges: [] }, { contigs: [{ seq: 'ACGT', nodes: [0] }], succ: [-1] }, 140);

test('the longest contig is always visible', () => {
  check('contig outside densest component', disconnected);
  assert.equal(disconnected.route.length, 3);
  assert.deepEqual(disconnected.routeNodes.map(i => disconnected.labels[i]), ['AAA', 'AAT', 'ATT', 'TTT']);
  check('contig successor after 198 neighbours', crowded);
  assert.equal(crowded.route.length, 1);
  assert.deepEqual(crowded.routeNodes.map(i => crowded.labels[i]), ['read-0', 'read-199']);
  check('isolated single-read contig', singleton);
  assert.equal(singleton.route.length, 0); assert.equal(singleton.routeNodes.length, 1);
  const cycle = overlapView({ uniq: ['AAA', 'AAT'], edges: [[0, 1, 2], [1, 0, 2]] }, { contigs: [{ seq: 'AAAT', nodes: [0, 1], circular: true }], succ: [1, 0] }, 140);
  check('complete circular contig', cycle);
  assert.equal(cycle.route.length, 2); assert.equal(cycle.routeNodes[0], cycle.routeNodes.at(-1));
});

// The real button callback and canvas drawing, including one-node contigs.
for (const [name, view] of Object.entries({ disconnected, crowded, singleton })) test(`walk button: ${name}`, () => {
  const ops = [], frames = [], paint = {}, notNumeric = ['setLineDash', 'fillText'];
  for (const method of ['setTransform', 'clearRect', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'arc', 'fill', 'save', 'restore', ...notNumeric]) paint[method] = (...args) => {
    if (!notNumeric.includes(method)) assert.ok(args.every(Number.isFinite), 'all canvas coordinates are finite');
    ops.push([method, ...args]);
  };
  const elements = fakeDocument({ gcv: fakeElement({ clientWidth: 800, clientHeight: 400, getContext: () => paint }) });
  document.createElement = () => fakeElement();
  document.body = { appendChild() {} };
  Object.assign(globalThis, {
    getComputedStyle: () => ({ color: '#fff' }), devicePixelRatio: 1, matchMedia: () => ({ matches: true }),
    ResizeObserver: class { observe() {} }, requestAnimationFrame: fn => frames.push(fn), cancelAnimationFrame() {}
  });
  state.last = { minLen: 100, dbg: { view } };
  initGraph(); setupGraph();
  ops.length = 0;
  elements.walkBtn.listeners.click();
  assert.equal(frames.length, 1, 'clicking starts the walk');
  frames.shift()(100);
  assert.ok(ops.some(op => op[0] === 'arc' && op[3] === 8), 'button draws the contig marker');
  assert.ok(elements.gnote.textContent.includes(String(view.contigLength)), 'real contig length is shown');
  state.last = null;
});
