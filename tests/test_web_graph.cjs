/* Regression: dense overlap graphs must not send every canvas point to NaN. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../web_demo/index.html'), 'utf8');
const engine = html.match(/<script id="engine" type="text\/plain">([\s\S]*?)<\/script>/)[1];
const context = vm.createContext({ self: {}, performance });
vm.runInContext(engine, context);
const layoutCode = html.slice(html.indexOf('function forceLayout(v) {'), html.indexOf('function drawGraph(progress)'));
const forceLayout = vm.runInNewContext(layoutCode + '; forceLayout');

function check(name, view) {
  assert.ok(view, name + ': graph data exists');
  const points = forceLayout(view);
  assert.equal(points.length, view.labels.length, name + ': every node has a position');
  for (const p of points) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), name + ': finite coordinates');
    assert.ok(Math.abs(p.x) < 100 && Math.abs(p.y) < 100, name + ': positions stay bounded');
  }
  if (points.length > 1) {
    assert.ok(new Set(points.map(p => p.x.toFixed(5) + ',' + p.y.toFixed(5))).size > 1, name + ': nodes do not all collapse');
  }
  if (view.total !== undefined) {
    assert.ok(points.length <= 140, name + ': graph respects the sample limit');
    assert.ok(view.routeNodes.length, name + ': longest contig has a visible node');
    assert.equal(view.routeNodes.length, view.route.length + 1, name + ': route is continuous');
    for (let i = 0; i < view.route.length; i++) {
      const [a,b] = view.route[i];
      assert.equal(a,view.routeNodes[i]);assert.equal(b,view.routeNodes[i+1]);
      assert.ok(view.edges.some(e=>e[0]===a && e[1]===b), name + ': each route step is a real edge');
    }
  }
  console.log('PASS:', name, `(${points.length} nodes, ${view.edges.length} edges)`);
}

const baseline = { genome: 'phix', custom: '', len: 100, cov: 30, err: 0, k: 31, minOv: 31, seed: 42, filter: 'off', clean: false, overlap: true };
for (const [name, options] of [
  ['baseline', {}],
  ['short k', { k: 5 }],
  ['read errors', { err: 1, overlap: false }],
  ['cleaned errors', { err: 1, filter: 'auto', clean: true, overlap: false }],
]) {
  context.params = { ...baseline, ...options };
  const result = vm.runInContext('runOnce(params, {full: true, limit: 140}, () => {})', context);
  check(name + ' De Bruijn', result.dbg.view);
  if (result.dbg.rawView) check(name + ' raw De Bruijn', result.dbg.rawView);
  if (result.ov) check(name + ' overlap', result.ov.view);
}
check('empty graph', { labels: [], edges: [] });
check('single node', { labels: ['A'], edges: [] });
const dense = { labels: Array.from({ length: 140 }, (_, i) => String(i)), edges: [] };
for (let i = 0; i < 140; i++) for (let j = i + 1; j < 140; j++) dense.edges.push([i, j, 1, 0]);
check('complete dense graph', dense);

// The densest component is disconnected from the longest De Bruijn contig.
const disconnected = vm.runInContext(`(() => {
  const E = new Map(['AAAT','AATT','ATTT'].map(e => [e,10]));
  for(const a of 'CG')for(const b of 'CG')for(const c of 'CG')for(const d of 'CG')E.set(a+b+c+d,1);
  return dbgView(E,[{seq:'AAATTT',path:['AAAT','AATT','ATTT']}],140);
})()`,context);
check('contig outside densest component',disconnected);
assert.equal(disconnected.route.length,3);
assert.deepEqual(Array.from(disconnected.routeNodes,i=>disconnected.labels[i]),['AAA','AAT','ATT','TTT']);

// A high-degree overlap hub used to fill the sample before its chosen successor.
const crowded = vm.runInContext(`(() => {
  const g = {uniq:Array.from({length:200},(_,i)=>'read-'+i),edges:[]};
  for(let i=1;i<200;i++)g.edges.push([0,i,31]);
  return overlapView(g,{contigs:[{seq:'A'.repeat(101),nodes:[0,199]}],succ:Array(200).fill(-1)},140);
})()`,context);
check('contig successor after 198 neighbours',crowded);
assert.equal(crowded.route.length,1);
assert.deepEqual(Array.from(crowded.routeNodes,i=>crowded.labels[i]),['read-0','read-199']);

const singleton = vm.runInContext(`overlapView({uniq:['ACGT'],edges:[]},{contigs:[{seq:'ACGT',nodes:[0]}],succ:[-1]},140)`,context);
check('isolated single-read contig',singleton);
assert.equal(singleton.route.length,0);assert.equal(singleton.routeNodes.length,1);

const cycle = vm.runInContext(`overlapView({uniq:['AAA','AAT'],edges:[[0,1,2],[1,0,2]]},{contigs:[{seq:'AAAT',nodes:[0,1],circular:true}],succ:[1,0]},140)`,context);
check('complete circular contig',cycle);
assert.equal(cycle.route.length,2);assert.equal(cycle.routeNodes[0],cycle.routeNodes.at(-1));

// Exercise the actual button callback and canvas drawing, including one-node
// contigs, without requiring the desktop browser automation service.
const drawCode=html.slice(html.indexOf('function drawGraph(progress) {'),html.indexOf('const roG ='));
const clickCode=html.slice(html.indexOf('$("walkBtn").addEventListener("click"'),html.indexOf('$("gcv").addEventListener("mousemove"'));
for (const [name,view] of [['disconnected',disconnected],['crowded',crowded],['singleton',singleton]]) {
  const ops=[],frames=[],listeners={};
  const canvas={clientWidth:800,clientHeight:400,width:800,height:400,getContext:()=>paint};
  const paint={};
  for(const method of ['setTransform','clearRect','beginPath','moveTo','lineTo','stroke','arc','fill'])paint[method]=(...args)=>{
    assert.ok(args.every(Number.isFinite),name+': all canvas coordinates are finite');ops.push([method,...args]);
  };
  const elements={gcv:canvas,gnote:{textContent:''},walkBtn:{addEventListener:(name,fn)=>{listeners[name]=fn;}}};
  const ui=vm.createContext({gview:view,layout:forceLayout(view),gkey:'ov',walkT:null,walkFrame:0,last:{minLen:100},devicePixelRatio:1,
    $:id=>elements[id],css:()=> '#fff',fmt:x=>String(x),performance:{now:()=>0},matchMedia:()=>({matches:true}),
    requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame:()=>{}});
  vm.runInContext(drawCode+'\n'+clickCode,ui);
  listeners.click();assert.equal(frames.length,1,name+': clicking starts the walk');frames.shift()(100);
  assert.ok(ops.some(op=>op[0]==='arc' && op[3]===8),name+': button draws the contig marker');
  assert.ok(elements.gnote.textContent.includes(String(view.contigLength)),name+': real contig length is shown');
  console.log('PASS: walk button renders',name);
}
