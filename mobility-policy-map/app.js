'use strict';
(async()=>{
  const $=id=>document.getElementById(id);
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const official=u=>{try{const x=new URL(u);return x.protocol==='https:'&&['cao.go.jp','digital.go.jp','mlit.go.jp','meti.go.jp','npa.go.jp','cas.go.jp','soumu.go.jp'].some(d=>x.hostname===d||x.hostname.endsWith('.'+d));}catch{return false;}};
  const link=(u,label,cls)=>official(u)?'<a class="'+cls+'" href="'+escape(u)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':'';
  try{
   const response=await fetch('catalog.json',{cache:'no-cache'});
   if(!response.ok)throw new Error('catalog');
   const data=await response.json();
   const {groups,meetings,photos}=data, G=new Map(groups.map(g=>[g.id,g]));
   let group='',agency='',stage='';
   const path=[
    {key:'plan',number:'01',title:'方針をつくる',topics:'政府横断の計画・目標',lanes:['司令塔・計画'],color:'var(--aqua)',edge:'計画から制度へ'},
    {key:'rules',number:'02',title:'ルールを整える',topics:'交通規則・事故対応・安全',lanes:['規制改革'],color:'var(--hot)',edge:'制度から現場へ'},
    {key:'delivery',number:'03',title:'現場で実装する',topics:'地域交通・インフラ・産業',lanes:['地域実装','道路・通信','産業・データ'],color:'var(--gold)'}
   ];
   const pathFor=g=>path.find(step=>step.lanes.includes(g?.lane));
   const members=step=>groups.filter(g=>pathFor(g)===step);
   const agencies=[...new Set(groups.flatMap(g=>g.agency.split('・')))];
   $('stats').innerHTML=[[agencies.length,'府省庁'],[groups.length,'会議体'],[meetings.reduce((a,m)=>a+m.docs.length,0),'原本PDF']].map(([n,label])=>'<div><b>'+n+'</b><span>'+label+'</span></div>').join('');
   $('status').textContent='資料確認 '+new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'}).format(new Date(data.checkedAt))+' JST';
   $('watch').textContent='資料は官公庁の原本にリンク。提案・検討中・決定済みは同じ扱いにしません。';
   if(photos[0])document.querySelector('.hero-media').style.setProperty('--hero','url("photos/'+photos[0][0]+'")');
   $('gallery').innerHTML=photos.map(([file,caption,author,original,license])=>'<figure><img loading="lazy" src="photos/'+escape(file)+'" alt="'+escape(caption)+'"><figcaption><b>'+escape(caption)+'</b><br>写真：'+escape(author)+'／<a href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(original)+'" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>・<a href="https://creativecommons.org/licenses/'+escape(license)+'/" target="_blank" rel="noopener noreferrer">CC '+escape(license.toUpperCase().replace("/"," "))+'</a>（縮小）</figcaption></figure>').join('');
   $('map-layout').innerHTML=path.map(step=>{
    const roster=members(step);
    const n=meetings.filter(m=>roster.some(g=>g.id===m.id)).length;
    return '<div class="flow-step" style="--step-color:'+step.color+'"><button type="button" class="flow-select" data-stage="'+step.key+'" aria-pressed="false" aria-controls="docs"><span class="flow-number">'+step.number+'</span><span class="flow-copy"><b>'+step.title+'</b><small>'+step.topics+'</small></span><span class="flow-arrow" aria-hidden="true">↗</span></button><details class="flow-members"><summary>'+roster.length+'会議体 <span>·</span> '+n+'件の会議・資料</summary><div class="flow-roster">'+roster.map(g=>'<button type="button" data-group="'+escape(g.id)+'" aria-pressed="false" aria-controls="docs"><b>'+escape(g.name)+'</b><small>'+escape(g.agency)+'</small></button>').join('')+'</div></details></div>'+(step.edge?'<div class="flow-edge"><span aria-hidden="true">↓</span>'+step.edge+'</div>':'');
   }).join('');
   $('filter').innerHTML=['すべて',...agencies].map((n,i)=>'<button type="button" data-agency="'+(i?escape(n):'')+'" aria-pressed="'+(!i)+'">'+escape(n)+'</button>').join('');
   const documentCard=d=>'<article class="doc"><div class="doc-text"><span class="badge">'+escape(d.author)+'｜'+escape(d.flag)+'</span><h4>'+escape(d.title)+'</h4><p>'+escape(d.note)+'</p></div>'+link(d.url,'PDF原本','pdf')+'</article>';
   const meetingCard=(m,subset,open=false)=>{
    const g=G.get(m.id), day=m.date||'';
    const date=day?'<time class="meeting-date" datetime="'+escape(day)+'"><b>'+escape(day.slice(5).replace('-','/'))+'</b><small>'+escape(day.slice(0,4))+'</small></time>':'<span class="meeting-date undated">日付なし</span>';
    const upcoming=/予定|未掲載/.test(m.state);
    const state='<span class="tag '+(upcoming?'pending':'')+'">'+escape(m.state)+'</span>';
    const direct=subset.length===1?link(subset[0].url,'PDF原本','original direct'):'';
    const original=link(m.url,m.url.endsWith('.pdf')?'原本PDF':'公式ページ','original');
    return '<article class="meeting"><div class="meeting-head">'+date+'<div class="meeting-main"><span class="stamp">'+escape(g.agency)+'</span><h3>'+escape(m.title)+'</h3><div class="meeting-meta">'+state+' '+(subset.length?'<span class="quantity">'+subset.length+'本のPDF</span>':'')+'</div></div><div class="meeting-actions">'+(direct||original)+'</div></div><details class="meeting-more"'+(open?' open':'')+'><summary>'+(subset.length>1?'資料 '+subset.length+'本・要点':subset.length===1?'要点と会議ページ':'議題・内容')+'</summary><p>'+escape(m.note)+'</p>'+(direct?original:'')+(subset.length?'<div class="cards">'+subset.map(documentCard).join('')+'</div>':'')+'</details></article>';
   };
   const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase();
   const render=()=>{
    const words=normalize($('q').value).trim().split(/\s+/).filter(Boolean), match=v=>words.every(w=>normalize(v).includes(w));
    const sorted=[...meetings].sort((a,b)=>{const pending=x=>/開催予定/.test(x.state);return Number(pending(a))-Number(pending(b))||(b.date??'').localeCompare(a.date??'');});
    const matches=sorted.flatMap(m=>{const g=G.get(m.id);if((agency&&!g.agency.split('・').includes(agency))||(group&&m.id!==group)||(stage&&pathFor(g)?.key!==stage))return [];const h=[g.name,g.agency,m.title,m.note,m.state,...(m.labels??[])].join(' ');const head=[g.name,g.agency,m.title,m.state].join(' ');const docs=m.docs.filter(d=>match(head+' '+[d.author,d.title,d.note].join(' ')));return match(h)||docs.length?[[m,docs]]:[];});
    const links=matches.reduce((a,[,d])=>a+d.length,0);
    $('resultcount').textContent=(group?G.get(group).name+'｜':stage?path.find(s=>s.key===stage).title+'｜':'')+matches.length+'件 · PDF '+links+'本';
    $('docs').innerHTML=matches.map(([m,d],i)=>meetingCard(m,d,!!d.length&&(!!words.length||i===0))).join('')||'<p>該当資料はありません。省庁や検索語を変えてください。</p>';
    $('reset-filters').hidden=!(group||agency||stage||words.length);
    document.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stage===stage||b.dataset.stage===pathFor(G.get(group))?.key)));
    document.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    document.querySelectorAll('[data-agency]').forEach(b=>b.setAttribute('aria-pressed',String(!group&&!stage&&b.dataset.agency===agency)));
   };
   $('q').addEventListener('input',render);
   $('reset-filters').addEventListener('click',()=>{group='';agency='';stage='';$('q').value='';render();$('q').focus();});
   $('filter').addEventListener('click',e=>{const b=e.target.closest('[data-agency]');if(!b)return;group='';stage='';agency=b.dataset.agency;render();});
   $('map-layout').addEventListener('click',e=>{
    const b=e.target.closest('[data-group],[data-stage]');if(!b)return;
    group=b.dataset.group||'';stage=b.dataset.stage||'';agency='';$('q').value='';render();
    if(window.matchMedia('(max-width: 840px)').matches)$('documents').scrollIntoView({block:'start'});
   });
   $('focus-search').addEventListener('click',()=>setTimeout(()=>$('q').focus(),80));
   render();
  }catch(e){$('status').textContent='資料一覧を読み込めませんでした。ページを再読み込みしてください。';}
})();
