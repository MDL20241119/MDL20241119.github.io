'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const times=['10:30','10:50','11:10','11:30','14:00','14:20'], seed=[8,5,2,0,6,8];
let qty=1,selected=-1,booked=null, open=true,boarded=0,guide='visitor',deskDay='2027-01-16';
const free=i=>seed[i]-(booked?.i===i?booked.qty:0);
const navigation={ride:'予約','ticket-preview':'乗車券',ticket:'乗車券',desk:'事務局',guide:'ガイド'};
const meet=t=>{const [h,m]=t.split(':').map(Number),v=h*60+m-5;return [Math.floor(v/60),v%60].map(x=>String(x).padStart(2,'0')).join(':')};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function go(s){location.hash=s}
function reserve(){
 $('#qty').value=qty+'名';$('#qty').textContent=qty+'名';$('#minus').disabled=qty<2;$('#plus').disabled=qty===8;
 const available=open&&!booked;
 $('#slotlist').innerHTML=[times.slice(0,4),times.slice(4)].map((g,j)=>'<section class="slot-group"><h3>'+(j?'午後便':'午前便')+'</h3>'+g.map((t,k)=>{const i=k+(j?4:0);return '<button class="slot" data-slot="'+i+'" aria-pressed="'+(selected===i)+'" '+(!available||free(i)<qty?'disabled':'')+'><strong>'+t+'</strong><span>'+(free(i)?'残り '+free(i)+'席':'満席')+'</span></button>'}).join('')+'</section>').join('');
 $('#selected').textContent=booked?'予約済み':!open?'Web受付を停止中':selected>=0?times[selected]+' 発':'便を選んでください';
 $('#bookingNote').textContent=booked?'下からこの予約の乗車券を開けます。':!open?'事務局の確認画面で受付を開けます。':selected>=0?meet(times[selected])+' 集合 ／ '+qty+'名':'1名なら2タップ。ログイン不要。';
 $('#book').disabled=!booked&&(!open||selected<0||free(selected)<qty);
 $('#book').innerHTML=booked?'乗車券を開く <b>↗</b>':'予約を確定'+(selected>=0?'（'+qty+'名）':'')+' <b>↗</b>';
}
function pass(sample=false){
 if(!sample&&!booked){$('#pass').innerHTML='<div class="pass-shell"><p>この画面で試した予約はありません。</p><a class="btn yellow" href="#times">便を選ぶ ↗</a></div>';return}
 const b=sample?{i:0,qty:2}:booked,t=times[b.i],ds=deskDay.split('-').slice(1).map(Number).join('/');
 $('#pass').innerHTML='<div class="pass-shell"><article class="ticket"><div class="ticket-head"><div><small>e-PALETTE / BOARDING PASS</small><br><b>ORANGE FESTA.</b></div><img src="mascot.svg" alt=""><span class="pill">'+(sample?'サンプル':'予約済み・確認用')+'</span></div><div class="ticket-main"><div class="ticket-meta"><span>'+esc(ds)+' ／ '+(b.i+1)+'便</span><span>'+b.qty+'名</span></div><div class="timegrid"><div>集合<strong>'+meet(t)+'</strong></div><div>出発<strong>'+t+'</strong></div></div><div class="ticket-meta"><span>乗り場：本店受付（見本）</span><span>予約番号 '+esc(ds)+'・'+t+'・001</span></div></div><img class="vehicle" src="../epalette.jpg" alt="街なかの実際のe-Palette"><div class="ticket-main">集合は出発の5分前。受付で乗車券をお見せください。</div></article>'+(sample?'<div class="pass-actions"><p>見本は乗車に使えません。</p><a class="btn yellow" href="#times">予約の流れを試す ↗</a></div>':'<div class="pass-actions"><button data-manage="move" class="btn yellow">時間を変更 ↗</button><button data-manage="cancel" class="btn danger">× 予約をキャンセル</button></div>')+'</div>';
}
function setDeskOpen(next){open=next;desk();}
function desk(){
 const [,m,d]=deskDay.split('-');$('#deskDateText').textContent=Number(m)+'月'+Number(d)+'日';$('#deskstatus').dataset.state=open?'open':'closed';
 $('#deskstatus').textContent=(open?'Web受付中':'Web受付停止中');$('#toggle').textContent=open?'Web受付を停止':'Web受付を開始';
 const reserved=seed.reduce((s,v)=>s+8-v,0)+(booked?.qty||0);
 $('#numbers').innerHTML='<div>予約人数<strong>'+reserved+'</strong></div><div>残席<strong>'+(48-reserved)+'</strong></div><div>実乗車<strong>'+boarded+'</strong></div>';
 $('#deskrows').innerHTML=times.map((t,i)=>'<button type="button" class="desk-row desk-trip" data-desk="'+i+'"><strong>'+t+'</strong><span><small>予約</small><b>'+(8-free(i))+'名</b></span><span><small>残席</small><b>'+free(i)+'席</b></span><span aria-hidden="true" class="desk-chevron">›</span></button>').join('');
}
const guides={
 visitor:{name:'来場者に見せる',rows:[['空席・予約','空いている時刻を選び、予約を確定。1名は2タップ。ログイン不要です。','人数 出発 時刻表'],['乗車券と集合','予約した乗車券を、出発の5分前に乗り場で提示。画面には集合・出発・予約番号を大きく表示します。','チケット 番号 乗り場'],['走るルート','本店 → 国道10号を北上 → 芸短大北方面で折り返し → 本店。約10分は目安。詳しい乗り場は当日の案内で確認してください。','地図 本店 map','route.svg']]},
 staff:{name:'案内スタッフ用',rows:[['受付・空席を伝える','「残り○席」を見て希望の時刻を選んでもらいます。受付が止まっている場合は会場で確認し、再入力を繰り返さないように案内します。','満席 通信 予約'],['乗車券を照合する','集合と出発の時刻、人数、予約番号を照合します。個別リンクは本人にだけ案内。見本での乗車はできません。','チケット 乗り場 集合'],['時間変更・取消を案内する','予約済みの乗車券から「時間を変更」または「予約をキャンセル」。取消前は日付・時刻・人数を読み合わせます。','変更 キャンセル 取消']]},
 desk:{name:'事務局管理用',rows:[['運行日・ルートを選ぶ','日付とパッケージを確認し、対象の便に割り当てます。運行と乗り場の確定は責任者が行います。','カレンダー コース 乗り場'],['Web受付と会場受付','開始・停止は責任者の指示に合わせます。このデザイン見本は本番のWeb受付を切り替えません。','停止 開始 代理予約'],['予約・残席・実乗車を区別する','便と予約番号を照合し、実際に乗った人数を記録。予約人数と実乗車人数は分けて確認します。','人数 台帳 集計']]}}
