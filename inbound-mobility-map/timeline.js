/* Progressive enhancement for the existing annual series. */
(() => {
  'use strict';
  const host = document.getElementById('trend-chart');
  if (!host || !window.MutationObserver) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, content) => {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k,v]) => e.setAttribute(k,v));
    if (content) e.textContent = content;
    return e;
  };
  const sv = (tag, attrs) => {
    const e = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([k,v]) => e.setAttribute(k,v));
    return e;
  };
  let cleanup, autoUsed = false;
  const wire = () => {
    const svg = host.querySelector('svg');
    if (svg?.dataset.timeline) return;
    cleanup?.();
    if (!svg) return;
    const line = svg.querySelector('path[stroke="#dcfa66"]');
    const points = [...svg.querySelectorAll('circle')].map(dot => {
      const [year, value] = (dot.querySelector('title')?.textContent || '').split('：');
      return {year, value, x:+dot.getAttribute('cx'), y:+dot.getAttribute('cy')};
    }).filter(p => p.year && p.value);
    if (!line || points.length < 2) return;
    svg.dataset.timeline = 'ready';
    const control = make('div', {class:'trend-player',role:'group','aria-label':'年ごとの推移を見る'});
    const caption = make('span', {class:'trend-player-caption'}, '年ごとの推移');
    const year = make('span',{class:'trend-player-year'});
    const value = make('strong',{class:'trend-player-value'});
    const figure = make('div',{class:'trend-player-figure'});
    figure.append(caption,year,value);
    const replay = make('button',{type:'button',class:'btn trend-player-play'},'▶ 推移を再生');
    const range = make('input',{type:'range',min:'0',max:String(points.length-1),step:'1',value:String(points.length-1),'aria-label':'グラフで表示する年'});
    const rail = make('div',{class:'trend-player-rail'});
    const ends = make('div',{class:'trend-player-ends','aria-hidden':'true'});
    ends.append(make('span',{},points[0].year),make('span',{},points.at(-1).year));
    rail.append(range,ends);
    control.append(figure,replay,rail);
    svg.before(control);
    const defs = sv('defs',{}), clip = sv('clipPath',{id:'mdl-trend-clip'}), crop = sv('rect',{x:0,y:0,width:760,height:250});
    clip.append(crop); defs.append(clip); svg.prepend(defs);
    const bright = line.cloneNode(true);
    line.setAttribute('opacity','.3');
    bright.setAttribute('clip-path','url(#mdl-trend-clip)');
    line.after(bright);
    const guide = sv('line',{y1:18,y2:207,stroke:'#dcfa66','stroke-width':'1','stroke-dasharray':'4 4',opacity:'.65','aria-hidden':'true'});
    const halo = sv('circle',{r:11,fill:'#dcfa66',opacity:'.23','aria-hidden':'true'});
    const dot = sv('circle',{r:5.5,fill:'#dcfa66',stroke:'#182018','stroke-width':2,'aria-hidden':'true'});
    svg.append(guide,halo,dot);
    let raf=0, playing=false, pos=points.length-1, previous=-1, started=0, startPos=0, io;
    const total = points.length-1;
    const paint = fraction => {
      pos=fraction;
      const i=Math.min(total,Math.floor(fraction)), p=points[i], next=points[i+1], blend=fraction-i;
      const x=next?p.x+(next.x-p.x)*blend:p.x;
      const along=next&&parseInt(next.year,10)-parseInt(p.year,10)===1;
      const y=along?p.y+(next.y-p.y)*blend:p.y;
      crop.setAttribute('width',i===total?760:x+1);
      guide.setAttribute('x1',x); guide.setAttribute('x2',x);
      for(const marker of [halo,dot]){marker.setAttribute('cx',along?x:p.x);marker.setAttribute('cy',y)}
      if(i!==previous){
        previous=i; range.value=String(i);
        year.textContent=p.year; value.textContent=p.value;
        range.setAttribute('aria-valuetext',p.year+' '+p.value);
      }
    };
    const stop = () => {
      if(raf) cancelAnimationFrame(raf);
      raf=0; playing=false;
      replay.textContent=pos===total?'↻ もう一度再生':'▶ 再生を続ける';
    };
    const tick = t => {
      if(!started) started=t;
      const next=Math.min(total,startPos+(t-started)/430);
      paint(next);
      if(next===total)stop();else raf=requestAnimationFrame(tick);
    };
    const play = restart => {
      autoUsed=true;
      if(reduced.matches){ paint(pos===total?0:Math.min(total,Math.floor(pos)+1));return; }
      if(restart || pos===total)paint(0);
      started=0; startPos=pos; playing=true; replay.textContent='Ⅱ 一時停止';
      raf=requestAnimationFrame(tick);
    };
    const applyMotion = () => {
      if(reduced.matches){if(playing)stop();replay.hidden=true;} else {replay.hidden=false;}
    };
    replay.addEventListener('click',()=>playing?stop():play(false));
    range.addEventListener('input',()=>{autoUsed=true; if(playing)stop(); paint(Number(range.value)); replay.textContent=pos===total?'↻ もう一度再生':'▶ ここから再生';});
    const visibility = () => {if(document.hidden&&playing)stop()};
    document.addEventListener('visibilitychange',visibility);
    reduced.addEventListener?.('change',applyMotion);
    paint(total); applyMotion();
    if (!autoUsed && !reduced.matches && typeof IntersectionObserver === 'function') {
      io=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){io.disconnect();if(!autoUsed&&!reduced.matches&&!document.hidden)play(true);}
      }, {threshold:.30});
      io.observe(svg);
    }
    cleanup = () => {stop();io?.disconnect();reduced.removeEventListener?.('change',applyMotion);document.removeEventListener('visibilitychange',visibility)};
  };
  new MutationObserver(wire).observe(host,{childList:true});
  wire();
})();
