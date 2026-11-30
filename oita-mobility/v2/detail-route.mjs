export const DETAIL_HASHES=new Set(['city-form','demand','resource-list','resources','city-map','city-result']);
export function detailAnchor(hash){
 const name=(hash||'').replace(/^#/,'');
 return name==='resources'?'resource-list':DETAIL_HASHES.has(name)?name:'city-form';
}
export function isDetail(url){return url.searchParams.get('view')==='detail'||DETAIL_HASHES.has(url.hash.slice(1));}
export const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'');
export function embedURL(parent){
 const url=new URL('atlas.html',parent);url.search=parent.search;
 url.searchParams.set('embed','atlas');url.searchParams.set('view','detail');url.searchParams.delete('standalone');
 url.hash='';return url;
}
export function mountDetail({frame,status,heading,go,onContext}){
 let observer, loadedKey='', currentURL, active=false, loadingTimer, errorHandler;
 function align(){
  if(!active||!currentURL)return;
  const name=detailAnchor(currentURL.hash);
  if(name==='city-form'){heading.parentElement.scrollIntoView({block:'start'});return;}
  const target=frame.contentDocument?.getElementById(name);
  if(target){
   const top=frame.getBoundingClientRect().top+window.scrollY+target.getBoundingClientRect().top;
   window.scrollTo(0,Math.max(0,top-(document.querySelector('.atlas-shell')?.getBoundingClientRect().height||0)-12));
  }
 }
 function fallback(message){
  if(!active)return;
  status.hidden=false;status.querySelector('span').textContent=message;
 }
 function getFallback(url){
  const u=embedURL(url);u.searchParams.delete('embed');u.searchParams.set('standalone','1');u.hash=url.hash;
  status.querySelector('a').href=u.href;
 }
 function setURL(url,move=true){
  const previousAnchor=currentURL?.hash;
  currentURL=url;active=true;getFallback(url);
  const u=embedURL(url),key=u.href;
  status.hidden=false;
  if(loadedKey!==key){
   observer?.disconnect();errorHandler?.disconnect();clearTimeout(loadingTimer);
   status.querySelector('span').textContent='地域の分析を読み込んでいます…';
   loadedKey=key;frame.height='360';frame.hidden=false;frame.src=u.href;
   loadingTimer=setTimeout(()=>fallback('読み込みに時間がかかっています。'),10000);
  }else{
   frame.hidden=false;
   status.hidden=!!frame.contentDocument?.querySelector('.atlas-detail-content');
   frame.contentWindow?.dispatchEvent(new Event('resize'));
  }
  if(move&&(previousAnchor!==url.hash||detailAnchor(url.hash)==='city-form'))requestAnimationFrame(align);
 }
 frame.addEventListener('load',()=>{
  if(!active)return;
  const doc=frame.contentDocument,main=doc?.querySelector('main#main');
  if(!main||!doc.querySelector('#city-form')){
   fallback('地域の分析を読み込めませんでした。');return;
  }
  clearTimeout(loadingTimer);status.hidden=true;
  const resize=()=>{
   if(!active)return;
   const h=Math.ceil(main.getBoundingClientRect().bottom+(doc.defaultView.scrollY||0)+8);
   if(h>30&&frame.height!==String(h))frame.height=String(h);
  };
  observer?.disconnect();observer=new ResizeObserver(resize);observer.observe(main);resize();
  const error=doc.querySelector('#error');
  if(error){errorHandler=new MutationObserver(()=>{resize();if(!error.hidden&&!doc.documentElement.dataset.atlasReady)fallback('分析データを読み込めませんでした。');});errorHandler.observe(error,{attributes:true,attributeFilter:['hidden']});}
  const updated=e=>{
   if(!active||!['city','date'].includes(e.target.id))return;
   const next=onContext({city:doc.getElementById('city')?.value,date:doc.getElementById('date')?.value});
   if(next){loadedKey=embedURL(next).href;currentURL=next;getFallback(next);}
  };
  doc.addEventListener('change',updated);
  if(detailAnchor(currentURL?.hash)!=='city-form'){
   const ready=new MutationObserver(()=>{if(doc.documentElement.dataset.atlasReady){ready.disconnect();resize();requestAnimationFrame(align);}});
   ready.observe(doc.documentElement,{attributes:true,attributeFilter:['data-atlas-ready']});
   if(doc.documentElement.dataset.atlasReady)ready.disconnect();
  }
  requestAnimationFrame(align);
 });
 heading.parentElement.querySelector('[data-detail-back]').addEventListener('click',e=>{
  if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();go(e.currentTarget.href);
 });
 return {setURL,hide(){active=false;frame.hidden=true;},get document(){return frame.contentDocument;}};
}
