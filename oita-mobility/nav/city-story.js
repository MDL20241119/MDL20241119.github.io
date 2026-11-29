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
 document.querySelectorAll('.story-share,.story-rides,.story-pilot').forEach(el=>io.observe(el));
}
if(location.hash==='#weekday')$('#prefecture-archive').open=true;
})();