const $=s=>document.querySelector(s),list=$('#slots'),status=$('#state'),box=$('#book'),count=$('#count'),submit=$('#submit'),refresh=$('#refresh');
const endpoint=document.querySelector('meta[name="booking-origin"]')?.content??'';
const request=(path,options={})=>fetch(endpoint+path,{credentials:'omit',...options});
let selected=null,busy=false,inFlight=false;
const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const get=key=>{try{return JSON.parse(localStorage.getItem('of-ride:'+key));}catch{return null}};
const put=(key,value)=>{try{localStorage.setItem('of-ride:'+key,JSON.stringify(value));}catch{}};
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
let attempt=get(today()),volatileToken=null;
function link(s){return endpoint+'/ticket#'+s;}
function existing(){
 const a=$('#existing'); if(!attempt?.confirmed||!/^[0-9a-f]{64}$/.test(attempt.token))return;
 a.href=link(attempt.token);a.hidden=false;$('#ticket-help').hidden=true;
}
function choose(s,b){
 selected=s;Array.from(list.children).forEach(node=>node.setAttribute('aria-pressed',String(node===b)));
 count.replaceChildren(...Array.from({length:s.available},(_,i)=>new Option((i+1)+'名',String(i+1))));
 const [h,m]=s.time.split(':').map(Number),time=h*60+m-5,meet=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
 $('#detail').textContent='集合 '+meet+' ／ '+s.boarding;box.hidden=false;status.textContent='';
}
async function load(){
 if(inFlight||busy)return;inFlight=true;
 try{
  if(attempt?.token&&/^[0-9a-f]{64}$/.test(attempt.token)){
   const prev=await request('/api/ticket',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'read',token:attempt.token})});
   if(prev.ok){const v=await prev.json();if(v.ticket?.status!=='canceled'&&v.ticket?.status!=='absent'){attempt={token:attempt.token,confirmed:true};put(today(),attempt);existing();status.textContent='予約済みです。下の乗車券を開いてください。';return;}attempt=null;volatileToken=null;put(today(),null);$('#existing').hidden=true;$('#ticket-help').hidden=false;}
   else if(attempt.confirmed&&prev.status!==404)throw Error();
   else if(attempt.confirmed&&prev.status===404){attempt=null;volatileToken=null;put(today(),null);$('#existing').hidden=true;$('#ticket-help').hidden=false;}
  }
  const r=await request('/api/ride',{cache:'no-store'});if(!r.ok)throw Error();
  const {slots}=await r.json();if(!Array.isArray(slots))throw Error();
  selected=null;box.hidden=true;list.replaceChildren();refresh.hidden=false;
  if(!slots.length){status.textContent='現在、Webで予約できる便はありません。';return;}
  $('#day').textContent=slots[0].date.slice(5).replace('-','月').replace(/^0/,'').replace('月0','月')+'日';
  status.textContent='';
  for(const s of slots){
   const b=document.createElement('button'),t=document.createElement('strong'),a=document.createElement('small');
   b.type='button';b.setAttribute('aria-pressed','false');t.textContent=s.time;a.textContent='残り'+s.available+'席';b.append(t,a);b.onclick=()=>{if(!busy)choose(s,b)};list.append(b);
  }
 }catch{status.textContent='予約状況を読み込めません。';refresh.hidden=false;}
 finally{inFlight=false;}
}
submit.onclick=async()=>{
 if(!selected||busy)return;busy=true;submit.disabled=true;submit.textContent='確定しています…';
 const s=selected,token=attempt?.token&&/^[0-9a-f]{64}$/.test(attempt.token)?attempt.token:(volatileToken??=key());
 attempt={token,confirmed:false};put(s.date,attempt);
 try{
  const r=await request('/api/ride',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:s.date,slot:s.slot,count:Number(count.value),token})});
  const result=await r.json();
  if(r.ok&&result.booked){attempt={token,confirmed:true};put(s.date,attempt);location.assign(link(token));return;}
  status.textContent=result.error||'予約を確認できません。同じ操作をもう一度お試しください。';
  if(r.status===409){const msg=status.textContent;busy=false;await load();if(list.childElementCount)status.textContent=msg;}
 }catch{status.textContent='通信を確認し、同じ便でもう一度「予約を確定」を押してください。';}
 finally{busy=false;submit.disabled=false;submit.textContent='予約を確定';}
};
refresh.onclick=load;existing();await load();
