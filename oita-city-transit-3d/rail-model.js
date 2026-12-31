'use strict';
/* Local-only imported train schedule on actual N02 centerlines. Nothing is uploaded or persisted. */
(function(root){
 const HEAD=['service_date','trip_id','line','station','arrival','departure'];
 const DAY=[5,6,0], MAX_ROWS=50000;
 function parseCSV(text){
  if(typeof text!=='string'||text.length>5000000)throw Error('CSVが大きすぎます（上限5MB）');
  text=text.replace(/^\uFEFF/,'');let rows=[],row=[],v='',quoted=false,justClosed=false;
  for(let i=0;i<text.length;i++){
   const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){v+='"';i++}else{quoted=false;justClosed=true}}else v+=c;continue}
   if(c==='"'){if(v||justClosed)throw Error('CSV引用符の形式が不正');quoted=true;continue}
   if(c===','||c==='\r'||c==='\n'){row.push(v);v='';justClosed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(x=>x.trim()!==''))rows.push(row);row=[]}continue}
   if(justClosed)throw Error('CSV引用符の形式が不正');v+=c
  }if(quoted)throw Error('CSV引用符が閉じていません');row.push(v);if(row.some(x=>x.trim()!==''))rows.push(row);
  if(!rows.length||rows[0].join(',')!==HEAD.join(','))throw Error('CSVヘッダーがテンプレートと一致しません');
  if(rows.length<3||rows.length>MAX_ROWS+1)throw Error('データ行は2〜50,000行にしてください');return rows.slice(1)
 }
 function clock(v){if(!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v))throw Error('時刻は00:00〜23:59:59で入力');const a=v.split(':').map(Number);return a[0]*3600+a[1]*60+(a[2]||0)}
 function dateDay(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return -1;const d=new Date(v+'T12:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v)return -1;return DAY.indexOf(d.getUTCDay())}
 function distance(a,b){return Math.hypot((a[0]-b[0])*92900,(a[1]-b[1])*111195)}
 function prepareGeometry(raw){
  if(raw.schema!==1||Object.keys(raw.lines).length!==3)throw Error('鉄道線形データ異常');
  const lines={};for(const [name,line]of Object.entries(raw.lines)){
   if(line.spans.length!==line.stations.length-1)throw Error('線路接続異常');
   const spans=line.spans.map((s,i)=>{if(s.from!==line.stations[i]||s.to!==line.stations[i+1]||s.coords.length<3)throw Error('線路順序異常');const p=s.coords,cum=[0];for(let j=1;j<p.length;j++)cum.push(cum.at(-1)+distance(p[j-1],p[j]));return{p,cum,len:cum.at(-1)}});
   for(let i=1;i<spans.length;i++)if(distance(spans[i-1].p.at(-1),spans[i].p[0])>.01)throw Error('線路断線');
   lines[name]={stations:line.stations,spans}
  }return lines
 }
 function path(line,i,j){
  let p=[];const lo=Math.min(i,j),hi=Math.max(i,j);
  for(let k=lo;k<hi;k++)p.push(...line.spans[k].p.slice(p.length?1:0));if(i>j)p.reverse();const cum=[0];for(let k=1;k<p.length;k++)cum.push(cum.at(-1)+distance(p[k-1],p[k]));return{p,cum,len:cum.at(-1)}
 }
 function pointAt(g,m){if(m<=0)return g.p[0];if(m>=g.len)return g.p.at(-1);let l=0,r=g.cum.length-1;while(r-l>1){let k=(l+r)>>1;if(g.cum[k]<=m)l=k;else r=k}const t=(m-g.cum[l])/(g.cum[r]-g.cum[l]);return[g.p[l][0]+(g.p[r][0]-g.p[l][0])*t,g.p[l][1]+(g.p[r][1]-g.p[l][1])*t]}
 function compile(text,lines){
  let days=[[],[],[]],dates=[null,null,null],groups=new Map(),invalid=[];
  for(const [i,row]of parseCSV(text).entries()){
   if(row.length!==6)throw Error('行'+(i+2)+'：列数が6ではありません');
   let [date,id,line,station,arr,dep]=row.map(x=>x.trim());let d=dateDay(date);
   if(d<0)throw Error('行'+(i+2)+'：金・土・日の有効な年月日が必要');
   if(dates[d]&&dates[d]!==date)throw Error('同じ曜日に複数の日付は混在できません');dates[d]=date;
   if(!/^[A-Za-z0-9_.-]{1,64}$/.test(id))throw Error('行'+(i+2)+'：便IDは半角英数字 _.- のみ64文字以内');
   if(!lines[line]||!lines[line].stations.includes(station))throw Error('行'+(i+2)+'：路線・市内駅名が不明');
   let a=clock(arr),b=clock(dep);if(b<a)throw Error('行'+(i+2)+'：発時刻が着時刻より早い');
   let key=date+'|'+id;let g=groups.get(key);if(!g){g={id,line,day:d,date,calls:[]};groups.set(key,g)}
   if(g.line!==line)throw Error('同じ便IDの路線混在は未対応');
   g.calls.push({station,i:lines[line].stations.indexOf(station),a,b})
  }
  for(const t of groups.values()){
   if(t.calls.length<2)throw Error('便 '+t.id+'：市内駅2か所以上が必要');let direction=0;
   t.spans=[];for(let i=1;i<t.calls.length;i++){const a=t.calls[i-1],b=t.calls[i],step=Math.sign(b.i-a.i);
    if(!step||(direction&&step!==direction))throw Error('便 '+t.id+'：駅順序の反転・重複');direction=step;
    if(b.a<=a.b)throw Error('便 '+t.id+'：駅間の正の所要時間が必要');
    const geometry=path(lines[t.line],a.i,b.i);if(geometry.len<=0)throw Error('便 '+t.id+'：有効な線路がありません');
    if(geometry.len/(b.a-a.b)>100)throw Error('便 '+t.id+'：平均速度360km/h超、時刻と駅を確認');
    t.spans.push({geometry,from:a.b,to:b.a,fromName:a.station,toName:b.station})
   }
   t.first=t.calls[0].a;t.last=t.calls.at(-1).b;days[t.day].push(t)
  }
  return {days,dates,tripCount:groups.size}
 }
 function position(t,sec){if(sec<t.first||sec>t.last)return null;for(let i=0;i<t.calls.length;i++){let c=t.calls[i];if(sec>=c.a&&sec<=c.b){let p=i===0?t.spans[0].geometry.p[0]:t.spans[i-1].geometry.p.at(-1);return{p,state:'停車',next:c.station,nextTime:c.b}}if(i<t.spans.length){let x=t.spans[i];if(sec>x.from&&sec<x.to){return{p:pointAt(x.geometry,x.geometry.len*(sec-x.from)/(x.to-x.from)),state:'駅間・線形補間',next:x.toName,nextTime:x.to}}}}return null}
 const api={HEAD,prepareGeometry,compile,position,pointAt,distance};if(typeof module==='object'&&module.exports)module.exports=api;else root.OitaRailModel=api;
})(typeof window==='object'?window:globalThis);
