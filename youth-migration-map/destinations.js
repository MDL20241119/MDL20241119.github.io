(() => {
'use strict';
const by=id=>document.getElementById(id), node=(t,c,s)=>{const n=document.createElement(t); if(c)n.className=c;if(s!==undefined)n.textContent=s;return n;},ns='http://www.w3.org/2000/svg';
const svgNode=(tag,attrs)=>{const a=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));return a;};
let figures=Array.from(document.querySelectorAll('.media-grid .media-card')), activePhoto=0;
const photoLabel=by('photo-n');
function photo(i){ if(!figures.length)return;activePhoto=(i+figures.length)%figures.length;const f=figures[activePhoto];figures.forEach(g=>g.classList.toggle('featured-photo',g===f));f.style.order='-1';figures.filter(g=>g!==f).forEach(g=>g.style.order='');if(photoLabel)photoLabel.textContent=(activePhoto+1)+' / '+figures.length+'　'+f.querySelector('img').alt; }
photo(0);by('photo-prev')?.addEventListener('click',()=>photo(activePhoto-1));by('photo-next')?.addEventListener('click',()=>photo(activePhoto+1));
const origin=by('od-origin'),focus=by('od-focus'),rank=by('od-rank'),map=by('od-map'),more=by('od-more'),choice=by('selected');
if(!origin||!focus||!rank||!map)return;
const geo={'44201':[194,233],'40100':[188,210],'40130':[173,218],'43100':[172,245],'01':[525,48],'02':[444,98],'03':[458,130],'04':[455,152],'05':[431,130],'06':[431,151],'07':[445,169],'08':[453,188],'09':[440,181],'10':[421,178],'11':[427,195],'12':[449,209],'13':[435,204],'14':[431,215],'15':[408,155],'16':[374,177],'17':[358,162],'18':[344,178],'19':[410,200],'20':[392,180],'21':[368,193],'22':[395,217],'23':[368,218],'24':[347,230],'25':[344,198],'26':[324,201],'27':[321,218],'28':[302,207],'29':[329,227],'30':[321,243],'31':[279,198],'32':[250,197],'33':[274,215],'34':[242,215],'35':[207,218],'36':[282,238],'37':[269,229],'38':[241,237],'39':[251,253],'40':[178,220],'41':[163,226],'42':[149,232],'43':[176,243],'44':[192,232],'45':[184,262],'46':[167,273],'47':[111,307]};
const outlines='M485 31l22-10 30 9 14 18 24 1 12 21-23 5-21 10-9-9-24-1-12 13-13-4 15-29z M168 218l31-2 15-15 34-11 33 3 26 2 20-10 14-13 10-14 13-5 8 10 25-7 18-18 5-35 13-10 13 4 11 32 7 29-8 29 5 17-15 18-20 2-19-11-10 11-26 6-7 12-22 5-28-13-14 2-26-5-18 6-22-4-30 5-23-3-18 2-15-7z M219 236l16-8 20 1 14-8 21 8 6 10-20 2-23 17-14-3-15-10z M141 223l19-13 23-1 20 12 4 14-10 29-17 18-20-5-9-15 5-16-11-5z M101 312l5-11 11-4 10 4-10 13-10 4z';
const ageElement=by('age'),sexElement=by('sex'),level=by('level');
const number=new Intl.NumberFormat('ja-JP');const sexName={f:'女性',m:'男性',t:'男女計'};
let dataset,selectedCode,expanded=false,signature='';
function params(){
 const k=ageElement?.value||'d20', sex=sexElement?.querySelector('[aria-pressed="true"]')?.dataset.sex||'f';
 const decade=/^d(\d+)$/.exec(k);
 const bins=decade?(Number(decade[1])===90?['90+']:[decade[1]+'-'+(Number(decade[1])+4),(Number(decade[1])+5)+'-'+(Number(decade[1])+9)]):[k];
 return {k,sex,bins,label:ageElement?.selectedOptions?.[0]?.textContent||'20代'};
}
function describe(rows, fromName) {
 const selected=rows.find(i=>i.code===selectedCode)||rows[0];if(!selected)return;
 const from=geo[origin.value], to=geo[selected.code];const art=svgNode('svg',{viewBox:'88 12 510 319','aria-hidden':'true'});art.append(svgNode('path',{class:'jland',d:outlines}));
 for(const p of Object.values(geo))art.append(svgNode('circle',{class:'jpoint',cx:p[0],cy:p[1],r:2.3}));
 if(from&&to){ const dx=to[0]-from[0],dy=to[1]-from[1],distance=Math.hypot(dx,dy),bend=Math.max(15,Math.min(75,distance*.22));
 const mx=(from[0]+to[0])/2, my=(from[1]+to[1])/2;
 const qx=mx+(dy/Math.max(1,distance))*bend,qy=my-(dx/Math.max(1,distance))*bend;
 art.append(svgNode('path',{class:'journey primary',d:'M'+from.join(' ')+' Q'+qx+' '+qy+' '+to.join(' '),pathLength:1,'stroke-width':4.5}));
 art.append(svgNode('circle',{class:'jstart network-ring',cx:from[0],cy:from[1],r:8}),svgNode('circle',{class:'jend network-ring',cx:to[0],cy:to[1],r:8}));
 }
 map.replaceChildren(art,node('figcaption','',fromName+' → '+selected.name+'　'+number.format(selected.count)+'人'));
}
function update(reset=false){
 if(!dataset)return;const {k,sex,bins,label}=params(), range=[origin.value,k,sex].join('/');
 if(reset||range!==signature){selectedCode=null;expanded=false;signature=range}
 const city=origin.value.length===5; const source=(city?dataset.cities:dataset.origins)?.[origin.value];if(!source?.destinations){focus.textContent='この地域のデータはありません';rank.replaceChildren();map.replaceChildren();return;}
 const fromName=origin.selectedOptions[0].textContent;const original=source.source||dataset.source;if(original?.url?.startsWith('https://www.e-stat.go.jp/')){by('od-source').href=original.url;by('od-source').textContent=(origin.value==='44201'?'総務省・参考表2（大分市、10歳刻み）':'総務省・人口移動報告 表8-2')+' ↗';}const list=source.destinations.map(o=>{const a=Number.isFinite(o.ages?.[k]?.[sex])?[o.ages[k][sex]]:bins.map(b=>o.ages?.[b]?.[sex]);return {...o,count:a.every(Number.isFinite)?a.reduce((p,n)=>p+n,0):null};}).filter(o=>Number.isFinite(o.count)).sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code));
 if(!list.length){focus.textContent=origin.value==='44201'?'大分市は10歳刻みで、60歳以上はまとめて公表されています。':'この条件のデータはありません';rank.replaceChildren();map.replaceChildren();more.hidden=true;return;}
 const sum=list.reduce((acc,z)=>acc+z.count,0),top=list[0].count||1;
 if(!list.some(z=>z.code===selectedCode)) selectedCode=list[0].code;
 focus.replaceChildren(node('span','',fromName+' ｜ '+(origin.value==='44201'&&k==='d60'?'60歳以上':label)+'・'+sexName[sex]+(city?'の市外転出':'の県外転出')), node('b','',number.format(sum)),node('span','','人'));
 rank.replaceChildren();
 for(const [i,x] of (expanded?list:list.slice(0,6)).entries()){
  const li=node('li'),b=node('button');b.type='button';b.dataset.dest=x.code;b.setAttribute('aria-pressed',String(x.code===selectedCode));b.append(node('small','',String(i+1)),node('span','',x.name));const bar=node('span','od-bar');bar.setAttribute('aria-hidden','true');const fill=node('i');fill.style.width=(x.count/top*100)+'%';bar.append(fill);b.append(bar,node('strong','',number.format(x.count)+'人'));li.append(b);rank.append(li);
  b.addEventListener('click',()=>{selectedCode=x.code;rank.querySelectorAll('button').forEach(y=>y.setAttribute('aria-pressed',String(y.dataset.dest===selectedCode)));describe(list,fromName);});
 }
 more.hidden=list.length<=6;more.textContent=expanded?'上位6件だけ表示':list.length+'都道府県すべて表示 ↓';more.setAttribute('aria-expanded',String(expanded));describe(list,fromName);
}
origin.addEventListener('change',()=>update(true));more.addEventListener('click',()=>{expanded=!expanded;update();});
let hasNetRendered=!!choice.querySelector('b');
new MutationObserver(()=>{
 if(!hasNetRendered){hasNetRendered=!!choice.querySelector('b');if(dataset)update();return;}
 if(!dataset)return;
 const pin=by('map')?.querySelector('.pin[aria-pressed="true"]')?.dataset.code;
 if(pin&&((level?.value==='pref'&&dataset.origins[pin])||(level?.value==='city'&&dataset.cities?.[pin]))&&origin.value!==pin)origin.value=pin;
 choice.classList.remove('pop');requestAnimationFrame(()=>choice.classList.add('pop'));update();
}).observe(choice,{childList:true});
fetch('destinations.json?v=202512').then(r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{
 if(d.year!==2025||Object.keys(d.origins||{}).length!==9)throw Error();
 dataset=d;
 const names={'35':'山口県','40':'福岡県','41':'佐賀県','42':'長崎県','43':'熊本県','44':'大分県','45':'宮崎県','46':'鹿児島県','47':'沖縄県'};
 const group=node('optgroup');group.label='都道府県';for(const code of Object.keys(d.origins)){const o=node('option','',names[code]||code);o.value=code;group.append(o)}origin.replaceChildren(group);if(Object.keys(d.cities||{}).length){const c=node('optgroup');c.label='市';for(const [code,x] of Object.entries(d.cities)){const o=node('option','',x.name);o.value=code;c.append(o);if(!geo[code]&&geo[x.pref])geo[code]=geo[x.pref];}origin.append(c)}origin.value='44';
 if(d.source?.url?.startsWith('https://www.e-stat.go.jp/')) by('od-source').href=d.source.url;
 update(true);
}).catch(()=>{focus.textContent='転出先データを読み込めませんでした。再読み込みしてください。';});
})();