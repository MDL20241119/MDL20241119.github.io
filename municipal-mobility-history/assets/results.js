(() => {
  'use strict';
  const standalone = document.body.dataset.municipal === 'true';
  const base = standalone ? '' : '../municipal-mobility-history/';
  const summary = window.MOBILITY_RESULTS_SUMMARY;
  const countValue = key => summary?.counts?.[key] ?? '—';
  const countText = key => typeof countValue(key)==='number' ? countValue(key).toLocaleString('ja-JP') : countValue(key);
  const asOf = () => summary?.as_of || '2026-10-31';
  const cache = new Map();
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Enlarge only measured quantities with their units; dates stay ordinary text.
  function numberMarkup(value) {
    return escape(value).replace(/((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:万|千|億)?)(%|％|円|人(?:\/日|／日)?|件|回|便|台|枚|乗車|施設|エリア)/g,(_,number,unit)=>`<strong class="m-number">${number}<span>${unit}</span></strong>`);
  }
  const norm = v => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[\s・･\-_]/g,'');
  const queryParts = v => standalone ? String(v ?? '').normalize('NFKC').split(/\s+/u).map(norm).filter(Boolean) : [norm(v)].filter(Boolean);
  const matchesQuery = (fields,parts) => !parts.length || ((haystack) => parts.every(part => haystack.includes(part)))(norm(fields.join(' ')));
  const list = v => v == null ? [] : Array.isArray(v) ? v : [v];
  const plain = v => v == null ? '' : typeof v === 'object' ? (Array.isArray(v) ? v.map(plain).join(' / ') : Object.values(v).map(plain).join(' / ')) : String(v);
  const geography = window.MOBILITY_JAPAN_MAP || [];
  const layerNames = {selection:'採択・支援',reference:'運行等の参照',review:'公式資料点検',local:'自治体公式履歴',history:'年度履歴索引'};
  const evidenceNames = {deep_result:'結果・変遷を詳査',outcome_result:'実績結果',study_result:'調査成果',interim_result:'中間結果',partial_implementation_result:'部分実施のみ',termination_only:'終了のみ',outcome_not_obtained:'結果未取得',not_reviewed:'資料未点検'};
  const precisionNames={day:'日まで確認',month:'年月',year:'年',fiscal_year:'年度',date_range:'期間',unknown:'日付未取得',year_as_recorded:'年の記載',month_as_recorded:'年月の記載'};
  const stateNames = {operation:'運行・提供の記録あり',result:'結果・検証の記録あり',trial_end:'実証・対象期間終了',pause:'休止・停止を確認',service_end:'サービス終了を確認',review:'導入見送り・再検討',unknown:'後続未確認'};
  const objectLabels = {value:'数値',unit:'単位',definition:'何を数えたか',period:'対象期間',denominator:'母数',type:'区分',amount:'金額',amount_yen:'金額（円）',amount_jpy:'金額（円）',budget_yen:'予算（円）',settlement_yen:'決算（円）',budget:'予算',settlement:'決算',kind:'会計の区分',revenue_yen:'実証収入（円）',initial_cost_yen:'初期費用（円）',running_cost_yen:'運行費用（円）',reported_profit_loss_yen:'報告損益（円）',audited_settlement_yen:'監査済み決算（円）',initial_cost:'初期費用',operating_cost:'運行費用',running_cost:'運行費用',note:'補足',status:'確認状況',implementation_period:'実施期間',cost_and_financing:'費用と財源',issues:'課題',summary:'概要',text:'記載',source_locator:'原典の該当箇所'};
  let generation = 0, activeRoute, nextFocus = false;
  const releaseUrl = path => summary?.release ? path+(path.includes('?')?'&':'?')+'v='+encodeURIComponent(summary.release) : path;
  function validateData(key,value) {
    if(summary?.classification_pending||summary?.canonical_pending)throw Error('分類更新用の一時データです。公開用の照合が未完了です。');
    if((key==='index-canonical.json'&&Array.isArray(value)&&value.length!==summary?.counts?.canonical)||(key==='summary.json'&&value.counts?.canonical!==summary?.counts?.canonical))throw Error('更新データの版が一致しません。ページを再読み込みしてください。');
    return value;
  }
  function data(path) {
    const key = path.replace(/^data\//,'');
    if(!cache.has(key)) cache.set(key,fetch(releaseUrl(base+'data/'+key)).then(r=>{if(!r.ok)throw Error('データを取得できませんでした ('+r.status+')');return r.json();}).then(value=>validateData(key,value)).then(value=>applyResearchUpdate(key,value)).catch(e=>{cache.delete(key);throw e;}));
    return cache.get(key);
  }
  // Dated additions are a separate layer. Never rewrite frozen source records.
  async function applyResearchUpdate(key,value) {
    const recordLayer=key.match(/^index-(local|history|selection)\.json$/)?.[1]||key.match(/^details\/(local|history|selection)\//)?.[1];
    if(key!=='index-canonical.json'&&!key.startsWith('details/canonical/')&&!recordLayer)return value;
    const updates=await data('research-updates.json');
    if(recordLayer){
      const decorateRecord=(row,id)=>{const u=updates.records?.[id];if(!u?.layers.includes(recordLayer))return row;return {...row,research_record_update:u,...(Array.isArray(value)&&u.state?{state:u.state,state_label:u.state_label,excerpt:u.summary}:{})};};
      return Array.isArray(value)?value.map(row=>decorateRecord(row,row.id)):Object.fromEntries(Object.entries(value).map(([id,row])=>[id,decorateRecord(row,id)]));
    }
    const decorate=(row,id,detail=false)=>{
      const update=updates.cases[id];if(!update)return row;
      const original={state:row.state,state_label:row.state_label,current_observation:row.current_observation};
      return {...row,...(update.state?{state:update.state,state_label:update.state_label}:{}),research_update:update,research_checked_at:updates.checked_at,research_original:original,...(detail?{current_observation:update.current_observation,current_status_checked_at:updates.checked_at}:{status_updated_at:updates.checked_at,...(update.state?{excerpt:update.current_observation}:{})})};
    };
    return Array.isArray(value)?value.map(row=>decorate(row,row.id)):Object.fromEntries(Object.entries(value).map(([id,row])=>[id,decorate(row,id,true)]));
  }
  function researchUpdate(c) {
    const u=c.research_update;if(!u)return '';
    const href='../mobility-policy-history/updates/2026-11/#'+encodeURIComponent(u.slug);
    return `<section class="m-section m-research-update" id="research-update"><p class="m-kicker">追加調査 / ${escape(c.research_checked_at)}</p><h2>${escape(u.title)}</h2><p class="m-note">根拠時点 ${escape(u.evidence_as_of)}。原記録と過去の実績は保持しています。</p><ul>${u.findings.map(text=>`<li>${escape(text)}</li>`).join('')}</ul><details><summary>今回確認した一次資料 ${u.sources.length}件</summary><ul>${u.sources.map(s=>`<li><a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.title)} ↗</a><p class="m-small">資料日付 ${escape(s.document_date)} ／ ${escape(s.locator)}</p></li>`).join('')}</ul></details><p><a href="${escape(href)}">制度史と関連事例を合わせて読む ↗</a></p><p class="m-small">以下の結果・年表は基礎資料の記録です。今回の追補を基礎集計の件数に重ねて加算しません。</p></section>`;
  }
  const index = layer => {
    if(['deep','legacy'].includes(layer))layer='canonical';
    if(!summary?.classification)return data('index-'+layer+'.json');
    const key='classified-index:'+layer;
    if(!cache.has(key))cache.set(key,Promise.all([data('index-'+layer+'.json'),data('classification/'+layer+'.json'),Promise.resolve({})]).then(([rows,classes,locations])=>{if(rows.length!==Object.keys(classes).length||rows.some(r=>!classes[r.id]))throw Error('分類と原票の版が一致しません。再読み込みしてください。');return rows.map(r=>({...r,classification:classes[r.id],...(!r.prefectures?.length&&locations[r.id]?.prefectures?.length?{prefectures:locations[r.id].prefectures,location_provenance:locations[r.id]}:{})}));}).catch(e=>{cache.delete(key);throw e;}));
    return cache.get(key);
  };
  const taxonomy = () => summary?.classification;
  const topicCodes = p => [...new Set(String(p.topics||'').split(',').filter(c=>taxonomy()?.categories.some(x=>x.code===c)))];
  const topicLabel = code => taxonomy()?.categories.find(x=>x.code===code)?.label||code;
  function classificationTags(row) {
    const c=row.classification;if(!c)return '';
    const tags=c.status==='confirmed'?c.themes.map(t=>`<span class="m-classification-tag ${t===c.primary?'is-primary':''}">${t===c.primary?'主：':'副：'}${escape(topicLabel(t))}</span>`):c.status==='candidate'?c.candidates.map(t=>`<span class="m-classification-tag is-candidate">候補：${escape(topicLabel(t))}</span>`):['<span class="m-classification-tag is-candidate">分類確認中</span>'];
    return `<div class="m-classification-tags" aria-label="施策内容の検索分類">${tags.join('')}${c.status==='confirmed'?(c.candidates||[]).map(t=>`<span class="m-classification-tag is-candidate">候補：${escape(topicLabel(t))}</span>`).join(''):''}</div>${c.status==='candidate'||c.candidates?.length?'<p class="m-taxonomy-note">分類確認中</p>':''}`;
  }
  function classificationEvidence(row) {
    const c=row.classification_evidence;if(!c)return '';
    return `<details class="m-classification-evidence"><summary>分類の根拠・原記載を確認</summary><p class="m-taxonomy-note">施策記述にもとづく検索分類です。現行運行・法的許可・成果達成は別途確認が必要です。</p><p>資料のテーマ記載：${escape((c.original_themes||[]).join('・')||'未設定')}</p>${(c.evidence||[]).map(e=>`<p>${escape(e.text||'記述を参照')}</p>${(e.source_urls||[]).filter(s=>/^https:\/\//.test(s.url||'')).map(s=>`<p class="m-small"><a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.title||'分類根拠の原典')} ↗</a> ${escape(s.locator||'')}</p>`).join('')}`).join('')}${/^data\//.test(c.record_path||'')?`<p class="m-small"><a href="${escape(base+c.record_path)}" target="_blank" rel="noopener">公開済み原記録を確認 ↗</a></p>`:''}<p class="m-small">${escape(c.layer+':'+c.record_id)} / classification ${escape(c.version)}</p></details>`;
  }
  const mapThemePalette=['#ffd66b','#77dcf6','#ff9db7','#79dea9','#bdb1fc','#ffad75','#e3ed89','#76a9ff'];
  const mapThemeColor = code => mapThemePalette[taxonomy()?.categories.findIndex(c=>c.code===code)] || '#d8e8f4';
  function topicButtons(p,view='projects',id='',rows=[]) {
    if(!taxonomy())return '';const chosen=topicCodes(p);const mapView=['home','prefectures'].includes(view),isRecords=Boolean(layerNames[p.layer]),scope=isRecords?(layerNames[p.layer]||'採択・支援')+' '+rows.length+'記録':hasObservations()?'取組・地域の評価・資料の結果':'地域の取組 '+(summary?.counts?.canonical||rows.length)+'件';
    const intro=`<p class="m-kicker">8 themes</p><h2>${mapView?'地図をテーマで見る':'取り組みから、探す。'}</h2><p class="m-taxonomy-note">${mapView?'テーマを選ぶと、該当する都道府県が色で表示されます。複数選択できます。':escape(scope)+'から探す。テーマは複数選べます。'}</p>`;
    return `<section class="m-topic-panel" aria-label="8つの施策分類">${view==='home'?'':intro}<div class="m-topic-grid">${taxonomy().categories.map(c=>{const on=chosen.includes(c.code),next=on?chosen.filter(t=>t!==c.code):[...chosen,c.code],n=filter(rows,{...p,topics:c.code}).length;return `<a class="m-topic-button" role="button" aria-pressed="${on}" data-topic-button data-topic-code="${c.code}" data-topic-count="${n}" ${mapView?`style="--map-topic-color:${mapThemeColor(c.code)}"`:''} data-mnav href="${escape(url(view,id,{...p,topics:next.join(','),page:''}))}"><span>${escape(c.label)}<small class="m-topic-count">${hasObservations()&&!isRecords?escape(kindCountText(filter(rows,{...p,topics:c.code}))):n+' '+(isRecords?'記録':'件')}</small></span><span class="m-topic-mark" aria-hidden="true">${on?'✓':'＋'}</span></a>`;}).join('')}</div>${view==='home'?`<div class="m-map-theme-guide">${intro}</div>`:''}<details class="m-taxonomy-note"><summary>絞り込みの使い方</summary><p>テーマはどれかに該当する取組を表示します。地域・年・目的は組み合わせて絞り込めます。分類確認中の候補も含みます。運行状況は各取組の詳細で確認できます。</p></details>${chosen.length?`<a class="m-inline" data-mnav href="${escape(url(view,id,{...p,topics:'',page:''}))}">テーマ選択を解除 ↗</a>`:''}</section>`;
  }
  function classificationFilters(rows,p) {
    if(!taxonomy())return '';const lifecycle=[...new Set(rows.flatMap(r=>r.classification?.lifecycle_tags||[]))].sort();
    const lifeNames={operation:'運行・提供の記録',result:'結果・検証の記録',trial_end:'実証・対象期間終了',service_end:'サービス終了',pause:'休止・停止',selection:'採択・支援原票',reference:'参照記録',training:'研修',selected:'採択確認',review:'再検討',unknown:'不明'};
    return `<div class="m-filter-secondary"><label>目的<select name="purpose">${options(taxonomy().purposes.map(x=>[x.code,x.label]),p.purpose,'すべての目的')}</select></label><label>状況<select name="lifecycle">${options(lifecycle.map(x=>[x,lifeNames[x]||x]),p.lifecycle,'すべての記載')}</select></label><label>分類の確認度<select name="class_status">${options([['confirmed','分類確認済み'],['candidate','分類確認中'],['unclassified','未分類']],p.class_status,'候補・未判定も含む')}</select></label></div>${p.topics?`<input type="hidden" name="topics" value="${escape(p.topics)}">`:''}`;
  }
  const route = () => {
    const [loc,query='']=(location.hash.slice(1)||(standalone?'prefectures':'home')).split('?');const [view,id='']=loc.split('/');
    let decoded=id;try{decoded=decodeURIComponent(id);}catch{}
    return {view,id:decoded,p:Object.fromEntries(new URLSearchParams(query))};
  };
  function hash(view='home',id='',p={}) {const query=new URLSearchParams(Object.entries(p).filter(([,v])=>v!==''&&v!=null));return '#'+view+(id?'/'+encodeURIComponent(id):'')+(query.size?'?'+query:'');}
  function url(view,id='',p={}) {
    if(!standalone && ['projects','records'].includes(view))return hash(view==='projects'?'results':'records',id,p);
    return (standalone?'':base)+hash(view,id,p);
  }
  function btn(label,href,primary=false) {return `<a class="m-btn${primary?' m-primary':''}" href="${escape(href)}" data-mnav>${escape(label)} <span aria-hidden="true">↗</span></a>`;}
  const badge = (s,cls='') => `<span class="m-badge ${cls}">${escape(s)}</span>`;
  const crumb = items => `<div class="m-crumb">${items.map(([label,href])=>href?`<a href="${escape(href)}" data-mnav>${escape(label)}</a>`:escape(label)).join('<span aria-hidden="true">/</span>')}</div>`;
  const pageHead = (kicker,title,desc='') => `<section class="m-hero"><p class="m-kicker">${escape(kicker)}</p><h1>${title}</h1>${desc?`<p class="m-lead">${desc}</p>`:''}</section>`;
  function card(x) {
    if(!x)return '';
    const href = x.layer==='observation'?url('observation',x.id,{from:location.hash.slice(1)}):['deep','canonical'].includes(x.layer)?url('case',x.id,{from:location.hash.slice(1),from_origin:standalone?'municipal':'policy'}):url('record',x.id,{layer:x.layer,from:location.hash.slice(1),from_origin:standalone?'municipal':'policy'});
    return `<article class="m-card" data-record-id="${escape(x.id)}"><div class="m-badges">${x.layer==='observation'?badge(recordKindNames[recordKind(x)]):''}${badge(x.evidence_label,x.evidence==='deep_result'||x.evidence==='outcome_result'?'m-result':'')}${badge(x.state_label,['pause','service_end'].includes(x.state)?'m-stop':'')}</div>${classificationTags(x)}<p class="m-place">${escape(x.prefectures?.join('・')||x.region||'所在地未確定')} ${escape(x.municipality||'')}</p><h3><a class="m-card-link" href="${escape(href)}" data-mnav>${escape(x.title)}</a></h3><p class="m-card-result">${numberMarkup(x.excerpt||'原票の内容と出典を確認できます。')}</p><div class="m-card-bottom"><span>${x.status_updated_at?'追補確認 '+escape(x.status_updated_at):x.last_event_date?'最終記録 '+escape(x.last_event_date):escape(x.years?.join('・')||'年度未取得')}</span><span class="m-arrow" aria-hidden="true">↗</span></div></article>`;
  }
  function pagination(rows,p,view,id='',size=12) {
    const pages=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pages,Math.max(1,Number(p.page)||1)),start=(page-1)*size;
    const choices=[...new Set([1,page-1,page,page+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);
    const nav=pages>1?`<nav class="m-pagination" aria-label="ページ切替">${page>1?`<a class="m-page" href="${escape(url(view,id,{...p,page:page-1}))}" data-mnav>前へ</a>`:''}${choices.map((n,i)=>`${i&&n-choices[i-1]>1?'<span>…</span>':''}<a class="m-page" href="${escape(url(view,id,{...p,page:n}))}" ${n===page?'aria-current="page"':''} data-mnav>${n}</a>`).join('')}${page<pages?`<a class="m-page" href="${escape(url(view,id,{...p,page:page+1}))}" data-mnav>次へ</a>`:''}<span class="m-small">${page} / ${pages}ページ</span></nav>`:'';
    return {slice:rows.slice(start,start+size),nav,page,pages,start};
  }
  function counts(found,total,unit='件') {return `<div class="m-results-count"><p><b class="m-num" data-filtered-count>${found.toLocaleString('ja-JP')}</b> ${unit}<span class="m-small"> / 収録 ${total.toLocaleString('ja-JP')} ${unit}</span></p><a href="${escape(url('scope'))}" class="m-small" data-mnav>調査状況</a></div>`;}
  const empty = text => `<div class="m-empty"><p>${escape(text)}</p><p class="m-small">未調査・未取得は、取組がないことを意味しません。</p>${btn('条件をリセット',url('projects'))}</div>`;
  function options(values,selected,first) {return `<option value="">${escape(first)}</option>`+values.map(v=>{const [value,label]=Array.isArray(v)?v:[v,v];return `<option value="${escape(value)}" ${String(value)===String(selected)?'selected':''}>${escape(label)}</option>`;}).join('');}
  function filters(rows,p,view,id='',master=[],programs=[]) {
    const municipalities=new Map();for(const r of rows)for(const code of r.codes||[])if(!p.pref||r.prefectures.includes(p.pref))municipalities.set(code,municipalityNames.get(code)||r.municipality||code);
    if(view==='records'&&p.pref)for(const m of master.filter(m=>m.prefecture_name===p.pref))municipalities.set(m.municipality_code,m.municipality_name);
    const y=[...new Set(rows.flatMap(r=>r.years))].sort().reverse(),themes=[...new Set(rows.flatMap(r=>r.themes))].sort();
    const topics=topicButtons(p,view,id,rows);const isDiscovery=standalone&&["projects","timeline","prefectures"].includes(view);
    return `${isDiscovery?'':topics}<form class="m-filter" data-mfilter data-view="${view}" data-id="${escape(id)}"><div class="m-search-row"><input type="search" name="q" value="${escape(p.q||'')}" placeholder="自治体名・取組・キーワード・原ID" aria-label="自治体名・取組・IDを検索"><button class="m-btn m-primary" type="submit">検索 <span>↗</span></button></div><div class="m-filter-grid">${hasObservations()&&view!=='records'?`<label>表示する内容<select name="kind">${options(Object.entries(recordKindNames),p.kind,'すべて')}</select></label>`:''}<label>都道府県<select name="pref">${options(geography.map(g=>g.name),p.pref,'全国')}</select></label><label>自治体<select name="municipality">${options([...municipalities.entries()].map(([code,name])=>[code,name+' ('+code+')']),p.municipality,view==='records'&&!p.pref?'都道府県を選択':'すべての自治体')}</select></label><label>${view==='records'?'採択等の年度':'出来事の年・年度'}<select name="year">${options(y,p.year,'すべての年')}</select></label>${view!=='records'?`<label>省庁・関係機関<select name="agency">${options([...new Set(rows.flatMap(r=>r.agency_ids||[]))].sort().map(a=>[a,agencyLabels[a]||a]),p.agency,'すべて')}</select><span class="m-small">関連制度・資料発行者を含む</span></label>`:''}</div><details class="m-more-filters"${[p.theme,p.state,p.evidence,p.purpose,p.lifecycle,p.class_status].some(Boolean)?' open':''}><summary>目的・状況などで絞り込む</summary><div class="m-filter-grid"><label>資料内のキーワード<select name="theme">${options(themes.map(t=>[t,topicLabel(t)]),p.theme,'すべてのテーマ')}</select></label><label>${view==='records'?'原票の区分':'実施状態（最終確認）'}<select name="state">${options([...new Map(rows.map(r=>[r.state,r.state_label])).entries()],p.state,'すべての状態')}</select></label><label>結果資料の確認<select name="evidence">${options([...new Map(rows.map(r=>[r.evidence,r.evidence_label])).entries()],p.evidence,'すべての確認状況')}</select></label></div>${classificationFilters(rows,p)}</details>${view==='records'?`<label class="m-program-filter">政策・支援枠<select name="program" aria-label="政策・支援枠">${options([...programs.map(x=>[x.program_id,x.name]),...(p.program&&!programs.some(x=>x.program_id===p.program)?[[p.program,'政策史からの対応ID：'+p.program]]:[])],p.program,'すべての政策・支援枠')}</select></label>`:''}${p.batch?`<input type="hidden" name="batch" value="${escape(p.batch)}">`:''}${p.layer?`<input type="hidden" name="layer" value="${escape(p.layer)}">`:''}${p.map_mode&&view==='prefectures'?`<input type="hidden" name="map_mode" value="${escape(p.map_mode)}">`:''}${p.program&&view!=='records'?`<input type="hidden" name="program" value="${escape(p.program)}">`:''}${p.municipality&&!municipalities.has(p.municipality)?`<input type="hidden" name="municipality" value="${escape(p.municipality)}">`:''}</form>${isDiscovery&&view!=='prefectures'&&topics?`<details class="m-ux-topics"${topicCodes(p).length?' open':''}><summary>テーマで絞り込む <small>8つのテーマ</small></summary>${topics}</details>`:''}`;
  }
  let mapProgramMetadata=[];
  async function loadMapPrograms(p){
    if(p.map_mode!=='policy')return;
    mapProgramMetadata=await data('programs.json').catch(()=>[]);
  }
  function matchesProgram(row,p){
    if(!p.program)return true;
    const aliases=p.map_mode==='policy'?mapProgramMetadata.find(x=>x.program_id===p.program)?.baseline_program_ids||[]:[];
    return [p.program,...aliases].some(id=>(row.program_ids||[]).includes(id));
  }
  function filter(rows,p,master=[]) {
    const q=queryParts(p.q);const m=master.find(x=>x.municipality_code===p.municipality);
    const topics=topicCodes(p);
    return rows.filter(x=>(!p.kind||recordKind(x)===p.kind)&&(!p.agency||(x.agency_ids||[]).includes(p.agency))&&(!topics.length||topics.some(t=>(x.classification?.themes||[]).includes(t)||(p.class_status!=='confirmed'&&(x.classification?.candidates||[]).includes(t))))&&(!p.purpose||(x.classification?.purpose_tags||[]).includes(p.purpose))&&(!p.lifecycle||(x.classification?.lifecycle_tags||[]).includes(p.lifecycle))&&(!p.class_status||x.classification?.status===p.class_status)&&matchesQuery([x.id,x.aliases,x.title,x.region,x.municipality,x.codes,x.excerpt,x.prefectures],q)&&(!p.pref||x.prefectures.includes(p.pref))&&(!p.year||x.years.includes(p.year))&&(!p.theme||x.themes.includes(p.theme))&&(!p.state||x.state===p.state)&&(!p.evidence||x.evidence===p.evidence)&&matchesProgram(x,p)&&(!p.municipality||x.codes.includes(p.municipality)||(m&&x.prefectures.includes(m.prefecture_name)&&norm(x.region).includes(norm(m.municipality_name)))));
  }
  const searchState = p => Object.fromEntries(['kind','layer','q','agency','pref','municipality','year','theme','state','evidence','program','topics','purpose','lifecycle','class_status'].filter(k=>p[k]&&(k!=='kind'||Object.hasOwn(recordKindNames,p.kind))).map(k=>[k,p[k]]));
  const recordKind=r=>['regional_evaluation','result_observation'].includes(r.record_kind)?r.record_kind:'project';
  const recordKindNames={project:'取組',regional_evaluation:'地域の評価',result_observation:'資料の結果'};
  const hasObservations=()=>Number(summary?.counts?.observations||0)>0;
  let municipalityNames=new Map();
  async function discoveryIndex(withNames=false){const rows=await index('canonical');if(withNames){const master=await data('municipalities.json');municipalityNames=new Map(master.map(m=>[m.municipality_code,m.municipality_name]));}if(!hasObservations())return rows;const obs=await data('index-observations.json');if(obs.length!==Number(summary.counts.observations))throw Error('結果資料の版が一致しません。再読み込みしてください。');return [...rows,...obs];}
  function kindCounts(rows){const c={project:0,regional_evaluation:0,result_observation:0};for(const r of rows)c[recordKind(r)]++;return c;}
  function kindCountText(rows){const c=kindCounts(rows);return Object.entries(c).filter(([,n])=>n).map(([k,n])=>recordKindNames[k]+' '+n).join(' ／ ')||'0記録';}
  function discoveryCounts(rows,total){if(!hasObservations())return counts(rows.length,total.length);return `<div class="m-results-count m-kind-counts" data-filtered-count="${rows.length}">${Object.entries(kindCounts(rows)).map(([k,n])=>`<p><b class="m-num">${n.toLocaleString('ja-JP')}</b> ${recordKindNames[k]}</p>`).join('')}<a class="m-small" data-mnav href="${escape(url('scope'))}">調査状況</a></div>`;}
  async function observationDetail(id,p){
    const rows=await data('index-observations.json'),row=rows.find(r=>r.id===id);if(!row)return empty('記録が見つかりません。');
    const d=(await data(row.detail))[id];if(!d)throw Error('記録の版を確認できませんでした。');
    const events=d.events||[],metrics=d.metrics||[],claims=d.claims||[],back=p.from&&/^(projects|prefectures|prefecture|municipality|timeline)/.test(p.from)?'#'+p.from:url('projects');
    return crumb([['検索結果へ',back]])+pageHead(recordKindNames[recordKind(row)],escape(row.title))+`<section class="m-section"><div class="m-badges">${badge(recordKindNames[recordKind(row)])}${badge(row.evidence_label||'原典の結果を確認')}</div><p>${escape([row.prefectures?.join('・'),row.municipality].filter(Boolean).join(' '))}</p>${classificationTags(row)}${d.summary?`<p class="m-lead">${escape(d.summary)}</p>`:''}<h2>どうなったか。</h2>${claims.map(c=>`<div class="m-claim"><h3>${escape(c.label||'確認できた内容')}</h3><p>${numberMarkup(c.statement||'')}</p>${(c.source_refs||[]).map(s=>`<p class="m-small"><a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">原典 ↗</a> ${escape(s.locator||'')}</p>`).join('')}</div>`).join('')}${metrics.length?`<div class="m-table-wrap"><table><thead><tr><th>指標</th><th>数値</th><th>期間・対象</th><th>原典</th></tr></thead><tbody>${metrics.map(m=>`<tr><th>${escape(m.name||m.label||m.metric||'指標')} ${m.phase&&m.phase!=='actual'?badge(({planned:'計画',target:'目標',estimate:'推計',interim:'中間'})[m.phase]||m.phase):''}</th><td>${numberMarkup(plain(m.value)+' '+(m.unit||''))}</td><td>${escape(m.period||'')}<br>${escape(m.definition||'')}${m.denominator!=null?'<br>対象：'+escape(plain(m.denominator)):''}${m.note?'<p class="m-small">'+escape(m.note)+'</p>':''}</td><td>${(m.source_refs||[]).map(s=>`<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">原典 ↗</a> ${escape(s.locator||'')}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`:''}<h2>その後・経過。</h2>${events.length?eventList(events,'observation',id,p):'<p>経過の追加資料は未取得です。</p>'}${adoptionProfiles(d.adoption_profiles)}${d.lesson?`<h2>読み解き（分析）。</h2><p>${escape(typeof d.lesson==='object'?d.lesson.text:d.lesson)}</p>`:''}${d.supplement_url?`<p><a href="${escape(d.supplement_url)}">政策と4地域を比較して読む ↗</a></p>`:''}${d.related_records?.length?`<h2>既存の採択・自治体履歴との関係。</h2><p>同一系列の原票を保持し、新たな独立事業・採択として重複計上しません。</p>${d.related_records.map(x=>`<p><a data-mnav href="${escape(url('record',x.id,{layer:x.layer}))}">${escape(x.label)} ↗</a></p>`).join('')}`:''}<h2>原典を読む。</h2>${sourceList(d.sources||[])}</section>`;
  }

  const selectedLayer = p => layerNames[p.layer]?p.layer:'canonical';
  function viewLinks(p,count,view='projects') {
    const shared=searchState(p),layer=selectedLayer(p);if(layer!=='canonical')return `<p class="m-taxonomy-note">対象：${escape(layerNames[layer])} ${count}記録。採択等の原票を独立した実証件数には合算しません。</p><div class="m-actions">${btn('事例の地図へ',url('prefectures','',{...shared,layer:'',state:'',evidence:''}))}${btn('事例一覧へ',url('projects','',{...shared,layer:'',state:'',evidence:''}))}</div>`;
    delete shared.layer;
    if(standalone){
      const items=[['projects','事例一覧'],['prefectures','地図'],['timeline','年表']];
      return `<nav class="m-atlas-viewlinks" aria-label="同じ条件で表示を切り替える"><span>表示切替</span>${items.map(([key,label])=>`<a data-mnav ${view===key?'aria-current="page"':''} href="${escape(url(key,'',key==='prefectures'?{...shared,section:'m-atlas-map'}:shared))}">${label}</a>`).join('')}</nav><p class="m-taxonomy-note" data-filtered-case-count="${count}" data-search-layer="canonical">取組と、資料に記された地域の評価・結果は別々に数えています。</p>`;
    }
    return `<nav class="m-actions" aria-label="同じ条件で表示を切り替え">${btn('一覧',url('projects','',shared))}${btn('地図',url('prefectures','',shared))}${btn('年表',url('timeline','',shared))}${btn('すべての条件を解除',url(view))}</nav><p class="m-taxonomy-note" data-filtered-case-count="${count}" data-search-layer="canonical">${hasObservations()?'対象：取組・地域の評価・資料の結果。':`対象：地域の取組 ${count}件。`}地図・一覧・年表は同じ条件です。</p>`;
  }
  const hiddenState = p => Object.entries(searchState(p)).filter(([k])=>k!=='q').map(([k,v])=>`<input type="hidden" name="${k}" value="${escape(v)}">`).join('');
  function map(rows,p={},compact=false,themePanel='',withTree=false) {const unit=hasObservations()?'記録':'件';const label=hasObservations()?'地域の記録':'収録事例';
    const selected=topicCodes(p);
    const byPref=geography.map(g=>rows.filter(x=>x.prefectures.includes(g.name)));
    const ct=Object.fromEntries(geography.map((g,i)=>[g.name,byPref[i].length]));
    const themed=byPref.map(group=>selected.filter(code=>filter(group,{...p,topics:code}).length));
    const colors=themed.map((codes,i)=>codes.length===1?mapThemeColor(codes[0]):codes.length?'url(#m-map-theme-'+i+')':'');
    const defs=themed.map((codes,i)=>codes.length<2?'':`<linearGradient id="m-map-theme-${i}" x1="0%" y1="0%" x2="100%" y2="100%">${codes.map((code,n)=>`<stop offset="${n/codes.length}" stop-color="${mapThemeColor(code)}"/><stop offset="${(n+1)/codes.length}" stop-color="${mapThemeColor(code)}"/>`).join('')}</linearGradient>`).join('');
    const prefGrid=`<div class="m-pref-grid">${geography.map(g=>`<a href="${escape(url('prefecture',g.name,{...searchState(p),pref:g.name,municipality:'',map_mode:p.map_mode}))}" class="${ct[g.name]?'':'m-zero'}" data-mnav><span>${g.name}</span><b class="m-num">${ct[g.name]}</b></a>`).join('')}</div>`;
    return `<div class="m-map-layout"><div><svg class="m-japan" viewBox="0 0 640 660" role="group" aria-label="都道府県から事例を探す地図">${defs?`<defs>${defs}</defs>`:''}<g>${geography.map((g,i)=>`<a${standalone&&withTree?' tabindex="-1"':''} href="${escape(url('prefecture',g.name,{...searchState(p),pref:g.name,municipality:'',map_mode:p.map_mode}))}" data-mnav aria-label="${g.name} ${label}${ct[g.name]}${unit}" data-count="${ct[g.name]===0?0:ct[g.name]===1?1:ct[g.name]<4?2:3}"><path d="${g.d}"${colors[i]?` style="fill:${colors[i]}"`:selected.length?' style="fill:#263645"':''}></path><title>${g.name} ${label}${ct[g.name]}${unit}${themed[i].length?`｜${escape(themed[i].map(topicLabel).join())}`:''}</title></a>`).join('')}</g><text x="30" y="55" fill="#b7b9c4" font-size="15">南西諸島</text></svg>${withTree?contentsTree(p,prefGrid):''}${themePanel}${compact?`<details class="m-map-notes"><summary>凡例・出典</summary><p class="m-taxonomy-note">地図上の所在地未確定：${rows.filter(r=>!geography.some(g=>r.prefectures?.includes(g.name))).length}${unit}。所在地を推定せず、同じ条件の一覧に残しています。</p><p class="m-small">都道府県単位の${label}収録数。0は取組なしを意味しません。現在の運行や実施を示す分布ではありません。広域の記録は複数県に表示されるため、県別件数を合算しないでください。<br>地図：Natural Earth。南西諸島は別枠、一部島しょを省略。</p></details>`:`<p class="m-taxonomy-note">地図上の所在地未確定：${rows.filter(r=>!geography.some(g=>r.prefectures?.includes(g.name))).length}${unit}。所在地を推定せず、同じ条件の一覧に残しています。</p><p class="m-small">都道府県単位の${label}収録数。0は取組なしを意味しません。現在の運行や実施を示す分布ではありません。広域の記録は複数県に表示されるため、県別件数を合算しないでください。<br>地図：Natural Earth。南西諸島は別枠、一部島しょを省略。</p>`}</div>${withTree?'':`${compact?`<details class="m-pref-compact"><summary>都道府県一覧</summary>`:'<div><h3>都道府県から、<br>自治体へ。</h3>'}${prefGrid}${compact?'</details>':'</div>'}`}</div>`;
  }
  function contentsTree(p,prefGrid) {
    return `<details class="m-pref-compact m-directory" id="m-atlas-pref-list" ${p.section==='m-atlas-pref-list'?'open':''}><summary>都道府県一覧</summary>${prefGrid}</details>`;
  }
  const entryIcons = {
    map:'<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14m6-12v14"/>',
    projects:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>',
    policy:'<path d="M4 10l8-5 8 5M6 11h12M8 12v6m4-6v6m4-6v6M5 19h14"/>',
    timeline:'<path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="8"/>',
    catalog:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>'
  };
  const entryIcon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${entryIcons[name]}</svg>`;
  function atlasEntrance(p,panel) {
    const shared=searchState(p);
    const mapUrl=url('prefectures','',{...shared,section:'m-atlas-map'});
    const projectUrl=url('projects','',shared);
    const branches=[
      ['map','地図から',mapUrl,[
        ['日本地図',mapUrl],['都道府県一覧',url('prefectures','',{...shared,section:'m-atlas-pref-list'})]]],
      ['policy','政策から',url('prefectures','',{...shared,map_mode:'policy',section:'m-map-choice'}),[
        ['国の制度','../mobility-policy-history/#programs'],
        ['採択された会社別',url('award-companies')],['制度別の採択',url('awards')],['公表資料',url('catalog')]]],
      ['projects','取り組み内容から',url('prefectures','',{...shared,map_mode:'theme',section:'m-map-choice'}),[
        ['事例一覧',projectUrl],['年表',url('timeline','',shared)]]]
    ];
    const branchLink=(label,href)=>`<a ${href.startsWith('#')?'data-mnav ':''}href="${escape(href)}">${escape(label)}</a>`;
    return `<section class="m-atlas-intro m-tree-entrance" aria-labelledby="m-atlas-title"><div class="m-atlas-intro-top"><div><h1 id="m-atlas-title">自治体の交通<br class="m-tree-phone-break"> <em>取組と結果</em></h1></div><dl class="m-atlas-stats"><div><dt>収録した取組</dt><dd>${countText('canonical')}<small>件</small></dd></div><div><dt>事例の自治体</dt><dd>${countText('canonical_municipalities')}<small>自治体</small></dd></div></dl></div>${panel}<nav class="m-entry-tree" id="m-atlas-contents" tabindex="-1" aria-label="サイトの目次"><ul>${branches.map(([key,label,href,children])=>`<li class="m-entry-branch" data-branch="${key}"><a class="m-entry-root" ${href.startsWith('#')?'data-mnav ':''}href="${escape(href)}">${entryIcon(key)}<strong>${label}</strong><span aria-hidden="true">›</span></a><ul>${children.map(([name,destination])=>`<li>${branchLink(name,destination)}</li>`).join('')}</ul></li>`).join('')}</ul></nav><form class="m-atlas-search" role="search" aria-label="地域の取組を探す" data-mintro><label for="m-atlas-query" class="m-tree-sr">キーワードから探す</label><div class="m-search-row"><input type="search" id="m-atlas-query" name="q" placeholder="自治体名・取組名・キーワード" value="${escape(p.q||'')}" enterkeyhint="search"><button class="m-btn m-primary" type="submit">${entryIcon('projects')}<span>検索</span></button></div></form></section>`;
  }
  async function home(p={}) {
    if(standalone)return prefectures(p);
    const rows=await discoveryIndex();
    const featured=['NORTH-R-01','central_toyono_ai','central_tottori_torimobi','west-44211-15'].map(id=>rows.find(r=>r.id===id||r.aliases?.includes("deep:"+id)));
    return `<section class="m-section m-home-map" aria-label="地域から探す">${map(filter(rows,p),p,true,topicButtons(p,'home','',rows))}</section><section class="m-hero"><div class="m-hero-grid"><div><p class="m-kicker">Municipal Mobility / Results & Change</p><h1>全国の<br>モビリティ。<br><em>取組と結果。</em></h1><p class="m-lead">どんな結果が出て、<br>その後、どう変わったか。</p><div class="m-actions">${btn('取組を探す',url('projects'),true)}${btn('国の制度を探す','../mobility-policy-history/#programs')}${btn('採択内容を調べる',url('catalog','',{kind:'selection',review:'adoption_profile_reviewed'}))}${btn('調査状況',url('scope'))}</div></div><div class="m-stamp"><span class="m-num">${countText('canonical')}</span><p>収録した取組</p><div class="m-split"><div><b>${countText('canonical_municipalities')}</b><p>収録地域</p></div><div><b>${countText('canonical_events')}</b><p>出来事</p></div></div></div></div><div class="m-data-strip"><div><b class="m-num">${countText('canonical')}</b><span>地域の取組</span></div><div><b class="m-num">${countText('canonical_municipalities')}</b><span>収録事例の自治体</span></div><div><b class="m-num">${countText('canonical_events')}</b><span>事例の出来事</span></div><div><b class="m-num">2,120</b><span>採択・支援の資料</span></div></div><p class="m-note">${escape(asOf())}時点の収録内容。全国1,741自治体を順次調査中。<a data-mnav href="${escape(url('scope'))}">調査状況 ↗</a></p></section><section class="m-section"><div class="m-section-head"><div><p class="m-kicker">Read the turning points</p><h2>数字と、その先。</h2></div><a class="m-inline" href="${escape(url('projects'))}" data-mnav>全${countText('canonical')}件へ ↗</a></div><div class="m-grid">${featured.map(card).join('')}</div></section><section class="m-section"><p class="m-kicker">Selection is a separate fact</p><h2>採択の先を、<br>原典から確かめる。</h2><p>年度別の採択・支援2,120原票、運行等の参照497原票も収録。結果資料が未取得の原票は、別の確認状況でたどれます。</p><div class="m-actions">${btn('公募・採択等の資料へ',url('records'),true)}${btn('公式資料343件の点検',url('records','',{layer:'review'}))}${btn('国の政策・制度へ','../mobility-policy-history/')}</div></section>`;
  }
  // Show complementary evidence without adding documents to the project count.
  function evidenceSearch(p={}) {
    const pick = keys => Object.fromEntries(keys.filter(key=>p[key]).map(key=>[key,p[key]]));
    // Keep only conditions with a compatible scope in the destination.
    const records = pick(['q','pref','municipality','agency','topics','theme','purpose','lifecycle','class_status']);
    const catalog = pick(['q','pref']);
    return `<nav aria-label="事例以外の資料も探す"><p class="m-note">事例一覧と、採択・履歴の原票や公表資料は、収録範囲が異なります。</p><div class="m-actions">${btn('原票も探す',url('records','',{...records,layer:'selection'}))}${btn('公表資料も探す',url('catalog','',catalog))}${btn('調査状況',url('scope'))}</div></nav>`;
  }
  function sortProjects(rows) {
    const order=r=>{const codes=(r.prefectures||[]).map(name=>geography.findIndex(g=>g.name===name)).filter(n=>n>=0);return codes.length?Math.min(...codes):999;};
    return [...rows].sort((a,b)=>order(a)-order(b)||String(a.municipality||'').localeCompare(String(b.municipality||''),'ja')||String(a.title||'').localeCompare(String(b.title||''),'ja')||a.id.localeCompare(b.id));
  }
  async function projects(p) {
    if(selectedLayer(p)!=='canonical')return records(p);
    const rows=await discoveryIndex(true),found=sortProjects(filter(rows,p));const page=pagination(found,p,'projects');
    return pageHead(standalone?'02 ／ 事例を探す':'Regional results',standalone?'事例を探す':'結果から、<br>読む。','地域の取組を、利用実績・費用・その後の変化から探せます。')+`<section class="m-section">${standalone?'':`<div class="m-actions" style="margin:0 0 24px">${btn('公式の実績153原票も読む',url('records','',{layer:'review',evidence:'outcome_result'}))}</div>`}${standalone?'':viewLinks(p,found.length)}${filters(rows,p,'projects')}${standalone?`<div id="m-atlas-results" tabindex="-1">${discoveryCounts(found,rows)}</div>`:discoveryCounts(found,rows)}${standalone?viewLinks(p,found.length):''}${evidenceSearch(p)}<p class="m-small">並び順：都道府県 → 自治体 → 取組名。所在地未確定の記録は末尾に表示します。</p>${found.length?`<div class="m-grid">${page.slice.map(card).join('')}</div>`:empty('この条件に一致する事例は、この一覧には未収録です。原票や公表資料に記録がある場合があります。')}${page.nav}${standalone?`<p class="m-note">${btn('公表資料・公式実績原票へ',url('records','',{layer:'review',evidence:'outcome_result'}))}</p>`:''}</section>`;
  }
  async function prefectures(p={}) {
    await loadMapPrograms(p);
    const layer=selectedLayer(p),rows=await (layer==='canonical'?discoveryIndex(true):index(layer)),found=filter(rows,p);
    if(layer!=='canonical')return pageHead('Map / selected source layer','地図の対象を選ぶ。')+viewLinks(p,found.length);
    if(standalone) {
      const active=Object.keys(searchState(p)).length>0;
      const mode=['policy','theme'].includes(p.map_mode)?p.map_mode:'map';
      const modes=[['map','地図から'],['policy','政策から'],['theme','取り組み内容から']];
      const rail=`<nav class="m-map-mode" aria-label="地図の探し方">${modes.map(([k,label])=>`<a data-mnav ${mode===k?'aria-current="page"':''} href="${escape(url('prefectures','',{...searchState({...p,program:'',topics:'',theme:''}),map_mode:k==='map'?'':k,section:'m-atlas-map'}))}">${label}</a>`).join('')}</nav>`;
      let chooser='';
      if(mode!=='map'){
        const isPolicy=mode==='policy';
        const metadata=isPolicy?mapProgramMetadata:[];
        const ids=[...new Set(rows.flatMap(r=>r.program_ids||[]))];
        const availablePrograms=metadata.filter(x=>[x.program_id,...(x.baseline_program_ids||[])].some(id=>ids.includes(id))||x.program_id===p.program);
        const programs=availablePrograms.map(x=>[x.program_id,x.name]);
        const known=new Set(availablePrograms.flatMap(x=>[x.program_id,...(x.baseline_program_ids||[])]));
        const choices=isPolicy?[...programs,...ids.filter(x=>!known.has(x)).map(x=>[x,x])]:taxonomy()?.categories.map(x=>[x.code,x.label||x.name||x.code])||[];
        const field=isPolicy?'program':'topics';
        const preserved=searchState({...p,program:'',topics:'',theme:''});
        chooser=`<form class="m-map-choice" id="m-map-choice" data-mfilter data-view="prefectures"><input type="hidden" name="map_mode" value="${mode}"><input type="hidden" name="section" value="m-atlas-map">${Object.entries(preserved).map(([k,v])=>`<input type="hidden" name="${escape(k)}" value="${escape(v)}">`).join('')}<label for="m-map-scope">${isPolicy?'政策・支援枠を選ぶ':'取り組みのテーマを選ぶ'}</label><div><select id="m-map-scope" name="${field}">${options(choices,p[field],isPolicy?'すべての政策':'すべてのテーマ')}</select><button type="submit" class="m-btn">地図に表示</button></div></form>`;
      }
      return atlasEntrance(p,`<section class="m-section m-home-map m-map-entry m-atlas-map" id="m-atlas-map" tabindex="-1" aria-labelledby="m-map-title"><div class="m-atlas-maphead"><div><h2 id="m-map-title">日本地図</h2></div><form data-mpref class="m-atlas-pref" aria-label="都道府県を選ぶ">${hiddenState({...p,pref:'',municipality:''})}${p.q?`<input type="hidden" name="q" value="${escape(p.q)}">`:''}<label for="m-atlas-pref">都道府県名から選ぶ</label><div><select id="m-atlas-pref" name="region" required>${options(geography.map(g=>g.name),p.pref,'都道府県を選択')}</select><button type="submit" class="m-btn">開く</button></div></form></div>${rail}${chooser}${active?`<div class="m-atlas-context"><p>${escape(kindCountText(found))}を表示中</p><a data-mnav href="${escape(url('prefectures','',{section:'m-atlas-map'}))}">地図の条件を解除</a></div>`:''}${!topicCodes(p).length?`<div class="m-atlas-legend" aria-label="地図の色は収録記録数"><span>地図の色：収録記録数</span>${[['#263645','0'],['#306579','1'],['#77dcf6','2–3'],['#ffe29a','4以上']].map(([c,l])=>`<span><i style="--map-swatch:${c}"></i>${l}</span>`).join('')}</div>`:''}<p class="m-map-zero">0件＝${active?'この条件では未収録':'未収録'}</p>${map(found,p,true,'',true)}<details class="m-map-filters" ${active?'open':''}><summary>詳細条件</summary>${topicButtons(p,'prefectures','',rows)}${filters(rows,p,'prefectures')}</details></section>`);

    }
    return pageHead('Prefecture → Municipality → Project','地域から、<br>その先へ。','テーマを選んで、地域の取組を地図から探せます。')+`<section class="m-section">${viewLinks(p,found.length,'prefectures')}${filters(rows,p,'prefectures')}${discoveryCounts(found,rows)}${map(found,p)}</section>`;}
  async function prefecture(name,p) {
    await loadMapPrograms(p);
    if(!geography.some(g=>g.name===name))return empty('都道府県が見つかりません。');
    if(selectedLayer(p)!=='canonical'){const rows=await index(selectedLayer(p)),found=filter(rows,{...p,pref:name}),pg=pagination(found,p,'prefecture',name);return pageHead('Region / '+name,escape(name)+'。')+`<section class="m-section">${viewLinks({...p,pref:name},found.length,'prefectures')}${filters(rows,{...p,pref:name},'prefectures')}${counts(found.length,rows.length,'記録')}<div class="m-grid">${pg.slice.map(card).join('')}</div>${pg.nav}</section>`;}
    const [deep,master]=await Promise.all([discoveryIndex(true),data('municipalities.json')]);const rows=filter(deep,{...p,pref:name});const available=new Set(rows.flatMap(x=>x.codes));
    const muniQuery=standalone?(p.municipal_q||(p.all==='1'?p.q:'')||''):(p.q||'');const showAll=p.all==='1'||Boolean(muniQuery);const munis=master.filter(m=>m.prefecture_name===name&&(showAll||available.has(m.municipality_code))&&(!muniQuery||norm(m.municipality_name+m.municipality_code).includes(norm(muniQuery))));
    const countyPage=pagination(sortProjects(rows),p,'prefecture',name,12);
    const cases=standalone?`<section class="m-section m-pref-cases" aria-labelledby="m-countypage"><div><h2 id="m-countypage">${escape(name)}の事例</h2>${discoveryCounts(rows,rows)}</div>${countyPage.slice.length?`<div class="m-grid">${countyPage.slice.map(card).join('')}</div>${countyPage.nav}`:empty('この地域・条件の事例は未収録です。')}</section>`:'';
    return crumb([['地図へ戻る',url('prefectures','',{...searchState({...p,pref:'',municipality:''}),map_mode:p.map_mode,section:'m-atlas-map'})],[name]])+pageHead('地域',escape(name),'')+cases+`<section class="m-section">${standalone?'':viewLinks({...p,pref:name},rows.length,'prefectures')+filters(deep,{...p,pref:name},'prefectures')}<p class="m-kicker">${hasObservations()?escape(kindCountText(rows)):rows.length+'取組'} ／ ${available.size}自治体</p><h2>自治体を選ぶ。</h2><form class="m-municipal-search" data-mmunicipal data-pref="${escape(name)}">${hiddenState({...p,pref:name})}${standalone&&p.q?`<input type="hidden" name="q" value="${escape(p.q)}">`:''}<input type="search" name="${standalone?'municipal_q':'q'}" aria-label="${name}の自治体を検索" placeholder="自治体名またはコード" value="${escape(muniQuery)}"><button class="m-btn" type="submit">検索 ↗</button></form>${munis.length?`<ul class="m-municipality-list">${munis.map(m=>`<li><a href="${escape(url('municipality',m.municipality_code,{...searchState(p),map_mode:p.map_mode}))}" data-mnav><b>${escape(m.municipality_name)}</b><span>${m.municipality_code} ／ ${available.has(m.municipality_code)?hasObservations()?kindCountText(rows.filter(x=>x.codes.includes(m.municipality_code))):rows.filter(x=>x.codes.includes(m.municipality_code)).length+'件':m.research_depth}</span></a></li>`).join('')}</ul>`:empty('該当する自治体の事例は未収録です。')}${!showAll?`<div class="m-actions">${btn('未調査を含む自治体名簿から探す',url('prefecture',name,{...searchState(p),all:'1'}))}</div>`:''}<p class="m-note">事例未収録でも、採択原票・参照資料・自治体履歴が見つかる場合があります。</p><div class="m-actions">${standalone?btn(name+'の事例一覧・絞り込み',url('projects','',{...searchState(p),pref:name}),true):''}${btn(name+'の採択・支援原票',url('records','',{...searchState(p),pref:name}))}</div></section>`;
  }
  async function municipality(code,p) {
    await loadMapPrograms(p);
    const [master,rows,local]=await Promise.all([data('municipalities.json'),discoveryIndex(),index('local')]);const m=master.find(x=>x.municipality_code===code);
    if(!m)return empty('自治体コードが見つかりません。');const d=filter(rows,{...p,municipality:code}),l=filter(local,{...p,municipality:code});
    return crumb([['地域から',url('prefectures','',searchState(p))],[m.prefecture_name,url('prefecture',m.prefecture_name,searchState(p))],[m.municipality_name]])+pageHead(m.prefecture_name+' / '+code,escape(m.municipality_name)+'。','同じ自治体の取組も、事業の同一性を確認して整理しています。')+`<section class="m-section">${viewLinks({...p,municipality:code},d.length)}${topicButtons({...p,municipality:code},'municipality',code,rows)}${discoveryCounts(d,rows)}<h2>結果と変遷。</h2>${d.length?`<div class="m-grid">${d.map(card).join('')}</div>`:empty('この自治体の事例は未収録です。')}<div class="m-actions">${btn('採択・支援の地域表記から探す',url('records','',{...searchState(p),pref:m.prefecture_name,municipality:code,q:m.municipality_name}))}</div></section>${l.length?`<section class="m-section"><h2>自治体公式資料。</h2><p class="m-small">資料ごとの記録です。事例数に合算しません。</p><div class="m-grid">${l.map(card).join('')}</div></section>`:''}`;
  }
  async function detailRow(layer,id) {const rows=await index(layer);const row=rows.find(x=>x.id===id);if(!row)return {};const shard=await data(row.detail);const evidence=taxonomy()?await data('classification-evidence/'+layer+'.json'):{};return {row:{...row,classification_evidence:evidence[id]},detail:shard[id]};}
  function returnUrl(p,fallback='projects') {const from=p.from||fallback;return /^[a-zA-Z]+(?:\/|\?|$)/.test(from)?(p.from_origin==='policy'?'../mobility-policy-history/':(standalone?'':base))+'#'+from:url(fallback);}
  function refLinks(refs,view,id,p) {return list(refs).filter(Boolean).map(r=>r.source_id||typeof r==='string'?`<a class="m-ref" href="${escape(url(view,id,{...p,section:'source-'+(r.source_id||r)}))}" data-mnav title="${escape(r.locator||'原典の該当箇所')}">原典${r.locator?' · '+escape(r.locator):''}</a>`:/^https?:\/\//.test(r.url||'')?`<a class="m-ref" href="${escape(r.url)}" target="_blank" rel="noopener noreferrer">原典 ↗</a><span class="m-small">${escape(r.locator||'')}</span>`:'').join('');}
  function sourceList(sources) {
    return `<ul class="m-source-list">${sources.map(s=>{const id=s.source_id||s.id;return `<li id="source-${escape(id)}"><p class="m-src-id">${escape(id||'原典')}</p><h3>${escape(s.title||s.name||'原典資料')}</h3><dl><dt>公表者</dt><dd>${escape(s.publisher||'資料ごとに確認')}</dd><dt>資料の公表日・記載日</dt><dd>${escape(s.document_date||s.date||s.dates?.join(' / ')||'未取得')}<br>${escape(s.reporting_period||'')}</dd><dt>該当箇所</dt><dd>${escape(s.locator||s.locators?.join(' / ')||'原典の該当記述を参照')}</dd><dt>原典の最終確認日</dt><dd>${escape(s.accessed_at||s.accessed||'未取得')}</dd></dl>${/^https:\/\//.test(s.url||'')?`<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">公開原典を開く ↗</a>`:'<p class="m-small">公開URLの確定待ち</p>'}</li>`;}).join('')}</ul>`;
  }
  function isPlanned(ev) {return ['planned','actual','interim','trial_ended','service_ended','suspended'].includes(ev.phase)?ev.phase==='planned':/予定|目標|計画|planned|future/i.test([ev.event_text,ev.date_label,ev.status_as_recorded].join(' '));}
  function eventList(events,view,id,p) {
    return `<ol class="m-event-list">${events.map(ev=>{const planned=isPlanned(ev);const evrefs=ev.source_refs||[{source_id:ev.source_id,locator:ev.source_locator}];return `<li class="m-event ${planned?'m-planned':''}" id="event-${escape(ev.event_id)}">${list(ev.original_ids).filter(x=>x!==ev.event_id).map(x=>`<span id="event-${escape(x)}"></span>`).join('')}<time>${escape(ev.date_label||'日付未取得')}</time>${ev.evidence_conflict?badge('原典間の相違あり・確定実績として扱わない','m-stop'):planned?badge('予定・目標（実績に含めない）','m-stop'):''}<h3>${escape(ev.event_text)}</h3><p class="m-small">${escape(ev.status_as_recorded||'原典の記載')} ／ ${escape(precisionNames[ev.date_precision]||'原文の日付精度')}<br>${ev.date_role&&ev.date_role!=='event_date_as_recorded'?'資料日・報告期間の記載：実際の実施日とは別。<br>':''}</p>${refLinks(evrefs,view,id,p)}${list(ev.source_variants).length?`<details class="m-event-sources"><summary>原典の記載を確認（${ev.source_variants.length}件）</summary>${ev.identity_note?`<p class="m-small">${escape(ev.identity_note)}</p>`:''}${ev.source_variants.map(v=>`<div class="m-claim"><p><b>${escape(v.date_label||'日付未取得')}</b> ／ ${escape(precisionNames[v.date_precision]||'原記載')}</p><p>${escape(v.event_text)}</p>${refLinks(v.source_refs,view,id,p)}</div>`).join('')}</details>`:''}</li>`;}).join('')}</ol>`;
  }
  function claimHtml(c,id,p) {return `<div class="m-claim" id="claim-${escape(c.claim_id)}">${list(c.original_ids).filter(x=>x!==c.claim_id).map(x=>`<span id="claim-${escape(x)}"></span>`).join('')}<h3>${escape((c.label||'').replace(/旧記録/g,'原記録').replace(/追加詳査/g,'結果詳査'))}${c.analysis_flag||c.claim_type==='analysis'?' ［分析・解釈］':''}</h3><p>${numberMarkup(c.statement)}</p><div class="m-refline">${escape(c.claim_id)} ${refLinks(c.source_refs,'case',id,p)}</div></div>`;}
  function shortClaim(c,id,p) {
    if(!c)return '<p class="m-small">未取得</p>';
    const parts=c.statement.split(/(?<=。)\s*/u).filter(Boolean),first=parts[0]||c.statement;
    return `<p>${escape(first)}</p>${parts.length>1?`<details><summary>確認範囲</summary><p class="m-small">${escape(parts.slice(1).join(' '))}</p></details>`:''}<p class="m-small">${escape(c.claim_id)} ${refLinks(c.source_refs,'case',id,p)}</p>`;
  }
  // These callouts are literal observations, not calculated success measures.
  function resultFigures(c,p) {
    const definitions={
      'NORTH-R-01':[
        ['延べ乗車','2,190','人','2024.10.15–2025.02.11','利用実績'],
        ['予約','1,979','件','2024.10.15–2025.02.11','利用実績'],
        ['乗合が発生した予約','284','件','2024.10.15–2025.02.11','利用実績']],
      'central_toyono_ai':[
        ['R4年度','115','人/日','無料実証・28運行日','結果観測'],
        ['R5年度','26','人/日','有料実証・126運行日','結果観測'],
        ['R6年度','18','人/日','有料実証・31運行日','結果観測']],
      'central_tottori_torimobi':[
        ['アプリ調査','269','人','R7年度の調査対象','結果観測'],
        ['外出が増えた','17.1','%','R7年度アプリ調査・269人','結果観測'],
        ['他の公共交通利用が増えた','2.6','%','R7年度アプリ調査・269人','結果観測']],
      'west-44211-15':[['延べ乗車','99','乗車','FY2022・安心院まちなか循環便','利用実績']]
    };
    const figures=definitions[c.case_id]||(c.aliases||[]).map(a=>definitions[a.replace(/^deep:/,'')]).find(Boolean);if(!figures)return '';
    return `<div class="m-figure-strip" data-columns="${figures.length}" aria-label="原典で確認した主な実績">${figures.map(([label,value,unit,context,claimLabel])=>{
      const claim=c.claims.find(x=>x.label===claimLabel&&x.statement.includes(value));
      if(!claim)return '';
      return `<dl class="m-figure"><dt>${escape(label)}</dt><dd><b class="m-figure-value">${escape(value)}</b><span class="m-figure-unit">${escape(unit)}</span><span class="m-figure-context">${escape(context)}</span>${refLinks(claim.source_refs,'case',c.case_id,p)}</dd></dl>`;
    }).join('')}</div>`;
  }
  function adoptionProfiles(profiles,open=false) {
    if(!profiles?.length)return '';
    const status={not_found_in_reviewed_sources:'確認した公表資料では未取得',not_publicly_disclosed:'原典で非公表と明記',ambiguous:'資料間の相違あり・要確認'};
    const phase={planned:'採択時の計画',later_plan:'後年の計画・構想',program_rule:'制度共通条件（個別実績ではない）',approved:'採択・承認情報',actual:'実績としての記載',retrospective_description:'後年の事業説明',unknown:'記載時点の区分未確認'};
    return `<details class="m-background"${open?' open':''}><summary>採択された内容（公表範囲） ${profiles.length}件</summary><p class="m-small">計画・採択額と実績・決算は別の情報です。</p>${profiles.map(a=>`<section id="adoption-${escape(a.id)}"><h3>${escape(a.title)}</h3><p>${escape([a.fiscal_year!=null?a.fiscal_year+'年度':'',a.program_name,a.award_date].filter(Boolean).join(' ／ '))}</p><div class="m-table-wrap"><table><thead><tr><th>項目</th><th>確認できた内容</th><th>原典</th></tr></thead><tbody>${(a.fields||[]).map(f=>`<tr><th>${escape(f.label)}</th><td>${f.status==='documented'?escape(f.display_value??plain(f.value)):escape(status[f.status]||'未確認')}${f.status==='documented'?'<p class="m-small">'+escape(phase[f.phase]||phase.unknown)+'</p>':''}</td><td>${(f.source_refs||[]).map(s=>`<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">原典 ↗</a> ${escape(s.locator||'')}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>${a.observation_ids?.length?`<p>${a.observation_ids.map(id=>`<a data-mnav href="${escape(url('observation',id))}">関連する結果資料を見る ↗</a>`).join(' ／ ')}</p>`:''}${a.canonical_ids?.length?`<p>${a.canonical_ids.map(id=>`<a data-mnav href="${escape(url('case',id))}">この取組の結果・経過を見る ↗</a>`).join(' ／ ')}</p>`:''}</section>`).join('')}</details>`;
  }
  async function caseDetail(id,p) {
    const {row,detail:c}=await detailRow('canonical',id);if(!c)return empty('案件IDが見つかりません。');
    const claims=c.claims||[],call=claims.find(x=>x.section==='call'),selection=claims.find(x=>x.section==='selection'),lesson=claims.find(x=>x.section==='lesson');
    const results=claims.filter(x=>x.section==='result'),unknown=results.filter(x=>/^(未確認|未取得|この資料では未取得)/.test(x.statement)),known=results.filter(x=>!unknown.includes(x));
    const events=[...c.events].sort((a,b)=>(a.sort_key||'9999').localeCompare(b.sort_key||'9999'));
    const parameter={...p};delete parameter.section;
    const related=c.related_baseline||[];
    const localityCodes=list(c.municipality_codes||row.codes||c.municipality_code);
    const background = `<details class="m-background"><summary>公募・採択の背景（参考）</summary><div class="m-call-grid"><div><h2>公募と目的。</h2>${claims.filter(x=>x.section==='call').map(x=>shortClaim(x,id,parameter)).join('')||shortClaim(null,id,parameter)}</div><div><h2>採択と実施内容。</h2>${claims.filter(x=>x.section==='selection').map(x=>shortClaim(x,id,parameter)).join('')||shortClaim(null,id,parameter)}</div></div><p class="m-small">公募・採択は結果とは別の事実です。結果と年月変遷を先に掲載しています。</p></details>`;
    const sourceDates=[...new Set(c.sources.map(s=>s.document_date).filter(Boolean))];
    return crumb([['一覧へ',returnUrl(p)],[c.prefecture,url('prefecture',c.prefecture)],[c.municipality,url('municipality',c.municipality_code)]])+`<section class="m-hero m-detail-title"><p class="m-kicker">Result history / ${escape(id)}</p><p class="m-local">${escape(c.prefecture)} ${escape(c.municipality)}</p><h1>${escape(c.title)}</h1><div class="m-badges">${badge(row.evidence_label||'確認資料を収録',row.evidence==='deep_result'?'m-result':'')}${badge(c.state_label,['service_end','pause'].includes(c.state)?'m-stop':'')}${badge('自治体コード '+localityCodes.join('・'))}</div>${classificationTags(row)}<div class="m-observation"><p class="m-small">最後に確認できた状況</p><p>${escape(c.current_observation)}</p><p class="m-small">基礎年表の最終記録：${escape(row.last_event_date||events.at(-1)?.date_label||"日付未確認")}${c.current_status_checked_at?' ／ 原典確認日 '+escape(c.current_status_checked_at):''}<br>${escape(c.research_checked_at||asOf())}を確認基準日とし、記録後の状態は推定しません。</p></div>${standalone?`<nav class="m-atlas-detail-nav" aria-label="この事例の目次"><a data-mnav href="${escape(url('case',id,{...parameter,section:'results'}))}">実績・結果</a><a data-mnav href="${escape(url('case',id,{...parameter,section:'changes'}))}">その後・年表</a><a data-mnav href="${escape(url('case',id,{...parameter,section:'sources'}))}">公開原典</a></nav>`:''}</section><div class="m-detail-layout"><article>${researchUpdate(c)}<section class="m-section" id="results"><p class="m-kicker">What actually happened</p><div class="m-step-heading"><span class="m-num">03</span><h2>どうなったか。</h2></div>${resultFigures(c,parameter)}${(claims.some(x=>x.claim_id.endsWith(':summary'))?known.filter(x=>x.claim_id.endsWith(':summary')):known).map(x=>claimHtml(x,id,parameter)).join('')}${caseMetrics(c.metrics,id,parameter)}${claims.some(x=>x.claim_id.endsWith(':summary'))?known.filter(x=>!x.claim_id.endsWith(':summary')).map(x=>claimHtml(x,id,parameter)).join(''):''}${unknown.length?`<details><summary>不足している項目 ${unknown.length}</summary>${unknown.map(x=>claimHtml(x,id,parameter)).join('')}<p class="m-small">確認資料では未取得。未公表・不存在とは断定しません。</p></details>`:''}</section><section class="m-section" id="changes"><div class="m-step-heading"><span class="m-num">04</span><h2>その後の経過。</h2></div><p class="m-small">確認できた転換点だけを表示。記録のない期間は運行線でつなぎません。</p><div class="m-trace" aria-label="出来事の見取り図">${events.map(ev=>`<a href="${escape(url('case',id,{...parameter,section:'event-'+ev.event_id}))}" data-mnav><b>${escape(ev.date_label)}</b><span>${escape(ev.event_text)}</span></a>`).join('')}</div>${eventList(events,'case',id,parameter)}</section><section class="m-section"><p class="m-kicker">Lessons / limits</p><h2>教訓と確認の限界。</h2>${claims.filter(x=>x.section==='lesson').map(x=>claimHtml(x,id,parameter)).join('')||'<p>教訓は未整理です。</p>'}<p class="m-small">分析・解釈はラベルで区別し、原典に記された事実とは分けて示します。</p></section>${adoptionProfiles(c.adoption_profiles)}${background}${classificationEvidence(row)}${continuityNotes(c)}${c.aliases?.length?`<details class="m-background"><summary>同一事業の記録対応・根拠</summary><p>${escape(c.aliases.join(' / '))}</p>${objectValue(c.identity_notes||'原典と事業の同一性を照合して表示しています。')}</details>`:''}${related.length?`<section class="m-section"><h2>関連資料との照合。</h2>${related.map(x=>`<p><a href="../mobility-policy-history/#case/${escape(x.baseline_case_id)}">${escape(x.baseline_case_name)} ↗</a></p><p class="m-small">同じ原典を参照しています。事業同一性・継承は未確定です。</p>`).join('')}</section>`:''}<section class="m-section" id="sources"><h2>公開原典を読む。</h2>${sourceList(c.sources)}</section><section class="m-section"><details><summary>原記録・訂正履歴</summary>${claims.some(x=>x.section==='metadata')?`<details><summary>調査範囲メタデータ（結果の事実とは別）</summary>${claims.filter(x=>x.section==='metadata').map(x=>claimHtml(x,id,parameter)).join('')}</details>`:''}${(c.corrections||[]).map(x=>`<p>${escape(x.reason)}</p><p class="m-small">訂正前：${escape(x.old_statement)}<br>訂正後：${escape(x.corrected_statement)}</p>`).join('')}<a class="m-inline" href="${escape(base+row.detail)}" target="_blank" rel="noopener">構造化データを開く ↗</a></details></section></article><aside><p><b>この案件を読む</b></p><a href="${escape(url('case',id,{...parameter,section:'results'}))}" data-mnav>03 結果報告 ↓</a><a href="${escape(url('case',id,{...parameter,section:'changes'}))}" data-mnav>04 年表 ↓</a><a href="${escape(url('case',id,{...parameter,section:'sources'}))}" data-mnav>公開原典 ↓</a><a href="${escape(url('municipality',c.municipality_code))}" data-mnav>${escape(c.municipality)}の別の取組 ↗</a><p class="m-small">資料の公表日と出来事の日付は別です。公表日は各出典に記載しています。</p></aside></div>`;
  }
  function continuityNotes(c) {
    if(!c.baseline_case_id&&!list(c.evidence_conflicts).length&&!list(c.research_corrections).length)return '';
    return `<section class="m-section"><h2>原典の照合・異説。</h2>${c.baseline_case_id?`<p>同一事業の原記録：${escape(c.baseline_case_id)}。事業数に重複計上しません。</p><p>${objectValue(c.identity_evidence||'同一性根拠未取得')}</p><a href="../mobility-policy-history/#case/${encodeURIComponent(c.baseline_case_id)}">根拠の原記録を読む ↗</a>`:''}${c.correction_note?`<p class="m-note">${escape(c.correction_note)}</p>`:''}${list(c.evidence_conflicts).length?`<h3>原典間の相違（確定訂正ではありません）</h3>${objectValue(c.evidence_conflicts)}<p class="m-note">相反する記載は原典別に保持しています。双方を確定実績として合算・採用しません。</p>`:''}${c.baseline_event_context?`<details><summary>出来事の原記録と照合</summary>${objectValue(c.baseline_event_context)}</details>`:''}${list(c.research_corrections).length?`<h3>訂正・再検証の履歴</h3>${objectValue(c.research_corrections)}`:''}</section>`;
  }
  function caseMetrics(metrics,id,p) {
    if(!list(metrics).length)return '';
    const metricRefs=m=>m.source_refs||(m.source?[{...m.source,source_id:m.source.source_id||m.source.document_id}]:[]);
    const phaseNames={actual:'実績の観測',interim:'途中経過',planned:'計画・目標',unknown:'区分未確認'};
    const group=(values,planned)=>!values.length?'':`<h3 class="m-metric-heading">${planned?'計画・目標（実績とは別）':'指標の定義・期間・根拠'}</h3><div class="m-table-wrap"><table><thead><tr><th>何を測ったか / 原ID</th><th>値・単位</th><th>対象期間 / 区分</th><th>根拠</th></tr></thead><tbody>${values.map(m=>`<tr><td>${escape(m.definition||m.name||m.label||'定義未取得')}<br><span class="m-small">${escape(m.metric_id||m.id||'')}</span></td><td>${escape(m.value??'未取得')} ${escape(m.unit||'')}</td><td>${escape(m.period||'期間未取得')}<br>${escape(phaseNames[m.phase]||'原典の区分を参照')}${m.verification&&m.verification!=='verified'?'<br>数値未確認':''}${m.denominator!=null?'<br>対象：'+escape(plain(m.denominator)):''}${m.note?'<p class="m-small">'+escape(m.note)+'</p>':''}</td><td>${refLinks(metricRefs(m),'case',id,p)}<div class="m-small">${list(metricRefs(m)).map(r=>escape(r.locator||'')).join(' / ')}</div></td></tr>`).join('')}</tbody></table></div>`;
    return group(metrics.filter(m=>m.phase!=='planned'),false)+group(metrics.filter(m=>m.phase==='planned'),true);
  }
  function resultExtras(rv) {
    return [['結果の補足',rv.result_context],['利用者の評価',rv.user_evaluation],['課題',rv.challenges],['目標と実績の比較',rv.target_gap]].filter(([,v])=>v&&plain(v)!==rv.issues&&plain(v)!==rv.summary).map(([label,v])=>`<div class="m-claim"><h3>${escape(label)}</h3><p>${escape(plain(v))}</p></div>`).join('');
  }
  function objectValue(v) {
    if(v==null||v==='')return '未取得';
    if(typeof v==='number')return escape(v.toLocaleString('ja-JP',{maximumFractionDigits:20}));
    if(Array.isArray(v))return `<ul>${v.map(x=>`<li>${objectValue(x)}</li>`).join('')}</ul>`;
    if(typeof v==='object')return `<div class="m-table-wrap"><table><tbody>${Object.entries(v).filter(([k])=>!['sources','source_ids','source_refs','raw'].includes(k)).map(([k,x])=>`<tr><th>${escape(objectLabels[k]||k)}</th><td>${objectValue(x)}</td></tr>`).join('')}</tbody></table></div>`;
    const names={confirmed:'確認済み',not_obtained:'未取得',reported_demonstration_accounts_not_audited_settlement:'実証報告の会計値（監査済み決算とは別）'};
    return escape(names[v]||v).replace(/\n/g,'<br>');
  }
  function metricsTable(metrics,kind) {return !metrics?.length?'':`<h3>${kind==='plan'?'当初計画・目標（実績とは別）':'実績の指標'}</h3><div class="m-table-wrap"><table><thead><tr><th>何を測ったか</th><th>値・単位</th><th>対象期間・母数</th></tr></thead><tbody>${metrics.map(m=>`<tr><td>${escape(m.definition||m.metric||m.name||'原典の記載')}</td><td><b class="m-metric-value">${escape(m.value??m.amount??'未取得')}</b> ${escape(m.unit||'')}</td><td>${escape(m.period||'対象期間未取得')}${m.denominator?' ／ 母数 '+escape(m.denominator):''}</td></tr>`).join('')}</tbody></table></div>`;}
  async function records(p) {
    const layer=layerNames[p.layer]?p.layer:'selection';const [rows,master,progs]=await Promise.all([index(layer),(p.municipality||p.pref)?data('municipalities.json'):Promise.resolve([]),data('programs.json')]);const found=filter(rows,p,master),page=pagination(found,{...p,layer},'records');
    const pr=progs.find(x=>x.program_id===p.program||x.baseline_program_ids.includes(p.program));
    const units={selection:'記録',reference:'記録',review:'記録',local:'記録',history:'記録'};
    return pageHead('Full record search','原票を、<br>たどる。','資料の種類ごとに検索します。年度別の採択原票を、独立した事業数には合算しません。')+`<section class="m-section"><nav class="m-layers" aria-label="検索する資料の種類">${Object.entries(layerNames).map(([key,label])=>`<a href="${escape(url('records','',{...p,layer:key,page:'',state:'',evidence:''}))}" ${layer===key?'aria-current="page"':''} data-mnav>${label} ${summary.counts[key]}</a>`).join('')}</nav>${p.program?`<h3>${escape(pr?.name||p.program)}</h3><p class="m-small">政策IDとの既存対応を使用。同一事業・成果達成を保証しません。テーマ類似だけで採択・財源を結び付けません。 <a href="${escape(url('records','',{...p,program:'',page:''}))}" data-mnav>制度条件を解除 ↗</a></p>`:''}${layer==='selection'?`<div class="m-actions">${btn('国の採択を制度別に見る',url('awards','',{q:p.q,year:p.year}))}</div>`:''}${viewLinks({...p,layer},found.length,'records')}${filters(rows,{...p,layer},'records','',master,progs)}${p.municipality?'<p class="m-note">地域表記の一致も含みます。個別案件の事業範囲・主体の一致を確定したものではありません。</p>':''}${counts(found.length,rows.length,units[layer])}${found.length?`<div class="m-grid">${page.slice.map(card).join('')}</div>`:empty('この条件に一致する原票はありません。')}${page.nav}${layer==='review'?'<p class="m-note">343点検記録の結果証拠は、実績153・調査成果1・中間結果1。部分実施1・終了のみ1は別扱いです。申請計画や事業概要も、資料種別を保って収録しています。</p>':''}</section>`;
  }
  async function recordDetail(id,p) {
    const layer=layerNames[p.layer]?p.layer:'selection';const {row,detail:r}=await detailRow(layer,id);if(!r)return empty('原票IDが見つかりません。');
    const addition=r.research_record_update||row.research_record_update;
    const recordAddition=addition?`<section class="m-section m-research-update"><p class="m-kicker">追加確認 / 2026.11.03</p><h2>${escape(addition.title)}</h2><p class="m-lead">${escape(addition.summary)}</p><p><a href="${escape(addition.source_url)}" target="_blank" rel="noopener noreferrer">原典 ${escape(addition.locator)} ↗</a></p><p><a href="${escape(addition.url)}">新しい結果と原典の照合を読む ↗</a></p><p class="m-small">以下の原票は当時の記録として保持しています。</p></section>`:'';
    const rv=layer==='review'?r:r.review;const raw=rv?.raw_record||{};const correction=r.classification_correction;
    let sources=[];
    if(rv) {
      sources=[{source_id:rv.summary_evidence_source_id||rv.source_id,url:rv.summary_evidence_url||rv.source_url,title:'結果・要約の根拠',locator:rv.summary_evidence_locator||rv.source_locator,document_date:rv.document_date,reporting_period:rv.reporting_period,publisher:rv.source_publisher||'公開原典の発行主体'}];
      const extra=list(rv.additional_result_sources);for(const s of extra)if(typeof s==='object')sources.push({source_id:s.source_id||s.id||'additional-'+(sources.length+1),title:s.title||'追加の結果原典',url:s.url||s.source_url,locator:s.locator||s.source_locator,document_date:s.document_date});
    }
    if(r.source_url&&!sources.some(s=>s.url===r.source_url))sources.push({source_id:r.source_ids?.[0]||'original',url:r.source_url,title:'採択・原票の根拠',locator:r.source_locator,document_date:r.announcement_date||r.publication_date});
    for(const src of r.resolved_sources||[]) {const i=sources.findIndex(s=>s.source_id===src.source_id);if(i>=0)sources[i]=src;else sources.push(src);}
    const evs=layer==='review'?r.events:(r.review_events||[]);
    return crumb([['原票一覧へ',returnUrl(p,'records')],[layerNames[layer]]])+`<section class="m-hero m-detail-title"><p class="m-kicker">${escape(layerNames[layer])} / ${escape(id)}</p><h1>${escape(row.title)}</h1><p class="m-local">${escape(r.region||row.prefectures.join('・'))}</p><div class="m-badges">${badge(row.evidence_label,rv?.result_evidence_kind==='outcome_result'?'m-result':'')}${badge(row.state_label)}</div>${classificationTags(row)}<p class="m-note">${escape(r.counting_unit||'原票・資料ごとの記録')}。採択、実施、成果、現在の継続は別に確認します。</p></section><div class="m-detail-layout"><article>${recordAddition}<section class="m-section m-call-grid"><div><div class="m-step-heading"><span class="m-num">01</span><h2>公募と目的。</h2></div><p>${escape(raw.call_brief?.text||'公募条件の詳細は、この原票では未取得です。結果資料の整理を優先しています。')}</p></div><div><div class="m-step-heading"><span class="m-num">02</span><h2>採択・主体。</h2></div><p>${escape(raw.selection_brief?.text||r.status||r.support_type||'原票の内容を保持')}</p><p>${escape(r.operator||rv?.operator||'主体名は原典で確認')}</p><p class="m-small">${escape(r.operator_role||'原典の主体欄。実際の運行主体・契約主体との一致は別確認。')}</p></div></section><section class="m-section" id="results"><div class="m-step-heading"><span class="m-num">03</span><h2>どうなったか。</h2></div>${rv?`<div class="m-badges">${badge(rv.result_evidence_label||row.evidence_label,'m-result')}</div><div class="m-claim"><h3>確認できた内容</h3><p>${escape(rv.summary||'要約未収録')}</p></div>${metricsTable(rv.outcome_metrics||rv.result_observations,'actual')}${metricsTable(rv.plan_metrics,'plan')}<div class="m-claim"><h3>対象期間</h3><p>${escape(rv.result_period||rv.reporting_period||'未取得')}</p></div><div class="m-claim"><h3>費用と財源</h3><p>${escape(rv.costs_summary||'費用実績は未取得')}</p>${rv.costs_structured&&rv.costs_structured.status==='confirmed'?objectValue(rv.costs_structured):''}</div><div class="m-claim"><h3>課題・評価の限界</h3><p>${escape(rv.issues||raw.results?.issues||raw.results?.result_evidence_limit||'該当資料の範囲を参照')}</p></div>${resultExtras(rv)}<div class="m-claim"><h3>後続の確認</h3><p>${escape(rv.followup_status==='after_report_not_verified'?'報告後の継続・変更は未確認です。':plain(raw.continuation_status||rv.followup_status||'未確認'))}</p></div>`:`<p>${escape(r.description||r.outcomes||r.status||'この原票では結果資料を未取得です。')}</p>${r.notes?`<p class="m-small">${escape(r.notes)}</p>`:''}<p class="m-note">${addition?'上記は追加調査前の原票における記載です。最新の確認と原記載の相違は、上段の追加確認を参照してください。':'確認済みなのは上記の原票の事実です。利用実績・決算・継続状況は、別の原典が必要です。'}</p>`}${correction?`<details><summary>掲載資料の種別を確認する</summary><p>旧項目名は「成果資料URL」でしたが、本文の種別は「${escape(correction.corrected_document_type_label)}」です。</p><p class="m-small">URLのreport表記や旧項目名だけで実績報告とは判定しません。${escape(correction.overlay_id)}</p>${correction.legacy_url?`<a href="${escape(correction.legacy_url)}" target="_blank" rel="noopener">旧掲載資料の本文を確認 ↗</a>`:''}</details>`:''}</section><section class="m-section"><div class="m-step-heading"><span class="m-num">04</span><h2>${addition?'当初の原票に記された経過。':'確認できた経過。'}</h2></div>${evs.length?eventList(evs,'record',id,{...p,layer}):`<p>${escape(r.event_date||r.announcement_date||'日付未取得')}　${escape(r.description||r.status||'原典の記録')}</p><p class="m-small">${addition?'旧原票の日付です。再照合結果は上段の追加確認を参照してください。':r.event_date?'出来事の日付':r.announcement_date?'資料の発表日（実施日とは別）':'日付の精度は原票のまま保持しています。'}</p>`}</section>${raw.lesson?`<section class="m-section"><p class="m-kicker">One lesson / analysis</p><p class="m-lesson">${escape(raw.lesson)}</p></section>`:''}<section class="m-section" id="sources"><h2>公開原典を読む。</h2>${sourceList(sources)}</section><section class="m-section">${classificationEvidence(row)}<details><summary>関連する制度・資料</summary><p class="m-provenance">原票ID ${escape(id)}<br></p>${row.program_ids.length?`<p>対応する制度ID：${row.program_ids.map(pid=>`<a class="m-ref" href="${escape(url('records','',{program:pid}))}" data-mnav>${escape(pid)}</a>`).join('')}</p>`:''}${r.baseline_program_ids?.length?`<p>${r.baseline_program_ids.map(pid=>`<a href="../mobility-policy-history/#program/${escape(pid)}">元の政策説明へ ↗</a>`).join(' / ')}</p>`:''}${rv?.selection_record_ids?.length?`<p>対応する採択原票：${rv.selection_record_ids.map(z=>`<a href="${escape(url('record',z,{layer:'selection'}))}" data-mnav>${escape(z)}</a>`).join(' / ')}</p>`:''}<a href="${escape(base+row.detail)}" target="_blank" rel="noopener">資料データを見る ↗</a></details></section></article><aside><p><b>記録の読み方</b></p><p>計画値と実績値を分けています。年度や対象が異なる数値から達成率を計算しません。</p><a href="${escape(url('records','',{layer}))}" data-mnav>${escape(layerNames[layer])}の全件へ ↗</a><a href="${escape(url('scope'))}" data-mnav>資料種別・収録範囲 ↗</a></aside></div>`;
  }
  async function timeline(p) {
    const layer=selectedLayer(p);if(layer!=='canonical'){const rows=await index(layer);return pageHead('Timeline / selected source layer','年表の対象を選ぶ。')+viewLinks(p,filter(rows,p).length);}const [rows,eventSets]=await Promise.all([discoveryIndex(true),Promise.all([data('timeline-canonical.json'),hasObservations()?data('timeline-observations.json'):Promise.resolve([])])]);const events=eventSets.flat();const caseMap=new Map(rows.map(x=>[x.id,x]));const eligible=filter(rows,p),eligibleIds=new Set(eligible.map(x=>x.id));
    const found=events.filter(ev=>eligibleIds.has(ev.case_id)&&(!p.year||ev.year===p.year));
    const histogramIds=new Set(filter(rows,{...p,year:''}).map(x=>x.id));const ct=Object.fromEntries(Array.from({length:11},(_,i)=>[2016+i,events.filter(e=>histogramIds.has(e.case_id)&&e.year===String(2016+i)).length]));const max=Math.max(1,...Object.values(ct));const pg=pagination(found,p,'timeline','',24);
    return pageHead(standalone?'03 ／ 年表':'History of local mobility',standalone?'出来事の年表':'変化の年を、<br>選ぶ。','運行開始、利用実績、変更や終了まで。')+`<section class="m-section">${standalone?'':viewLinks(p,eligible.length,'timeline')+filters(rows,p,'timeline')+discoveryCounts(eligible,rows)}<p class="m-taxonomy-note">選択した条件の出来事を表示。予定は区別しています。</p><div class="m-year-track" aria-label="年別の収録出来事件数">${Object.entries(ct).map(([y,n])=>`<a href="${escape(url('timeline','',{...p,year:y,page:''}))}" ${p.year===y?'aria-current="page"':''} data-mnav><b>${n}</b><i style="--bar:${Math.round(n/max*100)}%"></i><span>${y}</span></a>`).join('')}</div>${standalone?filters(rows,p,'timeline')+viewLinks(p,eligible.length,'timeline'):''}${counts(found.length,events.length,'出来事')}${p.year?`<p>${escape(p.year)}年・年度　<a href="${escape(url('timeline','',{...searchState(p),year:''}))}" data-mnav>全年へ戻る</a></p>`:''}<ol class="m-event-list">${pg.slice.map(ev=>`<li class="m-event"><time>${escape(ev.date_label)}</time><p class="m-small">${escape(caseMap.get(ev.case_id)?.prefectures.join('・'))} ${escape(caseMap.get(ev.case_id)?.municipality)}</p><h3><a href="${escape(url(caseMap.get(ev.case_id)?.layer==='observation'?'observation':'case',ev.case_id,{from:location.hash.slice(1),section:'event-'+ev.event_id}))}" data-mnav>${escape(ev.event_text)} ↗</a></h3><p class="m-small">${escape(caseMap.get(ev.case_id)?.title)}${ev.evidence_conflict?' ／ 原典間の相違あり・確定実績として扱わない':isPlanned(ev)?' ／ 予定・目標':''}</p></li>`).join('')}</ol>${pg.nav}</section>`;
  }
  const catalogKinds={document:'公開資料',policy_year:'制度・年度',selection:'採択内容・支援',research_theme:'研究テーマ',program:'制度索引'};
  const agencyLabels={MLIT:'国土交通省',METI:'経済産業省',DIGITAL:'デジタル庁',JTA:'観光庁',MOE:'環境省',CAO:'内閣府',CAS:'内閣官房',NEDO:'NEDO',AIST:'産業技術総合研究所',MIC:'総務省',digital_agency:'デジタル庁',cabinet_office:'内閣府',cabinet_secretariat:'内閣官房'};
  const catalogStatus={adoption_profile_reviewed:'採択内容を詳査',indexed_not_read:'資料あり',source_read:'該当箇所を確認',verified:'結果を確認'};
  const catalogType={final_report:'成果報告書',questionnaire_data:'アンケート資料',operation_data:'運行資料',supporting_material:'関連資料',regional_evaluation_material_type_unclassified:'地域の公表資料',selection:'採択資料',program_year:'制度・年度',program:'制度等',plan:'計画資料',call:'公募資料',result:'成果資料',report_inventory:'報告書索引',project_inventory:'公表一覧',document:'公表資料'};
  const catalogKind=p=>Object.hasOwn(catalogKinds,p.kind)?p.kind:'document';
  const catalogTopics=p=>String(p.topics||'').split(',').filter(t=>taxonomy()?.categories.some(c=>c.code===t));
  function filterCatalog(rows,p={}) {
    const q=queryParts(p.q),topics=catalogTopics(p);
    return rows.filter(r=>matchesQuery([r.title,r.region,r.archive_member_name,r.program_name],q)&&(!p.agency||[...(r.agency_ids||[]),...(r.catalog_agency_ids||[])].includes(p.agency))&&(!p.year||String(r.fiscal_year)===String(p.year))&&(!p.program||r.program_id===p.program)&&(!p.pref||norm(r.region).includes(norm(p.pref)))&&(!p.review||r.review_status===p.review)&&(!topics.length||topics.some(t=>(r.themes||[]).includes(t))));
  }
  function catalogTabs(p) {return `<nav class="m-catalog-tabs" aria-label="資料の種類">${Object.entries(catalogKinds).map(([k,l])=>`<a class="m-btn${k===catalogKind(p)?' m-primary':''}" data-mnav href="${escape(url('catalog','',{...p,kind:k,page:''}))}"${k===catalogKind(p)?' aria-current="page"':''}>${l}</a>`).join('')}</nav>`;}
  function catalogFilters(rows,p) {
    const agencies=[...new Set(rows.flatMap(r=>[...(r.agency_ids||[]),...(r.catalog_agency_ids||[])]))].sort(),years=[...new Set(rows.map(r=>r.fiscal_year).filter(y=>y!=null))].sort((a,b)=>b-a),programs=[...new Map(rows.filter(r=>r.program_id).map(r=>[r.program_id,r.program_name||r.program_id])).entries()];
    return `<form class="m-filter" data-mfilter data-view="catalog"><input type="hidden" name="kind" value="${catalogKind(p)}"><div class="m-search-row"><input type="search" name="q" value="${escape(p.q||'')}" placeholder="地域・制度・資料名" aria-label="地域・制度・資料名を検索"><button class="m-btn m-primary" type="submit">検索 ↗</button></div><div class="m-filter-grid"><label>省庁・関係機関<select name="agency">${options(agencies.map(a=>[a,agencyLabels[a]||a]),p.agency,'すべて')}</select></label><label>対象年度<select name="year">${options(years,p.year,'すべての年度')}</select></label><label>地域<select name="pref">${options(geography.map(g=>g.name),p.pref,'全国・地域未特定を含む')}</select></label><label>制度<select name="program">${options(programs,p.program,'すべての制度')}</select></label><label>資料の確認<select name="review">${options(Object.entries(catalogStatus),p.review,'すべて')}</select></label></div><details class="m-catalog-theme"><summary>8つのテーマで絞る</summary><div class="m-catalog-topic-options">${(taxonomy()?.categories||[]).map(c=>`<label><input type="checkbox" name="topic" value="${escape(c.code)}"${catalogTopics(p).includes(c.code)?' checked':''}>${escape(c.label)}</label>`).join('')}</div><p class="m-small">テーマ未判定の資料は「すべて」で表示します。</p><button class="m-btn" type="submit">テーマを適用 ↗</button></details></form>`;
  }
  function catalogSourceKey(url) {let h=2166136261;for(const c of String(url))h=Math.imul(h^c.charCodeAt(0),16777619);return 'source-'+(h>>>0).toString(16);}
  function groupCatalog(rows) {const out=[],groups=new Map();for(const r of rows){if(r.public_visibility!=='document_entry_only'){out.push(r);continue;}const key=r.source_url;if(!groups.has(key)){const g={...r,id:catalogSourceKey(key),title:(r.fiscal_year!=null?r.fiscal_year+'年度 ':'')+'採択一覧（本文確認中）',catalog_group:true,group_members:[]};groups.set(key,g);out.push(g);}groups.get(key).group_members.push(r);}return out;}
  function catalogCard(r,p) {
    if(r.catalog_group)return `<article class="m-catalog-card" data-catalog-source="${escape(r.id)}"><div class="m-badges">${badge('採択一覧PDF')}${badge('本文確認中')}</div><h2><a data-mnav href="${escape(url('catalog-source',r.id,p))}">${escape(r.title)}</a></h2><p>${r.group_members.length}行の索引</p><a class="m-inline" data-mnav href="${escape(url('catalog-source',r.id,p))}">この資料の行索引を見る ↗</a></article>`;

    const agency=(r.agency_ids?.length?r.agency_ids:r.catalog_agency_ids||[]).map(a=>agencyLabels[a]||a).join('・');
    return `<article class="m-catalog-card" data-catalog-id="${escape(r.id)}"><div class="m-badges">${badge(catalogType[r.document_type]||catalogKinds[r.kind]||'公表資料')}${badge(catalogStatus[r.review_status]||'資料あり')}</div><p class="m-small">${escape([r.fiscal_year!=null?r.fiscal_year+'年度':'年度未特定',r.region||'地域未特定',agency?(r.agency_role==='index_publisher_not_implementer'?'資料索引の掲載機関：':'')+agency:''].filter(Boolean).join(' ／ '))}</p><h2><a data-mnav href="${escape(url('catalog-record',r.id,{...p,from:location.hash.slice(1)}))}">${escape(r.title)}</a></h2>${r.archive_member_name?`<p class="m-catalog-member">収録資料：${escape(r.archive_member_name)}</p>`:''}<div class="m-actions"><a class="m-inline" data-mnav href="${escape(url('catalog-record',r.id,{...p,from:location.hash.slice(1)}))}">資料の内容・出典 ↗</a><a class="m-inline" href="${escape(r.source_url)}" target="_blank" rel="noopener noreferrer">原典を開く ↗</a></div></article>`;
  }
  async function catalog(p) {
    const kind=catalogKind(p),rows=await data('national/'+kind+'-index.json'),found=filterCatalog(rows,p),displayed=groupCatalog(found),pages=pagination(displayed,p,'catalog','',30);
    return pageHead(standalone?'04 ／ 公表資料':'Official sources',standalone?'公表資料を探す':'公表資料を<br class="m-mobile-break">探す。','国の制度から、地域の採択・報告書まで。')+catalogTabs(p)+`<div class="m-actions">${btn('国の採択を制度別に見る',url('awards','',{q:p.q}))}</div>`+catalogFilters(rows,p)+`<div class="m-results-count"><p><b class="m-num" data-catalog-count>${found.length.toLocaleString('ja-JP')}</b> ${kind==='document'?'資料記録':'記録'}</p><a class="m-small" data-mnav href="${escape(url('catalog','',{kind}))}">絞り込みを解除</a></div>`+pages.nav+`<div class="m-catalog-list">${pages.slice.length?pages.slice.map(r=>catalogCard(r,p)).join(''):'<div class="m-empty"><p>一致する資料はまだありません。</p></div>'}</div>`+pages.nav;
  }
  async function catalogSource(id,p) {
    const kind=catalogKind(p),rows=await data('national/'+kind+'-index.json'),group=groupCatalog(rows).find(r=>r.catalog_group&&r.id===id);
    if(!group)return pageHead('Official source','資料が見つかりません。')+btn('資料一覧へ',url('catalog','',{kind}));
    const pages=pagination(group.group_members,p,'catalog-source',id,30);
    return crumb([['資料一覧へ',url('catalog','',{...p,page:''})]])+pageHead('Selection source',escape(group.title),'採択表の行番号から、原典を確認できます。')+`<p class="m-small">行の本文は確認中です。取組の名称・所在地としては扱っていません。</p><a class="m-btn m-primary" href="${escape(group.source_url)}" target="_blank" rel="noopener noreferrer">採択一覧PDFを開く ↗</a>`+counts(group.group_members.length,group.group_members.length,'行')+pages.nav+`<div class="m-catalog-list">${pages.slice.map(r=>catalogCard(r,p)).join('')}</div>`+pages.nav;
  }
  function catalogSources(sources) {return `<ul class="m-source-list">${sources.map(s=>`<li><h3><a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.title||'公開原典')} ↗</a></h3>${s.locator?`<p>該当箇所：${escape(s.locator)}</p>`:''}${s.date||s.document_date?`<p class="m-small">${escape(s.date||s.document_date)}</p>`:''}</li>`).join('')}</ul>`;}
  async function catalogDetail(id,p) {
    const kind=catalogKind(p),rows=await data('national/'+kind+'-index.json'),row=rows.find(r=>r.id===id);
    if(!row)return pageHead('Official source','資料が見つかりません。')+btn('資料一覧へ',url('catalog','',{kind}));
    if(!row.detail)throw Error('資料詳細の参照先を確認できませんでした。');
    const shard=await data(row.detail),d=shard[id];if(!d)throw Error('資料の版を確認できませんでした。再読み込みしてください。');
    const back=p.from&&p.from.startsWith('catalog')?'#'+p.from:url('catalog','',{kind});
    return crumb([['資料一覧へ',back]])+pageHead('Official source',escape(row.title))+`<section class="m-section"><div class="m-badges">${badge(catalogStatus[row.review_status]||'資料あり')}${badge(catalogType[row.document_type]||catalogKinds[kind])}</div><p>${escape(row.fiscal_year!=null?row.fiscal_year+'年度':'年度未特定')} ／ ${escape(row.region||'地域未特定')}</p>${row.archive_member_name?`<h2>アーカイブ内の資料</h2><p class="m-catalog-member">${escape(row.archive_member_name)}</p>`:''}${d.scope_note?`<p>${escape(d.scope_note)}</p>`:''}${adoptionProfiles(d.adoption_profiles,true)}${d.population||d.denominator?`<details><summary>対象・数え方</summary>${objectValue(d.population||d.denominator)}</details>`:''}<h2>原典を読む。</h2>${catalogSources(d.sources||[])}<div class="m-actions">${btn('同じ制度の公表資料',url('catalog','',{program:row.program_id}))}${btn('地域の取組を探す',url('projects','',{q:row.region||''}))}</div></section>`;
  }

  async function awards(p) {
    const all=await data('national/official-cohorts-by-awardee-20261123.json');
    const series=all.series.find(x=>x.key===p.series)||all.series[0];
    let rows=series.records, seriesNote=series.note;
    if(series.key==='dx') {
      try {
        const review=await data('national/regional-dx-2026-source-review.json');
        const detail=new Map(review.records.map(x=>[x.originalId,x]));
        if(detail.size===rows.length&&rows.every(x=>detail.get(x.originalId)?.title===x.title)) {
          rows=rows.map(x=>({...x,...detail.get(x.originalId)}));seriesNote=review.note;
        }
      } catch { /* Preserve the original selection list when supplemental evidence cannot load. */ }
    }
    const q=queryParts(p.q);
    const found=rows.filter(x=>matchesQuery([x.title,x.region,x.actor,x.category,x.planSummary,x.progressSummary],q)&&(!p.year||String(x.year)===p.year)&&(!p.round||String(x.round)===p.round)&&(!p.category||x.category===p.category));
    const pp={...p,series:series.key};
    const page=pagination(found,pp,'awards','',30);
    const years=[...new Set(rows.map(x=>x.year))].sort((a,b)=>b-a);
    const rounds=[...new Set(rows.map(x=>x.round).filter(Boolean))].sort((a,b)=>a-b);
    const categories=[...new Set(rows.map(x=>x.category).filter(Boolean))];
    const linkOut=(label,href)=>/^https:\/\//.test(href||'')?`<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`:'';
    const sourceTable=series.cohorts.length?`<details class="m-more-filters"><summary>年度・公募回ごとの件数と原典</summary><div class="m-table-wrap"><table><thead><tr><th scope="col">年度・公募回</th><th scope="col">件数</th><th scope="col">国の公表資料</th></tr></thead><tbody>${series.cohorts.map(c=>`<tr><th scope="row">${escape(c.label)}</th><td>${escape(c.count)}件</td><td>${linkOut('公式一覧',c.url)}</td></tr>`).join('')}</tbody></table></div></details>`:'';
    return crumb([['公表資料',url('catalog','',{kind:'selection'})],['採択・支援の原典一覧']])+pageHead('Official selections & reports','採択・支援の原典一覧','国の公式一覧を制度ごとにまとめました。採択・支援、実績報告の所在、運行の確認は別です。')+
      `<section class="m-section"><nav class="m-catalog-tabs" aria-label="制度別の公式一覧">${all.series.map(x=>`<a class="m-btn${x.key===series.key?' m-primary':''}" ${x.key===series.key?'aria-current="page"':''} href="${escape(url('awards','',{series:x.key,q:p.q}))}" data-mnav>${escape(x.label)}</a>`).join('')}</nav>
      <div class="m-actions">${btn('採択された会社別',url('award-companies'),true)}</div><h2>${escape(series.label)}</h2><p class="m-small">${escape(seriesNote)} ${linkOut('制度の公式資料',series.source)}</p>${sourceTable}
      <form class="m-filter" data-mfilter data-view="awards"><input type="hidden" name="series" value="${escape(series.key)}"><div class="m-search-row"><input type="search" name="q" value="${escape(p.q||'')}" aria-label="事業名・地域・採択先で検索" placeholder="事業名・地域・採択先"><button class="m-btn m-primary" type="submit">検索</button></div><div class="m-filter-grid"><label>年度<select name="year">${options(years,p.year,'すべての年度')}</select></label>${rounds.length?`<label>公募回<select name="round">${options(rounds.map(n=>[n,'第'+n+'次']),p.round,'すべての回')}</select></label>`:''}${categories.length?`<label>区分<select name="category">${options(categories,p.category,'すべての区分')}</select></label>`:''}</div></form>
      ${counts(found.length,rows.length)}${found.length?`<div class="m-grid">${page.slice.map(x=>`<article class="m-card m-cohort-card"><div class="m-badges">${badge(x.status)}${x.category?badge(x.category):''}</div><p class="m-place">${escape([x.year+'年度',x.round?'第'+x.round+'次':'',x.region].filter(Boolean).join(' ／ '))}</p><h3>${escape(x.title)}</h3>${x.actor?`<p class="m-small">${escape(x.actor)}</p>`:''}${x.summary?`<p class="m-card-result">${numberMarkup(x.summary)}</p>`:''}${x.planSummary?`<div><p class="m-small"><strong>採択時の計画</strong></p><p>${escape(x.planSummary)}</p><p class="m-small"><strong>${escape(x.progressStatus)}</strong> ／ ${escape(x.outcomeStatus)}</p>${x.progressSummary?`<p>${escape(x.progressSummary)}</p>`:''}</div>`:''}<div class="m-actions">${x.originalId?`<a href="${escape(url('record',x.originalId,{layer:'selection',from:location.hash.slice(1)}))}" data-mnav>収録済み原票</a>`:''}${linkOut(x.locator||'採択・支援の原典',x.source || series.source)}${linkOut('計画の原典',x.planUrl)}${linkOut(x.progressSourceLabel||'実施状況の原典',x.progressUrl)}${linkOut(x.reportReviewed?'実績原典（該当箇所確認）':'実績報告（原典）',x.reportUrl)}</div></article>`).join('')}</div>`:`<p>この公式一覧に該当する記録はありません。</p>`}${page.nav}
      </section>`;
  }
  const companyKinds={company:'会社',representative:'共同体の代表機関',other:'会社以外',unknown:'採択先の判定・名称が未確認'};
  async function awardCompanies(p,id="") {
    const register=await data('national/official-award-companies-20261123.json');
    if(!Array.isArray(register?.groups))throw Error('会社別の一覧データを確認できません。');
    const groups=register.groups.map(g=>{
      const kind=companyKinds[g.kind]?g.kind:'unknown';
      return {...g,kind,routeId:g.id||kind+':'+(g.name||''),items:Array.isArray(g.items)?g.items:[]};
    });
    const recordId=x=>x.id||[x.series,x.source_url,x.source_locator,x.title,x.year].join('|');
    const distinctRows=(gs)=>new Set(gs.flatMap(g=>g.items.map(recordId))).size;
    const total=distinctRows(groups);
    const namedRows=distinctRows(groups.filter(g=>g.kind==='company').map(g=>({...g,items:g.items.filter(x=>!/(取下げ|取消)/.test(x.status||''))})));
    const unknownRows=distinctRows(groups.filter(g=>g.kind==='unknown'));
    const seriesNames=[...new Set(groups.flatMap(g=>g.items.map(x=>x.series).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,'ja'));

    const years=[...new Set(groups.flatMap(g=>g.items.map(x=>x.year).filter(Boolean)))].sort((a,b)=>Number(b)-Number(a));
    const q=queryParts(p.q), found=groups.filter(g=>!p.kind||p.kind===g.kind).map(g=>({...g,items:g.items.filter(x=>(!p.year||String(x.year)===p.year)&&(!p.series||x.series===p.series)&&matchesQuery([g.name,x.title,x.year,x.series,x.region,x.official_name,x.note],q))})).filter(g=>g.items.length);
    found.sort((a,b)=>Object.keys(companyKinds).indexOf(a.kind)-Object.keys(companyKinds).indexOf(b.kind)||String(a.name).localeCompare(String(b.name),'ja'));
    const group=id?found.find(g=>g.routeId===id):null;
    const page=pagination(group?group.items:found,p,'award-companies',group?.routeId||'',group?25:15);
    const item=(x)=>`<li><p class="m-small">${escape([x.year?x.year+'年度':'',x.series,x.region,x.status,x.role].filter(Boolean).join(' ／ '))}</p><strong>${escape(x.title||'原典で事業名を確認')}</strong>${x.official_name?`<p>原典の名義：${escape(x.official_name)}</p>`:''}${x.note?`<p class="m-small">${escape(x.note)}</p>`:''}${/^https:\/\//i.test(x.source_url||'')?`<a href="${escape(x.source_url)}" target="_blank" rel="noopener noreferrer">原典${x.source_locator?'（'+escape(x.source_locator)+'）':''} ↗</a>`:''}${/^https:\/\//i.test(x.report_url||'')?`<a class="m-company-report" href="${escape(x.report_url)}" target="_blank" rel="noopener noreferrer">報告資料 ↗</a>`:''}</li>`;
    return crumb([['制度別の採択',url('awards')],['採択された会社別']])+pageHead('OFFICIAL AWARDS BY RECIPIENT','採択された会社別','公式の採択資料に社名が明記された事業を、会社別に探せます。')+`
    <section class="m-section m-award-companies">
      <div class="m-actions">${btn('制度別の採択',url('awards'))}${btn('公表資料',url('catalog'))}</div>
      <p class="m-small">対象の公式資料：${total.toLocaleString('ja-JP')}記録${register.as_of?'（'+escape(register.as_of)+'時点）':''}。会社名義の確認：<b>${namedRows.toLocaleString('ja-JP')}記録</b>（取下げ・取消を除く）。採択名義の未確認：<b>${unknownRows.toLocaleString('ja-JP')}記録</b>。共同体の代表機関は会社名義の採択と別に表示します。</p>
      ${(register.coverage?.scope||register.scope_note)?`<p class="m-small">${escape(register.coverage?.scope||register.scope_note)}</p>`:''}
      ${register.coverage?.series?.length?`<details><summary>対象系列と収録件数</summary><ul>${register.coverage.series.map(x=>`<li>${escape(x.name)}：${escape(x.rows)}件</li>`).join('')}</ul></details>`:''}
      <form class="m-filter" data-mfilter data-view="award-companies" data-id="${escape(group?.routeId||'')}"><div class="m-search-row"><input type="search" name="q" value="${escape(p.q||'')}" aria-label="会社名・事業名・地域から検索" placeholder="会社名・事業名・地域"><button class="m-btn m-primary" type="submit">検索</button></div><div class="m-filter-grid"><label>採択先の区分<select name="kind">${options(Object.entries(companyKinds),p.kind,'すべて（未確認を含む）')}</select></label><label>年度<select name="year">${options(years,p.year,'すべての年度')}</select></label><label>制度<select name="series">${options(seriesNames,p.series,'すべての制度')}</select></label></div></form>
      <p class="m-company-count"><strong>${found.filter(x=>x.kind==='company').length.toLocaleString('ja-JP')}</strong> 社 ／ <strong>${found.filter(x=>x.kind!=='company').length.toLocaleString('ja-JP')}</strong> 区分・団体</p>
      ${page.nav}<div class="m-company-list">${group?`<div class="m-company-group"><h2>${escape(group.name||companyKinds[group.kind])}</h2><ol>${page.slice.map(item).join('')}</ol>${btn('会社別の一覧に戻る',url('award-companies','',{...p,page:''}))}</div>`:page.slice.map(g=>`<details ${p.q||found.length===1?'open':''}><summary><span>${escape(g.name||companyKinds[g.kind])}</span><span class="m-company-kind">${companyKinds[g.kind]}</span><b>${g.items.length}件</b></summary><ol>${g.items.slice(0,4).map(item).join('')}</ol>${g.items.length>4?`<a class="m-btn m-company-more" data-mnav href="${escape(url('award-companies',g.routeId,{...p,page:''}))}">この採択先の全${g.items.length}件を見る</a>`:''}</details>`).join('')||'<p>この条件に一致する採択記録はありません。</p>'}</div>${page.nav}
    </section>`;
  }
  async function scope() {
    return pageHead('Research coverage','調査状況。','掲載済みの事例と、調査・確認が残っている範囲を分けて表示します。')+`<section class="m-section"><h2>現在の収録範囲</h2><p>事例を掲載しているのは全国1,741自治体のうち<strong>${countText('canonical_municipalities')}自治体</strong>です。残りは「事例一覧に未収録」で、未調査や取組なしとは限りません。</p><div class="m-actions">${btn('採択・支援の原典一覧',url('awards'),true)}${btn('原票を検索',url('records'))}</div><div class="m-table-wrap"><table><thead><tr><th>対象</th><th>収録数</th><th>数え方</th></tr></thead><tbody><tr><th>事例</th><td>${countText('canonical')}件</td><td>同一性を確認した事業を一度だけ計上。同じ自治体でも別事業は分けます。</td></tr><tr><th>事例の出来事</th><td>${countText('canonical_events')}記録</td><td>年月・年度・期間の記載を保持。事例数や運行期間を意味しません。</td></tr><tr><th>全国自治体名簿</th><td>1,741自治体</td><td>調査対象の名簿。調査完了数ではありません。</td></tr><tr><th>地域の評価・資料の結果</th><td>${countText('observations')}記録</td><td>自治体全体の評価や対象範囲の異なる観測。取組件数には合算しません。</td></tr><tr><th>公表資料索引</th><td>${countText('national_documents')}資料</td><td>公開資料の所在を確認。本文の精読完了数ではありません。</td></tr><tr><th>調査対象年度</th><td>2017–2026年度</td><td>10年度を本体とし、2016年度を補足。全自治体・全年度の網羅調査は継続中です。</td></tr><tr><th>採択・支援の資料</th><td>2,120原票</td><td>年度別の採択は、独立した実証数に合算しません。</td></tr><tr><th>運行等の参照</th><td>497原票</td><td>参照資料の数。事業数への加算はしません。</td></tr></tbody></table></div></section><section class="m-section"><h2>事実と未確認を、分ける。</h2><p>結果資料の充足度は事例ごとに異なります。資料のみの事例も、結果資料の確認フィルターで区別しながら、同じ一覧・地図・年表から参照できます。</p><p>計画・採択・実施・成果・現在の継続は別の事実です。予定日を過ぎただけでは、実施済みと判断しません。原典間の相違は消さず、異説として表示します。</p><p>8テーマの分類確認は、運行・許認可・成功の確認ではありません。主・副テーマと候補を検索対象とし、未判定の事例も全体表示から到達できます。</p><p>全国1,741自治体の全年度・全事業を調査したものではありません。未調査・未取得は、取組がないことを意味しません。</p></section><section class="m-section"><details><summary>原記録・IDと照合データ</summary><p>統合前の原ID、原研究項目、出典と訂正履歴を保持しています。表示の統合は、根拠のない数値の合算や事実の上書きではありません。</p><div class="m-actions">${btn('事例IDの表示先対応',base+'data/canonical-aliases.json')}${btn('政策・制度の年月を読む','../mobility-policy-history/')}</div></details></section>`;
  }
  async function canonicalRoute(r) {
    const p={...r.p};delete p.batch;
    if(['deep','legacy','canonical'].includes(p.layer))delete p.layer;
    let view=r.view,id=r.id||'';
    if(view==='record'&&r.p.layer==='legacy')view='case';
    if(view==='records'&&['deep','legacy','canonical'].includes(r.p.layer))view='projects';
    if(view==='case') {const aliases=await data('canonical-aliases.json');id=aliases[(r.view==='record'?'legacy':'deep')+':'+id]||aliases['legacy:'+id]||id;}
    return {view,id,p};
  }
  async function content(r) {
    r=await canonicalRoute(r);
    switch(r.view) {
      case 'home':return home(r.p);case 'projects':case 'results':return projects(r.p);case 'prefectures':return prefectures(r.p);case 'prefecture':return prefecture(r.id,r.p);case 'municipality':return municipality(r.id,r.p);case 'case':return caseDetail(r.id,r.p);case 'records':return records(r.p);case 'record':return recordDetail(r.id,r.p);case 'timeline':return timeline(r.p);case 'scope':return scope();case 'awards':return awards(r.p);case 'award-companies':return awardCompanies(r.p,r.id);case 'observation':return observationDetail(r.id,r.p);case 'catalog':return catalog(r.p);case 'catalog-source':return catalogSource(r.id,r.p);case 'catalog-record':return catalogDetail(r.id,r.p);default:return empty('ページが見つかりません。');
    }
  }
  async function mountTeasers() {
    const host=document.querySelector('[data-featured-results]');if(!host)return;try{const rows=await index('canonical');if(host.isConnected)host.innerHTML=['NORTH-R-01','central_tottori_torimobi'].map(id=>card(rows.find(r=>r.id===id||r.aliases?.includes("deep:"+id)))).join('');}catch{if(host.isConnected)host.innerHTML='<p class="m-small">結果一覧から案件を確認できます。</p>';}
  }
  function shell(r) {return `<div class="wrap m-root" data-results-host data-route="${escape(JSON.stringify(r))}"><p class="m-loading" role="status">結果の記録を読み込んでいます。</p></div>`;}
  async function mount() {
    const host=document.querySelector('[data-results-host]');if(!host)return;const g=++generation;const r=JSON.parse(host.dataset.route);activeRoute=r;const restoreFocus=nextFocus;nextFocus=false;
    try {const normalized=await canonicalRoute(r);if(standalone&&(normalized.view!==r.view||normalized.id!==r.id||JSON.stringify(normalized.p)!==JSON.stringify(r.p))){history.replaceState(history.state||{},'',hash(normalized.view,normalized.id,normalized.p));Object.assign(r,normalized);activeRoute=r;}const html=await content(r);if(g!==generation||!host.isConnected)return;host.innerHTML=html;host.setAttribute('aria-busy','false');
      if(standalone){const shared=searchState({...r.p,...(r.view==='prefecture'?{pref:r.id}:r.view==='municipality'?{municipality:r.id}:{})});(document.querySelectorAll?.('header a[data-mnav]')||[]).forEach(a=>{const target=a.dataset.mBaseView||(a.getAttribute('href')||'').split('?')[0].slice(1);a.dataset.mBaseView=target;if(['projects','prefectures','timeline'].includes(target))a.setAttribute('href',hash(target==='projects'&&selectedLayer(shared)!=='canonical'?'records':target,'',shared));});}
      if(standalone){
        const group=['home','prefectures'].includes(r.view)?'prefectures':['prefecture','municipality'].includes(r.view)?'prefectures':['case','observation','results'].includes(r.view)?'projects':r.view.startsWith('catalog')||['records','record','awards'].includes(r.view)?'catalog':r.view;
        for(const a of document.querySelectorAll('header nav a[data-mnav]')){
          if(a.dataset.mBaseView===group)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
        }
      }
      if(r.p.section){const target=document.getElementById(r.p.section);target?.scrollIntoView();if(standalone&&target&&(r.p.section.startsWith('m-atlas-')||restoreFocus)){if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:true});}}
      else if(history.state?.scrollY!=null)window.scrollTo(0,history.state.scrollY);
      if(standalone&&restoreFocus&&!r.p.section&&document.activeElement===document.body){const title=host.querySelector('h1,h2');if(title){title.tabIndex=-1;title.focus({preventScroll:true});}}
    } catch(err) {if(g===generation&&host.isConnected)host.innerHTML=`<div class="m-error" role="alert"><h2>読み込みを完了できませんでした。</h2><p>${escape(err.message)}</p><button class="m-btn" type="button" data-mretry>再読み込み</button></div>`;}
  }
  function saveScroll() {history.replaceState({...history.state,scrollY:window.scrollY},'');}
  function render() {const r=route();document.querySelector('main').innerHTML=shell(r);document.title=({case:'案件の結果と変遷',record:'原票の結果と出典',records:'公募・採択等の資料',timeline:'モビリティの年表',prefectures:'日本地図から地域の事例を探す',scope:'調査状況',awards:'採択・支援の原典一覧','award-companies':'採択された会社別',catalog:'公表資料を探す','catalog-record':'公表資料の出典'}[r.view]||'自治体のモビリティ｜結果と変遷')+'｜MDL';window.scrollTo(0,history.state?.scrollY||0);mount();}
  function navigate(h,keep=false) {
    if(!standalone){location.hash=h;return;}const y=window.scrollY;saveScroll();history.pushState(keep?{scrollY:y}:{},'',h);nextFocus=!keep;render();
  }
  document.addEventListener('click',ev=>{
    if(ev.target.closest('[data-mretry]')){cache.clear();standalone?render():mount();return;}
    if(!standalone)return;if(ev.target.closest('a.skip')){ev.preventDefault();document.querySelector('main').focus();return;}const a=ev.target.closest('a[data-mnav][href^="#"]');if(!a||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();navigate(a.getAttribute('href'),a.hasAttribute('data-topic-button'));
  });
  document.addEventListener('change',ev=>{const f=ev.target.closest('[data-mfilter]');if(f&&ev.target.matches('select')){if(ev.target.name==='pref')f.querySelectorAll('[name="municipality"]').forEach(el=>{el.value='';});f.requestSubmit();}});
  document.addEventListener('submit',ev=>{
    const f=ev.target;
    if(standalone&&f.matches('[data-mintro],[data-mpref]')){
      ev.preventDefault();const values=Object.fromEntries(new FormData(f));
      if(f.matches('[data-mpref]')){
        const {region,...params}=values;if(region)navigate(hash('prefecture',region,params));
      }else navigate(hash('prefectures','',{q:values.q.trim(),section:'m-atlas-map'}));
      return;
    }
    if(!f.matches('[data-mfilter],[data-mmunicipal],[data-mtimeline]'))return;ev.preventDefault();
    const formData=new FormData(f);const p=Object.fromEntries([...formData].filter(([,v])=>v!==''));if(f.dataset.view==='catalog'){delete p.topic;p.topics=formData.getAll('topic').join(',');}let view=f.dataset.view,id=f.dataset.id||'';
    if(f.matches('[data-mmunicipal]')){view='prefecture';id=f.dataset.pref;p.all='1';}
    if(f.matches('[data-mtimeline]'))view='timeline';
    const h=standalone?hash(view,id,p):hash(view==='projects'?'results':view,id,p);navigate(h,true);
  });
  document.addEventListener('keydown',e=>{if(e.key===' '&&e.target.matches?.('[data-topic-button]')){e.preventDefault();e.target.click();}});
  window.MOBILITY_RESULTS={adoptionProfiles,discoveryIndex,kindCounts,recordKind,observationDetail,groupCatalog,catalogSource,filterCatalog,catalog,catalogDetail,catalogKinds,shell,mount,mountTeasers,numberMarkup,resultFigures,releaseUrl,validateData,index,searchState,map,topicCodes,classificationTags,filter,hash,content,canonicalRoute,sortProjects,cache};
  (document.querySelectorAll?.('[data-deep-count]')||[]).forEach(el=>{el.textContent='取組を探す';});
  (document.querySelectorAll?.('[data-results-asof]')||[]).forEach(el=>{el.textContent='調査基準日 '+asOf()+(summary?.observation_review_date?' ／ 地域評価・資料結果の追補 '+summary.observation_review_date:'')+' ／ 収録事例と公開資料';});
  if(standalone){if('scrollRestoration' in history)history.scrollRestoration='manual';window.addEventListener('hashchange',render);window.addEventListener('popstate',render);let timer;window.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(saveScroll,140);},{passive:true});render();}
})();
