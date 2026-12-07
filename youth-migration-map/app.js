(() => {
'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, str) => {const n=document.createElement(tag); if(cls)n.className=cls; if(str!==undefined)n.textContent=str; return n;};
const positions = {'35':[350,74],'40':[239,117],'41':[160,146],'42':[112,197],'43':[216,218],'44':[305,162],'45':[282,278],'46':[201,316],'47':[83,338]};
const major = {
'福岡市':[222,120],'北九州市':[283,100],'久留米市':[214,158],'飯塚市':[251,143],
'佐賀市':[172,165],'唐津市':[146,138],'鳥栖市':[194,146],
'長崎市':[108,215],'佐世保市':[100,167],'諫早市':[132,209],'大村市':[121,188],
'熊本市':[209,216],'八代市':[207,251],'天草市':[166,258],
'大分市':[301,171],'別府市':[288,154],'中津市':[286,127],'日田市':[244,164],
'宮崎市':[293,282],'都城市':[255,304],'延岡市':[298,227],
'鹿児島市':[204,313],'霧島市':[231,294],'鹿屋市':[227,338],
'那覇市':[79,349],'沖縄市':[96,329],'うるま市':[114,318],'浦添市':[90,340],'名護市':[130,308],
'山口市':[356,69],'下関市':[308,86],'宇部市':[340,87],'周南市':[391,65],'岩国市':[415,56],'大牟田市':[185,191],'奄美市':[169,369],'宮古島市':[54,375],'石垣市':[30,376]
};
const svg = '<svg viewBox="0 0 460 405" aria-hidden="true"><path class="grid" d="M0 50H460M0 100H460M0 150H460M0 200H460M0 250H460M0 300H460M0 350H460M60 0V405M120 0V405M180 0V405M240 0V405M300 0V405M360 0V405M420 0V405"/><path class="land" d="M295 88l11-23 10 3 12-13 18-3 13-10 24 2 11 11 23-3 8 10 14 2-18 10-4 13-25 5-14-6-18 11-7-8-19 6-12-7-6 11-10-8zM276 101l-7 15 5 9 17-3 16 8 7 16-8 11-9 2 14 15 7 7-12 12-8 23 1 21-13 22-3 20-19 21-14 14-9 19-20 8-11-8 8-13-2-14-11 7-2 17-18 11-14-10 2-14-9-14 3-22 13-8 6-20 13-8-4-20 3-15-11-13-9 5-11-8 5-14-16 4-5 20-16 13-8 15-12-4 10-24-8-11-18 3 2-13 15-7 1-12-13 4 5-11 18-9 13-16 13 4 21-6 8-8 17 4 12-14 14 5 9-9 13 2 16-10 8 4 10-4zM151 254l9-19 15-8 8 8-4 12-8 18-11-4-10 3zM62 137l9-14-2-17 6-7 8 10-2 14 4 4-5 17-8 3zM67 192l-11 15 8 6 10-10 2-13zM245 361l13-14 4 4-6 24-6 8-5-3zM215 370l12-8 10 7-6 13-14 1z"/><rect x="12" y="289" width="122" height="98" rx="3"/><path class="land" d="M33 373l8-2 2 4-9 4zM54 371l7-4 4 4-3 5-7 1zM160 368l9-6 7 1 2 3-11 8z"/><path class="land" d="M44 361l11-12 14-2 6-10 10 1 15-17-2-7 15-10 9 3-6 13-9 1-5 14-9 2-14 15-16 2-11 12z"/><text x="20" y="305" fill="#a6b4c4" stroke="none" font-size="10">沖縄（別枠）</text></svg>';
const groups = [{key:'all',name:'全年齢',bins:['all']}];
for(let i=0;i<=80;i+=10){const name=i===0?'0〜9歳':i+'代';groups.push({key:'d'+i,name,bins:[i+'-'+(i+4),(i+5)+'-'+(i+9)]});if(i===20) groups.push({key:'20-24',name:'20〜24歳',bins:['20-24']},{key:'25-29',name:'25〜29歳',bins:['25-29']});}
groups.push({key:'d90',name:'90歳以上',bins:['90+']});
const number = new Intl.NumberFormat('ja-JP');
const sign = n => n===null?'—':n>0?'+'+number.format(n):n<0?'−'+number.format(-n):'0';
const tone = n => n>0?'up':n<0?'down':'';
const sum = (area, group, sex, field) => {const vals=group.bins.map(k=>{const v=area.ages?.[k];return field?v?.[field]?.[sex]:v?.[sex];});return vals.every(Number.isFinite)?vals.reduce((a,b)=>a+b,0):null;};
let data, sex='f', active=null;
const rank=$('rank'), map=$('map'), age=$('age'), level=$('level'), sexbar=$('sex');
for(const g of groups){const o=el('option','',g.name);o.value=g.key;age.append(o);} age.value='d20';
const onChoice = (a,g,source) => {active=a.code;render();const replacement=Array.from((source==='map'?map:rank).querySelectorAll('button')).find(n=>n.dataset.code===a.code);replacement?.focus({preventScroll:true});};
const px=(v,max) => 100*v/max+'%';
function render(){
  if(!data)return;
  const g=groups.find(v=>v.key===age.value)||groups[3];
  const rows=data.areas.filter(a=>a.level===level.value).map(a=>({...a,value:sum(a,g,sex)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
  const focus=rows.find(a=>a.code===active)||rows.find(a=>a.value!==null)||rows[0];
  active=focus?.code??null;
  for(const b of sexbar.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.sex===sex);
  map.innerHTML=svg;rank.replaceChildren();
  const cap=Math.max(1,...rows.map(a=>Math.abs(a.value??0)));
  let seq=0;
  for(const a of rows){
    const btn=el('button',tone(a.value));btn.type='button';btn.dataset.code=a.code;btn.setAttribute('aria-pressed',a.code===active);
    btn.append(el('span','n',a.value===null?'—':String(++seq)),el('span','name',a.name));
    const track=el('i','track');track.setAttribute('aria-hidden','true');const bar=el('i','bar');bar.style.setProperty('--w',50*Math.abs(a.value??0)/cap+'%');track.append(bar);btn.append(track,el('b','',sign(a.value)));
    btn.addEventListener('click',()=>onChoice(a,g,'rank'));const li=el('li');li.append(btn);rank.append(li);
    const city=a.level==='city';const xy=city?(major[a.name]??null):positions[a.pref||a.code];
    if(!xy) continue;
    const p=el('button','pin '+tone(a.value)+(city?' city '+(a.code===active?'current':''):''));p.type='button';p.dataset.code=a.code;p.style.left=px(xy[0],460);p.style.top=px(xy[1],405);
    p.setAttribute('aria-pressed',a.code===active);p.setAttribute('aria-label',a.name+' '+sign(a.value)+'人');p.title=a.name+' '+sign(a.value)+' 人';
    p.append(el('span','',a.name.replace(/[県市]$/,'')),el('b','',sign(a.value)));p.addEventListener('click',()=>onChoice(a,g,'map'));map.append(p);
  }
  const d=$('selected');d.replaceChildren();
  if(!focus){d.append(el('span','','該当データなし'));return;}
  d.className='selected '+tone(focus.value);d.append(el('span','',focus.name+' ｜ '+g.name+'・'+({t:'男女計',f:'女性',m:'男性'})[sex]),el('b','',sign(focus.value)),el('strong','',focus.value===null?'未掲載':'人'));
  const ii=sum(focus,g,sex,'inflow'),oo=sum(focus,g,sex,'outflow');
  if(focus.level==='city'&&ii!==null&&oo!==null)d.append(el('span','', '転入 '+number.format(ii)+'人 ／ 転出 '+number.format(oo)+'人'));
}
level.addEventListener('change',()=>{active=null;render();});age.addEventListener('change',render);
sexbar.addEventListener('click',e=>{const b=e.target.closest('button[data-sex]');if(b){sex=b.dataset.sex;render();}});
fetch('data.json').then(r=>{if(!r.ok)throw Error('No data');return r.json();}).then(payload=>{
  if(!Array.isArray(payload.areas)||!payload.areas.length)throw Error('No areas');
  data=payload;$('year').textContent=payload.year;
  const prefectures=payload.areas.filter(a=>a.level==='pref'),g20=groups.find(a=>a.key==='d20');
  const metrics=$('metrics');
  const choices=[
    {label:'20代女性が転出超過の県',count:prefectures.filter(a=>sum(a,g20,'f')<0).length+'/'+prefectures.length,filter:'pref',name:'大分県'},
    {label:'大分県｜20代女性',count:sign(sum(prefectures.find(a=>a.name==='大分県')??{},g20,'f')),filter:'pref',name:'大分県'},
    {label:'福岡市｜20代女性',count:sign(sum(payload.areas.find(a=>a.name==='福岡市')??{},g20,'f')),filter:'city',name:'福岡市'}
  ];
  for(const m of choices){
    const b=el('button',m.count.startsWith('−')?'down':m.count.startsWith('+')?'up':'');
    b.type='button';b.append(el('b','',m.count),el('span','',m.label+' ↗'));
    b.addEventListener('click',()=>{level.value=m.filter;age.value='d20';sex='f';active=payload.areas.find(a=>a.name===m.name)?.code;render();$('selected').scrollIntoView({block:'nearest'});});
    metrics.append(b);
  }
  if(payload.note)$('notes').append(el('p','',payload.note));
  if(payload.notes && Array.isArray(payload.notes)) for(const n of payload.notes) $('notes').append(el('p','',n));
  for(const s of payload.sources||[]){try{const url=new URL(s.url);if(url.protocol!=='https:')continue;const l=el('a','',s.title||url.hostname);l.href=url.href;l.rel='noopener noreferrer';l.target='_blank';const li=el('li');li.append(l);$('sources').append(li);}catch{}}
  render();
}).catch(()=>{$('selected').append(el('span','','データを読み込めませんでした。再読み込みしてください。'));});
})();
