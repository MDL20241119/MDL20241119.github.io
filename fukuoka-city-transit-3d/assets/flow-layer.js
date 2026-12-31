/* Added pedestrian observation overlay. Original transit renderer remains authoritative. */
(() => {
  'use strict';
  const F = window.FukuokaPedestrian = {enabled:true, day:"weekday", area:"all", selected:null, points:[], records:[], ready:false};
  const fmt = n=>Number(n).toLocaleString('ja-JP');
  const key=p=>p.area+'｜'+p.id;
  let ctx, overlay, panel, legend, shortcuts, railButton, renderer, projectXY, ui, hitPoints=[], animation=0, projectedCache=null, cacheStamp="";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  function element(tag,attrs={},text=''){
    const el=document.createElement(tag);
    Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));
    if(text)el.textContent=text;
    return el;
  }
  async function init(){
    try{
      const response=await fetch(new URL('flow-data.json?v=flow2',document.currentScript?.src||new URL('assets/flow-layer.js?v=flow2',location.href)),{credentials:'same-origin'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json(); F.records=data.records; F.points=data.points; F.ready=true; F.meta=data.meta;
    } catch(e){F.error='人流データを読み込めません';}
    refresh(); 
  }
  function button(text,fn,attrs={}){const b=element('button',{type:'button',...attrs},text);b.addEventListener('click',fn);return b}
  const refresh=()=>{
    if(!panel)return;
    ui.status.textContent=F.error||(!F.ready?'読込中…':`${F.day==='weekday'?'平日':'休日'} 7–20時｜地図掲載 ${F.points.length}/${F.records.length}地点（線 ${F.points.filter(p=>Array.isArray(p.path)&&p.path.length>1).length}）`);
    ui.toggle.checked=F.enabled; if(legend){legend.hidden=!F.enabled;if(shortcuts)shortcuts.hidden=!F.enabled;legend.replaceChildren(element('span',{class:'fp-legend-title'},(F.day==='weekday'?'平日':'休日')+' 7–20時｜人流'),element('span',{class:'fp-gradient'},'少　　多'),element('span',{class:'fp-legend-unit'},F.selected?fmt(F.points.find(p=>key(p)===F.selected)?.[F.day]||0)+' 人':'延べ人・動き演出'));legend.setAttribute('aria-label','人流：'+(F.day==='weekday'?'平日':'休日')+' 7〜20時の延べ通行人。少から多の線の明るさと太さ。人流設定を開く')}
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
  F.dispose=(r)=>{if(renderer===r){overlay?.remove();panel?.remove();legend?.remove();shortcuts?.remove();overlay=panel=legend=shortcuts=renderer=null;hitPoints=[];if(animation)cancelAnimationFrame(animation);animation=0}};
  F.pick=(r,x,y)=>{if(!F.enabled||r!==renderer)return false;const p=hitPoints.map(o=>({...o,d:hitDistance(o,x,y)})).filter(o=>o.d<Math.max(12,o.rad)).sort((a,b)=>a.d-b.d)[0]?.p;if(!p)return false;F.selected=key(p);refresh();railButton=document.querySelector(".fp-rail");setOpen(true);return true};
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
    panel.append(element('p',{class:'fp-legend'},'光の線：太く明るいほど延べ通行人数が多い。観測位置・断面の向きは概略。断面が未確認の地点は点のみ。地下とデッキは非表示。'));
    ui.detail=element('div',{class:'fp-detail'});panel.append(ui.detail);
    ui.list=element('div',{class:'fp-list','aria-label':'座標確認済み地点一覧'});panel.append(ui.list);
    panel.append(element('p',{class:'fp-note'},'福岡市 令和6年度歩行者交通量等調査。7–20時の合計を光の動きで表現。方向・速度・時刻別移動・現在地の実測ではありません。交通車両は別の時刻表による推定位置。道路形状：国土地理院 道路中心線ベクトルタイル（加工）および福岡市調査原図。通行量は観測地点付近の表現で、光の動きは演出。'));
    legend=button("",()=>{railButton=document.querySelector(".fp-rail");setOpen(panel.hidden)},{class:"fp-map-legend","aria-controls":"fp-panel"});
    shortcuts=element('nav',{class:'fp-shortcuts','aria-label':'人流エリアを拡大'});
    for(const [label,prefix] of [['全体',''],['天神','天神'],['博多','博多駅周辺']]){
      shortcuts.append(button(label,()=>{
        if(!renderer)return;renderer.follow=null;
        if(!prefix){F.area='all';F.selected=null;renderer.home?.();}
        else{
          const pts=F.points.filter(p=>p.area.startsWith(prefix));
          if(!pts.length)return;
          const lon=pts.reduce((n,p)=>n+p.lon,0)/pts.length,lat=pts.reduce((n,p)=>n+p.lat,0)/pts.length;
          F.area='all';F.selected=null;renderer.focusOn(...projectXY(lon,lat),900);
        }
        F.enabled=true;refresh();setOpen(false);
      },{'aria-label':label+'の人流を表示'}));
    }
    r.canvas.parentElement.append(panel,legend,shortcuts); refresh();
  }
  function hitDistance(o,x,y){
    let best=Math.hypot(o.screen.x-x,o.screen.y-y);
    for(let i=1;i<(o.path?.length||0);i++){
      const a=o.path[i-1],b=o.path[i],dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
      best=Math.min(best,Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy)));
    }
    return best;
  }
  function polyline(path){ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);for(let i=1;i<path.length;i++)ctx.lineTo(path[i].x,path[i].y)}
  function metrics(path){const d=[0];for(let i=1;i<path.length;i++)d.push(d[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y));return {d,length:d.at(-1)}}
  function position(path,m,t){const v=Math.max(0,Math.min(1,t))*m.length;let i=1;while(i<m.d.length-1&&v>m.d[i])i++;const u=(v-m.d[i-1])/(m.d[i]-m.d[i-1]||1),a=path[i-1],b=path[i];return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}}
  function trail(path,m,phase,reverse,width){
    const head=reverse?1-phase:phase,len=Math.min(.75,Math.max(.22,13/Math.max(8,m.length))),end=reverse?Math.min(1,head+len):Math.max(0,head-len);
    const p=position(path,m,head),q=position(path,m,end);
    if(Math.hypot(p.x-q.x,p.y-q.y)<.1)return;
    const gr=ctx.createLinearGradient(q.x,q.y,p.x,p.y);
    gr.addColorStop(0,'rgba(255,120,25,0)');gr.addColorStop(.55,'rgba(255,198,71,.72)');gr.addColorStop(1,'rgba(255,246,195,.98)');
    ctx.strokeStyle=gr;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(q.x,q.y);
    const direction=head>=end?1:-1;
    for(let a=end+direction*.08;direction>0?a<head:a>head;a+=direction*.08){const n=position(path,m,a);ctx.lineTo(n.x,n.y)}
    ctx.lineTo(p.x,p.y);ctx.stroke();
    ctx.fillStyle='#fff4bd';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.85,width*.27),0,Math.PI*2);ctx.fill();
  }
  let lastFrame=0;
  function frame(now){
    if(!renderer||!overlay?.isConnected){animation=0;return}
    animation=requestAnimationFrame(frame); if(reduced.matches&&now-lastFrame<100)return;lastFrame=now;
    const r=renderer,toXY=projectXY;
    const rect=r.canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.round(rect.width*d),h=Math.round(rect.height*d);
    if(!w||!h||!ctx)return;
    if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,rect.width,rect.height);
    hitPoints=[];if(!F.ready||!F.enabled)return;
    ctx.lineCap='round';ctx.lineJoin='round';
    const anchor=r.screenPos(...toXY(130.411,33.592));const stamp=JSON.stringify([rect.width,rect.height,r.dist,r.cam?.target,r.cam?.bearing,r.cam?.pitch,anchor?.x,anchor?.y,F.day,F.area,F.points.length]);
    if(!projectedCache||stamp!==cacheStamp){cacheStamp=stamp;projectedCache=F.points.filter(p=>F.area==='all'||p.area===F.area).map(p=>{
      p.xy??=toXY(p.lon,p.lat);
      const screen=r.screenPos(...p.xy);
      let path=null;
      if(Array.isArray(p.path)&&p.path.length>1){
        p.projectedPath??=p.path.map(a=>toXY(a[0],a[1]));
        const projected=p.projectedPath.map(a=>r.screenPos(...a));
        if(projected.every(a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.y)))path=projected;
      }
      return {p,screen,path};
    }).filter(o=>o.screen&&(o.screen.x>=-100&&o.screen.y>=-100&&o.screen.x<=rect.width+100&&o.screen.y<=rect.height+100||o.path?.some(a=>a.x>=0&&a.y>=0&&a.x<=rect.width&&a.y<=rect.height))).sort((a,b)=>a.p[F.day]-b.p[F.day]);}
    const visible=projectedCache;
    const max=F.max??=Math.max(1,...F.points.flatMap(p=>[p.weekday,p.holiday]));
    for(const {p,screen:s,path} of visible){
      const n=p[F.day],ratio=Math.sqrt(n/max),strong=key(p)===F.selected,width=1.1+ratio*(rect.width<600?5.0:7.0);
      hitPoints.push({p,screen:s,path,rad:width+5});
      if(!path||n<=0){
        ctx.fillStyle=n>0?'rgba(242,174,94,.72)':'rgba(157,168,180,.6)';ctx.beginPath();ctx.arc(s.x,s.y,strong?3:1.5,0,Math.PI*2);ctx.fill();continue;
      }
      const m=metrics(path);if(m.length<.45)continue;
      // Two-layer glow and central line, actual projected geometry only.
      ctx.strokeStyle='rgba(238,101,24,'+(0.14+ratio*.15)+')';ctx.lineWidth=width*2.5;polyline(path);ctx.stroke();
      ctx.strokeStyle='rgba(255,'+Math.round(135+110*ratio)+','+Math.round(52+95*ratio)+','+(0.42+ratio*.49)+')';ctx.lineWidth=width;polyline(path);ctx.stroke();
      if(strong){ctx.strokeStyle='rgba(255,245,206,.85)';ctx.lineWidth=width*.48;polyline(path);ctx.stroke()}
      if(!reduced.matches){
        // Constant visual cadence; phase is an animation only, not an observed direction or speed.
        const cycle=1700+((Number(p.id)*137)%800),phase=(now/cycle+((Number(p.id)*.173)%1))%1;
        trail(path,m,phase,false,Math.max(1.3,width*.72));trail(path,m,(phase+.48)%1,true,Math.max(1.3,width*.72));
      }
    }
    const occupied=[];for(const {p,screen:s} of visible.slice().reverse()){
      if(key(p)!==F.selected&&(r.dist>7000||rect.width<600)||occupied.some(a=>Math.hypot(a.x-s.x,a.y-s.y)<45))continue;
      const txt=fmt(p[F.day]);ctx.font='600 11px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeStyle='#17212c';ctx.lineWidth=4;ctx.strokeText(txt,s.x,s.y-14);ctx.fillStyle='#fff3c0';ctx.fillText(txt,s.x,s.y-14);occupied.push(s);
    }
  }
  F.render=(r,toXY)=>{
    projectXY=toXY;
    if(!overlay||renderer!==r||!overlay.isConnected){if(renderer)F.dispose(renderer);setup(r)}
    if(!animation)animation=requestAnimationFrame(frame);
  };
  init();
})();
