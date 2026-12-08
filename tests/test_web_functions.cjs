const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'web_demo/index.html'),'utf8');
const messages=[];
const engine=vm.createContext({self:{postMessage:m=>messages.push(m)},performance});
vm.runInContext(html.match(/<script id="engine" type="text\/plain">([\s\S]*?)<\/script>/)[1],engine);
const defaults={genome:'phix',custom:'',len:100,cov:30,err:0,k:31,minOv:31,seed:42,filter:'off',clean:false,overlap:true};
const custom=vm.runInContext('randomSeq(300,mulberry32(7))',engine);
const report={scenarios:[],sweeps:[],checks:[]};
function checkMetric(result) {
  for(const field of ['nodes','edges','branching','components'])assert.ok(Number.isInteger(result.stats[field])&&result.stats[field]>=0,field);
  for(const field of ['contigs','n50','total','unaligned'])assert.ok(Number.isInteger(result.eval[field])&&result.eval[field]>=0,field);
  assert.ok(result.eval.fraction>=0&&result.eval.fraction<=100);
  assert.ok(result.eval.identity===null||(result.eval.identity>=95&&result.eval.identity<=100));
  assert.ok(result.eval.unaligned<=result.eval.contigs);
  if(!result.eval.contigs)assert.equal(result.eval.n50,0);
}
const runs=new Map();
for(const [name,options] of [
  ['baseline',{}],['coverage-3x',{cov:3}],['reads-50nt',{len:50,cov:10}],
  ['k-5',{k:5,overlap:false}],['k-81',{k:81,overlap:false}],
  ['error-1pct',{err:1,overlap:false}],['error-1pct-clean',{err:1,filter:'auto',clean:true,overlap:false}],
  ['error-1pct-manual-filter',{err:1,filter:'5',clean:true,overlap:false}],
  ['error-1pct-trim-only',{err:1,clean:true,overlap:false}],
  ['repeat-k31',{genome:'repeat',overlap:false}],['repeat-k71',{genome:'repeat',k:71,overlap:false}],
  ['phix-1000',{genome:'phix1000'}],['custom-300',{genome:'custom',custom}],
  ['overlap-off',{overlap:false}],['filtered-empty',{cov:1,err:5,filter:'8',clean:true,overlap:false}],
]) {
  engine.params={...defaults,...options};
  const result=vm.runInContext('runOnce(params,{full:true,limit:140},()=>{})',engine);
  checkMetric(result.dbg.raw);if(result.dbg.clean)checkMetric(result.dbg.clean);if(result.ov)checkMetric(result.ov);
  assert.equal(result.reads,Math.max(1,Math.round(result.G*engine.params.cov/engine.params.len)));
  assert.equal(result.depth.length,360);assert.equal(Boolean(result.ov),engine.params.overlap);
  const final=result.dbg.clean||result.dbg.raw;
  report.scenarios.push({name,reads:result.reads,G:result.G,minLen:result.minLen,contigs:final.eval.contigs,n50:final.eval.n50,
    fraction:final.eval.fraction,identity:final.eval.identity,rawFraction:result.dbg.raw.eval.fraction,
    threshold:result.dbg.threshold,overlap:result.ov?{contigs:result.ov.eval.contigs,n50:result.ov.eval.n50,fraction:result.ov.eval.fraction}:null});
  runs.set(name,result);console.log('PASS: simulation',name);
}
const baseline=runs.get('baseline');
for(const value of [baseline.dbg.raw,baseline.ov]){
  assert.equal(value.eval.contigs,1);assert.equal(value.eval.n50,5386);assert.equal(value.eval.fraction,100);assert.equal(value.eval.identity,100);
}
assert.ok(runs.get('error-1pct-clean').dbg.clean.eval.fraction>runs.get('error-1pct').dbg.raw.eval.fraction);
assert.equal(runs.get('custom-300').minLen,60);
const withoutTimes=r=>JSON.stringify(r,(key,value)=>['time','cleanTime'].includes(key)?undefined:value);
engine.params={...defaults};
assert.equal(withoutTimes(vm.runInContext('runOnce(params,{full:true,limit:140},()=>{})',engine)),withoutTimes(baseline));
report.checks.push('Same seed reproduces the same reads, graphs and assembly metrics; baseline reconstructs all 5,386 nt.');

