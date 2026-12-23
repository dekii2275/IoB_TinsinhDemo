const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../..');

async function main() {
const { runOnce } = await import(pathToFileURL(path.join(root, 'frontend/js/engine/pipeline.js')));
const defaults = {genome:'phix',custom:'',len:100,cov:30,err:0,k:31,minOv:31,seed:42,filter:'off',clean:false,overlap:true};
const cases = [
  ['baseline', {}],
  ['k5', {k:5,overlap:false}],
  ['k81', {k:81,overlap:false}],
  ['coverage2', {cov:2,overlap:false}],
  ['error1_raw', {err:1,overlap:false}],
  ['error1_clean_only', {err:1,clean:true,overlap:false}],
  ['error1_filtered_clean', {err:1,filter:'auto',clean:true,overlap:false}],
  ['repeat_k31', {genome:'repeat',overlap:false}],
  ['repeat_k71', {genome:'repeat',k:71,overlap:false}]
];
const report = [];
for (const [name, overrides] of cases) {
  const params = {...defaults, ...overrides};
  const r = runOnce(params, {full:true,limit:140}, () => {});
  const pick = x => ({...x.stats,...x.eval});
  const record = {name,params,reads:r.reads,unique:r.unique,uncovered:r.uncovered,
    observations:r.dbg.obs,distinct:r.dbg.distinct,threshold:r.dbg.threshold,
    raw:pick(r.dbg.raw),clean:r.dbg.clean && pick(r.dbg.clean),overlap:r.ov && pick(r.ov)};
  report.push(record);
  console.log(JSON.stringify({name,reads:r.reads,unique:r.unique,threshold:r.dbg.threshold,
    raw:record.raw,clean:record.clean,overlap:record.overlap}));
}
const base = report[0];
assert.equal(base.raw.contigs,1);assert.equal(base.raw.n50,5386);
assert.equal(base.raw.fraction,100);assert.equal(base.raw.identity,100);
assert.equal(base.overlap.fraction,100);assert.equal(base.overlap.identity,100);
assert.equal(report.find(x=>x.name==='k5').raw.contigs,0);
const noisy=report.find(x=>x.name==='error1_raw');
const cleaned=report.find(x=>x.name==='error1_filtered_clean');
assert.ok(cleaned.clean.fraction>noisy.raw.fraction);
fs.writeFileSync(path.join(__dirname,'web_scenarios_verified.json'),JSON.stringify({
  checkedAt:new Date().toISOString(),method:'Node importing the exact engine module used by the web Worker (frontend/js/engine/pipeline.js); UI not exercised',cases:report
},null,2));
console.log('PASS: presentation scenario checks');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
