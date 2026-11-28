(() => {
const $ = s => document.querySelector(s);
function linkBack(){
 const q = new URLSearchParams(location.search), back = q.get('backView');
 const u = new URL('/oita-mobility/', location.origin), city = q.get('city'), date = q.get('journeyDate');
 u.searchParams.set('city',/^44\d{3}$/.test(city||'')?city:'44201');
 u.searchParams.set('view',back==='map'||back==='tour'?'map':'trip');
 if(back==='tour')u.searchParams.set('points','tourism');
 if(/^\d{4}-\d{2}-\d{2}$/.test(date||''))u.searchParams.set('journeyDate',date);
 document.querySelectorAll('[data-story-return]').forEach(link=>{link.href=u.href;});
}
addEventListener('hashchange',linkBack);
addEventListener('popstate',linkBack);
linkBack();
const q = matchMedia('(prefers-reduced-motion: reduce)');
const motion = $('#motion-toggle'), play = $('#oa-play'), range = $('#oa-hour'), chart = $('#oa-bars');
let quiet = q.matches, timer = null;
function setQuiet(v) {
  quiet = v; document.documentElement.toggleAttribute('data-story-quiet', v);
  motion.setAttribute('aria-pressed', String(v)); motion.textContent = v ? '動きを再開' : '動きを止める';
  if (v) stop();
  play.disabled = v;
}
function stop() {
  if (timer !== null) clearInterval(timer);
  timer = null; play.textContent = '▶ 時間を進める'; play.setAttribute('aria-pressed','false');
}
motion.hidden = false;
motion.addEventListener('click', () => setQuiet(!quiet));
q.addEventListener?.('change', ev => setQuiet(ev.matches));
const data = JSON.parse($('#oa-hour-data').textContent);
if (data.length === 16 && data.every(x => x.length === 2 && x.every(n => Number.isInteger(n) && n >= 0))) {
  const peak = Math.max(...data.map(x => x[0]+x[1]));
  const hh = h => String(h).padStart(2,'0')+':00';
  const buttons = data.map(([bus,rail],i) => {
    const h=i+6, b=document.createElement('button'); b.type='button';
    b.setAttribute('aria-label',h+'時台、'+(bus+rail)+'区域');
    const stack=document.createElement('span'); stack.className='oa-hour-bar'; stack.style.height=(100*(bus+rail)/peak)+'%'; stack.setAttribute('aria-hidden','true');
    for (const [name,value] of [['bus',bus],['rail',rail]]) { const seg=document.createElement('span'); seg.className='story-hour-'+name; seg.style.height=(100*value/(bus+rail||1))+'%'; stack.append(seg); }
    const label=document.createElement('span');label.textContent=h;
    b.append(stack,label); b.addEventListener('click',()=>{stop();select(h);}); chart.append(b); return b;
  });
  function select(h) {
    const [bus,rail]=data[h-6], slot=hh(h)+'–'+hh(h+1);
    range.value=h; range.setAttribute('aria-valuetext',slot);
    $('#oa-time').textContent=slot;
    $('#oa-total').textContent=(bus+rail).toLocaleString('ja-JP');
    $('#oa-modes').textContent='バス '+bus+' ／ JRのみ '+rail;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i+6===h)));
  }
  range.disabled=false; range.addEventListener('input',()=>{stop();select(Number(range.value));}); select(16);
  play.hidden=false; play.addEventListener('click',()=>{
    if(timer!==null){stop();return;} if(quiet)return;
    select(6);play.textContent='Ⅱ 停止';play.setAttribute('aria-pressed','true');
    timer=setInterval(()=>{const h=Number(range.value)+1;if(h>21)stop();else select(h);},700);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
}
setQuiet(quiet);
const nav=$('.story-nav'), links=[...nav.querySelectorAll('a')], sections=links.map(a=>document.getElementById(a.hash.slice(1)));
let running=false;
function scrolled(){
 if(running)return; running=true;
 requestAnimationFrame(()=>{
   const max=document.documentElement.scrollHeight-innerHeight;
   $('#story-progress').style.width=Math.min(100,Math.max(0,max>0?scrollY/max*100:0))+'%';
   const cutoff=nav.getBoundingClientRect().bottom+24;
   let active=-1; sections.forEach((s,i)=>{if(s&&s.getBoundingClientRect().top<=cutoff)active=i;});
   links.forEach((l,i)=>{if(i===active)l.setAttribute('aria-current','location');else l.removeAttribute('aria-current');});
   running=false;
 });
}
addEventListener('scroll',scrolled,{passive:true});addEventListener('resize',scrolled);scrolled();
if('IntersectionObserver' in window){
 const io=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('story-reveal');io.unobserve(e.target);}},{threshold:.22});
 document.querySelectorAll('.story-share,.story-rides,.oa-curve,.story-pilot').forEach(el=>io.observe(el));
}
if(location.hash==='#weekday')$('#prefecture-archive').open=true;
})();