import {boardingCard,previewActions,bookingReference} from '/orange-festa-design-compare/a/ticket-card.js';
const practice=document.documentElement.dataset.practice==='true';
const rehearsal=practice?(await import('/practice-model.js')).makeRehearsal():null;
const $=(s,c=document)=>c.querySelector(s), d=$('#dialog');
const schedule=['10:30','10:50','11:10','11:30','14:00','14:20','14:40','15:00','15:20','15:40'];
const delta=(t,min)=>{const [h,m]=t.split(':').map(Number),x=h*60+m+min;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0')};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rs={booked:'予約済',arrived:'集合済',boarded:'乗車済',canceled:'取消',absent:'不在'};
const ts={open:'受付可',delay:'遅延',hold:'休止',running:'運行中',done:'運行終了'};
const afternoonText={pending:'午後便｜13:30に運行可否を決定',go:'午後便｜運行可',hold:'午後便｜運休・受付へ'};
let connectionError='',day=practice?1:0,slot=1,mode='desk',connected=false,data={reservations:[],trips:[],afternoon:'pending'},filter='',fetchId=0,lastSync='',flashTimer,loadInFlight=false;
let targetDate='',calendarTouched=false;
const jk=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const monthShift=(m,d)=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n-1+d,1)).toISOString().slice(0,7)};
const onlyDate=d=>typeof d==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(d);
const dateText=v=>onlyDate(v)?String(+v.slice(5,7))+'月'+String(+v.slice(8,10))+'日':'';
const selection=()=>practice?day+'日目':dateText(data.settings?.event_date??targetDate)||'日付未選択';
const cap=(n=slot)=>practice?8:(trip(n).capacity??data.settings?.capacity??0);
const routes=()=>data.routePackages??[];
const routeFor=n=>(data.routeAssignments??[]).find(x=>x.slot===n)??(data.routeAssignments??[]).find(x=>x.slot===0);
const routeNeeded=n=>!practice&&data.settings?.route_required===1&&!routeFor(n);
const routeKey=n=>{const r=routeFor(n);return r?JSON.stringify([r.title,r.boarding,r.outline]):'legacy-base'};
const canBook=n=>connected&&!routeNeeded(n)&&(practice||data.accepting===true)&&!['hold','running','done'].includes(trip(n).status)&&!(n>=5&&data.afternoon==='hold');
const trip=n=>data.trips.find(r=>Number(r.slot)===n)??{slot:n,status:'open'};
const list=n=>data.reservations.filter(r=>Number(r.slot)===n);
const active=r=>['booked','arrived','boarded'].includes(r.status);
const reserved=n=>list(n).filter(active).reduce((a,r)=>a+Number(r.count),0);
const free=n=>Math.max(0,cap(n)-reserved(n));
const shortId=id=>String(id).slice(-6).toUpperCase();
const code=row=>row.receipt_no==null?shortId(row.id):String(row.receipt_no).padStart(3,'0');
const bookingRef=row=>bookingReference({eventDate:data.settings?.event_date,day,depart:schedule[Number(row.slot??slot)-1],code:code(row)}).text;
const searchKey=x=>String(x??'').normalize('NFKC').trim().toLowerCase().replace(/[\s・·]/g,'');
const staffRequest=async(url,options)=>{
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),15000);
 try{return await fetch(url,{...options,signal:controller.signal})}
 catch{throw Error('Failed to fetch')}
 finally{clearTimeout(timer)}
};
const timestamp=()=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
// Put feedback next to the active section; never cover a control with a floating toast.
function live(s){
 clearTimeout(flashTimer);
 const flash=$('#flash')||document.createElement('div');
 flash.id='flash';flash.setAttribute('role','status');
 const anchors=['#trip','#roster','.detail-bar','#day-controls','#live-settings'];
 const active=anchors.map(x=>$(x)).find(el=>{
  if(!el)return false;
  const box=el.getBoundingClientRect();
  return box.width>0&&box.top<innerHeight&&box.bottom>0;
 });
 if(active){
  const box=active.getBoundingClientRect();
  active.insertAdjacentElement(box.top<0?'afterend':'beforebegin',flash);
 }else $('#live-settings').after(flash);
 flash.textContent=s;
 flash.scrollIntoView({block:'nearest'});
 flashTimer=setTimeout(()=>{flash.textContent=''},4500);
}
function updateConnection(){const c=$('#connection');c.classList.toggle('live',connected);c.textContent=connected?(practice?'この画面だけの練習':lastSync+' 更新'):loadInFlight?'確認中':'未接続';$('#boundary').hidden=connected||loadInFlight;$('#boundary').textContent=connectionError||'共有台帳に接続できません。「最新に更新」をお試しください。';}
async function refresh({quiet=false}={}){const q=++fetchId,w=day;let redraw=!quiet;loadInFlight=true;updateConnection();try{let x;if(practice){x=rehearsal.get(w)}else{const response=await staffRequest('/api/state?day='+w,{cache:'no-store',credentials:'same-origin'});if(response.status===401||response.status===403||response.redirected)throw Error('共有台帳を開くには、許可されたスタッフのアカウントでログインしてください。');if(!response.ok||!response.headers.get('Content-Type')?.includes('application/json'))throw Error('共有台帳に接続できません。「最新に更新」をお試しください。');x=await response.json()}if(!Array.isArray(x.reservations)||!Array.isArray(x.trips)||!['go','hold','pending'].includes(x.afternoon))throw Error();if(q!==fetchId||w!==day||(!saveLock&&quiet&&d.open))return false;redraw ||= !connected||JSON.stringify(data)!==JSON.stringify(x);connected=true;connectionError='';data=x;lastSync=timestamp();
 if(!practice&&!calendarTouched&&w===0){const days=(x.operatingDays??[]).filter(z=>onlyDate(z.event_date));const def=days.find(z=>z.event_date>=x.today)||days.at(-1);if(def){calendarTouched=true;day=Number(def.day);return refresh({quiet});}}
 if(!practice&&x.settings?.event_date){if(targetDate!==x.settings.event_date)anchor=x.settings.event_date;targetDate=x.settings.event_date;}
 if(trip(slot).status==='done'&&!historyMode&&!d.open){const next=schedule.findIndex((_,i)=>trip(i+1).status!=='done');if(next>=0)slot=next+1;redraw=true}
 }catch(e){if(q!==fetchId)return false;redraw ||= connected;connected=false;connectionError=e.message==='Failed to fetch'?'通信を確認できません。「最新に更新」をお試しください。':e.message}finally{if(q===fetchId){loadInFlight=false;updateConnection();if(redraw&&(!quiet||!d.open)&&(!quiet||!document.querySelector('form[data-dirty]')||!connected)){const b=document.activeElement;
 const key=quiet&&b?.matches('button,summary')?[b.tagName,JSON.stringify({...b.dataset}),b.id,b.closest('[data-id]')?.dataset.id??'',b.getAttribute('aria-label')??'',b.textContent.trim()].join('|'):null;render();if(key){const keyFor=n=>[n.tagName,JSON.stringify({...n.dataset}),n.id,n.closest('[data-id]')?.dataset.id??'',n.getAttribute('aria-label')??'',n.textContent.trim()].join('|');Array.from(document.querySelectorAll('button,summary')).find(n=>keyFor(n)===key)?.focus({preventScroll:true});}}}}return connected}
