"use strict";
const visits=document.getElementById("visits"),spend=document.getElementById("spend");
const by=(id)=>document.getElementById(id), presets=[...document.querySelectorAll("[data-sim]")], baseline=443.254;
const fmt=(x,d=0)=>x.toLocaleString("ja-JP",{minimumFractionDigits:d,maximumFractionDigits:d});
const signed=(x)=>((x<0?"−":x>0?"+":"")+fmt(Math.abs(x),1));
function update(){
  const n=Number(visits.value), yen=Number(spend.value), total=n*yen/10000, delta=total-baseline;
  by("visits-label").textContent=fmt(n)+"万人";
  by("spend-label").textContent=fmt(yen)+"円";
  by("sim-total").textContent=fmt(total,1);
  by("sim-delta").textContent="2025年実績との差 "+signed(delta)+"億円（"+signed(delta/baseline*100)+"%）";
  by("sim-bar").style.setProperty("--w",(total/8)+"%");
  for(const b of presets)b.setAttribute("aria-pressed",String(b.dataset.sim===n+","+yen));
}
for(const b of presets)b.addEventListener("click",()=>{[visits.value,spend.value]=b.dataset.sim.split(",");update()});
for(const x of [visits,spend])x.addEventListener("input",update);
update();
