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
   let group='',agency='';
   const lanes=[['司令塔・計画','#61e8fe'],['規制改革','#f8a7dd'],['道路・通信','#ffe38b'],['地域実装','#91f7c0'],['産業・データ','#bbadff']];
   const agencies=[...new Set(groups.flatMap(g=>g.agency.split('・')))];
   $('stats').innerHTML=[[agencies.length,'府省庁'],[groups.length,'会議体'],[meetings.reduce((a,m)=>a+m.docs.length,0),'原本PDF直リンク']].map(([n,label])=>'<div><b>'+n+'</b><span>'+label+'</span></div>').join('');
   $('status').textContent='収録データ確認：'+new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'}).format(new Date(data.checkedAt))+' JST｜主要会議体から順次拡充';
   $('watch').textContent='資料は官公庁の原本にリンク。提案・検討中・決定済みは同じ扱いにしません。';
   if(photos[0])document.querySelector('.hero-media').style.setProperty('--hero','url("photos/'+photos[0][0]+'")');
   $('gallery').innerHTML=photos.map(([file,caption,author,original,license])=>'<figure><img loading="lazy" src="photos/'+escape(file)+'" alt="'+escape(caption)+'"><figcaption><b>'+escape(caption)+'</b><br>写真：'+escape(author)+'／<a href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(original)+'" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>・<a href="https://creativecommons.org/licenses/'+escape(license)+'/" target="_blank" rel="noopener noreferrer">CC '+escape(license.toUpperCase().replace("/"," "))+'</a>（縮小）</figcaption></figure>').join('');
   $('map-layout').innerHTML='<div class="map-core">自動運転・モビリティの社会実装</div>'+lanes.map(([name,color])=>'<div class="lane" style="--lane:'+color+'"><h3>'+name+'</h3>'+groups.filter(g=>g.lane===name).map(g=>'<button type="button" data-group="'+g.id+'" aria-pressed="false"><b>'+escape(g.name)+'</b><small>'+escape(g.agency)+'｜'+escape(g.role)+'</small></button>').join('')+'</div>').join('');
   $('filter').innerHTML=['すべて',...agencies].map((n,i)=>'<button type="button" data-agency="'+(i?escape(n):'')+'" aria-pressed="'+(!i)+'">'+escape(n)+'</button>').join('');
   const documentCard=d=>'<article class="doc"><span class="badge">'+escape(d.author)+'｜'+escape(d.flag)+'</span><h4>'+escape(d.title)+'</h4><p>'+escape(d.note)+'</p>'+link(d.url,'PDF原本','pdf')+'</article>';
   const meetingCard=(m,subset)=>{const g=G.get(m.id);return '<article class="meeting"><div class="meeting-head"><div><div class="stamp">'+escape(m.date?.replace(/-/g,'/')??'開催一覧')+'｜主催：'+escape(g.agency)+'</div><h3>'+escape(m.title)+'</h3><span class="tag">'+escape(m.state)+'</span></div>'+link(m.url,m.url.endsWith('.pdf')?'議事次第 PDF':'公式ページ','original')+'</div><p>'+escape(m.note)+'</p>'+(m.labels?.length?'<div class="ribbon">'+m.labels.map(x=>'<span>'+escape(x)+'</span>').join('')+'</div>':'')+(subset.length?'<div class="cards">'+subset.map(documentCard).join('')+'</div>':'')+'</article>';};
   const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase();
   const render=()=>{
    const words=normalize($('q').value).trim().split(/\s+/).filter(Boolean), match=v=>words.every(w=>normalize(v).includes(w));
    const matches=meetings.flatMap(m=>{const g=G.get(m.id);if((agency&&!g.agency.split('・').includes(agency))||(group&&m.id!==group))return [];const h=[g.name,g.agency,m.title,m.note,m.state,...(m.labels??[])].join(' ');const docs=m.docs.filter(d=>match(h+' '+[d.author,d.title,d.note].join(' ')));return match(h)||docs.length?[[m,docs]]:[];});
    const links=matches.reduce((a,[,d])=>a+d.length,0);
    $('resultcount').textContent=(group?G.get(group).name+'｜':'')+matches.length+'件 · PDF直リンク '+links+'本';
    $('docs').innerHTML=matches.map(([m,d])=>meetingCard(m,d)).join('')||'<p>該当資料はありません。省庁や検索語を変えてください。</p>';
    document.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    document.querySelectorAll('[data-agency]').forEach(b=>b.setAttribute('aria-pressed',String(!group&&b.dataset.agency===agency)));
   };
   $('q').addEventListener('input',render);
   $('filter').addEventListener('click',e=>{const b=e.target.closest('[data-agency]');if(!b)return;group='';agency=b.dataset.agency;render();});
   $('map-layout').addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(!b)return;group=b.dataset.group;agency='';$('q').value='';render();$('documents').scrollIntoView({block:'start'});});
   $('focus-search').addEventListener('click',()=>setTimeout(()=>$('q').focus(),80));
   render();
  }catch(e){$('status').textContent='資料一覧を読み込めませんでした。ページを再読み込みしてください。';}
})();
