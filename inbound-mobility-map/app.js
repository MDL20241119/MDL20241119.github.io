'use strict';
const $=id=>document.getElementById(id), format=n=>Number(n).toLocaleString('ja-JP'), ok=n=>typeof n==='number'&&Number.isFinite(n), text=(id,s)=>{$(id).textContent=s}, put=(id,s)=>{$(id).innerHTML=s};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=s=>{try{const u=new URL(s);return u.protocol==='https:'?esc(u.href):'#'}catch{return '#'}};
const source=(d,extra='')=>d?.url?`出典：<a href="${url(d.url)}" target="_blank" rel="noopener">${esc(d.title||'原資料')}</a>${extra?' ｜ '+esc(extra):''}`:esc(extra);
const value=(n,u='')=>ok(n)?format(n)+(u?' '+u:''):'—';
const empty=s=>`<div class="empty">${esc(s)}</div>`;
const array=x=>Array.isArray(x)?x:[];
const rows=x=>array(x?.rows);
const validRows=a=>a.filter(x=>x&&ok(x.value));
const csvRows=(a,filename)=>{if(a.length<2)return;const csv='\uFEFF'+a.map(r=>r.map(x=>{const s=String(x??'');return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n');const b=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=UTF-8'}));const el=document.createElement('a');el.href=b;el.download=filename;el.click();setTimeout(()=>URL.revokeObjectURL(b),1000)};
function csv(id,arr,name){const b=$(id);b.disabled=arr.length<2;b.onclick=()=>csvRows(arr,name)}
function useSource(id,record){put(id,source(record?.source,record?.sourceNote))}
function displayYear(rec){let y=rec?.period??rec?.year;return typeof y==='number'?y+'年':String(y??'')}
function big(n){if(!ok(n))return '—';if(n>=10000){const s=(n/10000).toLocaleString('ja-JP',{maximumFractionDigits:n>=1000000?1:2});return s+'万'}return format(n)}
function trend(n){
const ys=array(n?.years), sets=array(n?.series), all=sets.find(x=>['total','all','japan','ALL','JP','TOTAL'].includes(x.id)||/総数|全体|合計/.test(x.name))||sets[0], last=all?.values?.findLastIndex(ok)??-1;
useSource('national-source',n);text('national-period',ys.length?ys[0]+'–'+ys.at(-1)+'年':'年次データ');
csv('national-csv',[['年',...sets.map(s=>s.name)],...ys.map((y,i)=>[y,...sets.map(s=>s.values?.[i])])],'japan-inbound-by-market.csv');
if(last>=0){const latest=all.values[last], prev=all.values[last-1];text('hero-period',ys[last]+'年｜全国');put('hero-stat',big(latest).replace('万','<small>万人</small>'));if(latest<10000)$('hero-stat').append(Object.assign(document.createElement('small'),{textContent:'人'}));text('hero-delta',`${format(latest)}人${prev>0?' ／ 前年比 '+(latest>=prev?'+':'')+((latest/prev-1)*100).toFixed(1)+'%':''}`)}
if(n?.latestPartial||n?.latest){const p=n.latestPartial||n.latest;put('national-extra',`<div class="notice"><strong>最新の年途中：</strong>${esc(p.period??(p.year+'年1–'+p.months+'月'))} ${esc(value(p.total??p.value,'人'))}${p.note?' ｜ '+esc(p.note):p.status?' ／ 前年同期比 '+esc(p.yoy)+'% ｜ '+esc(p.status):''} ${source(p.source)}${array(p.markets).length?`<details><summary>最新の国・地域別人数と前年同期比</summary>${table(['国・地域','訪日外客数（人）','前年同期比'],p.markets.map(x=>[x.name,value(x.value),ok(x.yoy)?(x.yoy>0?'+':'')+x.yoy.toFixed(1)+'%':'—']))}</details>`:''}</div>`);}
const sel=$('country');
if(!sets.length){sel.replaceChildren(new Option('データなし',''));sel.disabled=true;put('trend-chart',empty('年次データを掲載していません。'));return}
for(const s of sets)if(s.name==null)s.name=s.id;
sel.replaceChildren(...sets.map((s,i)=>new Option(s.name,i)));sel.value=String(sets.indexOf(all));sel.onchange=draw;
draw();
function draw(){const x=sets[+sel.value], V=array(x?.values), L=V.findLastIndex(ok);text('trend-title',x?.name==='全国'||x===all?'日本全体の推移':(x?.name||'')+'からの訪日客');if(L<0){put('trend-kpis','');put('trend-chart',empty('公表値なし'));return}
const prev=V[L-1], y=ys[L], v=V[L], m=Math.max(...V.filter(ok)), mi=V.indexOf(m);
put('trend-kpis',`<span>${esc(y)}年<b>${esc(value(v,'人'))}</b></span>${ok(prev)&&prev>0?`<span>前年比<b>${v>=prev?'+':''}${((v/prev-1)*100).toFixed(1)}%</b></span>`:''}<span>期間内の最多・${esc(ys[mi])}年<b>${esc(value(m,'人'))}</b></span>`);
const W=760,H=250,x0=73,x1=733,y0=206,y1=22,nice=(v)=>{const u=Math.pow(10,Math.floor(Math.log10(v||1)));return Math.ceil(v/u)*u||1}, B=nice(m), X=i=>x0+i*(x1-x0)/Math.max(1,ys.length-1), Y=v=>y0-(y0-y1)*v/B;
const grid=[0,.25,.5,.75,1].map(t=>`<path d="M${x0} ${Y(B*t)}H${x1}" stroke="#3c4436"/><text x="${x0-7}" y="${Y(B*t)+4}" text-anchor="end" class="axis-text">${big(Math.round(B*t))}</text>`).join('');
const ll=ys.map((yr,i)=>i===0||i===ys.length-1||i%Math.ceil(ys.length/8)===0?`<text x="${X(i)}" y="232" text-anchor="middle" class="axis-text">${esc(yr)}</text>`:'').join('');
let cur='', d='';const dots=[];for(let i=0;i<ys.length;i++){if(!ok(V[i])){cur='';continue}d+=(cur?' L':' M')+X(i)+' '+Y(V[i]);cur='x';dots.push(`<circle cx="${X(i)}" cy="${Y(V[i])}" r="${i===L?5:3}" fill="#dcfa66"><title>${esc(ys[i])}年：${format(V[i])}人</title></circle>`)}
put('trend-chart',`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(x.name)}の年次訪日客数">${grid}${ll}<path d="${d}" fill="none" stroke="#dcfa66" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots.join('')}</svg><details><summary>この国・地域の年次データを表で見る</summary>${table(['年','訪日外客数（人）'],ys.map((yr,i)=>[yr,value(V[i])]))}</details>`)
}
}
const scaleColors=['#365238','#5c8649','#90b851','#b9db57','#dcfa66'], cuts=[250000,1000000,3000000,10000000];
const mapColor=n=>ok(n)?scaleColors[cuts.filter(c=>n>=c).length]:'#2a3025';
function table(head,rr){return `<table><thead><tr>${head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rr.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table>`}
function compareRows(a,b){return (b.value??-1)-(a.value??-1)}
function pref(p,g,mode,chosen){
const raw=rows(p), hasVisitors=raw.some(r=>ok(r.visitorCount));mode=mode||(hasVisitors?'visitors':'stay');
const visitors=mode==='visitors', visit=mode==='visit', y24=mode==='y24', estimate=visitors||visit, year=y24?2024:p?.year;
const data=raw.map(r=>({...r, value:visitors?r.visitorCount:visit?r.visitRate:y24?r.value2024:r.value}));
const unit=visitors?'人':visit?'%':p?.unit||'人泊';
const rate=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:2})+'%';
const val=n=>ok(n)?(visit?rate(n):visitors?'約'+big(n)+'人':format(n)+' '+unit):'—', fmt=n=>ok(n)?(visit?rate(n):format(n)):'—';
const mapCuts=visit?[1,3,6,12]:cuts;
chosen=chosen||Number($('pref-select').value)||44;
const switchModes=[...(hasVisitors?[['visitors',(p?.year||'')+'年｜推計訪問者数']]:[]),['stay',(p?.year||'')+'年｜宿泊'],...(raw.some(r=>ok(r.value2024))?[['y24','2024年｜宿泊']]:[]),...(raw.some(r=>ok(r.visitRate))?[['visit',(p?.year||'')+'年｜訪問率']]:[])];
put('map-switch',switchModes.map(([key,name])=>'<button type="button" class="btn" data-mode="'+key+'" aria-pressed="'+(key===mode)+'">'+esc(name)+'</button>').join(''));
$('map-switch').querySelectorAll('button').forEach(b=>b.onclick=()=>{pref(p,g,b.dataset.mode,+$('pref-select').value);$('map-switch').querySelector('[aria-pressed=true]')?.focus()});
const all=(g.length?g:data).map(geo=>{const row=data.find(d=>+d.code===+geo.code)||data.find(d=>d.name===geo.name);return {...geo,...row}}), ranked=all.slice().sort(compareRows), total=validRows(all).reduce((sum,r)=>sum+r.value,0), sel=$('pref-select');
text('map-heading',visitors?'訪日客の都道府県別訪問者数（推計）':visit?'訪日客の都道府県訪問率':p?.metric||'外国人延べ宿泊者数');text('pref-period',(year?year+'年｜':'')+'47都道府県');
put('pref-source',source(estimate?p?.visitSource:p?.source,estimate?'同じ旅行者が複数県を訪問。クルーズ客除外。':p?.sourceNote));csv('pref-csv',[['都道府県コード','都道府県','2025年 外国人延べ宿泊者数（人泊）','2024年 外国人延べ宿泊者数（人泊）','2025年 訪日客の訪問率（%）','2025年 訪日客の訪問者数（推計・人）'],...raw.map(d=>[d.code,d.name,d.value,d.value2024,d.visitRate,d.visitorCount])],'japan-inbound-prefecture.csv');
if(!all.length){put('japanmap',empty('都道府県データを掲載していません。'));return}
sel.replaceChildren(...all.map(a=>new Option(a.name,a.code)));sel.value=String(all.find(x=>+x.code===chosen)?.code??all[0].code);sel.onchange=()=>select(+sel.value);
if(g.length){const paths=all.map(a=>`<path id="pref-${+a.code}" class="prefshape" ${+a.code===47?'transform="translate(320 290) scale(.48)"':''} role="button" tabindex="0" aria-pressed="false" aria-label="${esc(a.name)}：${esc(val(a.value))}" fill="${(ok(a.value)?scaleColors[mapCuts.filter(c=>a.value>=c).length]:'#2a3025')}" d="${a.d??''}"><title>${esc(a.name)}：${esc(val(a.value))}</title></path>`).join('');
put('japanmap',`<svg viewBox="245 -20 800 880" aria-label="都道府県別のデータ地図"><defs><clipPath id="landcut"><rect x="255" y="-10" width="789" height="895"/></clipPath></defs><g clip-path="url(#landcut)">${paths}</g><g aria-hidden="true" pointer-events="none"><rect x="310" y="721" width="196" height="133" fill="none" stroke="#63705b" stroke-width="2" stroke-dasharray="5 5"/><text x="314" y="713" class="axis-text" style="font-size:28px">沖縄（別枠）</text></g></svg>`);
$('japanmap').querySelectorAll('path[data-code],path.prefshape').forEach(el=>{let f=()=>select(+el.id.slice(5),true);el.onclick=f;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f()}}});
}else put('japanmap',empty('地図は現在表示できません。都道府県の選択欄と下の表をご利用ください。'));
put('map-scale',`<span>少ない</span><span class="scale-swatches">${scaleColors.map(c=>`<i style="background:${c}"></i>`).join('')}</span><span>多い</span>${data.length?' <span>｜ 区切り '+(visit?'1%・3%・6%・12%':'25万・100万・300万・1,000万'+esc(unit))+'</span>':''}`);
put('pref-ranking',ranked.filter(a=>ok(a.value)).slice(0,5).map((a,i)=>`<div class="rankrow"><span>${i+1}</span><button type="button" data-pref="${+a.code}">${esc(a.name)}</button><b>${esc(visit?fmt(a.value):big(a.value))}</b></div>`).join('')||empty('公表値なし'));
$('pref-ranking').querySelectorAll('button').forEach(b=>b.onclick=()=>select(+b.dataset.pref,true));
put('pref-table',table(['順位','都道府県',unit],ranked.map((a,i)=>[ok(a.value)?(estimate?(a.visitRank??i+1):i+1):'—',a.name,fmt(a.value)])));
select(+sel.value);
function select(code){const a=all.find(d=>+d.code===code);if(!a)return;sel.value=String(code);text('pref-name',a.name);text('pref-value',val(a.value));const rank=estimate?(a.visitRank??ranked.indexOf(a)+1):ranked.indexOf(a)+1;const p0=ranked.find(x=>+x.code===code);const prev=p0?.previousValue??p0?.prevValue??p0?.value2024;
text('pref-meta',visitors?(ok(a.value)?'約 '+format(a.value)+'人（推計） ／ 47都道府県中 '+rank+'位':'公表値なし'):visit?(ok(a.value)?'47都道府県中 '+rank+'位 ／ 訪日客がこの県を訪れた割合':'公表値なし'):ok(a.value)&&total>0?`47都道府県中 ${rank}位 ／ 47都道府県合計の ${(a.value/total*100).toFixed(1)}%${!y24&&ok(prev)&&prev>0?' ／ 前年比 '+(a.value>=prev?'+':'')+((a.value/prev-1)*100).toFixed(1)+'%':''}`:'公表値なし');$('japanmap').querySelectorAll('.prefshape').forEach(el=>el.setAttribute('aria-pressed',String(el.id==='pref-'+code)))}
}
function bars(a,u='',opt={}){const ar=validRows(a), max=Math.max(1,...ar.map(x=>x.value));return ar.length?ar.map(x=>`<div class="barrow${x.name==='大分県'?' hot':''}" title="${esc(value(x.value,u))}"><span>${esc(x.name)}</span><span class="track" aria-hidden="true"><i style="width:${Math.max(0,x.value/max*100)}%"></i></span><b>${format(x.value)}</b></div>`).join(''):empty(opt.empty||'掲載できる公表値がありません。')}
function locale(id,d){
const headline=g=>g?'合計 '+value(g,d.unit):'';
if(id==='kyushu'&&ok(d?.total))$('kyushu-period').title=headline(d.total);

const unit=d?.unit||'人泊', ys=array(d?.years), sets=array(d?.series).length?array(d?.series):rows(d).filter(r=>Array.isArray(r.values)), ym=d?.byYear??(ys.length&&sets.length?Object.fromEntries(ys.map((y,i)=>[y,sets.map(s=>({name:s.name,value:s.values?.[i]}))])):null), years=ym?Object.keys(ym).sort():[], sl=$(id+'-year');if(years.length&&sl){$(id+'-year-lab').hidden=false;sl.replaceChildren(...years.map(y=>new Option(y+'年',y)));sl.value=String(d.year||years.at(-1));sl.onchange=()=>draw(sl.value)}
draw(d?.year||years.at(-1));
function draw(year){const a=ym?array(ym[year]):rows(d), k=validRows(a).sort(compareRows), suffix=d?.basis??d?.note??'';
text(id+'-period',[year?String(year).replace(/年$/,'')+'年':displayYear(d),id==='kyushu'&&ok(d?.total)?'九州7県 合計 '+value(d.total,unit):unit].filter(Boolean).join('｜'));put(id+'-bars',bars(k.slice(0,14),unit)+(suffix?`<p class="notice">${esc(suffix)}</p>`:''));
useSource(id+'-source',d);
const summary=d?.latest;
if(summary&&ok(summary.value))$(id+'-bars').insertAdjacentHTML('beforeend',`<div class="notice"><strong>最新：${esc(summary.period??'')}</strong> ${esc(value(summary.value,summary.unit??unit))}${ok(summary.yoy)?' ／ 前年同期比 '+(summary.yoy>0?'+':'')+summary.yoy.toFixed(1)+'%':''}<br>${esc(summary.note??'')}${summary.source?'<br>'+source(summary.source):''}</div>`);
const extra=array(d?.detailRows);if(extra.length&&extra[0]&&'name' in extra[0]&&'value' in extra[0])$(''+id+'-bars').insertAdjacentHTML('beforeend',`<details><summary>${esc(d.year)}年｜国・地域別の詳しい内訳</summary><p class="source-inline">従業者10人以上の施設。合計 ${esc(value(d.detailTotal,unit))}。 ${source(d.detailSource)}</p>${table(['国・地域',unit],validRows(extra).sort(compareRows).map(x=>[x.name,value(x.value)]))}</details>`);
const records=ym?years.flatMap(y=>array(ym[y]).map(x=>[y,x.name,x.value,unit,'国・地域別時系列（従業者10人以上の施設）'])):k.map(x=>[year,x.name,x.value,unit,'全施設・県別']);
if(extra.length)records.push(...extra.map(x=>[d.year,x.name,x.value,unit,'詳細集計・国籍別（従業者10人以上の施設）']));csv(id+'-csv',[['年','都道府県または国・地域','数値','単位','集計対象'],...records],`japan-inbound-${id}.csv`);
}}
function cities(d){const a=validRows(array(d?.cities)).sort(compareRows);if(!a.length)return;const unit='人泊';put('oita-cities',`<article class="panel secondary"><div class="panel-head"><div><span class="micro">${esc(d.cityYear??d.year)}年｜外国人延べ宿泊者数</span><h3>大分県内で、どこに泊まった？</h3></div></div><div class="bars">${bars(a.slice(0,6),unit)}</div><p class="notice">大分県の調査。従業者10人以上の宿泊施設が対象。市町村間を移動した人数ではありません。</p><div class="insidefoot"><div>${source(d.citySource,ok(d.cityTotal)?'県内合計 '+value(d.cityTotal,unit):'')}</div><button class="btn" id="oita-city-csv" type="button">大分・市町村 CSV</button></div></article>`);csv('oita-city-csv',[['年','市町村・地域','外国人延べ宿泊者数（人泊）'],...a.map(x=>[d.cityYear??d.year,x.name,x.value])],'japan-inbound-oita-cities.csv')}
function flows(d,gateway,geo){
const unit=d?.unit||'', ii=array(d?.inbound), oo=array(d?.outbound), ins=validRows(ii).sort(compareRows), outs=validRows(oo).sort(compareRows);
if(d?.metric)text('flow-heading',d.metric);text('flow-period',[displayYear(d),unit].filter(Boolean).join('｜')||'移動のデータ');
const fi=ins.find(x=>x.name==='福岡県'),fo=outs.find(x=>x.name==='福岡県');const focus=fi&&fo&&d.inboundTotal>0&&d.outboundTotal>0?'県をまたぐ移動では、大分に来る前の '+(fi.value/d.inboundTotal*100).toFixed(1)+'%、大分を出た後の '+(fo.value/d.outboundTotal*100).toFixed(1)+'% が福岡県。':'';
if(ins.length||outs.length){put('flow-body',`${flowMap(geo,ins,outs,d.inboundTotal,d.outboundTotal,unit)}${focus?'<p class="flow-takeaway">'+esc(focus)+'</p>':''}<div class="flowgrid"><div class="flowcol"><h4>大分に来る前 <span class="arrow" aria-hidden="true">↘</span></h4><div class="bars">${bars(ins.slice(0,10),unit)}</div></div><div class="flowmid"><small>経由・滞在</small>大分</div><div class="flowcol"><h4><span class="arrow" aria-hidden="true">↗</span> 大分を出た後</h4><div class="bars">${bars(outs.slice(0,10),unit)}</div></div></div><details><summary>すべての公表区間を表で見る</summary>${table(['区間','地域',unit],[...ins.map(x=>['大分の前',x.name,value(x.value)]),...outs.map(x=>['大分の後',x.name,value(x.value)])])}</details>`)}
else put('flow-body',empty('大分の前後に訪れた地域を特定できる数値は、このページにはまだ掲載していません。入国地や国籍から国内の移動経路を推定していません。'));
const notes=[d?.note,d?.limits].filter(Boolean);put('flow-note',notes.map(s=>`<p class="notice">${esc(s)}</p>`).join(''));useSource('flow-source',d);
csv('flow-csv',[['年','方向','都道府県・地域','数値','単位'],...ins.map(x=>[d.year,'大分へ',x.name,x.value,unit]),...outs.map(x=>[d.year,'大分から',x.name,x.value,unit])],'japan-inbound-oita-flow.csv');
if(array(d?.gatewayIn).length||array(d?.gatewayOut).length){
const a=validRows(d.gatewayIn), b=validRows(d.gatewayOut);
put('gateway',`<article class="panel secondary"><div class="panel-head"><div><span class="micro">${esc(displayYear(d))}｜${esc(unit)}</span><h3>どの空港・港から大分へ？</h3></div></div><div class="dual"><div class="flowcol"><h4>大分が最初の訪問先｜${esc(value(d.gatewayInTotal))}</h4><div class="bars">${bars(a,unit)}</div></div><div class="flowcol"><h4>大分が最後の訪問先｜${esc(value(d.gatewayOutTotal))}</h4><div class="bars">${bars(b,unit)}</div></div></div><p class="notice">左は入国した空港・港、右は出国した空港・港。最初または最後の訪問先が大分の場合に限った推計です。</p><div class="insidefoot"><div>${source(d.source)}</div><button class="btn" id="gateway-csv" type="button">空港・港 CSV</button></div></article>`);
csv('gateway-csv',[['年','方向','空港・港','数値','単位'],...a.map(x=>[d.year,'入国→大分',x.name,x.value,unit]),...b.map(x=>[d.year,'大分→出国',x.name,x.value,unit])],'japan-inbound-oita-gateways.csv')
}
}
function flowMap(geo,ins,outs,inTotal,outTotal,unit){
if(!geo.length)return '';
const rg=geo.filter(x=>x.code>=35&&x.code<=46);
const centers={'福岡県':[334,651],'熊本県':[340,697],'長崎県':[290,680],'佐賀県':[306,658],'宮崎県':[380,721],'鹿児島県':[324,749],'大分県':[374,662]};
const c=centers['大分県'];
const curves=(arr,rev)=>arr.filter(x=>centers[x.name]).slice(0,4).map((x,i)=>{const p=centers[x.name], delta=[p[0]-c[0],p[1]-c[1]], ct=[(p[0]+c[0])/2+(rev?-1:1)*delta[1]*.31,(p[1]+c[1])/2-(rev?-1:1)*delta[0]*.31];const start=rev?c:p,end=rev?p:c;return `<path d="M${start.join(' ')} Q${ct.join(' ')} ${end.join(' ')}" fill="none" stroke="${rev?'#8cebd3':'#dcfa66'}" stroke-width="${i===0?4:i===1?2.7:1.35}" opacity=".94" marker-end="url(#${rev?'outarr':'inarr'})"><title>${esc(rev?'大分県 → '+x.name:x.name+' → 大分県')}：${format(x.value)} ${esc(unit)}</title></path>`}).join('');
return `<div class="flowviz"><div class="flowmap"><svg role="img" aria-label="九州で大分の前後に訪れた県の主な流れ。黄緑が大分行き、青緑が大分発。" viewBox="267 601 166 167"><defs><marker id="inarr" viewBox="0 0 6 6" markerWidth="4.5" markerHeight="4.5" refX="4.6" refY="3" orient="auto"><path d="M0 0 6 3 0 6Z" fill="#dcfa66"/></marker><marker id="outarr" viewBox="0 0 6 6" markerWidth="4.5" markerHeight="4.5" refX="4.6" refY="3" orient="auto"><path d="M0 0 6 3 0 6Z" fill="#8cebd3"/></marker></defs>${rg.map(x=>`<path d="${x.d}" fill="${x.code===44?'#465738':'#2d3b2c'}" stroke="#131810" stroke-width=".65" fill-rule="evenodd"/>`).join('')}${curves(ins,false)}${curves(outs,true)}${Object.entries(centers).map(([name,p])=>`<text x="${p[0]}" y="${p[1]+10}" text-anchor="middle" fill="${name==='大分県'?'#f4ffb0':'#eef3e8'}" style="font-size:${name==='大分県'?8:5.3}px;font-weight:800;paint-order:stroke;stroke:#182118;stroke-width:1.3px">${esc(name.replace(/県$/,''))}</text>`).join('')}</svg></div><div class="flow-kpis"><div><span><i></i>県外から大分へ</span><b class="nums">${esc(value(inTotal))}</b></div><div><span><i></i>大分から県外へ</span><b class="nums">${esc(value(outTotal))}</b></div><p>九州内の上位区間を表示。線は道路・鉄道のルートではありません。</p></div></div>`;
}
function refs(d){const list=[...array(d?.sources),...['national','pref','kyushu','oita','flow','gateway'].flatMap(k=>[d?.[k]?.source,d?.[k]?.visitSource,d?.[k]?.detailSource,d?.[k]?.latest?.source,d?.[k]?.citySource]).filter(Boolean)], unique=[...new Map(list.filter(x=>x?.url).map(x=>[x.url,x])).values()];put('sources-list',`<ul>${unique.map(x=>`<li><a href="${url(x.url)}" target="_blank" rel="noopener">${esc(x.title||x.url)}</a>${x.note?'：'+esc(x.note):''}</li>`).join('')}<li><a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth（地図境界）</a>・<a href="https://github.com/miruky/nihonmap">nihonmap（形状の簡略化）</a>・<a href="GEOGRAPHY-LICENSE.txt">利用条件</a></li></ul><p>訪日外客数・延べ宿泊者数・旅客流動は、対象・単位・調査方法が異なります。数字どうしの単純比較や合算はできません。地図は比較のための簡略図で、一部離島は省略しています。</p>${d?.national?.definition?'<p>訪日外客数：'+esc(d.national.definition)+'</p>':''}`)}
function init(d,g){trend(d.national);pref(d.pref,g);locale('kyushu',d.kyushu);locale('oita',d.oita);cities(d.oita);flows(d.flow,d.gateway,g);refs(d)}
async function load(p,fallback){try{const r=await fetch(p);if(!r.ok)throw Error(String(r.status));return await r.json()}catch{return fallback}}
Promise.all([load('data.json',{}),load('geography.json',[])]).then(([d,g])=>init(d,g));
const sections=[...document.querySelectorAll('.chapter-nav a')];if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){sections.forEach(l=>l.classList.toggle('on',l.hash==='#'+e.target.id))}}),{rootMargin:'-25% 0px -55% 0px'});sections.forEach(a=>{const s=document.querySelector(a.hash);if(s)observer.observe(s)})}
