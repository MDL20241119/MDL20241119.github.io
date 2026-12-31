// Preserve the 3D module on WebGL2-capable browsers. Otherwise use the explicit 2D view.
(() => {
 const base=new URL('.',document.currentScript.src);
 let gl=null;try{gl=document.createElement('canvas').getContext('webgl2')}catch{}
 if(gl){
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const s=document.createElement('script');s.type='module';s.src=new URL('index-8dhr4r18-flow-r1.js?v=flow2',base);s.crossOrigin='anonymous';document.head.append(s);
 }else{
  const s=document.createElement('script');s.src=new URL('flow-fallback.js?v=flow2',base);document.head.append(s);
 }
})();
