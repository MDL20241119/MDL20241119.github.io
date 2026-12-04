'use strict';
document.documentElement.classList.add('js');
let io;if('IntersectionObserver'in window){io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');io.unobserve(entry.target);}}),{threshold:.05});document.querySelectorAll('.case').forEach(el=>io.observe(el));}
else{document.querySelectorAll('.case').forEach(el=>el.classList.add('visible'));}
function loadMedia(detail){const m=detail.querySelector('[data-media]');if(detail.open&&m&&!m.getAttribute('src'))m.setAttribute('src',m.dataset.media);if(!detail.open&&m){if(m.tagName==='VIDEO')m.pause();if(m.tagName==='IFRAME')m.removeAttribute('src');}}
document.querySelectorAll('.watch').forEach(detail=>detail.addEventListener('toggle',()=>loadMedia(detail)));
document.querySelector('#curiosity .camera a').addEventListener('click',()=>{document.querySelector('#curiosity-video details').open=true;});