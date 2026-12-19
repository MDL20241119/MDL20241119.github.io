'use strict';
document.querySelectorAll('button[data-answer]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('button[data-answer]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelector('#answer').textContent=b.dataset.answer}));
const demo=document.querySelector('#drive-demo');
if(demo){
 const spec={
 '0':['0','city','driver','一般道','街を人が運転','警報や一時的な支援があっても、運転は人。','人','人が対応'],
 '1':['1','highway','driver','高速道路の例','操作を一つ手伝う','車間を保つなど、ハンドルか加減速の片方を支援。','人','人が対応'],
 '2':['2','highway','driver','高速道路の例','ハンドルと加減速を支援','両方を車が手伝っても、周りを見るのは人。','人','人が介入'],
 '2plus':['2+','highway','driver','対象の高速道路','高速道路が中心','手を離せる車でも、周りを見るのは人。','人','人が介入'],
 '2deep':['2++','city','driver','高速道路＋一般道','一般道まで支援','信号や交差点にも対応。周りを見るのは人。','人','人が介入'],
 '3':['3','jam','backup','対象の高速道路・渋滞','渋滞中は車が運転','条件内では車が周りを見て、合図が来たら人が交代。','車','合図で人に交代'],
 '4':['4','limited','system','決められた運行エリア','指定エリアの無人運行','限定エリアでは、乗客に運転を代わってもらわない。','車','車が安全を確保'],
 '5':['5','open','system','人が運転できる道路条件','運行エリアを限定しない考え方','定義上のイメージ。この特集では実用例なし。','車','車が安全を確保']
 };
 const choice=[...demo.querySelectorAll('[data-drive]')], pause=demo.querySelector('#drive-pause'), match=window.matchMedia('(prefers-reduced-motion: reduce)');
 function showDrive(key){const [num,scene,seat,track,title,summary,monitor,fallback]=spec[key]; demo.dataset.scene=scene;demo.dataset.seat=seat;const values={'drive-level':num,'drive-place':title,'drive-diff':summary,'drive-track':track,'drive-monitor':monitor,'drive-fallback':fallback};for(const [id,value] of Object.entries(values))document.getElementById(id).textContent=value;document.getElementById('drive-svg').setAttribute('aria-label',track+'を車が走る模式図。'+summary);choice.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.drive===key)));}
 let paused=match.matches;
 function renderPause(){demo.dataset.paused=String(paused);pause.textContent=paused?'動きを再生':'動きを止める';pause.setAttribute('aria-pressed',String(paused));}
 pause.addEventListener('click',()=>{paused=!paused;if(!paused)demo.dataset.motion='enabled';renderPause();});
 choice.forEach(b=>b.addEventListener('click',()=>showDrive(b.dataset.drive)));
 showDrive('2deep');renderPause();demo.querySelector('.demo-choices').hidden=false;pause.hidden=false;
}
const readHead=document.getElementById('reading-header');
if(readHead){
 const chapters=[...document.querySelectorAll('[data-chapter-title]')];
 const route=[...readHead.querySelectorAll('[data-chapter-link]')];
 const road=readHead.querySelector('.reading-road');
 const car=road.querySelector('.reading-car');
 const current=document.getElementById('chapter-current');
 const count=document.getElementById('chapter-count');
 let running=false,last='',lastX=null;
 function syncChapter(){
  running=false;
  const cutoff=readHead.getBoundingClientRect().bottom+38;
  let active=chapters[0];
  for(const item of chapters){
   if(item.getBoundingClientRect().top>cutoff)break;
   active=item;
  }
  const activeLink=route.find(link=>link.dataset.chapterLink===active.id);
  const lastLevel=Number(active.compareDocumentPosition(route.length?document.getElementById(route.at(-1).dataset.chapterLink):active))&Node.DOCUMENT_POSITION_PRECEDING;
  // Park at either end outside the level chapters. On a chapter, use the real
  // center of its navigation button, not the scroll percentage of the page.
  const target=activeLink??(lastLevel?route.at(-1):route[0]);
  if(target){
   const marker=target.getBoundingClientRect(),lane=road.getBoundingClientRect();
   const x=Math.round((marker.left+marker.width/2-lane.left)*100)/100;
   if(x!==lastX){lastX=x;car.style.setProperty('--car-x',x+'px');}
  }
  if(active.id!==last){
   last=active.id;
   current.textContent=active.dataset.chapterTitle;
   count.textContent=active.dataset.order?' '+active.dataset.order+'/8':'';
   route.forEach(link=>{if(link===activeLink)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
  }
 }
 function scheduleRead(){if(!running){running=true;window.requestAnimationFrame(syncChapter)}}
 window.addEventListener('scroll',scheduleRead,{passive:true});
 window.addEventListener('resize',scheduleRead,{passive:true});
 window.addEventListener('hashchange',scheduleRead);
 window.addEventListener('load',scheduleRead);
 document.addEventListener('toggle',scheduleRead,true);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(scheduleRead).observe(readHead);
 syncChapter();
}

document.querySelectorAll('[data-case-video]').forEach(link=>{
 link.addEventListener('click',event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const id=link.dataset.caseVideo,slot=link.closest('.case-media-view');
  if(!slot||!/^[a-zA-Z0-9_-]{11}$/.test(id))return;
  event.preventDefault();
  const player=document.createElement('iframe');
  player.title=link.dataset.videoTitle;
  player.referrerPolicy='strict-origin-when-cross-origin';
  player.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
  player.allowFullscreen=true;
  player.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0';
  slot.replaceChildren(player);
  player.focus({preventScroll:true});
 });
});

document.querySelectorAll('.case-media-view img').forEach(img=>{
 const markUnavailable=()=>{img.closest('.case-media-view')?.setAttribute('data-unavailable','')};
 img.addEventListener('error',markUnavailable,{once:true});
 if(img.complete&&!img.naturalWidth)markUnavailable();
});
