const $=s=>document.querySelector(s);
const list=$('#slots'), message=$('#state'), book=$('#book'), submit=$('#submit'), refresh=$('#refresh'), party=$('#party');
const endpoint=document.querySelector('meta[name="booking-origin"]')?.content??'';
const request=(path,options={})=>fetch(endpoint+path,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12500),...options});
const post=(path,payload)=>request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const newToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const get=key=>{try{return JSON.parse(localStorage.getItem('of-ride:'+key))}catch{return null}};
const put=(key,val)=>{try{localStorage.setItem('of-ride:'+key,JSON.stringify(val))}catch{}};
const remembered=get('active');
let attemptDate=/^20\d\d-\d\d-\d\d$/.test(remembered?.date)&&remembered.date>=today()?remembered.date:today();
let selected=null, busy=false, loading=false, count=1, slots=[], attempt=get(attemptDate), stale=false, slotButtons=[];
const valid=a=>/^[0-9a-f]{64}$/.test(a?.token);
const link=token=>endpoint+'/ticket#'+token;
const reasons={full:'満席です。時間をおいて再確認を。',closed:'Web受付停止中です。会場受付へ。',suspended:'運休中です。会場受付でご確認を。'};
function forget(){
 attempt=null;put(attemptDate,null);put('active',null);$('#existing').hidden=true;$('#ticketLink').href='#help';
}
function showTicket(){
 selected=null;slots=[];slotButtons=[];list.replaceChildren();party.hidden=book.hidden=true;
 $('#existing').href=$('#ticketLink').href=link(attempt.token);$('#existing').hidden=false;
 message.textContent='予約済みです。乗車券で時刻と乗り場をご確認ください。';
 $('#pick').textContent='予約の確認';refresh.hidden=true;
}
async function recover(){
 if(!valid(attempt))return false;
 const response=await post('/api/ticket',{action:'read',token:attempt.token});
 if(response.status===404){
  if(attempt.confirmed)forget();
  return false;
 }
 if(!response.ok)throw Error();
 const {ticket}=await response.json();
 if(!ticket)throw Error();
 if(['absent','canceled'].includes(ticket.status)){forget();return false}
 if(!attempt.confirmed){attempt={token:attempt.token,confirmed:true};put(attemptDate,attempt)}showTicket();return true;
}
function dateLabel(date){const [y,m,d]=date.split('-').map(Number);return m+'月'+d+'日（'+'日月火水木金土'[new Date(Date.UTC(y,m-1,d)).getUTCDay()]+'）';}
function meeting(time){
 const [h,m]=time.split(':').map(Number),t=h*60+m-5;
 return [Math.floor(t/60),t%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function update(){
 $('#count').textContent=count+'名';
 $('#less').disabled=busy||count<=1;
 $('#more').disabled=busy||count>=8;
 if(selected?.available<count)selected=null;
 for(const [i,b] of slotButtons.entries()){
  const s=slots[i],full=!s.available;
  b.disabled=busy||full||s.available<count;
  b.setAttribute('aria-pressed',String(s===selected));
  b.lastElementChild.textContent=(s.status==='delay'?'遅延・':'')+(full?'満席':'残り'+s.available+'席');
 }
 if(!party.hidden&&!stale){
  message.textContent=slots.some(s=>s.available>=count)?'':'空席不足です。人数を減らしてください。';
 }
 $('#when').textContent=selected?dateLabel(selected.date)+' '+meeting(selected.time)+' 集合 ・ '+selected.time+' 発':'出発時刻を選んでください';
 $('#detail').textContent=selected?(selected.status==='delay'?'遅延中 ／ ':'')+selected.boarding:'';
 submit.disabled=busy||!selected||stale;
 submit.textContent=busy?'予約を確認中…':selected?'予約を確定（'+count+'名）':'予約を確定';
}
function render(data,quiet){
 const all=[...data.slots,...(data.fullSlots??[])].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.slot-b.slot);
 const prev=selected;
 const same=quiet&&!stale&&JSON.stringify(all)===JSON.stringify(slots)&&all.length>0;
 stale=false;
 if(same)return;
 slots=all;
 selected=slots.find(s=>s.slot===prev?.slot&&s.date===prev.date&&s.boarding===prev.boarding&&s.status===prev.status&&s.available>=count)??null;
 $('#daybar').hidden=!slots.length;
 if(slots.length){
  const dates=[...new Set(slots.map(s=>s.date))];
  $('#day').textContent=dates.map(dateLabel).join('・');
 }
 $('#pick').textContent=data.slots.length?'乗りたい便を選ぶ':'受付状況';
 party.hidden=book.hidden=!data.slots.length;
 message.textContent=data.slots.length?'':reasons[data.reason]||reasons.closed;
 const groups=[];
 const multi=new Set(slots.map(s=>s.date)).size>1;
 let group, previousPeriod;
 slotButtons=slots.map(s=>{
  const period=(multi?dateLabel(s.date)+' ': '')+(Number(s.time.split(':')[0])<12?'午前便':'午後便');
  if(period!==previousPeriod){
   group=document.createElement('section');
   const heading=document.createElement('h3');
   heading.className='slot-period';heading.textContent=period;
   group.className='slot-group';group.setAttribute('aria-label',period);group.append(heading);
   groups.push(group);previousPeriod=period;
  }
  const b=document.createElement('button'),t=document.createElement('strong');
  b.type='button';b.className='slot'+(s.available<=2?' limited':'');t.textContent=s.time;b.append(t,document.createElement('small'));
  b.onclick=()=>{if(busy||stale)return;selected=s;update();const box=book.getBoundingClientRect();if(box.bottom>window.innerHeight||box.top<0)book.scrollIntoView?.({block:'nearest'})};
  group.append(b);return b;
 });
 list.replaceChildren(...groups);
 update();
 if(prev&&!selected&&data.slots.length)message.textContent='空席が変わりました。便を再選択。';
}
async function load(quiet=false){
 if(loading||busy)return;
 loading=true;refresh.disabled=true;
 try{
  if(await recover())return;
  const response=await request('/api/ride?detail=1');
  if(!response.ok)throw Error();
  const data=await response.json();
  if(!Array.isArray(data.slots))throw Error();
  if(!busy){refresh.hidden=false;refresh.lastChild.textContent='空席を更新';render(data,quiet)}
 }catch{
  if(busy)return;
  stale=true;refresh.hidden=false;book.hidden=party.hidden=true;list.replaceChildren();
  $('#pick').textContent=valid(attempt)?'予約の確認':'受付状況';
  if(valid(attempt))refresh.lastChild.textContent='予約を再確認';
  message.textContent=valid(attempt)?'通信復旧後に予約を再確認してください。':'通信復旧後に空席を更新してください。';
  if(attempt?.confirmed&&valid(attempt)){$('#existing').href=link(attempt.token);$('#existing').hidden=false}
 }finally{loading=false;refresh.disabled=false}
}
for(const [key,n] of [['less',-1],['more',1]])$('#'+key).onclick=()=>{if(!busy){count=Math.min(8,Math.max(1,count+n));update()}};
async function confirm(){
 if(!selected||busy||stale)return;
 busy=true;refresh.disabled=true;update();
 const s=selected;
 let reload=false;
 try{
  // A retry checks the previous bearer first, even when a different tab made the reservation.
  attemptDate=s.date;
  const active=get('active');
  if(active?.date>=today()&&valid(get(active.date))){attemptDate=active.date;attempt=get(attemptDate);if(await recover())return;}
  attemptDate=s.date;attempt=get(s.date);
  if(valid(attempt)&&await recover())return;
  const token=valid(attempt)?attempt.token:newToken();
  attempt={token,confirmed:false};put(s.date,attempt);put('active',{date:s.date});
  const response=await post('/api/ride',{date:s.date,slot:s.slot,count,token});
  const data=await response.json();
  if(response.ok&&data.booked===true){
   attempt={token,confirmed:true};put(s.date,attempt);showTicket();location.assign(link(token));return;
  }
  if(response.status===409){forget();reload=true;return}
  throw Error();
 }catch{
  stale=true;book.hidden=party.hidden=true;list.replaceChildren();refresh.hidden=false;
  refresh.lastChild.textContent='予約を再確認';
  message.textContent='結果未確認。通信復旧後に再確認を。';
 }finally{
  busy=false;refresh.disabled=false;
  if(reload){selected=null;await load();if(!party.hidden)message.textContent='空席が変わりました。便を再選択。'}
  else if(!stale&&!book.hidden)update();
 }
}
submit.onclick=()=>{if(!busy&&!submit.disabled)navigator.locks?navigator.locks.request('orange-festa:booking',confirm):confirm()};
refresh.onclick=()=>load();
$('#ticketLink').onclick=e=>{if($('#existing').hidden){e.preventDefault();$('#help').showModal()}};
window.addEventListener('storage',e=>{if((e.key==='of-ride:active'||e.key==='of-ride:'+attemptDate)&&e.newValue&&!busy){const k=get('active')?.date??today();if(valid(get(k))){attemptDate=k;attempt=get(k);load()}}});
$('#back').onclick=()=>$('#help').close();
window.addEventListener('pageshow',e=>{if(e.persisted)load()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(true)});
window.addEventListener('online',()=>load(true));
setInterval(()=>{if(!document.hidden&&!stale&&!party.hidden)load(true)},20000);
await load();