const pill=(v,c)=>'<span class="pill '+esc(c)+'">'+esc(v)+'</span>';
const opts=(n,id)=>schedule.map((t,i)=>i+1===slot||!canBook(i+1)||free(i+1)<n||routeKey(i+1)!==routeKey(slot)?'':'<option value="'+(i+1)+'">第'+(i+1)+'便 '+t+'（残り'+free(i+1)+'席）</option>').join('');

let monthView=false,anchor='',saveLock=false,historyMode=false;
const weekNames=['日','月','火','水','木','金','土'];
const shift=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const weekday=date=>new Date(date+'T00:00:00Z').getUTCDay();
const dayLabel=date=>dateText(date)+'（'+weekNames[weekday(date)]+'）';
const currentDay=()=>practice||data.settings?.event_date===data.today;
const halted=n=>data.settings?.service_status==='canceled'||trip(n).status==='hold'||(n>=5&&data.afternoon==='hold');
const button=(act,text,cls='secondary',attr='')=>`<button type="button" class="${cls}" data-act="${act}" ${attr}>${text}</button>`;
const symbol=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const calendarIcon=symbol('M4 5h16v16H4zM4 10h16M8 3v4m8-4v4');
const daySettings=symbol('M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z');
function renderCalendar(){
 const cfg=data.settings||{},conf=$('#live-settings');
 if(!conf||practice)return;
 const today=data.today||jk(),selected=cfg.event_date||targetDate||today;
 const base=anchor||selected, mo=base.slice(0,7);
 const [yy,mm]=mo.split('-').map(Number);
 const dates=new Map((data.operatingDays??[]).filter(z=>onlyDate(z.event_date)).map(z=>[z.event_date,z]));
 const first=monthView?mo+'-01':shift(base,-weekday(base)),offset=monthView?weekday(first):0;
 const size=monthView?new Date(Date.UTC(yy,mm,0)).getUTCDate():7;
 const label=monthView?'月':'週';
 const weeks=weekNames.map(name=>'<span aria-hidden="true" class="cal-week">'+name+'</span>').join('');
 const cells=Array.from({length:size},(_,i)=>{
  const date=shift(first,i),record=dates.get(date),count=Number(record?.reserved_people??0);
  const state=record?.service_status==='canceled'?'運休':count>0?count+'人':record?(date<today?'終了':'予定'):'';
  const accessible=[dayLabel(date),date===today?'今日':'',state,count&&state==='運休'?'予約'+count+'人':''].filter(Boolean).join(' ');
  const num=Number(date.slice(-2));
  return `<button type="button" class="cal-date ${count?'has-bookings':''} ${state==='運休'?'off':''}" data-date="${date}"
    aria-pressed="${selected===date}" ${date===today?'aria-current="date"':''} aria-label="${accessible}">
    <strong>${!monthView&&date.slice(0,7)!==mo?Number(date.slice(5,7))+'/':''}${num}</strong>
    ${state||date===today?'<small>'+(state||'今日')+'</small>':''}</button>`;
 }).join('');
 const nav=`<div class="month-nav">
  ${button('prev-month',symbol('M15 5l-7 7 7 7'),'textbutton','aria-label="前の'+label+'"')}
  ${button('calendar-view',yy+'年'+mm+'月 '+symbol(monthView?'M6 15l6-6 6 6':'M6 9l6 6 6-6'),'textbutton month-toggle','aria-expanded="'+monthView+'" aria-label="'+yy+'年'+mm+'月 '+(monthView?'週表示に戻す':'月全体を表示')+'"')}
  ${button('next-month',symbol('M9 5l7 7-7 7'),'textbutton','aria-label="次の'+label+'"')}
  ${button('today-month','今日','textbutton today')}
  ${button('registered',calendarIcon+'運行日','textbutton registered','aria-label="登録済みの運行日と予約人数"')}
 </div>`;
 const day=cfg.event_date,off=cfg.service_status==='canceled';
 const status=!connected?(connectionError?'未接続':'読込中'):!day?'未登録':off?'終日運休':day>today?'運行予定':day<today?'終了':data.accepting?'会場受付中':'受付停止';
 const running=data.accepting&&connected;
 const web=running&&cfg.web_enabled===1;
 const open=$('#day-controls[open]')||(!day&&connected);
 let actions=button('add-date','＋ 運行日を追加')+button('route-manage','ルートパッケージ');
 if(day&&day>=today){
  actions+=button('edit-day','日付・定員を変更')+button('route-day','標準ルート・乗り場');
  if(day===today&&!off){
   actions+=running?button('pause-day','受付を停止','danger'):button('start-day','受付を開始','primary');
   if(running||cfg.web_enabled===1)actions+=web?button('web-stop','Web予約を停止','danger'):button('web-start','Web予約を開始','primary');
  }
  actions+=button(off?'restore-day':'cancel-day',off?'運行予定に戻す':'この日を運休にする',off?'secondary':'danger');
 }
 const hint=!day?'日付を選択し、運行日を追加してください。':day<today?'過去の運行記録を表示しています。':off?'運行予定に戻した後、受付の開始が必要です。':
  cfg.route_required&&!data.routeAssignments?.length?'ルートパッケージで作成後、標準ルート・乗り場を設定してください。':
  day>today?'当日に受付を開始できます。':running?'会場とWebの残席を共有します。':'受付の開始後、Web予約を別途開始できます。';
 conf.innerHTML=nav+'<div class="month-grid">'+weeks+'<span></span>'.repeat(offset)+cells+'</div>'+
  `<details id="day-controls" ${open?'open':''}>
   <summary><span class="day-summary"><strong>${dateText(selected)}</strong>
    <span class="event-state ${running?'open':off?'hold':''}">${status}</span>
    ${running?'<span class="event-state '+(web?'open':'')+'">Web'+(web?'受付中':'停止')+'</span>':''}
    <span class="settings">${daySettings}設定</span></span></summary>
   ${connected?`<p class="hint">${hint}</p>
   ${day?'<p class="hint">標準定員 '+cfg.capacity+'人　'+esc(routeFor(0)?.title||'標準ルート未設定')+' '+esc(routeFor(0)?.boarding||'')+'</p>':''}
   <div class="day-actions">${actions}</div>`:''}
  </details>`;
}
async function chooseDate(value){
 if(!onlyDate(value)||practice)return;
 const found=data.operatingDays?.find(r=>r.event_date===value);
 calendarTouched=true;targetDate=value;anchor=value;day=Number(found?.day||0);
 historyMode=false;slot=1;filter='';monthView=false;connected=false;
 if(d.open)d.close();
 $('#day-controls')?.removeAttribute('open');
 data={...data,settings:null,accepting:false,reservations:[],trips:[],routeAssignments:[],afternoon:'pending'};
 render();const ok=await refresh();
 if(ok&&day&&matchMedia('(max-width:800px)').matches)$('#metrics').scrollIntoView({block:'start'});
}
function render(){
 renderCalendar();
 const show=practice||!!data.settings;
 $('.workspace').hidden=!show;$('#metrics').hidden=!show;
 $('#daytag').textContent=selection();document.querySelectorAll('[data-day]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.day===day)));document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.mode===mode)));
const metrics=[['予約人数',data.reservations.filter(active).reduce((a,r)=>a+Number(r.count),0),'人'],['集合待ち',data.reservations.filter(r=>r.status==='booked').reduce((a,r)=>a+Number(r.count),0),'人'],['実乗車',data.reservations.reduce((a,r)=>a+Number(r.boarded??0),0),'人'],['運行済',data.trips.filter(x=>x.status==='done').length,'/ 10便']];
$('#metrics').innerHTML=metrics.map(([k,v,m])=>'<div class="metric"><small>'+k+'</small><strong>'+(connected?v:'—')+'</strong><span>'+m+'</span></div>').join('');

const boarded=n=>list(n).reduce((a,r)=>a+Number(r.boarded??0),0);
const tripRow=(i,history=false)=>{
 const v=schedule[i],n=i+1,t=trip(n);
 const state=!connected?['未確認','']:history?['運行済','done']:data.settings?.service_status==='canceled'?['終日運休','hold']:n>=5&&data.afternoon==='hold'?['午後運休','hold']:t.status!=='open'?[ts[t.status],t.status]:!currentDay()?[data.settings.event_date>data.today?'予定':'終了','done']:routeNeeded(n)?['要設定','delay']:free(n)===0?['満席','full']:!practice&&!data.accepting?['受付停止','hold']:['受付可','open'];
 const a=connected?reserved(n):'—',b=connected?free(n):'—',c=connected?boarded(n):'—';
 return `<button type="button" class="slot ${history?'history-slot':''}" data-slot="${n}" aria-pressed="${slot===n}"
 aria-label="第${n}便 ${v}発 集合${delta(v,-5)} 予約${a}人 残席${b}席 実乗車${c}人 ${state[0]}">
 <span class="flight"><strong>${v}</strong> ${n}便<small>集合 ${delta(v,-5)}</small></span>
 <b>${a}</b><b class="seats-left ${b===0?'zero':''}">${b}</b><b>${c}</b>${pill(...state)}</button>`;
};
const columns=title=>`<div class="columns"><strong>${title}</strong><span>予約</span><span>残席</span><span>実乗車</span><span>状況</span></div>`;
const section=(a,b,title)=>{
 const idx=schedule.map((_,i)=>i).filter(i=>i>=a&&i<b&&trip(i+1).status!=='done');
 return idx.length?columns(title)+idx.map(i=>tripRow(i)).join(''):'';
};
const completed=schedule.map((_,i)=>i).filter(i=>trip(i+1).status==='done');
const historyOpen=$('#slots details[open]')||trip(slot).status==='done';
$('#slots').innerHTML=!show?'':(section(0,4,'午前便')+section(4,10,'午後便')||'<p class="empty">すべての便が運行済みです。</p>')+
 (completed.length?'<details class="trip-history" '+(historyOpen?'open':'')+'><summary>運行済みの履歴（'+completed.length+'便）</summary>'+columns('出発')+completed.map(i=>tripRow(i,true)).join('')+'</details>':'');
if(!show){$('#detail').replaceChildren();return}
const t=schedule[slot-1],p=trip(slot),currentRoute=routeFor(slot);
const future=!practice&&data.settings.event_date>=data.today;
const editable=future&&connected&&!['running','done'].includes(p.status);
const root=$('#detail'),available=canBook(slot)&&free(slot)>0;
root.innerHTML=`<div class="detail-bar"><h2>${selection()}　第${slot}便</h2>${button('back-list','便一覧','textbutton')}</div>
<div class="dhead"><div><span class="bigtime">${t}</span> 発<p>集合 <b>${delta(t,-5)}</b>　帰着予定 ${delta(t,10)}</p></div>
<div class="seats"><small>残席 / 定員</small><strong>${connected?free(slot):'—'}</strong> / ${cap()}席</div></div>
${!practice?`<div class="route">
 <div><b>${esc(currentRoute?.boarding||'乗り場未設定')}</b><p class="hint">${esc(currentRoute?.title||'ルート未設定')}</p></div>
 ${editable?button('slot-settings',daySettings+'便設定','textbutton'):''}
</div>`:''}`;
if(slot>=5&&connected&&mode!=='ops')root.insertAdjacentHTML('beforeend','<p class="callout" role="status">'+afternoonText[data.afternoon]+'</p>');
if(mode==='ops')return renderOps(p);
 if(mode==='desk'){
 const reason=!connected?'台帳未接続':!currentDay()?'当日のみ受付できます':routeNeeded(slot)?'ルート未設定':data.settings?.service_status==='canceled'?'終日運休':slot>=5&&data.afternoon==='hold'?'午後運休':!practice&&!data.settings?'運行日未設定':p.status==='done'?'運行済み':p.status==='running'?'運行中':p.status==='hold'?'この便は運休':!data.accepting&&!practice?'受付停止中':!free(slot)?'満席':!canBook(slot)?'受付できません':'';
 root.insertAdjacentHTML('beforeend','<h3 class="booking-intake-title">会場での予約受付</h3><p class="hint booking-intake-help" id="booking-intake-help">スタッフが来場者に代わって席を確保します。</p><button type="button" class="primary mainbutton" data-act="book" aria-describedby="booking-intake-help" '+(!available?'disabled':'')+'>'+(available?'この便の予約を登録する':reason)+'</button>');
 if(!available&&!practice&&(!data.settings||!data.accepting||routeNeeded(slot)))root.insertAdjacentHTML('beforeend','<button class="subtle" type="button" data-act="goto-calendar">運行日の設定・受付状況を見る</button>');
 }
else root.insertAdjacentHTML('beforeend','<div class="callout"><b>予約 '+reserved(slot)+'人</b>　実乗車 <b>'+list(slot).reduce((a,r)=>a+Number(r.boarded??0),0)+'人</b><br><span class="hint">予約番号を照合して集合を記録。安全説明後に実乗車人数を入力します。</span></div>');
root.insertAdjacentHTML('beforeend','<label class="filter"><strong>この便の名簿</strong><span class="toolbar"><input id="search" type="search" placeholder="ニックネーム・予約番号を検索" aria-label="名簿を検索" value="'+esc(filter)+'"></span></label><div id="roster"></div>');
renderRoster();
}

function renderRoster(){
 const el=$('#roster');if(!el)return;
 const f=searchKey(filter);
 const items=list(slot).filter(r=>!f||searchKey(r.name).includes(f)||searchKey(bookingRef(r)).includes(f));
 el.innerHTML=items.length?items.map(r=>{
  let actions='';
  const pending=['booked','arrived'].includes(r.status),state=trip(slot).status;
  const valid=connected&&currentDay()&&!halted(slot)&&state!=='done';
  const canBoard=valid&&(slot<5||data.afternoon==='go');
  if(mode==='desk'){
   if(valid&&active(r)&&state!=='running')actions+=button('ticket','乗車券を発行');
   if(connected&&currentDay()&&pending){
    if((data.accepting||practice)&&!['running','done'].includes(state))actions+=button('move','便変更');
    actions+=button('cancel','取消','danger');
   }
  }else if(connected&&currentDay()&&pending){
   if(r.status==='booked'&&valid)actions+=button('arrived','集合済にする','primary');
   if(r.status==='arrived'){
    actions+=button('board','実乗車を記録','primary',canBoard?'':'disabled');
    actions+=button('unarrive','集合前に戻す');
   }
   if(!halted(slot))actions+=button('absent','不在','danger');
  }
  return `<article class="reservation" data-id="${esc(r.id)}">
    <div class="res-top"><strong>${esc(bookingRef(r))}</strong>${pill(rs[r.status]??r.status,r.status)}</div>
    <p class="res-meta">${esc(r.name)} ・ 予約 ${r.count}人${r.status==='boarded'?' ・ 実乗車 '+r.boarded+'人':''}</p>
    ${actions?'<div class="res-actions">'+actions+'</div>':''}</article>`;
 }).join(''):'<div class="empty">'+(f?'該当する予約がありません':'この便の予約はまだありません')+'</div>';
}
function renderOps(p){const root=$('#detail'), dis=connected&&currentDay()?'':'disabled'; const op=(arr,v)=>arr.map(([x,y])=>'<option value="'+x+'" '+(v===x?'selected':'')+'>'+y+'</option>').join(''); const field=(name,label,val,type='number',more='')=>'<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" value="'+esc(val)+'" '+more+'></div>';
const dayDist=data.trips.reduce((a,r)=>a+(r.status==='done'?Number(r.distance??0):0),0); const known=data.trips.filter(r=>r.status==='done'&&r.distance!=null).length;
root.insertAdjacentHTML('beforeend','<div class="callout"><b>午後の運行判断｜13:30</b><p class="hint">責任者の判断を記録します。休止しても既存予約は残ります。</p></div><form id="afternoon"><div class="toolbar"><select name="value" aria-label="午後の運行判断">'+op([['pending','未判断'],['go','午後運行可'],['hold','午後運行休止']],data.afternoon)+'</select><button class="secondary" '+dis+'>判断を記録</button></div></form><p class="hint">実走距離の記録合計：'+(known?dayDist.toFixed(1)+' km（'+known+'便の記録）':'未記録')+'</p><h3>この便の運行記録</h3><form id="trip"><div class="field"><label for="tripstatus">運行状況</label><select id="tripstatus" name="status">'+op(Object.entries(ts),p.status)+'</select></div><div class="grid2">'+field('battery','終了時の残量（%）',p.battery,'number','min="0" max="100" step="1"')+field('distance','実走距離（km）',p.distance,'number','min="0" max="1000" step="0.1"')+field('depart','実出発',p.depart,'time')+field('returned','実帰着',p.returned,'time')+'</div><div class="field"><label for="note">点検メモ（個人情報は入力しない）</label><textarea name="note" id="note" maxlength="120" rows="2">'+esc(p.note)+'</textarea></div><button class="primary" '+dis+'>運行記録を保存</button><p class="error" data-error aria-live="polite"></p></form>');}
function dialog(title,content){if(d.open)d.close();d.innerHTML='<button class="close" type="button" aria-label="閉じる" data-act="close">×</button><h2>'+esc(title)+'</h2>'+content;d.showModal()}
function actions(label){return '<div class="dialog-actions"><button class="secondary" type="button" data-act="close">戻る</button><button class="primary">'+label+'</button></div><p class="error" data-error role="alert"></p>'}
function form(action,content,label,id=''){return '<form id="dialogform" data-action="'+action+'" data-slot-at-open="'+slot+'" data-id="'+esc(id)+'">'+content+actions(label)+'</form>'}
function makeRequestId(){if(crypto.randomUUID)return crypto.randomUUID();const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;return Array.from(a,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')}
function book(){const t=schedule[slot-1],n=free(slot),id=makeRequestId(),label=practice?'練習'+shortId(id):'';dialog('第'+slot+'便の予約',form('book','<p class="hint">'+t+'出発・'+delta(t,-5)+'集合／残り'+n+'席</p><div class="field"><label for="name">ニックネーム（任意）</label><input id="name" name="name" maxlength="16" value="'+label+'" autocomplete="off" aria-describedby="practice-name-help"><p class="hint" id="practice-name-help">本名や連絡先は入力しないでください。</p></div><div class="field"><label for="count">人数</label><select id="count" name="count">'+Array.from({length:n},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'人</option>').join('')+'</select></div><label><input name="check" type="checkbox" required style="width:auto;min-height:1em;margin-right:6px">同伴者も含め、1人1回を確認した</label>','予約を確定する'));$('#dialogform',d).dataset.request=id;$('#count',d).focus();}
function calendarAction(act){
 const cfg=data.settings??{};

 if(act==='today-month')return chooseDate(data.today||jk());
 if(act==='next-month'||act==='prev-month'){
  const value=anchor||targetDate||data.today||jk(),direction=act==='prev-month'?-1:1;
  anchor=monthView?monthShift(value.slice(0,7),direction)+'-01':shift(value,direction*7);render();return;
 }
 if(act==='goto-calendar'){
  $('#day-controls')?.setAttribute('open','');
  $('#live-settings').scrollIntoView({block:'start'});return;
 }
 if(!connected||practice)return;
 if(act==='edit-day'||act==='add-date'){
 const adding=act==='add-date'||!cfg.event_date, noChange=!adding&&data.reservations.length>0;
 const preset=adding?(!cfg.event_date&&targetDate>=(data.today??jk())?targetDate:''):cfg.event_date;
 dialog(adding?'運行日を追加':'運行日の設定',form(adding?'config-add':'config','<div class="field"><label for="eventDate">開催日</label><input id="eventDate" name="eventDate" type="date" min="'+esc(data.today??jk())+'" required value="'+esc(preset)+'" '+(noChange?'readonly':'')+'></div><div class="field"><label for="capacity">1便の標準定員</label><input id="capacity" name="capacity" inputmode="numeric" type="number" min="1" max="8" required value="'+esc(adding?8:cfg.capacity??'')+'" '+(noChange?'readonly':'')+'></div><p class="hint">'+(noChange?'予約が入っている日は日付と定員を変更できません。':'予定の登録のみです。実際の予約は「受付を開始」を押すまで入りません。')+'</p>',adding?'運行日を追加する':'変更を保存'));return;
 }
  if(act==='start-day'||act==='pause-day'){const open=act==='start-day';dialog(open?'本日の受付を開始':'本日の受付を停止',form(open?'intake-go':'intake-stop','<p>'+esc(cfg.event_date)+' の受付を'+(open?'開始':'停止')+'します。'+(open?'会場で代理予約ができます。Web予約は別に開始します。':'Web予約も停止します。既存予約はそのまま残ります。')+'</p>',open?'受付を開始する':'受付を停止する'));return}
 if(act==='web-start'||act==='web-stop'){const open=act==='web-start';return dialog(open?'来場者のWeb予約を開始':'来場者のWeb予約を停止',form(act,'<p>'+(open?'来場者がログインなしで当日の空席を予約できます。会場受付と残席を共有します。':'Webからの新規予約だけを止めます。既存の予約は残ります。')+'</p>',open?'Web予約を開始する':'Web予約を停止する'));}
 if(act==='cancel-day'||act==='restore-day'){const off=act==='cancel-day';dialog(off?'この日の全便を運休にする':'運行予定に戻す',form(off?'service-stop':'service-go','<p>'+esc(cfg.event_date)+' の設定を変更します。'+(off?'既存予約は残ります。乗車券に運休が表示されますので、対象者には現地でも案内してください。':'運行予定に戻しても、受付は自動では始まりません。')+'</p>',off?'終日運休にする':'運行予定に戻す'));return}
}
function routeDialog(action,routeID){
 if(practice||!connected)return;
 if(action==='route-manage'){
  const rows=routes().map(r=>'<article class="reservation"><b>'+esc(r.title)+'</b><p>'+esc(r.boarding||'乗り場未設定')+' ・ '+(r.verified?'運行確認済み':'下書き')+'</p><button type="button" class="secondary" data-act="route-edit" data-route-id="'+r.id+'">編集</button></article>').join('');
  return dialog('ルートパッケージ',rows+'<button type="button" class="primary mainbutton" data-act="route-edit">＋ 新しいルートを作る</button>');
 }
 if(action==='route-edit'){
  const r=routes().find(x=>x.id===routeID)??{};
  return dialog(r.id?'ルートを編集':'ルートを作る',form('route-save','<div class="field"><label for="route-title">ルート名</label><input id="route-title" name="title" maxlength="35" value="'+esc(r.title??'')+'" required></div><div class="field"><label for="route-boarding">乗り場（来場者に表示）</label><input id="route-boarding" name="boarding" maxlength="70" value="'+esc(r.boarding??'')+'"></div><div class="field"><label for="route-outline">経路の概要（来場者に表示）</label><input id="route-outline" name="outline" maxlength="120" value="'+esc(r.outline??'')+'"></div><label><input type="checkbox" name="verified" style="width:auto;min-height:1em" '+(r.verified?'checked':'')+'> 運行責任者が経路と乗り場を確認済み</label><p class="hint">未チェックで下書きとして保存。編集内容は、既存の便・発行済み乗車券には自動反映しません。</p>','ルートを保存',r.id??''));
 }
 if(!data.settings)return live('先に運行日を登録してください。');
 const asDay=action==='route-day';
 const options=routes().filter(x=>x.verified).map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join('');
 if(!options)return dialog('確認済みのルートがありません','<p>ルートパッケージで乗り場・経路を登録し、責任者が確認した後に選べます。</p><button type="button" class="primary" data-act="route-manage">ルートパッケージを開く</button>');
 return dialog(asDay?'この日の標準ルート':'この便のルート',form(asDay?'route-day-assign':'route-slot-assign','<div class="field"><label for="route-choice">使用するルート</label><select name="routeId" id="route-choice" required><option value="">選択してください</option>'+options+'</select></div><p class="hint">'+(asDay?'個別ルートを設定していない便すべてに適用。':'この便のみに適用。')+'予約・運行記録がある対象便は変更できません。</p>','ルートを設定する'));
}
function showReceipt(row){const t=schedule[slot-1];dialog('受付が完了しました','<div class="receipt"><strong>第'+slot+'便 '+t+'発</strong><p>集合 '+delta(t,-5)+'／'+esc(routeFor(slot)?.boarding??'乗り場はスタッフにご確認ください')+'</p><p>予約番号 <b>'+esc(bookingRef(row))+'</b> ・ '+Number(row.count)+'人</p></div><button class="primary mainbutton" type="button" data-act="issue" data-id="'+esc(row.id)+'">乗車券を発行</button><button class="secondary mainbutton" type="button" data-act="close">次の受付へ</button><p class="error" data-pass-error role="alert"></p>');}
async function issuePass(id,button){
 if(!connected){const msg=$('[data-pass-error]',d);if(msg)msg.textContent='接続を確認し、最新に更新してから名簿で発行してください。';return}if(!id)return;if(practice){const row=data.reservations.find(r=>r.id===id);if(!row)return;const t=schedule[row.slot-1];dialog('練習用の乗車券','<div class="ticket-rehearsal">'+boardingCard({day,slot:row.slot,depart:t,meet:delta(t,-5),ret:delta(t,10),code:code(row),count:Number(row.count),state:'練習用',preview:true,level:2})+previewActions()+'<button class="secondary mainbutton" type="button" data-act="close">閉じる</button></div>');return;}const old=button.textContent;saveLock=true;button.disabled=true;button.textContent='発行中…';
 try {const r=await staffRequest('/api/pass/issue',{method:'POST',cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,currentSlot:slot})}); if(r.status===401||r.status===403||r.redirected)throw Error('ログイン状態を確認してください。');if(!r.headers.get('Content-Type')?.includes('application/json'))throw Error('乗車券を発行できませんでした。最新に更新してからお試しください。');const v=await r.json();
 if(!r.ok||typeof v.url!=='string'||!v.url.startsWith(location.origin+'/orange-festa-design-compare/a/ticket.html#')||!(/^[0-9a-f]{64}$/.test(v.url.slice((location.origin+'/orange-festa-design-compare/a/ticket.html#').length))))throw Error(v.error||'乗車券を発行できませんでした。');
 const n=Number(data.reservations.find(row=>row.id===id)?.slot??slot),t=schedule[n-1];const x=esc(v.url);dialog('乗車券をお渡しする','<div class="receipt"><strong>'+t+' 発</strong><p>集合 '+delta(t,-5)+' ／ 第'+n+'便</p></div><p>乗車券は発行から24時間開けます。リンクを持つ人だけがその予約を確認・変更できます。受付で対象の方だけに渡してください。</p><div class="dialog-actions"><button class="primary" type="button" data-act="share-pass">スマホで共有</button><button class="secondary" type="button" data-act="copy-pass">リンクをコピー</button></div><div class="toolbar"><a id="ticketlink" href="'+x+'" target="_blank" rel="noopener noreferrer">乗車券を開く</a></div><p class="error" data-pass-error role="status"></p>');
 } catch(err){const msg=d.open&&d.querySelector('[data-pass-error]'); const text=err.message==='Failed to fetch'?'通信を確認し、もう一度「乗車券を発行」を押してください。':err.message;if(msg)msg.textContent=text;else live(text);}
 finally{saveLock=false;button.disabled=false;button.textContent=old;}
}
async function action(payload,error,btn){let ok=false;if(!connected){if(error)error.textContent='共有台帳に未接続です。更新後にお試しください。';return false} if(saveLock)return false;saveLock=true;if(btn)btn.disabled=true;if(error)error.textContent='';
try{if(practice){const r=rehearsal.action({day,...payload});if(!r.ok)throw Error(r.error);await refresh({quiet:true});return r}const resp=await staffRequest('/api/action',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({day,...payload})});if(resp.status===401||resp.status===403||resp.redirected){const body=resp.headers.get('Content-Type')?.includes('application/json')?await resp.json().catch(()=>null):null;throw Error(body?.error??'ログイン状態を確認してください。')}if(!resp.headers.get('Content-Type')?.includes('application/json'))throw Error('保存結果を確認できません。最新に更新してからお試しください。');const r=await resp.json();if(!resp.ok||!r.ok){await refresh({quiet:true});throw Error(r.error??'処理に失敗しました。')} if(payload.action==='settings'){targetDate=payload.eventDate;anchor=targetDate;}if(payload.action==='add_date'&&Number.isSafeInteger(r.day)&&r.day>0){day=r.day;targetDate=payload.eventDate;anchor=targetDate;calendarTouched=true;slot=1;}await refresh({quiet:true});ok=r}catch(e){const retry=e.message==='Failed to fetch'||e.message==='保存結果を確認できません。最新に更新してからお試しください。';
 const msg=retry?(payload.action==='book'?'結果が未確認です。この画面で同じ内容を再送してください。':'保存結果を確認できません。最新に更新してください。'):e.message;
 if(error)error.textContent=msg;else live(msg)}finally{saveLock=false;if(btn)btn.disabled=false}return ok}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||saveLock)return;const di=b.dataset;
 if(!d.open&&document.querySelector('form[data-dirty]')&&
    (di.slot||di.date||di.mode||b.id==='refresh'||['today-month','prev-month','next-month','calendar-view','registered','slot-settings'].includes(di.act))&&
    !window.confirm('記録が未保存です。入力を破棄して移動しますか？'))return;

 if(di.date&&!practice){await chooseDate(di.date);return}
 if(di.day){day=+di.day;slot=1;filter='';data={reservations:[],trips:[],afternoon:'pending'};connected=false;render();await refresh();return}
 if(di.mode){mode=di.mode;filter='';render();return}
 if(di.slot){
  slot=+di.slot;filter='';historyMode=trip(slot).status==='done';if(historyMode)mode='ops';
  render();
  if(matchMedia('(max-width:800px)').matches||$('#operations').getBoundingClientRect().top<0){
   $('#operations').focus({preventScroll:true});$('#operations').scrollIntoView({block:'start'});
  }
  return;
 }
 if(b.id==='refresh'){await refresh();return}
 const act=di.act;if(!act)return;
 if(act==='back-list'){$('#timetable').focus({preventScroll:true});$('#timetable').scrollIntoView({block:'start'});return}
 if(act==='pick-day'){
  $('#live-settings').scrollIntoView({block:'start'});
  $('#live-settings [aria-pressed="true"]')?.focus({preventScroll:true});
  return;
 }
 if(act==='calendar-view'){monthView=!monthView;render();return}
 if(act==='registered'){
  const days=(data.operatingDays||[]).filter(r=>onlyDate(r.event_date));
  const rows=days.map(r=>`<button type="button" class="secondary quickday" data-date="${r.event_date}"><strong>${r.event_date.slice(0,4)}年${dayLabel(r.event_date)}</strong>
    <span>${r.service_status==='canceled'?'運休 ':''}予約 ${Number(r.reserved_people)}人</span></button>`).join('');
  return dialog('登録済みの運行日',(rows||'<p>登録済みの運行日はありません。</p>')+(connected?button('add-date','＋ 運行日を追加','primary mainbutton'):''));
 }
 if(act==='slot-settings'&&connected){
  const options=Array.from({length:8},(_,i)=>`<option value="${i+1}" ${trip(slot).capacity===i+1?'selected':''} ${i+1<reserved(slot)?'disabled':''}>${i+1}人</option>`).join('');
  const header=`<div class="route"><div><b>${esc(routeFor(slot)?.boarding||'乗り場未設定')}</b><p class="hint">${esc(routeFor(slot)?.title||'ルート未設定')}</p></div>${button('route-slot','ルート・乗り場')}</div>`;
  return dialog('第'+slot+'便の設定',header+form('trip-capacity',`<div class="field"><label for="slot-cap">この便の定員</label>
    <select name="capacity" id="slot-cap"><option value="" ${data.settings.capacity<reserved(slot)?'disabled':''}>標準を使用（${data.settings.capacity}人）</option>${options}</select>
    <p class="hint">予約済みの${reserved(slot)}人を下回る定員には変更できません。</p></div>`,'定員を保存'));
 }