function lookup(){
 const q=$('#query').value.trim().toLowerCase(),current=guides[guide];
 const items=current.rows.map((r,i)=>[r,i]).filter(([r])=>!q||r.join(' ').toLowerCase().includes(q));
 $('#filters').innerHTML=Object.entries(guides).map(([k,x])=>'<button class="btn plain" data-guide="'+k+'" aria-pressed="'+(k===guide)+'">'+x.name+'</button>').join('');
 $('#guidebody').innerHTML='<div class="guide-cards">'+(items.length?items.map(([r,i])=>'<details '+(q?'open':'')+' id="help-'+i+'"><summary><b>'+String(i+1).padStart(2,'0')+'</b>'+r[0]+'</summary><p>'+r[1]+'</p>'+(r[3]?'<img src="'+r[3]+'" alt="本店発着の予定ルート">':'')+'</details>').join(''):'<p>一致するキーワードがありません。</p>')+'<div class="guide-index"><b>キーワード索引</b>'+current.rows.flatMap(r=>r[2].split(' ')).map(k=>'<button class="btn plain" data-query="'+k+'">'+k+'</button>').join('')+'</div></div>';
}
function screen(){
 const raw=location.hash.slice(1)||'ride',key=raw==='times'?'ride':(navigation[raw]?raw:'ride'),p=key.startsWith('ticket')?'ticket':key;
 $$('[data-page]').forEach(x=>x.hidden=x.dataset.page!==p);
 $$('.nav nav a').forEach(a=>{if(a.textContent===navigation[key])a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(p==='ride')reserve();if(p==='ticket')pass(key!=='ticket');if(p==='desk')desk();if(p==='guide')lookup();
 if(raw==='times')requestAnimationFrame(()=>$('#times').scrollIntoView());else window.scrollTo({top:0,behavior:'instant'});
}
function viewDialog(body){$('#dialogbody').innerHTML=body;$('#dialog').showModal();}
function manage(a){
 if(!booked)return;
 if(a==='cancel'){viewDialog('<h2 id="dialogTitle">予約をキャンセルしますか？</h2><p>'+times[booked.i]+'発・'+booked.qty+'名</p><div class="dlg-buttons"><button class="btn plain" data-close autofocus>予約を残す</button><button class="btn danger" data-run="cancel">キャンセルを確定</button></div>');return;}
 const list=times.map((t,i)=>i!==booked.i&&free(i)>=booked.qty?'<option value="'+i+'">'+t+'発</option>':'').join('');
 viewDialog('<h2 id="dialogTitle">時間を変更</h2><label for="newtime">新しい出発時刻</label><select id="newtime"><option value="">選択してください</option>'+list+'</select><div class="dlg-buttons"><button class="btn plain" data-close>戻る</button><button class="btn yellow" data-run="move" disabled>変更を確定</button></div>');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.slot!==undefined){selected=+b.dataset.slot;reserve();const book=$('#book');book.focus({preventScroll:true});if(book.getBoundingClientRect().bottom>window.innerHeight)book.scrollIntoView({block:'nearest'});return}
 if(b.id==='minus'||b.id==='plus'){qty+=b.id==='plus'?1:-1;if(selected>=0&&free(selected)<qty)selected=-1;reserve();return}
 if(b.id==='book'){if(!booked&&open&&selected>=0&&free(selected)>=qty)booked={i:selected,qty};if(booked)go('ticket');return;}
 if(b.id==='deskConfig'){const d=$('#deskSettings');d.open=true;d.scrollIntoView({block:'nearest'});$('#day').focus({preventScroll:true});return}
 if(b.id==='toggle'){if(!open){setDeskOpen(true);return}viewDialog('<h2 id="dialogTitle">Web受付を停止しますか？</h2><p>サンプルの新規予約だけが止まります。</p><div class="dlg-buttons"><button class="btn plain" data-close autofocus>戻る</button><button class="btn danger" data-run="desk-stop">停止する</button></div>');return}
 if(b.dataset.run==='desk-stop'){$('#dialog').close();setDeskOpen(false);return}
 if(b.dataset.manage){manage(b.dataset.manage);return}
 if(b.hasAttribute('data-close')){$('#dialog').close();return}
 if(b.dataset.run==='cancel'){booked=null;selected=-1;$('#dialog').close();go('ride');return}
 if(b.dataset.run==='move'){const i=Number($('#newtime').value);if($('#newtime').value&&free(i)>=booked.qty){booked.i=i;$('#dialog').close();pass()}return}
 if(b.dataset.desk!==undefined){const i=+b.dataset.desk;viewDialog('<h2 id="dialogTitle">'+times[i]+'の便</h2><p>予約 '+(8-free(i))+'名 ／ 残り '+free(i)+'席</p><p>運行日：'+esc(deskDay)+' ／ '+esc($('#pack').value)+'</p><div class="dlg-buttons"><button class="btn plain" data-close>閉じる</button></div>');return}
 if(b.dataset.guide){guide=b.dataset.guide;$('#query').value='';lookup();return}
 if(b.dataset.query){$('#query').value=b.dataset.query;lookup();$('#query').focus();return}
 if(b.id==='print'){$$('.guide-cards details').forEach(x=>x.open=true);window.print();}
});
document.addEventListener('change',e=>{if(e.target.id==='day'&&e.target.value){deskDay=e.target.value;desk();}if(e.target.id==='newtime')$('[data-run=move]').disabled=!e.target.value;});
$('#query').addEventListener('input',lookup);window.addEventListener('hashchange',screen);screen();
