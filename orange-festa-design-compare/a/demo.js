(() => {
 const slots=['10:30','10:50','11:10','11:30','14:00','14:20','14:40','15:00','15:20','15:40'];
 const date=new Date(Date.now()+32400000).toISOString().slice(0,10);
 const route={title:'本店周辺（見本）',boarding:'本店受付（見本）',outline:''};
 const key='orange-compare/a-20261213';
 let memory;
 const initial=()=>({guests:{},trips:[],capacity:8,accepting:true,web:true,service:'planned',afternoon:'go'});
 const read=()=>{try{return JSON.parse(sessionStorage.getItem(key))??memory??initial()}catch{return memory??initial()}};
 const write=x=>{memory=x;try{sessionStorage.setItem(key,JSON.stringify(x))}catch{}};
 const out=(x,s=200)=>Response.json(x,{status:s});
 window.fetch=async (url,opts={})=>{
  const p=new URL(typeof url==='string'?url:url.url,location.href);
  const x=read(), rows=Object.values(x.guests);
  let b={};try{b=JSON.parse(opts.body??'{}')}catch{return out({error:'入力を確認してください。'},400)}
  const status=n=>x.trips.find(t=>Number(t.slot)===Number(n))?.status??'open';
  const free=(n,ignore)=>Math.max(0,x.capacity-rows.filter(q=>q.id!==ignore&&q.slot===n&&!['absent','canceled'].includes(q.status)).reduce((sum,q)=>sum+q.count,0));
  const usable=n=>Number.isInteger(n)&&n>0&&n<=slots.length&&!['done','hold','running'].includes(status(n));
  if(p.origin!==location.origin)return out({error:'サンプルはネットワークに接続しません。'},403);
  if(p.pathname==='/api/ride'){
   if(opts.method==='POST'){
    if(!x.web||!x.accepting||!usable(b.slot)||b.date!==date||!Number.isInteger(b.count)||b.count<1||b.count>free(b.slot)||!/^([a-f0-9]{64})$/.test(b.token))return out({error:'便を選び直してください。'},409);
    x.guests[b.token]={id:b.token,slot:b.slot,count:b.count,boarded:0,receipt_no:rows.length+1,name:'サンプル',status:'booked'};
    write(x);return out({booked:true});
   }
   const all=x.web&&x.accepting&&x.service!=='canceled'?slots.map((time,i)=>({slot:i+1,date,time,available:usable(i+1)?free(i+1):0,boarding:route.boarding,status:status(i+1)})):[];
   return out({slots:all.filter(s=>s.available),fullSlots:all.filter(s=>!s.available),reason:'closed'});
  }
  if(p.pathname==='/api/ticket'){
   const row=Object.hasOwn(x.guests,b.token)?x.guests[b.token]:null;
   if(!row)return out({error:'サンプル乗車券がありません。'},404);
   if(b.action==='cancel'&&row.status==='booked'){row.status='canceled';write(x)}
   if(b.action==='move'&&row.status==='booked'&&usable(b.slot)&&free(b.slot,row.id)>=row.count){row.slot=b.slot;write(x)}
   return out({ticket:{day:1,eventDate:date,slot:row.slot,count:row.count,code:String(row.receipt_no).padStart(3,'0'),status:row.status,trip:status(row.slot),route,afternoon:x.afternoon,canChange:row.status==='booked'},options:slots.map((_,i)=>i+1).filter(n=>n!==row.slot&&usable(n)&&free(n)>=row.count)});
  }
  if(p.pathname==='/api/state')return out({today:date,reservations:rows,trips:x.trips,accepting:x.accepting,afternoon:x.afternoon,settings:{event_date:date,capacity:x.capacity,enabled:1,service_status:x.service,web_accepting:x.web?1:0,route_required:0},operatingDays:[{day:1,event_date:date,reserved_people:rows.filter(q=>q.status==='booked').reduce((s,q)=>s+q.count,0),service_status:x.service}]});
  if(p.pathname==='/api/action'){
   const row=Object.hasOwn(x.guests,b.id)?x.guests[b.id]:null;
   if(b.action==='web_intake')x.web=Boolean(b.open);
   else if(b.action==='intake')x.accepting=Boolean(b.open);
   else if(b.action==='afternoon')x.afternoon=b.value;
   else if(b.action==='service')x.service=b.value;
   else if(b.action==='status'&&row){row.status=b.status;row.boarded=b.boarded??0}
   else if(b.action==='move'&&row&&usable(b.slot)&&free(b.slot,row.id)>=row.count)row.slot=b.slot;
   else if(b.action==='trip'&&usable(b.slot)){x.trips=x.trips.filter(t=>t.slot!==b.slot);x.trips.push({slot:b.slot,status:b.status})}
   else return out({ok:false,error:'この設定は比較用サンプルでは変更できません。'},400);
   write(x);return out({ok:true});
  }
  return out({error:'比較用サンプルでは使用できない操作です。'},404);
 };
})();