if(['route-manage','route-edit','route-day','route-slot'].includes(act))return routeDialog(act,Number(di.routeId));if(['prev-month','next-month','today-month','add-date','goto-calendar','edit-day','start-day','pause-day','cancel-day','restore-day','web-start','web-stop'].includes(act))return calendarAction(act);if(act==='issue'){await issuePass(di.id,b);return}if(act==='share-pass'||act==='copy-pass'){const url=$('#ticketlink',d)?.href; const msg=$('[data-pass-error]',d); if(!url)return;try{if(act==='share-pass'&&navigator.share)await navigator.share({title:'ORANGE FESTA e-Palette 乗車券',url});else{await navigator.clipboard.writeText(url);msg.textContent='リンクをコピーしました。予約した方にお渡しください。';}}catch(err){if(err.name!=='AbortError')msg.textContent='共有できない場合は乗車券を開き、ブラウザーから共有してください。';}return}if(act==='close'){d.close();render();return}if(act==='book'&&canBook(slot)&&free(slot))return book();const item=data.reservations.find(r=>r.id===b.closest('[data-id]')?.dataset.id);if(!item)return;if(act==='ticket'){await issuePass(item.id,b);return}
if(act==='arrived'||act==='unarrive'){if(await action({action:'status',id:item.id,currentSlot:Number(item.slot),status:act==='arrived'?'arrived':'booked'},null,b))live(act==='arrived'?'集合を記録しました':'集合前に戻しました');return}
if(act==='board')dialog('実乗車人数を記録',form('board','<p>'+esc(bookingRef(item))+'<br>'+esc(item.name)+' ／ 予約 '+item.count+'人</p><div class="field"><label for="boarded">実際に乗車した人数</label><select name="boarded" id="boarded">'+Array.from({length:item.count},(_,i)=>'<option value="'+(i+1)+'" '+(i===item.count-1?'selected':'')+'>'+(i+1)+'人</option>').join('')+'</select></div>','乗車を確定する',item.id));
if(act==='move'){const o=opts(item.count,item.id);dialog('便を変更',o?form('move','<p>'+esc(bookingRef(item))+'<br>'+esc(item.name)+' ／ '+item.count+'人</p><div class="field"><label for="target">変更先</label><select id="target" name="slot" required><option value="">変更先を選択してください</option>'+o+'</select></div>','この便に変更',item.id):'<p>受付可能な空席はありません。</p>');}
if(act==='cancel'||act==='absent')dialog(act==='cancel'?'予約を取り消す':'不在として記録',form(act,'<p>'+esc(bookingRef(item))+'<br>'+esc(item.name)+' ／ '+item.count+'人。取り消した席は残席に戻ります。</p>'+(act==='absent'?'<p class="hint">集合時刻だけで取り消さず、出発に間に合わないことを確認してください。</p>':''),act==='cancel'?'取消を確定':'不在を確定',item.id));});
document.addEventListener('input',e=>{if(e.target.id==='search'){filter=e.target.value;renderRoster()}const f=e.target.closest('#trip,#afternoon');if(f)f.dataset.dirty='1';});
document.addEventListener('submit',async e=>{const f=e.target;if(!['dialogform','trip','afternoon'].includes(f.id))return;e.preventDefault();const v=Object.fromEntries(new FormData(f)),btn=e.submitter,err=f.querySelector('[data-error]');
if(f.id==='trip'){const z=await action({action:'trip',slot,status:v.status,battery:v.battery===''?null:Number(v.battery),distance:v.distance===''?null:Number(v.distance),depart:v.depart||null,returned:v.returned||null,note:v.note},err,btn);if(z){delete f.dataset.dirty;render();live('運行記録を保存しました');}return}
if(f.id==='afternoon'){if(await action({action:'afternoon',value:v.value},null,btn)){delete f.dataset.dirty;render();live('午後の判断を記録しました');}return}
const id=f.dataset.id;const act=f.dataset.action;let req={action:act,id};
if(act==='trip-capacity'){if(await action({action:'trip_capacity',slot,capacity:v.capacity===''?null:Number(v.capacity)},err,btn)){d.close();render();live('便の定員を更新しました');}return;}
if(['route-save','route-day-assign','route-slot-assign'].includes(act)){
 const p=act==='route-save'?{action:'route_save',routeId:Number(f.dataset.id)||0,title:v.title,boarding:v.boarding,outline:v.outline,verified:v.verified==='on'}:{action:'route_assign',slot:act==='route-day-assign'?0:slot,routeId:Number(v.routeId)};
 if(await action(p,err,btn)){d.close();render();live('ルート設定を保存しました');if(act==='route-save')routeDialog('route-manage');}return;
}
if(['config-add','config','intake-go','intake-stop','service-stop','service-go','web-start','web-stop'].includes(act)){
 const cfg=data.settings??{};
 if(act==='config-add'&&data.operatingDays?.some(r=>r.event_date===v.eventDate)){err.textContent='登録済みの運行日です。カレンダーから選んでください。';return;}
 const p=act.startsWith('web-')?{action:'web_intake',open:act==='web-start'}:act==='config-add'?{action:'add_date',eventDate:v.eventDate,capacity:Number(v.capacity)}:act==='config'?{action:'settings',eventDate:v.eventDate,capacity:Number(v.capacity),enabled:cfg.enabled===1&&v.eventDate===cfg.event_date&&Number(v.capacity)===cfg.capacity}:act.startsWith('intake')?{action:'intake',open:act==='intake-go'}:{action:'service',value:act==='service-go'?'planned':'canceled'};
 if(await action(p,err,btn)){d.close();render();live('運行・受付設定を更新しました');}return;
}
if(act==='book'){const name=(v.name??'').normalize('NFKC').trim()||(practice?'練習'+shortId(f.dataset.request):'ゲスト');if(practice?!/^練習[A-Za-z0-9]{1,12}$/.test(name):(!/^[\p{L}\p{N} ･・ー_-]{1,16}$/u.test(name)||/\d{7}/.test(name))){err.textContent='ニックネームを16文字以内で入力してください。連絡先の入力は不要です。';$('#name',f).focus();return}req={action:'book',id:f.dataset.request,slot,name,count:+v.count};}
if(act==='move'){req.slot=+v.slot;if(!practice)req.currentSlot=+f.dataset.slotAtOpen;}
if(act==='board')req={action:'status',id,status:'boarded',boarded:+v.boarded};
if(act==='cancel'||act==='absent')req={action:'status',id,status:act==='cancel'?'canceled':'absent'};
if(req.action==='status'&&!practice)req.currentSlot=+f.dataset.slotAtOpen;
const saved=await action(req,err,btn);if(saved){if(act==='book')showReceipt({...req,receipt_no:saved.receipt_no});else{d.close();render();live(act==='move'?'便を変更しました':'記録を更新しました');}}
});
d.addEventListener('cancel',e=>{if(saveLock)e.preventDefault();else render()});
render();await refresh();setInterval(()=>{const a=document.activeElement;if(document.hidden||d.open||saveLock||a?.matches('input,select,textarea')||document.querySelector('form[data-dirty]'))return;refresh({quiet:true})},15000);
