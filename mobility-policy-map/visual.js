'use strict';
(() => {
 const videos=[
  {id:'wLfhLrLmDlA',title:'永平寺｜専用道で続ける移動サービス',tag:'福井 / 地域の足',description:'遠隔監視だけで運行するレベル4サービス。車両が走る環境と、地域交通として運ぶ姿を見る。',source:'https://www.road-to-the-l4.go.jp/activity/theme01/'},
  {id:'KDhfrGZ89eM',title:'日立｜BRT専用道を走る自動運転バス',tag:'茨城 / 専用道',description:'公共交通の専用道で自動運転バスを検証。車両と走行ルートを映像で確認できる。',source:'https://www.road-to-the-l4.go.jp/activity/'},
  {id:'joKABKxpCEI',title:'柏の葉｜まちの中で自動運転を試す',tag:'千葉 / 市街地',description:'市街地での走行とプロジェクト関係者の声。地域実装で検証していることをつかむ。',source:'https://www.road-to-the-l4.go.jp/activity/theme04/'}
 ];
 const host=document.getElementById('video-wall');
 if(!host)return;
 for(const [i,v] of videos.entries()){
   const article=document.createElement('article');article.className='video-card';
   const box=document.createElement('div');box.className='video-screen';
   const play=document.createElement('button');play.setAttribute('aria-label','再生：'+v.title);play.type='button';
   const poster=document.createElement('img');poster.src='https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg';poster.alt='';poster.loading='lazy';poster.referrerPolicy='no-referrer';
   poster.addEventListener('error',()=>{poster.hidden=true;});
   const icon=document.createElement('span');icon.className='play-icon';icon.setAttribute('aria-hidden','true');icon.textContent='▶';
   play.append(poster,icon);box.append(play);article.append(box);
   play.addEventListener('click',()=>{
     const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+v.id+'?autoplay=1&rel=0';
     frame.title=v.title;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
     box.replaceChildren(frame);
   });
   const info=document.createElement('div');info.className='video-copy';
   const tag=document.createElement('span');tag.className='kicker';tag.textContent=v.tag;
   const title=document.createElement('h3');title.textContent=v.title;
   const detail=document.createElement('p');detail.textContent=v.description;
   const links=document.createElement('div');links.className='video-links';
   for(const [href,label] of [['https://www.youtube.com/watch?v='+v.id,'YouTubeで見る'],[v.source,'公式プロジェクト']]){
    const a=document.createElement('a');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;links.append(a);
   }
   info.append(tag,title,detail,links);article.append(info);host.append(article);
 }
})();
