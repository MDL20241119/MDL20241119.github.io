'use strict';
(async()=>{
  const $=id=>document.getElementById(id);
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const official=u=>{try{const x=new URL(u);return x.protocol==='https:'&&['cao.go.jp','digital.go.jp','mlit.go.jp','meti.go.jp','npa.go.jp','cas.go.jp','soumu.go.jp','imo.org'].some(d=>x.hostname===d||x.hostname.endsWith('.'+d));}catch{return false;}};
  const isPdf=u=>/\.pdf(?:[?#]|$)/i.test(u);
  const sourceLabel=u=>isPdf(u)?'PDF原本':'公式ページ';
  const link=(u,label,cls)=>official(u)?'<a class="'+cls+'" href="'+escape(u)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':'';
  try{
   const response=await fetch('catalog.json',{cache:'no-cache'});
   if(!response.ok)throw new Error('catalog');
   const data=await response.json();
   const {groups,meetings,photos}=data, G=new Map(groups.map(g=>[g.id,g]));
   let group='',agency='',stage='';
   const path=[
    {key:'plan',number:'A',title:'方針・目標',topics:'国全体の計画と普及目標',lanes:['司令塔・計画'],icon:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>'},
    {key:'rules',number:'B',title:'ルール・安全',topics:'法制度・交通ルール・事故対応',lanes:['規制改革'],icon:'<path d="M12 2l8 4v6c0 4-3 7-8 10-5-3-8-6-8-10V6z"/><path d="m8 12 3 3 5-6"/>'},
    {key:'delivery',number:'C',title:'社会実装',topics:'地域交通・道路・通信・産業',lanes:['地域実装','道路・通信','産業・データ'],icon:'<rect x="3" y="4" width="18" height="14" rx="3"/><path d="M3 12h18M7 19v2m10-2v2"/><circle cx="7.5" cy="15" r=".75"/><circle cx="16.5" cy="15" r=".75"/>'}
   ];
   const pins=new Map(['digital','cas','cao','rules','safety','mlit','cities','infra','its','industry','lifeline'].map((id,i)=>[id,String(i+1).padStart(2,'0')]));
   const pin=g=>'<span class="conference-pin" aria-hidden="true">'+(pins.get(g.id)||'•')+'</span>';
   const pathFor=g=>path.find(step=>step.lanes.includes(g?.lane));
   const members=step=>groups.filter(g=>pathFor(g)===step);
   // The catalogue identifies organizers; a joint committee gets both organizers' marks.
   const agencyKeys=new Map([['内閣官房','cas'],['内閣府','cao'],['デジタル庁','digital'],['警察庁','npa'],['国土交通省','mlit'],['経済産業省','meti']]);
   const agenciesFor=g=>g.agency.split('・');
   const agencies=[...agencyKeys.keys()].filter(a=>groups.some(g=>agenciesFor(g).includes(a)));
   const agencyKey=a=>agencyKeys.get(a)||'other';
   const agencyMark=a=>'<span class="agency-mark" data-organizer="'+agencyKey(a)+'"><i aria-hidden="true"></i>'+escape(a)+'</span>';
   const organizerAttr=g=>agenciesFor(g).map((a,i)=>' data-organizer'+(i?'-joint':'')+'="'+agencyKey(a)+'"').join('');
   const organizerLabel=g=>'<span class="organizer-label">'+agenciesFor(g).map(agencyMark).join('')+(agenciesFor(g).length>1?'<small class="joint-label">共同</small>':'')+'</span>';
   const agencyButton=(name='')=>'<button type="button" data-agency="'+escape(name)+'"'+(name?' data-organizer="'+agencyKey(name)+'"':'')+' aria-pressed="'+(!name)+'" aria-controls="docs">'+(name?agencyMark(name):'すべて')+'</button>';
   $('stats').innerHTML=[[agencies.length,'府省庁'],[groups.length,'会議体・政策'],[meetings.reduce((a,m)=>a+m.docs.length,0),'原典資料']].map(([n,label])=>'<div><b>'+n+'</b><span>'+label+'</span></div>').join('');
   $('status').textContent='資料確認 '+new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'}).format(new Date(data.checkedAt))+' JST';
   if(photos[0])document.querySelector('.hero-media').style.setProperty('--hero','url("photos/'+photos[0][0]+'")');
   $('gallery').innerHTML=photos.map(([file,caption,author,original,license])=>'<figure><img loading="lazy" src="photos/'+escape(file)+'" alt="'+escape(caption)+'"><figcaption><b>'+escape(caption)+'</b><br>写真：'+escape(author)+'／<a href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(original)+'" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>・<a href="https://creativecommons.org/licenses/'+escape(license)+'/" target="_blank" rel="noopener noreferrer">CC '+escape(license.toUpperCase().replace("/"," "))+'</a>（縮小）</figcaption></figure>').join('');
   $('map-layout').innerHTML='<div class="network-rail" aria-hidden="true"><i></i><i></i><i></i></div>'+path.map(step=>{
    const roster=members(step).sort((a,b)=>(pins.get(a.id)||'99').localeCompare(pins.get(b.id)||'99'));
    return '<section class="network-phase" data-phase="'+step.key+'"><button type="button" class="network-phase-head" data-stage="'+step.key+'" aria-pressed="false" aria-controls="docs"><span class="phase-icon"><svg aria-hidden="true" viewBox="0 0 24 24">'+step.icon+'</svg></span><span class="phase-copy"><span class="phase-index">'+step.number+' / '+roster.length+' 会議体</span><b>'+step.title+'</b><small>'+step.topics+'</small></span><span class="phase-go" aria-hidden="true">↗</span></button><div class="network-roster">'+roster.map(g=>'<button type="button" class="network-node" data-group="'+escape(g.id)+'" data-conference="'+escape(g.id)+'"'+organizerAttr(g)+' aria-pressed="false" aria-controls="docs">'+pin(g)+'<span class="node-copy"><b>'+escape(g.name)+'</b>'+organizerLabel(g)+'</span><span class="node-go" aria-hidden="true">↗</span></button>').join('')+'</div></section>';
   }).join('');
   $('filter').innerHTML=['',...agencies].map(agencyButton).join('');
   $('organizer-legend').innerHTML=agencies.map(agencyButton).join('');
   const documentCard=d=>'<article class="doc"><div class="doc-text"><span class="badge">'+escape(d.author)+'｜'+escape(d.flag)+'</span><h4>'+escape(d.title)+'</h4><p>'+escape(d.note)+'</p></div>'+link(d.url,sourceLabel(d.url),'pdf')+'</article>';
   const decisionLine=t=>t?.text?'<p class="policy-takeaway"><strong>'+escape(t.label)+'</strong><span>'+escape(t.text)+'</span></p>':'';
   const opinionPanel=m=>m.opinions?.length?'<details class="policy-opinions"><summary>専門家の意見（賛否・条件）</summary><p>'+escape(m.opinionContext)+'</p><ul>'+m.opinions.map(o=>'<li><div><strong>'+escape(o.stance)+'</strong> <b>'+escape(o.author)+'</b></div><p>'+escape(o.text)+'</p>'+link(o.url,'意見書を読む','policy-source')+'</li>').join('')+'</ul></details>':'';
   const meetingCard=(m,subset,open=false)=>{
    const g=G.get(m.id), day=m.date||'';
    const date=day?'<time class="meeting-date" datetime="'+escape(day)+'"><b>'+escape(day.slice(5).replace('-','/'))+'</b><small>'+escape(day.slice(0,4))+'</small></time>':'<span class="meeting-date undated">日付なし</span>';
    const upcoming=/予定|未掲載/.test(m.state);
    const state='<span class="tag '+(upcoming?'pending':'')+'">'+escape(m.state)+'</span>';
    const direct=subset.length===1?link(subset[0].url,sourceLabel(subset[0].url),'original direct'):'';
    const original=link(m.url,sourceLabel(m.url),'original');
    return '<article class="meeting" data-conference="'+escape(g.id)+'"'+organizerAttr(g)+'><div class="meeting-head">'+date+'<div class="meeting-main"><div class="conference-origin">'+pin(g)+'<span class="conference-title"><b>'+escape(g.name)+'</b>'+organizerLabel(g)+'</span></div><h3>'+escape(m.title)+'</h3>'+decisionLine(m.takeaway)+'<div class="meeting-meta">'+state+' '+(subset.length?'<span class="quantity">'+subset.length+'本の資料</span>':'')+'</div></div><div class="meeting-actions">'+(direct||original)+'</div></div>'+opinionPanel(m)+'<details class="meeting-more"'+(open?' open':'')+'><summary>'+(subset.length>1?'資料 '+subset.length+'本・要点':subset.length===1?'要点と会議ページ':'議題・内容')+'</summary><p>'+escape(m.note)+'</p>'+(direct?original:'')+(m.archive?link(m.archive,'旧会議の資料','original'):'')+(subset.length?'<div class="cards">'+subset.map(documentCard).join('')+'</div>':'')+'</details></article>';
   };
   const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase();
   const render=()=>{
    const words=normalize($('q').value).trim().split(/\s+/).filter(Boolean), match=v=>words.every(w=>normalize(v).includes(w));
    const sorted=[...meetings].sort((a,b)=>{const pending=x=>/開催予定/.test(x.state);return Number(pending(a))-Number(pending(b))||(b.date??'').localeCompare(a.date??'');});
    const matches=sorted.flatMap(m=>{const g=G.get(m.id);if((agency&&!agenciesFor(g).includes(agency))||(group&&m.id!==group)||(stage&&pathFor(g)?.key!==stage))return [];const h=[g.name,g.agency,m.title,m.note,m.state,m.takeaway?.label,m.takeaway?.text,...(m.opinions??[]).flatMap(o=>[o.author,o.stance,o.text]),...(m.labels??[])].join(' ');const head=[g.name,g.agency,m.title,m.state].join(' ');const docs=m.docs.filter(d=>match(head+' '+[d.author,d.title,d.note].join(' ')));return match(h)||docs.length?[[m,docs]]:[];});
    const links=matches.reduce((a,[,d])=>a+d.length,0);
    $('resultcount').textContent=(group?G.get(group).name+'｜':stage?path.find(s=>s.key===stage).title+'｜':agency?agency+'｜':'')+matches.length+'件 · 原典 '+links+'本';
    $('docs').innerHTML=matches.map(([m,d],i)=>meetingCard(m,d,!!d.length&&(!!words.length||i===0))).join('')||'<p>該当資料はありません。省庁や検索語を変えてください。</p>';
    $('reset-filters').hidden=!(group||agency||stage||words.length);
    document.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stage===stage||b.dataset.stage===pathFor(G.get(group))?.key)));
    document.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    document.querySelectorAll('[data-agency]').forEach(b=>b.setAttribute('aria-pressed',String(!group&&!stage&&b.dataset.agency===agency)));
   };
   $('q').addEventListener('input',render);
   $('reset-filters').addEventListener('click',()=>{group='';agency='';stage='';$('q').value='';render();$('q').focus();});
   const moveToDocs=e=>{$('documents').scrollIntoView({block:'start'});if(e.detail===0)$('docs-title').focus({preventScroll:true});};
   const selectAgency=e=>{const b=e.target.closest('[data-agency]');if(!b)return;group='';stage='';agency=b.dataset.agency;if(e.currentTarget.id==='organizer-legend')$('q').value='';render();if(e.currentTarget.id==='organizer-legend')moveToDocs(e);};
   $('filter').addEventListener('click',selectAgency);
   $('organizer-legend').addEventListener('click',selectAgency);
   $('map-layout').addEventListener('click',e=>{
    const b=e.target.closest('[data-group],[data-stage]');if(!b)return;
    group=b.dataset.group||'';stage=b.dataset.stage||'';agency='';$('q').value='';render();
    moveToDocs(e);
   });
   $('focus-search').addEventListener('click',()=>setTimeout(()=>$('q').focus(),80));
   render();
  }catch(e){$('status').textContent='資料一覧を読み込めませんでした。ページを再読み込みしてください。';}
})();
