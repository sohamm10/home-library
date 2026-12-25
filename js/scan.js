// Barcode reading from the camera or a picture. Everything runs on the device.
import{isbn}from'./core.js';
let reader;
const viaZXing=async()=>{const z=await import('../vendor/zxing.js');z.prepareZXingModule({overrides:{locateFile:(f,p)=>f.endsWith('.wasm')?new URL('../vendor/zxing_reader.wasm',import.meta.url).href:p+f}});
  return async src=>(await z.readBarcodes(src,{formats:['EAN13'],tryHarder:true,maxNumberOfSymbols:3})).filter(r=>r.isValid!==false).map(r=>r.text)};
async function getReader(){
  return reader??=(async()=>{
    try{if('BarcodeDetector'in window&&(await BarcodeDetector.getSupportedFormats()).includes('ean_13')){const d=new BarcodeDetector({formats:['ean_13']});return Object.assign(async src=>(await d.detect(src)).map(r=>r.rawValue),{native:true})}}catch{}
    return viaZXing();
  })().catch(e=>{reader=null;throw e});
}
const first=codes=>{for(const c of codes){const v=isbn(c);if(v)return v}return''};
function frame(src,w,h,max,deg=0){
  const k=Math.min(1,max/Math.max(w,h)),W=Math.round(w*k),H=Math.round(h*k),turn=deg%180!==0,c=document.createElement('canvas');c.width=turn?H:W;c.height=turn?W:H;
  const x=c.getContext('2d',{willReadFrequently:true});x.translate(c.width/2,c.height/2);x.rotate(deg*Math.PI/180);x.drawImage(src,-W/2,-H/2,W,H);return x.getImageData(0,0,c.width,c.height);
}
export async function decodeImage(blob){
  let bmp;try{bmp=await createImageBitmap(blob)}catch{return''}
  try{
    const r=await getReader();
    if(r.native){try{const v=first(await r(bmp));if(v)return v}catch{}}
    const z=r.native?await viaZXing():r;
    for(const[max,deg]of[[1600,0],[900,0],[1600,90],[2600,0]]){const v=first(await z(frame(bmp,bmp.width,bmp.height,max,deg)));if(v)return v}
    return'';
  }finally{bmp.close()}
}
const TROUBLE={NotAllowedError:'Camera permission is off. Allow the camera for this site in your browser settings, then try again.',NotFoundError:'No camera was found on this device.',NotReadableError:'The camera is busy in another app. Close it and try again.'};
export class Scanner{
  constructor(video,onISBN){this.video=video;this.onISBN=onISBN;this.hasTorch=false;this._last='';this._done=new Map();this._vis=()=>document.hidden?this._pause():this._resume()}
  async start(){
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('This browser cannot open the camera here. Type the ISBN or use a photo instead.');
    this.on=true;await this._open();
    if(!this.on)return;
    document.addEventListener('visibilitychange',this._vis);
    try{this._read=await getReader()}catch{this.stop();throw new Error('The barcode reader could not load. Check your connection and try again.')}
    this._loop(this._run=(this._run||0)+1);
  }
  async _open(){
    let s;try{s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}})}
    catch(e){this.on=false;throw new Error(TROUBLE[e.name]||'The camera could not start. Type the ISBN or use a photo instead.')}
    if(!this.on){s.getTracks().forEach(t=>t.stop());return}
    this.stream=s;const t=this.track=s.getVideoTracks()[0],cap=t.getCapabilities?.()||{};this.hasTorch=!!cap.torch;
    if(cap.focusMode?.includes?.('continuous'))t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
    const v=this.video;v.setAttribute('playsinline','');v.muted=true;v.srcObject=s;await v.play().catch(()=>{});
  }
  async _loop(run){
    while(this.on&&run===this._run){
      const v=this.video;
      if(v.readyState>=2&&v.videoWidth){
        let code='';try{code=first(await this._read(this._read.native?v:frame(v,v.videoWidth,v.videoHeight,1000)))}catch{}
        if(!this.on||run!==this._run)return;
        if(code&&code===this._last&&Date.now()-(this._done.get(code)||0)>4000){this._last='';this._done.set(code,Date.now());try{navigator.vibrate?.(60)}catch{}this.onISBN(code)}
        else if(code){if(code===this._last&&this._done.has(code))this._done.set(code,Date.now());this._last=code}
      }
      await new Promise(r=>setTimeout(r,this._read.native?90:140));
    }
  }
  _drop(){this._run=(this._run||0)+1;this.stream?.getTracks().forEach(t=>t.stop());this.stream=this.track=null;this.video.srcObject=null}
  _pause(){if(this.on)this._drop()}
  async _resume(){if(!this.on||this.stream)return;try{await this._open();if(this.on)this._loop(++this._run)}catch(e){this.stop();this.onerror?.(e)}}
  stop(){this.on=false;document.removeEventListener('visibilitychange',this._vis);this._drop()}
  async torch(on){if(!this.hasTorch||!this.track)return false;try{await this.track.applyConstraints({advanced:[{torch:!!on}]});return true}catch{return false}}
}
