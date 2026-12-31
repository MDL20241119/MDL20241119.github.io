/* Added pedestrian observation overlay. Original transit renderer remains authoritative. */
(() => {
  'use strict';
  const F = window.FukuokaPedestrian = {enabled:true, day:"weekday", area:"all", selected:null, points:[], records:[], ready:false};
  const fmt = n=>Number(n).toLocaleString('ja-JP');
  const key=p=>p.area+'｜'+p.id;
  let ctx, overlay, panel, legend, railButton, renderer, projectXY, ui, hitPoints=[];
  function element(tag,attrs={},text=''){
    const el=document.createElement(tag);
    Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));
    if(text)el.textContent=text;
    return el;
  }
  async function init(){
    try{
      const response=await fetch(new URL('flow-data.json',document.currentScript?.src||new URL('assets/flow-layer.js',location.href)),{credentials:'same-origin'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json(); F.records=data.records; F.points=data.points; F.ready=true; F.meta=data.meta;
    } catch(e){F.error='人流データを読み込めません';}
    refresh(); 
  }
  function button(text,fn,attrs={}){const b=element('button',{type:'button',...attrs},text);b.addEventListener('click',fn);return b}
  const refresh=()=>{
    if(!panel)return;
    ui.status.textContent=F.error||(!F.ready?'読込中…':`${F.day==='weekday'?'平日':'休日'} 7–20時｜地図掲載 ${F.points.length}/${F.records.length}地点`);
    ui.toggle.checked=F.enabled; if(legend){legend.hidden=!F.enabled;legend.textContent='○ '+(F.day==='weekday'?'平日':'休日')+' 7–20時｜人流'+(F.selected?' '+fmt(F.points.find(p=>key(p)===F.selected)?.[F.day]||0)+'人':'');legend.setAttribute('aria-label','紫リング：'+(F.day==='weekday'?'平日':'休日')+' 7〜20時の延べ通行人。人流設定を開く')}
    for(const b of ui.days)b.setAttribute('aria-pressed',String(b.dataset.day===F.day));
    if(F.ready && ui.area.options.length===1){
      for(const a of [...new Set(F.points.map(p=>p.area))])ui.area.add(new Option(a,a));
    }
    ui.area.value=F.area; ui.list.replaceChildren();
    const arr=F.points.filter(p=>F.area==='all'||p.area===F.area).sort((a,b)=>b[F.day]-a[F.day]);
    for(const p of arr){
      const b=button('',()=>{F.selected=key(p);F.enabled=true;p.xy??=projectXY(p.lon,p.lat);if(renderer){renderer.follow=null;renderer.focusOn(...p.xy,1500)}refresh();setOpen(false)},{'aria-label':p.area+' 地点'+p.id+' '+fmt(p[F.day])+'人','aria-pressed':String(F.selected===key(p))});
      b.append(element('span',{},p.area+' #'+p.id),element('strong',{},fmt(p[F.day])+' 人'));
      ui.list.append(b);
    }
    if(!arr.length)ui.list.append(element('p',{},'この条件で座標確認済み地点はありません。'));
    if(F.selected){const p=F.points.find(p=>key(p)===F.selected); if(p){
      ui.detail.replaceChildren(element('strong',{},p.area+' #'+p.id),element('span',{},'平日 '+fmt(p.weekday)+'人 ／ 休日 '+fmt(p.holiday)+'人'));
      ui.detail.append(element('a',{href:p.source+'#page='+String(F.day==='weekday'?p.weekdayPage:p.holidayPage),target:'_blank',rel:'noopener noreferrer'},'福岡市 原典PDF'));
    }} else ui.detail.replaceChildren();
  };
  function setOpen(v){if(!panel)return;panel.hidden=!v;railButton?.setAttribute('aria-expanded',String(v));if(v)ui.toggle.focus();}
  F.dispose=(r)=>{if(renderer===r){overlay?.remove();panel?.remove();legend?.remove();overlay=panel=legend=renderer=null;hitPoints=[]}};
  F.pick=(r,x,y)=>{if(!F.enabled||r!==renderer)return false;const p=hitPoints.map(o=>({...o,d:Math.hypot(o.screen.x-x,o.screen.y-y)})).filter(o=>o.d<Math.max(12,o.rad)).sort((a,b)=>a.d-b.d)[0]?.p;if(!p)return false;F.selected=key(p);refresh();railButton=document.querySelector(".fp-rail");setOpen(true);return true};
  F.toggle=(el)=>{railButton=el||railButton;if(panel)setOpen(panel.hidden)};
  function setup(r){
    renderer=r;
    overlay=element('canvas',{class:'fp-overlay','aria-hidden':'true'});
    r.canvas.after(overlay);ctx=overlay.getContext('2d');
    panel=element('section',{class:'fp-panel',id:'fp-panel','aria-label':'歩行者交通量',hidden:''});
    const top=element('div',{class:'fp-head'}); top.append(element('strong',{},'人流｜歩行者交通量'),button('閉じる',()=>{setOpen(false);railButton?.focus()}));panel.append(top);
    ui={}; ui.status=element('div',{class:'fp-status',role:'status'}); panel.append(ui.status);
    const checkbox=element('label',{class:'fp-toggle'});ui.toggle=element('input',{type:'checkbox',checked:''});ui.toggle.addEventListener('change',()=>{F.enabled=ui.toggle.checked;refresh()});checkbox.append(ui.toggle,document.createTextNode('地図に重ねる'));panel.append(checkbox);
    const days=element('div',{class:'fp-days','aria-label':'調査曜日'});ui.days=['weekday','holiday'].map((day,i)=>button(i?'休日':'平日',()=>{F.day=day;refresh()},{'data-day':day,'aria-pressed':String(F.day===day)}));days.append(...ui.days);panel.append(days);
    ui.area=element('select',{'aria-label':'地区・階層選択'});ui.area.add(new Option('全地区・階層','all'));ui.area.addEventListener('change',()=>{F.area=ui.area.value;F.selected=null;refresh()});panel.append(ui.area);
    panel.append(element('p',{class:'fp-legend'},'紫リング：日中の延べ通行人数（面積比例・最小径あり）｜各地点の観測値。位置は市の調査図からの概算。地下とデッキは非表示。'));
    ui.detail=element('div',{class:'fp-detail'});panel.append(ui.detail);
    ui.list=element('div',{class:'fp-list','aria-label':'座標確認済み地点一覧'});panel.append(ui.list);
    panel.append(element('p',{class:'fp-note'},'福岡市 令和6年度歩行者交通量等調査。7–20時の合計で、時刻別・現在地・個人数ではありません。交通車両は別の時刻表による推定表示。座標は調査図から特定できた地点のみ（概略）。'));
    legend=button("",()=>{railButton=document.querySelector(".fp-rail");setOpen(panel.hidden)},{class:"fp-map-legend","aria-controls":"fp-panel"});r.canvas.parentElement.append(panel,legend); refresh();
  }
  F.render=(r,toXY)=>{
    projectXY=toXY;
    if(!overlay||renderer!==r||!overlay.isConnected)setup(r);
    let rect=r.canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.round(rect.width*d),h=Math.round(rect.height*d);
    if(!w||!h||!ctx)return;
    if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,rect.width,rect.height);
    hitPoints=[];if(!F.ready||!F.enabled)return;
    const visible=F.points.filter(p=>F.area==='all'||p.area===F.area)
      .map(p=>{if(!p.xy)p.xy=toXY(p.lon,p.lat);return {p,screen:r.screenPos(...p.xy)}})
      .filter(o=>o.screen&&o.screen.x>=-40&&o.screen.y>=-40&&o.screen.x<=rect.width+40&&o.screen.y<=rect.height+40)
      .sort((a,b)=>b.p[F.day]-a.p[F.day]);
    const max=Math.max(1,...F.points.flatMap(p=>[p.weekday,p.holiday]));
    for(const {p,screen:s} of visible){
      const rad=p[F.day]===0?2:Math.max(3,Math.sqrt(p[F.day]/max)*25); hitPoints.push({p,screen:s,rad});
      ctx.beginPath();ctx.arc(s.x,s.y,rad,0,Math.PI*2);ctx.fillStyle='rgba(109,40,217,.12)';ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle='rgba(109,40,217,.85)';ctx.stroke();
      if(key(p)===F.selected){ctx.beginPath();ctx.arc(s.x,s.y,rad+4,0,Math.PI*2);ctx.strokeStyle='#172554';ctx.lineWidth=2.5;ctx.stroke();}
    }
    const occupied=[];
    for(const {p,screen:s} of visible){
      if(key(p)!==F.selected&&(r.dist>7000||rect.width<600)||occupied.some(a=>Math.hypot(a.x-s.x,a.y-s.y)<42))continue;
      const txt=fmt(p[F.day]);ctx.font='600 11px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const y=s.y-7-Math.max(3,Math.sqrt(p[F.day]/max)*25);
      ctx.strokeStyle='white';ctx.lineWidth=3.5;ctx.strokeText(txt,s.x,y);ctx.fillStyle='#4c1d95';ctx.fillText(txt,s.x,y);occupied.push(s);
    }
  };
  init();
})();
