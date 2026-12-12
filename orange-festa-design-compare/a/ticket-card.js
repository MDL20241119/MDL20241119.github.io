const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function bookingReference({eventDate,day,depart,code}){
 const found=typeof eventDate==='string'&&eventDate.match(/^20\d{2}-(\d{2})-(\d{2})$/);
 const date=found?Number(found[1])+'/'+Number(found[2]):day?day+'日目':'';
 const prefix=[date,depart].filter(Boolean).join(' ');
 return {prefix,text:prefix+'・'+String(code??'')};
}
export function boardingCard({day,eventDate,slot,routeName='',boarding='',routeOutline='',depart,meet,ret,code,count,state,notice='',warning=false,message='',preview=false,level=1}){
 const head=level===2?'h2':'h1';
 const ref=bookingReference({eventDate,day,depart,code});
 return `<article class="boarding-card" aria-label="e-Palette 乗車券">
   <header class="bc-brand">
    <div><p class="bc-overline">ORANGE FESTA</p><${head} class="bc-title">e-Palette 乗車券</${head}></div>
    <span class="bc-status ${warning?'bc-warning':''}">${esc(state)}</span>
   </header>
   ${notice?`<p class="bc-notice ${warning?'bc-danger':''}">${esc(notice)}</p>`:''}
   <div class="bc-ride">
    <div class="bc-tripbar"><strong>${eventDate?esc(eventDate).replaceAll('-',' / '):esc(day)+'日目'}　 第${esc(slot)}便</strong><span>${esc(count)} 名</span></div>
    <div class="bc-times">
     <div class="bc-meet"><span>集合</span><strong>${esc(meet)}</strong></div>
     <div class="bc-depart"><span>出発</span><strong>${esc(depart)}</strong></div>
    </div>
    <p class="bc-place"><span><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 22S4 13 4 9a8 8 0 0 1 16 0c0 4-8 13-8 13Z"/><circle cx="12" cy="9" r="2.6"/></svg>乗り場</span><b>${esc(boarding||'会場受付でご確認ください')}</b></p>
   </div>
   <div class="bc-check">
    <div class="bc-code"><small>予約番号</small><div class="bc-reference"><span>${esc(ref.prefix)}・</span><strong>${esc(code)}</strong></div></div>
    <div class="bc-meta"><div><small>予約人数</small> <b>${esc(count)} 名</b></div><div><small>帰着予定</small> <b>${esc(ret)}</b></div></div>
   </div>
   <div class="bc-photo"><img src="/orange-festa-design-compare/epalette.jpg" width="1536" height="864" alt="大分の街なかに停車するe-Palette" fetchpriority="high"></div>
   ${routeName||routeOutline?`<div class="bc-route"><b>${esc(routeName)}</b> ${esc(routeOutline)}</div>`:''}
   ${message?`<p class="bc-notice" role="status">${esc(message)}</p>`:''}
   ${warning?'':`<p class="bc-instruction">${preview?'見本です。乗車には使えません。':'集合時にこの画面を受付でお見せください。'}</p>`}
 </article>`;
}
export function previewActions(){
 return '<div class="bc-preview-actions" aria-label="乗車券見本の操作"><button type="button" disabled>時間を変更</button><button type="button" disabled>予約をキャンセル</button></div>';
}