// Run the real worker message handler and every parameter list exposed by the UI.
vm.runInContext(html.slice(html.indexOf('const SWEEP ='),html.indexOf('const UNIT =')),engine);
const sweepValues=vm.runInContext('SWEEP',engine);
for(const param of ['k','cov','err','len']) {
  messages.length=0;
  engine.self.onmessage({data:{type:'sweep',id:123,param,values:sweepValues[param],p:{...defaults,genome:'phix1000',cov:10}}});
  assert.ok(!messages.some(m=>m.type==='error'));
  const points=messages.filter(m=>m.type==='point');assert.equal(points.length,sweepValues[param].length);
  assert.ok(points.some(p=>!p.skip));assert.equal(messages.at(-1).type,'sweepDone');
  for(const p of points.filter(p=>!p.skip))for(const data of [p.dbg,p.ov].filter(Boolean))for(const value of Object.values(data))assert.ok(Number.isFinite(value));
  report.sweeps.push({param,total:points.length,computed:points.filter(p=>!p.skip).length});console.log('PASS: worker sweep',param);
}
messages.length=0;
engine.self.onmessage({data:{type:'sweep',id:124,param:'len',values:[50,75,100,125,150,200,250],p:{...defaults,genome:'custom',custom:custom.slice(0,200),k:81,minOv:77}}});
const bounds=messages.filter(m=>m.type==='point');
assert.deepEqual(bounds.map(m=>m.skip?m.v:null).filter(Boolean),[50,75,250]);
assert.ok(bounds.filter(m=>!m.skip).every(m=>m.dbg&&m.ov));
messages.length=0;engine.self.onmessage({data:{type:'run',id:125,p:{...defaults,k:121}}});
assert.equal(messages.at(-1).type,'error');assert.equal(messages.at(-1).id,125);
report.checks.push('Worker skips impossible read lengths and returns structured errors for invalid k.');

// Form parsing, validation and submission use the actual client functions.
const fields=['genome','custom','len','cov','err','k','minOv','seed','filter','clean','overlap'];
const elements=Object.fromEntries(fields.map(id=>[id,{type:['clean','overlap'].includes(id)?'checkbox':'text'}]));
for(const id of ['run','bar','formError','sweepP','sweepBtn','sweepStatus','sweepDesc'])elements[id]={value:'',textContent:'',style:{},disabled:false};
const posted=[];
const client=vm.createContext({FIELDS:fields,$:id=>elements[id],worker:{postMessage:m=>posted.push(m)},runId:0,
  lastParams:null,sweepState:null,localStorage:{setItem(){}},setMobileControls(){},drawSweep(){},fmt:x=>String(x)});
vm.runInContext(html.slice(html.indexOf('function getForm()'),html.indexOf('function syncLabels()'))+
  html.slice(html.indexOf('function validate('),html.indexOf('// ------------------------------------------------------------ vòng bộ gen'))+
  html.slice(html.indexOf('const SWEEP ='),html.indexOf('function drawSweep()')),client);
function form(p){for(const id of fields){elements[id].value=String(p[id]);elements[id].checked=Boolean(p[id]);}}
function parsed(){return vm.runInContext('getForm()',client);}
function validation(){return vm.runInContext('validate(getForm())',client);}
form({...defaults,genome:'custom',custom:'acgt \n'.repeat(50)});assert.equal(parsed().custom,'ACGT'.repeat(50));assert.equal(validation(),'');
form({...defaults,genome:'custom',custom:'ACGT'.repeat(50)+'NNN'});assert.ok(validation());assert.ok(parsed().custom.endsWith('NNN'));
for(const options of [{genome:'custom',custom:'ACGT'},{genome:'custom',custom:'A'.repeat(20001)},{k:121},{seed:-1},{seed:1.5},{minOv:120}]){
  form({...defaults,...options});assert.ok(validation(),JSON.stringify(options));
}
form({...defaults,overlap:false,minOv:120});assert.equal(validation(),'');
form({...defaults});posted.length=0;vm.runInContext('run()',client);assert.equal(posted.length,1);assert.equal(posted[0].type,'run');assert.equal(elements.run.disabled,true);
form({...defaults,k:121});vm.runInContext('run()',client);assert.equal(posted.length,1);assert.ok(elements.formError.textContent.includes('k'));
form({...defaults,k:81,len:40,minOv:31});elements.sweepP.value='cov';posted.length=0;vm.runInContext('startSweep()',client);assert.equal(posted.length,0);assert.ok(elements.formError.textContent);
elements.sweepP.value='len';vm.runInContext('startSweep()',client);assert.equal(posted.length,1);assert.equal(elements.formError.textContent,'');
form({...defaults,minOv:120});elements.sweepP.value='k';vm.runInContext('startSweep(false)',client);assert.equal(posted.at(-1).p.overlap,false);
report.checks.push('Input parsing, invalid DNA/k/seed/overlap, run submission and sweep validation pass.');
console.log('PASS: form parsing, validation, simulation submission and sweep submission');
fs.mkdirSync(path.join(root,'output/web_checks'),{recursive:true});
fs.writeFileSync(path.join(root,'output/web_checks/functions-report.json'),JSON.stringify(report,null,2));
console.log('PASS: all functional checks; report saved in output/web_checks/functions-report.json');
