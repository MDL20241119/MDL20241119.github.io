'use strict';
(() => {
  const ids = ['documents','map','briefing','motion','photos'];
  const sections = ids.map(id => document.getElementById(id)).filter(Boolean);
  if (!sections.length || !window.matchMedia) return;
  const controls = Array.from(document.querySelectorAll('.mast nav a[href^="#"],.dock a[href^="#"]'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let bar, observer, frame = 0, last = '', recent = '';
  const metrics = () => {
    frame = 0;
    const root = document.documentElement;
    const top = Math.max(0, window.scrollY || root.scrollTop || 0);
    const height = window.innerHeight || root.clientHeight;
    const max = Math.max(0, root.scrollHeight - height);
    if (bar) bar.style.transform = 'scaleX(' + (max ? Math.min(1, top/max) : 0) + ')';
    const threshold = Math.max(120, Math.min(290, height * .3));
    let next = sections[0].id, above = -Infinity;
    for (const s of sections) {
      const y = s.getBoundingClientRect().top;
      if (y <= threshold && (y > above || (Math.abs(y-above) < 1 && s.id === recent))) {
        above = y; next = s.id;
      }
    }
    if (next === last) return;
    last = next;
    for (const link of controls) {
      const active = link.getAttribute('href') === '#' + next;
      link.classList.toggle('flow-current',active);
      if (active) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  };
  const schedule = () => { if (!frame) frame = window.requestAnimationFrame(metrics); };
  const reflectHash = () => { recent = ids.find(id => '#' + id === window.location.hash) || ''; schedule(); };
  const setup = () => {
    if (observer) { observer.disconnect(); observer = undefined; }
    if (bar) { bar.remove(); bar = undefined; }
    document.documentElement.classList.remove('flow-start');
    if (!reduce.matches) {
      bar = document.createElement('div'); bar.className = 'flow-reading'; bar.setAttribute('aria-hidden','true');
      document.body.prepend(bar);
      if (window.scrollY < 20 && !window.location.hash) document.documentElement.classList.add('flow-start');
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
          for (const entry of entries) if (entry.isIntersecting) {
            entry.target.classList.add('flow-arrive');
            observer?.unobserve(entry.target);
          }
        }, {threshold:.14});
        for (const node of document.querySelectorAll('.section-head,.story,.map-explainer')) {
          if (!node.classList.contains('flow-arrive')) observer.observe(node);
        }
      }
    }
    schedule();
  };
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('hashchange',reflectHash);
  if (reduce.addEventListener) reduce.addEventListener('change',setup);
  reflectHash(); setup();
})();
