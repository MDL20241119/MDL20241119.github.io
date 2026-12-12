import {boardingCard,previewActions} from '/orange-festa-design-compare/a/ticket-card.js';
const token=location.hash.slice(1), q=s=>document.querySelector(s), panel=q('#content'),dialog=q('#manage');
const sched=['10:30','10:50','11:10','11:30','14:00','14:20','14:40','15:00','15:20','15:40'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const moveTime=(s,d)=>{const [h,m]=s.split(':').map(Number),t=h*60+m+d;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
const states={booked:'予約済み',arrived:'集合確認済み',boarded:'乗車確認済み',canceled:'キャンセル済み',absent:'不在扱い'};
let model=null, dialogAction='', running=false;
async function request(action,extra={}){
 const r=await fetch('/api/ticket',{method:'POST',signal:AbortSignal.timeout(12500),cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,...extra})});
 const v=await r.json();if(!r.ok||!v.ticket)throw Object.assign(new Error(v.error||'予約を確認できません。'),{status:r.status});return v;
}
function home(title,desc,retry=false){panel.innerHTML='<div class="start"><p class="eyebrow">e-PALETTE / BOARDING PASS</p><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p>'+(retry?'<button class="primary" data-action="reload">もう一度確認</button>':'')+'</div>';}
function render(message=''){
 const t=model.ticket,depart=sched[t.slot-1], meet=moveTime(depart,-5),ret=moveTime(depart,10);
 const service=t.trip==='hold'?'この便は運休です。受付でご確認ください。':t.trip==='delay'?'この便は遅延しています。最新時刻は受付でご確認ください。':t.trip==='running'?'この便は運行中です。':t.trip==='done'?'この便は運行を終了しました。':t.afternoon==='pending'?'午後便の運行可否は13:30に決まります。':t.afternoon==='go'?'午後便の運行が決まりました。':'';
 const x=t.status==='canceled'?'この乗車券ではご乗車いただけません。':t.status==='absent'?'この乗車券は受付で不在扱いになりました。':service;
 panel.innerHTML=boardingCard({day:t.day,eventDate:t.eventDate,slot:t.slot,routeName:t.route?.title,boarding:t.route?.boarding,routeOutline:t.route?.outline,depart,meet,ret,code:t.code,count:t.count,state:['canceled','absent'].includes(t.status)?states[t.status]:({hold:'運休',done:'運行終了',running:'運行中',delay:'遅延中'})[t.trip]??states[t.status]??'状態を確認',notice:x,warning:['hold','done'].includes(t.trip)||['canceled','absent'].includes(t.status),message})+'<div class="controls">'+(t.canChange?(model.options.length?'<button class="primary" data-action="move">時間を変更</button>':'<span class="no-move">変更できる便はありません</span>'):'')+ '<div class="actions"><button class="quiet" data-action="reload">最新の予約を確認</button><button class="quiet" data-action="copy">リンクをコピー</button></div>'+(t.canChange?'<div class="cancel-zone"><button type="button" class="danger cancel-entry" data-action="cancel"><span aria-hidden="true">×</span> 予約をキャンセル</button></div>':'')+'</div><p class="subtle">比較用の乗車券です。実際の乗車には使えません。</p>';
}
async function refresh(quiet=false){if(running||dialog.open)return;running=true;try{const next=await request('read');const changed=JSON.stringify(next)!==JSON.stringify(model);model=next;if(!quiet||changed||panel.querySelector('.offline-note'))render()}catch(e){if(model&&e.status!==404){panel.querySelector('.offline-note')?.remove();panel.querySelectorAll('[data-action=move],[data-action=cancel]').forEach(x=>x.disabled=true);panel.insertAdjacentHTML('afterbegin','<p class="offline-note" role="status">通信できません。前回表示した乗車券です。最新の予約は受付でご確認ください。</p>')}else{model=null;home('乗車券を確認できません',e.status===404?e.message:'通信を確認して、もう一度お試しください。',true)}}finally{running=false;}}
function openForm(action){const t=model.ticket;dialogAction=action;const move=action==='move', options=model.options.map(n=>'<option value="'+n+'">'+sched[n-1]+'出発（第'+n+'便・集合 '+moveTime(sched[n-1],-5)+'）</option>').join('');const txt=move?'<p>同じ日の空きがある便だけ表示しています。変更できなかった場合、元の予約は残ります。</p>':'<p class="cancel-summary"><strong>'+(t.eventDate&&Number.isFinite(Date.parse(t.eventDate))?new Intl.DateTimeFormat('ja-JP',{month:'long',day:'numeric',timeZone:'Asia/Tokyo'}).format(new Date(t.eventDate+'T00:00:00+09:00'))+' ':'')+sched[t.slot-1]+'発 ・ '+Number(t.count)+'名</strong></p><p>この予約をキャンセルすると、この乗車券は使えなくなります。</p>';
 dialog.innerHTML='<button class="close" type="button" data-action="close" aria-label="閉じる">×</button><h2>'+(move?'時間を変更する':'乗車予約をキャンセルしますか？')+'</h2>'+txt+(move&&!options?'<p>今の人数で変更できる便がありません。</p><button type="button" data-action="close">乗車券に戻る</button>':'<form>'+(move?'<label for="newslot">新しい出発時刻</label><select id="newslot" name="slot" required><option value="" selected disabled>空きのある便を選ぶ</option>'+options+'</select>':'')+'<div class="dialog-actions"><button type="button" data-action="close">'+(move?'戻る':'予約を残す')+'</button><button type="submit" class="'+(move?'primary':'danger cancel-confirm')+'">'+(move?'変更を確定':'キャンセルを確定')+'</button></div><p class="err" role="alert"></p></form>');
 dialog.setAttribute('aria-label',move?'時間を変更する':'予約をキャンセルする');dialog.showModal();if(!move)dialog.querySelector('.dialog-actions [data-action=close]')?.focus();if(move&&options){
 const select=dialog.querySelector('select'),confirm=dialog.querySelector('.primary');
 confirm.disabled=true;
 select.onchange=()=>confirm.disabled=!select.value;
 select.focus();
}
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]')?.dataset.action;if(e.target.closest('[data-action]')?.disabled)return;if(a==='copy'&&!running){
 const label=e.target.closest('button');
 navigator.clipboard.writeText(location.href).then(()=>label.textContent='コピーしました').catch(()=>label.textContent='URL欄からコピー');
}if(a==='reload')refresh();if(a==='close'&&!running)dialog.close();if(model?.ticket?.canChange&&['move','cancel'].includes(a)&&!running)openForm(a);});
dialog.addEventListener('cancel',e=>{if(running)e.preventDefault()});
dialog.addEventListener('submit',async e=>{e.preventDefault();if(running)return;running=true;const b=e.submitter,f=e.target,err=f.querySelector('.err'),action=dialogAction,t=model.ticket;err.textContent='';b.disabled=true;try{model=await request(action,{currentSlot:t.slot,...(action==='move'?{slot:Number(new FormData(f).get('slot'))}:{})});dialog.close();render(action==='move'?'予約時間を変更しました。':'予約をキャンセルしました。');}catch(x){
  try{
   const fresh=await request('read');
   model=fresh;dialog.close();
   const changeDone=action==='move'?fresh.ticket.slot===Number(new FormData(f).get('slot')):fresh.ticket.status==='canceled';
   render(changeDone?'最新の予約を表示しています。':fresh.ticket.slot===t.slot&&fresh.ticket.status==='booked'?'変更は未成立です。元の予約が残っています。':'最新の予約をご確認ください。');
  }catch{
   dialog.close();model=null;home('操作結果を確認できません','通信復旧後に予約の状態をご確認ください。',true);
  }
 }finally{running=false;b.disabled=false;}});
if(location.pathname==='/orange-festa-design-compare/a/ticket-preview.html'){
 panel.innerHTML=boardingCard({day:1,eventDate:new Date(Date.now()+9*3600000).toISOString().slice(0,10),boarding:'乗り場の表示例',slot:1,depart:'10:30',meet:'10:25',ret:'10:40',code:'001',count:2,state:'見本',preview:true})+previewActions()+'<p class="subtle">見本のため、ボタンは操作できません。</p><a href="/orange-festa-design-compare/a/ride-route.html" class="map-cta sample-map">予定ルートの見本を見る</a>';
}else if(/^[0-9a-f]{64}$/.test(token)){await refresh();setInterval(()=>{if(!document.hidden&&model)refresh(true)},20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true)});}else home('乗車券を開く','予約時に受け取った個別リンクから開いてください。');
if(location.pathname!=='/orange-festa-design-compare/a/ticket-preview.html'){
 window.addEventListener('hashchange',()=>location.reload());
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
 window.addEventListener('online',()=>refresh());
}
