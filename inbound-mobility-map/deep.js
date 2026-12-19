(()=>{'use strict';
const el=id=>document.getElementById(id),n=v=>Number(v).toLocaleString('ja-JP'),one=v=>Number(v).toLocaleString('ja-JP',{minimumFractionDigits:1,maximumFractionDigits:1});
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bars=(rows,unit,max=Math.max(...rows.map(r=>r[1]),1))=>'<ul class="deep-bars">'+rows.map(([label,value])=>'<li><span>'+esc(label)+'</span><b>'+n(value)+esc(unit)+'</b><i aria-hidden="true" style="--w:'+Math.min(100,value/max*100)+'%"></i></li>').join('')+'</ul>';
const fill=(x,arr)=>{x.replaceChildren(...arr.map(a=>new Option(a,a)));x.value='大分県';};
fetch('deep-data.json?v=1').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
 const ks=el('deep-kyushu-select'), ps=el('deep-spend-select');
 fill(ks,d.kyushu.map(r=>r[0]));fill(ps,d.pref25.map(r=>r[1]));
 const drawK=()=>{const [name,ins,outs]=d.kyushu.find(r=>r[0]===ks.value);const max=Math.max(ins[0][1],outs[0][1]);el('deep-kyushu-render').innerHTML='<div class="deep-flow-col"><div><h4>'+esc(name)+'の直前にいた県</h4>'+bars(ins,'件',max)+'</div><div><h4>'+esc(name)+'の直後に行った県</h4>'+bars(outs,'件',max)+'</div></div>';};
 const drawP=()=>{const a=d.pref25.find(r=>r[1]===ps.value),b=d.pref24.find(r=>r[1]===ps.value);const ch=100*(a[4]/b[4]-1);const names=['団体・パック','宿泊費','飲食費','交通費','娯楽等サービス','買物代','その他'];const by=names.map((k,i)=>[k,Math.round(a[i+5]*10)/10]).sort((x,y)=>y[1]-x[1]);el('deep-spend').innerHTML='<h4>'+esc(a[1])+'： '+one(a[4])+' 億円</h4><p>2024年 '+one(b[4])+'億円 → 2025年 '+one(a[4])+'億円（'+(ch>0?'+':'')+one(ch)+'%）｜1人あたり '+n(a[3])+'円｜消費単価の標本 '+n(a[12])+'人</p>'+bars(by,' 億円')+'<p class="notice">うち観光・レジャー目的：'+one(a[13])+'億円</p>';};
 ks.addEventListener('change',drawK);ps.addEventListener('change',drawP);drawK();drawP();
 const edge=e=>[e[0]+' → '+e[1],e[2]];
 el('deep-kyushu-rank').innerHTML=bars(d.kyushuEdges.slice(0,14).map(edge),'件');
 el('deep-japan-rank').innerHTML=bars(d.nationalEdges.slice(0,10).map(edge),'件');
 el('deep-spend-table').innerHTML='<div class="table-scroll"><table><thead><tr><th scope="col">順位・都道府県</th><th scope="col">2025年</th><th scope="col">1人あたり</th><th scope="col">訪問者</th></tr></thead><tbody>'+[...d.pref25].sort((a,b)=>b[4]-a[4]).map((r,i)=>'<tr><th scope="row">'+(i+1)+'. '+esc(r[1])+'</th><td>'+one(r[4])+'億円</td><td>'+n(r[3])+'円</td><td>'+n(r[2])+'人</td></tr>').join('')+'</tbody></table></div>';
}).catch(()=>{for(const id of ['deep-spend','deep-kyushu-render','deep-japan-rank'])el(id).insertAdjacentHTML('beforeend','<p class="notice">詳細データを読み込めませんでした。原表をご確認ください。</p>')});
})();