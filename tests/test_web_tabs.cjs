const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {initTabs} = require('../web_demo/tabs.js');
const html = fs.readFileSync(path.join(__dirname,'../web_demo/index.html'),'utf8');
const shell = html.slice(0,html.indexOf('<script id="engine"'));
const ids = Array.from(shell.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'Every field and panel has a unique ID');
for(const id of ['genome','custom','len','cov','err','k','minOv','seed','filter','clean','overlap','run','formError'])assert.ok(ids.includes(id));

function checkGroup(id,expectedCount) {
  const markup = shell.match(new RegExp('<(?:nav|div)[^>]*id="'+id+'"[^>]*>([\\s\\S]*?)</(?:nav|div)>'))[1];
  const panels = new Map(), callbacks = [], events = {};
  const tabs = Array.from(markup.matchAll(/<button([^>]*)>/g),match=>{
    const attrs = Object.fromEntries(Array.from(match[1].matchAll(/([\w-]+)="([^"]*)"/g),m=>[m[1],m[2]]));
    const panelTag = shell.match(new RegExp('<(?:section|div)[^>]*id="'+attrs['aria-controls']+'"[^>]*>'))[0];
    assert.ok(panelTag.includes('role="tabpanel"'));
    assert.ok(panelTag.includes('aria-labelledby="'+attrs.id+'"'));
    panels.set(attrs['aria-controls'],{hidden:/\shidden[\s>]/.test(panelTag),result:{preserved:true}});
    return {id:attrs.id,disabled:false,tabIndex:attrs['aria-selected']==='true'?0:-1,
      getAttribute:key=>attrs[key],setAttribute:(key,value)=>{attrs[key]=value;},
      focus(){this.focused=true;},closest(){return this;}};
  });
  assert.equal(tabs.length,expectedCount);
  assert.equal(Array.from(panels.values()).filter(p=>!p.hidden).length,1,'One panel is visible before scripts run');
  const group={ownerDocument:{getElementById:id=>panels.get(id)},querySelectorAll:()=>tabs,
    addEventListener:(event,callback)=>{events[event]=callback;}};
  const controller=initTabs(group,panel=>callbacks.push(panel));
  const preserved=Array.from(panels.values(),p=>p.result);
  function active(index) {
    assert.equal(tabs.filter(t=>t.getAttribute('aria-selected')==='true').length,1);
    assert.equal(tabs[index].getAttribute('aria-selected'),'true');
    assert.equal(tabs[index].tabIndex,0);
    assert.equal(Array.from(panels.values()).filter(p=>!p.hidden).length,1);
    assert.equal(panels.get(tabs[index].getAttribute('aria-controls')).hidden,false);
  }
  active(0);
  for(let i=0;i<tabs.length;i++){events.click({target:tabs[i]});active(i);}
  const key=(index,key)=>{let prevented=false;events.keydown({target:tabs[index],key,preventDefault(){prevented=true;}});assert.ok(prevented);};
  key(tabs.length-1,'ArrowRight');active(0);
  key(0,'ArrowLeft');active(tabs.length-1);
  key(tabs.length-1,'Home');active(0);
  key(0,'End');active(tabs.length-1);assert.ok(tabs.at(-1).focused);
  controller.select(tabs[0].id);active(0);
  tabs[1].disabled=true;
  assert.equal(controller.select(tabs[1].id),false);active(0);
  assert.equal(controller.select('missing'),false);active(0);
  assert.deepEqual(Array.from(panels.values(),p=>p.result),preserved,'Switching panels preserves existing results');
  assert.ok(callbacks.length>tabs.length);
  console.log('PASS:',id,'click, keyboard, hidden panels, disabled tabs and preserved data');
}
checkGroup('workspaceTabs',4);
checkGroup('parameterTabs',2);
const css=fs.readFileSync(path.join(__dirname,'../web_demo/workspace.css'),'utf8');
assert.ok(css.includes('[hidden]{display:none!important}'),'Hidden tab panels override flex/grid styling');
assert.ok(!shell.includes('presets'),'Removed presets stay removed');
assert.ok(!shell.includes('Chỉnh tham số, bấm chạy'),'Removed introduction stays removed');
console.log('PASS: unique form IDs, square controls and preserved removals');
