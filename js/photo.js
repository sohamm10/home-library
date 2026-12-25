// Cover photos: cropping, shrinking and reading the words on them.
import{h,icon,sheet}from'./core.js';
const load=async src=>src instanceof HTMLCanvasElement?src:createImageBitmap(src,{imageOrientation:'from-image'}).catch(()=>{throw new Error('This picture could not be opened. Try a JPG, PNG or WebP photo.')});
function shrink(src,max,sx=0,sy=0,sw=src.width,sh=src.height){
  const k=Math.min(1,max/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*k));c.height=Math.max(1,Math.round(sh*k));
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
// max is the longest width; covers are taller, so height may reach 1.6 times that.
export async function toCover(source,{max=480}={}){
  const s=await load(source),k=Math.min(1,max/s.width,max*1.6/s.height),c=shrink(s,Math.max(s.width,s.height)*k);s.close?.();
  const enc=(t,q)=>new Promise(r=>c.toBlob(r,t,q));let b=await enc('image/webp',.82),ext='webp';
  if(!b||b.type!=='image/webp'){b=await enc('image/jpeg',.84);ext='jpg'}
  const url=await new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=j;f.readAsDataURL(b)});
  return{base64:url.slice(url.indexOf(',')+1),ext};
}
export async function crop(blob){
  const img=await load(blob);let base=shrink(img,2000);img.close?.();
  return new Promise(done=>{
    let out=null,r={l:.06,t:.06,r:.94,b:.94};
    const box=h('div',{class:'crop-box'}),stage=h('div',{class:'crop-stage'}),NAMES={l:'Left edge',r:'Right edge',t:'Top edge',b:'Bottom edge'};
    const css=(e,o)=>{for(const k in o)e.style.setProperty(k,o[k])};
    css(stage,{position:'relative','touch-action':'none',margin:'0 auto','user-select':'none',width:'fit-content'});
    css(box,{position:'absolute','box-shadow':'0 0 0 9999px rgba(20,12,4,.55)',outline:'2px solid #fff',cursor:'move'});
    const clip=h('div',{class:'crop-clip'});css(clip,{position:'absolute',inset:'0',overflow:'hidden'});
    const handles=[];
    for(const id of['l','r','t','b','lt','rt','lb','rb']){
      const one=id.length===1,e=h(one?'button':'span',{class:'crop-h',data:{e:id},...(one?{type:'button',role:'slider','aria-label':NAMES[id],'aria-valuemin':'0','aria-valuemax':'100'}:{})});
      const X=id.includes('l')?'0%':id.includes('r')?'100%':'50%',Y=id.includes('t')?'0%':id.includes('b')?'100%':'50%';
      css(e,{position:'absolute',left:X,top:Y,width:'44px',height:'44px',transform:'translate(-50%,-50%)',padding:'0',border:'0',background:'radial-gradient(circle,#fff 0 7px,#5b3a22 7px 9px,transparent 10px)','touch-action':'none','min-width':'0','min-height':'0',cursor:one?(id==='l'||id==='r'?'ew-resize':'ns-resize'):(id==='lt'||id==='rb'?'nwse-resize':'nesw-resize')});
      if(one)e.addEventListener('keydown',ev=>{const d={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[ev.key];if(!d)return;ev.preventDefault();set(id,r[id]+d*(ev.shiftKey?.05:.01));place()});
      handles.push(e);box.append(e);
    }
    const lim=(v,a,b)=>Math.min(b,Math.max(a,v)),set=(k,v)=>{r[k]=k==='l'?lim(v,0,r.r-.1):k==='r'?lim(v,r.l+.1,1):k==='t'?lim(v,0,r.b-.1):lim(v,r.t+.1,1)};
    const place=()=>{css(box,{left:r.l*100+'%',top:r.t*100+'%',width:(r.r-r.l)*100+'%',height:(r.b-r.t)*100+'%'});handles.forEach(e=>{const k=e.dataset.e;if(k.length===1)e.setAttribute('aria-valuenow',Math.round(r[k]*100))})};
    box.addEventListener('pointerdown',ev=>{
      ev.preventDefault();const id=ev.target.dataset.e||'',q=stage.getBoundingClientRect(),s={...r},x0=ev.clientX,y0=ev.clientY;if(id.length===1)ev.target.focus();
      box.setPointerCapture(ev.pointerId);
      const mv=e=>{if(e.pointerId!==ev.pointerId)return;const dx=(e.clientX-x0)/q.width,dy=(e.clientY-y0)/q.height;
        if(!id){const X=lim(dx,-s.l,1-s.r),Y=lim(dy,-s.t,1-s.b);r={l:s.l+X,r:s.r+X,t:s.t+Y,b:s.b+Y}}
        else for(const k of id)set(k,s[k]+(k==='l'||k==='r'?dx:dy));place()};
      const up=e=>{if(e.pointerId!==ev.pointerId)return;for(const n of['pointerup','pointercancel'])box.removeEventListener(n,up);box.removeEventListener('pointermove',mv)};
      box.addEventListener('pointermove',mv);box.addEventListener('pointerup',up);box.addEventListener('pointercancel',up);
    });
    const show=()=>{css(base,{display:'block','max-width':'100%','max-height':'56vh',width:'auto',height:'auto'});base.setAttribute('aria-hidden','true');stage.replaceChildren(base,clip);clip.replaceChildren(box);place()};
    const rotate=()=>{const c=document.createElement('canvas');c.width=base.height;c.height=base.width;const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(base,0,0);base=c;r={l:1-r.b,r:1-r.t,t:r.l,b:r.r};show()};
    const wrap=h('div',{class:'crop'},stage,h('div',{class:'crop-bar'},
      h('button',{class:'btn',type:'button',onclick:rotate},icon('rotate'),'Rotate'),
      h('button',{class:'btn pri',type:'button',onclick:()=>{const W=base.width,H=base.height;out=shrink(base,2000,r.l*W,r.t*H,(r.r-r.l)*W,(r.b-r.t)*H);d.close()}},icon('check'),'Use this part')));
    css(wrap.lastChild,{display:'flex',gap:'10px','justify-content':'center','flex-wrap':'wrap','margin-top':'14px'});
    const d=sheet('Crop the photo',wrap,{onclose:()=>done(out),cls:'crop-sheet',label:'Cancel'});d.dataset.keep='1';show();
  });
}
export async function ocr(blob,{langs=['eng','ben','hin'],onprogress}={}){
  const img=await load(blob),c=shrink(img,1600);img.close?.();
  const dir=new URL('../vendor/ocr/',import.meta.url).href,m=await import('../vendor/ocr/tesseract.esm.min.js'),create=m.createWorker||m.default.createWorker;
  let w;
  try{
    w=await create(langs,1,{workerPath:dir+'worker.min.js',corePath:dir+'tesseract-core-simd-lstm.wasm.js',langPath:dir.replace(/\/$/,''),workerBlobURL:false,gzip:true,logger:p=>onprogress?.(p.status==='recognizing text'?.4+p.progress*.6:Math.min(.4,(p.progress||0)*.4),p.status)});
    await w.setParameters({tessedit_pageseg_mode:'11'});
    const{data}=await w.recognize(c,{},{blocks:true,text:true}),rows=[];
    for(const b of data.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[]){
      const t=(l.words||[]).filter(x=>x.confidence>35).map(x=>x.text).join(' ').replace(/[|_~^<>{}\[\]\\]/g,' ').replace(/\s+/g,' ').trim();
      if((t.match(/[\p{L}\p{N}]/gu)||[]).length>1)rows.push({t,h:l.bbox.y1-l.bbox.y0});
    }
    const seen=new Set();return{lines:rows.sort((a,b)=>b.h-a.h).map(x=>x.t).filter(x=>!seen.has(x)&&seen.add(x)).slice(0,14)};
  }catch(e){throw new Error('The words in this photo could not be read. Try a sharper, straighter photo.',{cause:e})}
  finally{await w?.terminate().catch(()=>{})}
}
