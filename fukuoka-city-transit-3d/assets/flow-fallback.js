// Read-only planar fallback; actual existing map/route geometries; no simulated vehicles.
(async()=>{
 'use strict';
 const host=document.querySelector('[data-generated-space-root]');
 host.className='fp-fallback';host.innerHTML='<canvas aria-label="福岡市の2D地図"></canvas><header><strong>福岡 公共交通｜2D</strong><span>WebGL2非対応：3D車両再生なし・実路線・人流の観測断面</span><div class="fp-route-legend"><i style="--c:#ffab44">地下鉄</i><i style="--c:#fa6472">JR</i><i style="--c:#63a9ee">西鉄電車</i><i style="--c:#4aa77c">西鉄バス</i></div></header><nav aria-label="地図操作"><button type="button" class="fp-rail" aria-label="人流観測地点・曜日切替">人流</button><button type="button" aria-label="拡大">＋</button><button type="button" aria-label="縮小">−</button><button type="button" aria-label="天神・博多に戻る">中心</button></nav><aside class="fp-fallback-source">地図・路線：既存福岡公共交通3Dデータ（OSM contributors ODbL・国土数値情報 CC BY 4.0・各交通事業者原資料）</aside>';
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d');
 const home=[130.411,33.592];let cx=home[0],cy=home[1],scale=Math.min(20500,canvas.clientWidth/0.038),dirty=true,loaded=false,geo,routes=[],paths=[];
 const dx=92000,dy=110540;
 const xy=(lon,lat)=>[lon,lat];
 const rect=()=>canvas.getBoundingClientRect();
 const screen=(lon,lat)=>{const r=rect();return {x:r.width/2+(lon-cx)*scale,y:r.height/2-(lat-cy)*scale*dy/dx}};
 const R={canvas,get dist(){return 2.0e8/scale},screenPos:screen,focusOn(lon,lat,d){cx=lon;cy=lat;scale=Math.max(scale,d<=900?57000:35000);dirty=true},home(){[cx,cy]=home;scale=Math.min(20500,canvas.clientWidth/0.038);dirty=true}};
 async function get(n){const t=await fetch('./data/'+n+'.json.gz.b64',{credentials:'same-origin'});if(!t.ok)throw Error(n);const b=Uint8Array.from(atob(await t.text()),c=>c.charCodeAt(0));return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
 const bounds=p=>{let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,y]of p){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return [a,b,c,d]};
 const add=(p,color,width,fill=false)=>{if(p?.length>1)paths.push({p,color,width,fill,b:bounds(p)})};
 try{
  const [g,r,s]=await Promise.all(['geo-base','routes','shapes'].map(get));geo=g.geo;routes=r.routes;
  for(const x of geo.water)add(x.p,'#203544',0,true);
  for(const x of geo.parks)add(x.p,'#27372f',0,true);
  for(const x of geo.coast??[])add(x,'#365567',1);
  for(const x of geo.rail)add(x.p,'#4c5865',1);
  const unique=new Set();
  for(const route of [...routes].sort((a,b)=>(a.kind==='train')-(b.kind==='train'))){
   if(route.shape<0||unique.has(route.shape)||!s.shapes[route.shape])continue;unique.add(route.shape);
   add(s.shapes[route.shape],['#ffab44','#fa6472','#63a9ee','#4aa77c'][route.op]||'#697586',route.kind==='train'?2.6:0.7);
  }
  loaded=true;dirty=true;
 }catch(e){host.querySelector('header span').textContent='2D地図データ読込エラー：人流地点のみ表示';}
 function paint(){
  const r=rect(),d=Math.min(devicePixelRatio||1,2),w=Math.round(r.width*d),h=Math.round(r.height*d);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;dirty=true}
  if(!dirty)return;dirty=false;ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#161e28';ctx.fillRect(0,0,r.width,r.height);
  const west=cx-r.width/(2*scale),east=cx+r.width/(2*scale),south=cy-r.height/(2*scale*dy/dx),north=cy+r.height/(2*scale*dy/dx);
  if(loaded){
   for(const item of paths){
    const [a,b,c,d]=item.b;if(a>east||c<west||b>north||d<south)continue;
    ctx.beginPath();let first=true;for(const [lon,lat]of item.p){const p=screen(lon,lat);if(first){ctx.moveTo(p.x,p.y);first=false}else ctx.lineTo(p.x,p.y)}
    if(item.fill){ctx.closePath();ctx.fillStyle=item.color;ctx.fill()}else{ctx.globalAlpha=item.width>=2?0.72:0.20;ctx.strokeStyle=item.color;ctx.lineWidth=item.width;ctx.stroke();ctx.globalAlpha=1}
   }
   ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';
   const occupied=[];
   for(const p of geo.stations){const pos=screen(p.lon,p.lat);if(pos.x<0||pos.y<0||pos.x>r.width||pos.y>r.height)continue;ctx.fillStyle='#d2dbe5';ctx.strokeStyle='#d2dbe5';ctx.lineWidth=1;ctx.beginPath();ctx.arc(pos.x,pos.y,2.8,0,Math.PI*2);ctx.fill();ctx.stroke();if(occupied.some(q=>Math.hypot(q.x-pos.x,q.y-pos.y)<42))continue;ctx.lineWidth=3;ctx.strokeStyle='#18202b';ctx.strokeText(p.name,pos.x,pos.y-5);ctx.fillStyle='#d2dbe5';ctx.fillText(p.name,pos.x,pos.y-5);occupied.push(pos)}
  }
 }
 function redraw(){paint();window.FukuokaPedestrian?.render(R,xy);requestAnimationFrame(redraw)};requestAnimationFrame(redraw);
 function zoom(f,px,py){const r=rect();px=px??r.width/2;py=py??r.height/2;const lon=cx+(px-r.width/2)/scale,lat=cy-(py-r.height/2)/(scale*dy/dx);scale=Math.max(2000,Math.min(150000,scale*f));cx=lon-(px-r.width/2)/scale;cy=lat+(py-r.height/2)/(scale*dy/dx);dirty=true}
 const ptr=new Map();let moved=0;
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);if(!ptr.size)moved=0;ptr.set(e.pointerId,[e.clientX,e.clientY])});
 canvas.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;let x=e.clientX,y=e.clientY;let other=[...ptr].find(([id])=>id!==e.pointerId)?.[1];let ddx=x-p[0],ddy=y-p[1];moved+=Math.hypot(ddx,ddy);if(other){const a=Math.hypot(p[0]-other[0],p[1]-other[1]),b=Math.hypot(x-other[0],y-other[1]);if(a>0)zoom(b/a,(x+other[0])/2,(y+other[1])/2)}else{cx-=ddx/scale;cy+=ddy/(scale*dy/dx);dirty=true}ptr.set(e.pointerId,[x,y])});
 const up=e=>{ptr.delete(e.pointerId);if(moved<5&&e.type==='pointerup'&&!ptr.size)window.FukuokaPedestrian?.pick(R,e.offsetX,e.offsetY)};
 canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0013),e.offsetX,e.offsetY)},{passive:false});
 host.querySelector('.fp-rail').onclick=e=>window.FukuokaPedestrian?.toggle(e.currentTarget);
 host.querySelector('[aria-label="拡大"]').onclick=()=>zoom(1.35);
 host.querySelector('[aria-label="縮小"]').onclick=()=>zoom(1/1.35);
 host.querySelector('[aria-label="天神・博多に戻る"]').onclick=()=>{[cx,cy]=home;scale=Math.min(20500,canvas.clientWidth/0.038);dirty=true};
})();
