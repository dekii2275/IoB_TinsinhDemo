
(()=>{
const root=document.getElementById('genome-directions');
const ns='http://www.w3.org/2000/svg';
function mark(parent,tag,attrs,text){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text)el.textContent=text;parent.appendChild(el);return el;}
function ring(g,cx,cy,r,accent,dark){
  mark(g,'circle',{cx,cy,r:r-12,fill:'none',stroke:dark?'#243b4b':'#c5d6cf','stroke-width':1});
  const bases=[accent,dark?'#a793ec':'#855bbb',dark?'#f4c479':'#c38739',dark?'#8eb9e8':'#5388a0'];
  for(let i=0;i<120;i++){const a=(i/120)*Math.PI*2;const len=8+(i%7===0?8:0);mark(g,'line',{x1:cx+Math.cos(a)*(r-3),y1:cy+Math.sin(a)*(r-3),x2:cx+Math.cos(a)*(r+len),y2:cy+Math.sin(a)*(r+len),stroke:bases[(i*7+Math.floor(i/9))%4],'stroke-width':3,'stroke-linecap':'round'});}
  mark(g,'circle',{cx,cy,r:r+25,fill:'none',stroke:accent,'stroke-opacity':.2,'stroke-width':1,'stroke-dasharray':'2 8'});
}
function fragments(g,items,accent,dark){for(const [i,item]of items.entries()){const [x,y,a]=item;const q=mark(g,'g',{transform:`translate(${x} ${y}) rotate(${a})`});mark(q,'rect',{x:0,y:0,width:65,height:17,rx:3,fill:dark?'#122d39':'#e1ebe4',stroke:accent,'stroke-opacity':.25,'stroke-width':.6});mark(q,'text',{x:6,y:12,fill:dark?'#a6d3d1':'#30695f','font-family':'monospace','font-size':9,'letter-spacing':1},['ATGCGTA','GATTACA','CGTACGA','TAGGCTC'][i%4]);}}
function draw(stage,dark,accent){stage.style.setProperty('--gd-accent',accent);const svg=stage.querySelector('svg');const g=svg.querySelector('.gd-genome'),f=svg.querySelector('.gd-fragments');g.replaceChildren();f.replaceChildren();if(dark){ring(g,312,238,112,accent,true);fragments(f,[[60,73,-18],[150,105,12],[106,166,-8],[42,230,15],[145,281,-16],[75,339,12],[171,382,-10],[230,56,23],[399,72,11],[430,361,-25]],accent,true);}else{ring(g,635,130,72,accent,false);fragments(f,[[85,48,-14],[197,36,9],[260,83,-15],[99,117,8],[185,155,-10],[89,201,-14],[260,208,11],[273,137,16]],accent,false);}}
const cinema=root.querySelector('#gd-cinema'),editorial=root.querySelector('#gd-editorial');
const a={accent:'#67ead4'},b={accent:'#08796c'};
draw(cinema,true,a.accent);draw(editorial,false,b.accent);
if(globalThis.Tweak){const first=new Tweak({container:cinema,onChange:()=>draw(cinema,true,a.accent)});first.addColorPicker(a,'accent',{label:'Màu nhấn',reference:'--gd-accent'});const second=new Tweak({container:editorial,onChange:()=>draw(editorial,false,b.accent)});second.addColorPicker(b,'accent',{label:'Màu nhấn',reference:'--gd-accent'});}
})();
