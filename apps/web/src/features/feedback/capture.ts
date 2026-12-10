const MAX_BYTES=2*1024*1024;

function stylesheetText(){let text='';for(const sheet of Array.from(document.styleSheets)){try{for(const rule of Array.from(sheet.cssRules))text+=rule.cssText}catch{/* feuille externe non accessible */}}return `${text.replace(/url\([^)]*\)/gi,'none')}*{background-image:none!important}`}
function maskedClone(){
  const root=document.body.cloneNode(true) as HTMLElement;
  root.querySelectorAll('[data-feedback-ui]').forEach(node=>node.remove());
  root.querySelectorAll('input[type="password"],[data-feedback-private],iframe,video,img,canvas').forEach(node=>{const mask=document.createElement('div'),rect=(node as HTMLElement).getBoundingClientRect();mask.setAttribute('style',`width:${Math.max(30,rect.width)}px;height:${Math.max(24,rect.height)}px;background:${node.matches('input[type="password"],[data-feedback-private],iframe,video')?'#1f2937':'#eef2f0'};border-radius:6px`);node.replaceWith(mask)});
  root.querySelectorAll('script,noscript').forEach(node=>node.remove());
  root.setAttribute('style',`width:${document.documentElement.scrollWidth}px;height:${document.documentElement.scrollHeight}px;margin:0;transform:translate(${-window.scrollX}px,${-window.scrollY}px);transform-origin:top left;background:#fff`);
  return root;
}
async function performCapture(){
  const width=window.innerWidth,height=window.innerHeight,svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${stylesheetText()}</style>${new XMLSerializer().serializeToString(maskedClone())}</div></foreignObject></svg>`,blob=new Blob([svg],{type:'image/svg+xml'});
  if(blob.size>MAX_BYTES)throw new Error('La capture dépasse 2 Mio.');
  return blob;
}

export async function captureVisiblePage(){return Promise.race([performCapture(),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('La capture a dépassé 8 secondes.')),8000))])}
