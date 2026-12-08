const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'web_demo/index.html'), 'utf8');
const messages = [];
const ctx = vm.createContext({ performance, self: { postMessage: m => messages.push(m) } });
vm.runInContext(fs.readFileSync(path.join(root, 'web_demo/genomes.js'), 'utf8'), ctx);
vm.runInContext(html.match(/<script id="engine" type="text\/plain">([\s\S]*?)<\/script>/)[1], ctx);
const library = ctx.GENOME_LIBRARY;
assert.equal(Object.keys(library).length, 6);
const report = [];
for (const [key, record] of Object.entries(library)) {
  assert.ok(html.includes(`value="${key}"`));
  assert.equal(record.seq.length, record.length);
  assert.equal(record.end - record.start + 1, record.length);
  assert.equal(crypto.createHash('sha256').update(record.seq).digest('hex'), record.sequenceSha256);
  assert.equal((record.seq.match(/N/g) || []).length, record.ambiguous);
  assert.ok(!/[^ACGTN]/.test(record.seq));
  ctx.params = { genome: key, len: 100, cov: 30, err: 0, k: 31, minOv: 31, seed: 42, filter: 'off', clean: false, overlap: true };
  const start = performance.now();
  const result = vm.runInContext('runOnce(params, {full:true,limit:140},()=>{})', ctx, { timeout: 60000 });
  const ms = performance.now() - start;
  assert.equal(result.G, record.length);
  assert.equal(result.reads, Math.round(record.length * .3));
  assert.equal(result.genome.circular, record.topology === 'circular');
  assert.ok(result.dbg.raw.eval.fraction > 80 && result.dbg.raw.eval.fraction <= 100);
  assert.ok(result.dbg.raw.eval.identity >= 99.9);
  assert.ok(result.dbg.view.labels.length > 0 && result.dbg.view.labels.length <= 140);
  assert.ok(result.dbg.view.routeNodes.length > 0);
  assert.equal(result.ov, undefined);
  assert.ok(result.overlapSkipped.includes('4.000'));
  report.push({ key, nt: result.G, reads: result.reads, ms: Math.round(ms), fraction: result.dbg.raw.eval.fraction,
    contigs: result.dbg.raw.eval.contigs, n50: result.dbg.raw.eval.n50 });
  console.log('PASS:', JSON.stringify(report.at(-1)));
}
// The reference N remains intact, but no synthetic read contains it.
assert.equal(library.human_mt.ambiguous, 1);
ctx.ref = library.human_mt.seq;
const mt = vm.runInContext('simulate(ref,30,100,42,0,true)', ctx);
assert.ok(mt.reads.every(s => /^[ACGT]+$/.test(s)));
assert.equal(mt.depth[library.human_mt.seq.indexOf('N')], 0);
// Linear reads stay inside the selected interval; circular junction alignments
// must not be accepted for chromosome excerpts.
ctx.ref = library.human_chr21_100000.seq;
const linear = vm.runInContext('simulate(ref,3,250,42,0,false)', ctx);
assert.ok(linear.starts.every(s => s >= 0 && s + 250 <= ctx.ref.length));
ctx.junction = ctx.ref.slice(-100) + ctx.ref.slice(0,100);
assert.equal(vm.runInContext('align(junction,ref,refIndex(ref,false),false)', ctx), null);
assert.ok(vm.runInContext('align(junction,ref,refIndex(ref,true),true)', ctx));
// A smaller configuration still computes the overlap algorithm on a new genome.
messages.length = 0;
ctx.self.onmessage({data:{type:'run',id:77,p:{genome:'human_mt',len:250,cov:3,err:0,k:31,minOv:31,seed:42,filter:'off',clean:false,overlap:true}}});
assert.ok(!messages.some(m => m.type === 'error'));
assert.ok(messages.at(-1).data.ov);
assert.equal(messages.at(-1).data.overlapSkipped, undefined);
const client = vm.createContext({GENOME_LIBRARY:library});
vm.runInContext(html.slice(html.indexOf('function genomeLen('),html.indexOf('function syncLabels()')),client);
for(const [key,record] of Object.entries(library)) {
  client.params={genome:key};assert.equal(vm.runInContext('genomeLen(params)',client),record.length);
}
// Exercise the same new source note shown by the parameter panel.
const fields=['genome','custom','len','cov','err','k','minOv','seed','filter','clean','overlap'];
const nodes=Object.fromEntries(fields.map(id=>[id,{type:['clean','overlap'].includes(id)?'checkbox':'text',value:'',checked:false}]));
for(const id of ['lenO','covO','errO','kO','minOvO','customBox','readsNote','genomeNote'])nodes[id]={};
const ui=vm.createContext({GENOME_LIBRARY:library,FIELDS:fields,$:id=>nodes[id],fmt:n=>String(n),esc:s=>String(s)});
vm.runInContext(html.slice(html.indexOf('function getForm()'),html.indexOf('const worker =')),ui);
for(const [key,record] of Object.entries(library)) {
  const params={genome:key,custom:'',len:100,cov:30,err:0,k:31,minOv:31,seed:42,filter:'off',clean:false,overlap:true};
  for(const field of fields){nodes[field].value=String(params[field]);nodes[field].checked=Boolean(params[field]);}
  vm.runInContext('syncLabels()',ui);
  assert.ok(nodes.genomeNote.innerHTML.includes(record.accession));
  assert.ok(nodes.genomeNote.innerHTML.includes(record.recordUrl));
  assert.ok(nodes.readsNote.textContent.includes('4.000'));
  if(record.excerpt)assert.ok(nodes.genomeNote.innerHTML.includes(String(record.start)));
}
// Compile all executable page scripts, including the Worker payload bootstrap.
for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
fs.writeFileSync(path.join(root,'output/web_checks/genomes-report.json'),JSON.stringify(report,null,2));
console.log('PASS: N masking, linear boundaries/alignment, overlap fallback, worker message, catalog/form lengths');
