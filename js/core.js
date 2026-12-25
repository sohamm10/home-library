// Shared helpers for the public site and the admin panel.
export function h(tag,props,...kids){
  const e=document.createElement(tag);
  for(const[k,v]of Object.entries(props||{})){
    if(v==null||v===false)continue;
    if(k==='class')e.className=v;else if(k==='text')e.textContent=v;
    else if(k==='vars')for(const[a,b]of Object.entries(v))e.style.setProperty(a,b);
    else if(k==='data')Object.assign(e.dataset,v);
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k in e&&typeof v!=='string')e[k]=v;else e.setAttribute(k,v===true?'':v);
  }
  add(e,kids);return e;
}
export function add(e,kids){for(const k of kids.flat(9))if(k!=null&&k!==false&&k!=='')e.append(k);return e}
export const $=(s,r=document)=>r.querySelector(s);
export const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const P={search:'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.3 15.3L21 21',filter:'M4 6h16M7 12h10M10 18h4',shelf:'M4 4v15M8 4v15M12 7v12M15.5 6.6l3.8 12M3 21h18',grid:'M4 4h6v7H4zM14 4h6v7h-6zM4 14h6v7H4zM14 14h6v7h-6z',list:'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',x:'M6 6l12 12M18 6L6 18',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',share:'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',dice:'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',chart:'M5 20V11M12 20V4M19 20v-6M3 20h18',plus:'M12 5v14M5 12h14',edit:'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',trash:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6',scan:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M14 8v8M17 8v8',camera:'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7',lend:'M4 5h9v14H4zM16 9l4 3-4 3M20 12h-8',brush:'M14 4l6 6-8 8c-2 2-7 3-8 2s0-6 2-8zM11 7l6 6',gear:'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',check:'M5 12.5l4.5 4.5L19 7',star:'M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.8l6-.8z',up:'M12 20V5M6 11l6-6 6 6',light:'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3',rotate:'M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4'};
export function icon(n){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ic');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',P[n]||'');s.append(p);return s}
export const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f\u200b-\u200d]/g,'').normalize('NFC').toLowerCase().replace(/[’‘'`"“”.,:;!?()\-–—।]/g,' ').replace(/\s+/g,' ').trim();
export const digits=s=>String(s||'').replace(/[০-৯]/g,d=>d.charCodeAt(0)-0x9e6);
export function hash(s){let x=2166136261;for(const c of String(s)){x^=c.codePointAt(0);x=Math.imul(x,16777619)}return x>>>0}
export function isbn(raw){
  let s=digits(raw).toUpperCase().replace(/^\s*(ISBN)?[-\s:]*(1[03])?:?\s*(?=97[89]|[\dX][\d\- ]{8})/,'').replace(/[^0-9X]/g,'');
  if(s.length===10&&/^\d{9}[\dX]$/.test(s)){let t=0;for(let i=0;i<10;i++)t+=(s[i]==='X'?10:+s[i])*(10-i);if(t%11)return'';s='978'+s.slice(0,9);return s+ck(s)}
  return/^97[89]\d{10}$/.test(s)&&ck(s.slice(0,12))==s[12]?s:'';
}
const ck=s=>(10-[...s].reduce((t,d,i)=>t+d*(i%2?3:1),0)%10)%10;
// Only same-site cover files and https pictures are ever loaded.
export const safeImg=u=>typeof u==='string'&&(/^covers\/[\w-]+\.(webp|jpg)$/.test(u)||/^https:\/\/[^\s"'<>]+$/.test(u))?u:'';
export const LANGS={Bengali:'বাংলা',English:'ইংরেজি',Hindi:'হিন্দি',Sanskrit:'সংস্কৃত',Urdu:'উর্দু',Assamese:'অসমীয়া',Odia:'ওড়িয়া',Marathi:'মরাঠি',Gujarati:'গুজরাটি',Tamil:'তামিল',Telugu:'তেলুগু',Punjabi:'পাঞ্জাবি',Nepali:'নেপালি',Arabic:'আরবি',Persian:'ফারসি',German:'জার্মান',French:'ফরাসি',Spanish:'স্প্যানিশ',Russian:'রুশ',Italian:'ইতালীয়',Latin:'লাতিন',Japanese:'জাপানি'};
export function guessLang(s){return/[\u0980-\u09ff]/.test(s)?'Bengali':/[\u0900-\u097f]/.test(s)?'Hindi':/[\u0600-\u06ff]/.test(s)?'Urdu':/[\u0b80-\u0bff]/.test(s)?'Tamil':''}
let coverMap=()=>null;export const setCoverMap=f=>coverMap=f;
export function palette(b){const i=(hash((b.authors?.[0]||'')+'|'+b.title)>>>7)%7;const c=/^#[0-9a-f]{6}$/i.test(b.color||'')?b.color:null;return{'--c':c||`var(--s${i})`,'--ct':c?(lumOf(c)>.25?'#20170c':'#f3e2b6'):`var(--t${i})`}}
const lumOf=h=>{const f=i=>(parseInt(h.substr(i,2),16)/255)**2.2;return .2126*f(1)+.7152*f(3)+.0722*f(5)};
export function cloth(b){return h('span',{class:'cloth',vars:palette(b),lang:langCode(b)},h('b',{text:b.title}),h('i',{class:'orn'}),h('em',{text:(b.authors||[]).join(', ')}))}
export function cover(b,eager){
  const w=h('span',{class:'cover'}),u=coverMap(b.cover)||safeImg(b.cover);
  if(!u){w.append(cloth(b));return w}
  const im=h('img',{alt:'',decoding:'async',loading:eager?'eager':'lazy',referrerpolicy:'no-referrer'});
  im.addEventListener('error',()=>w.replaceChildren(cloth(b)));im.addEventListener('load',()=>{if(im.naturalWidth<5)w.replaceChildren(cloth(b))});im.src=u;w.append(im);return w;
}
const LC={Bengali:'bn',Hindi:'hi',English:'en',Sanskrit:'sa',Urdu:'ur',Tamil:'ta',German:'de',French:'fr'};
export const langCode=b=>LC[b.language]||null;
export function toast(msg,label,fn){let t=$('#toast');if(!t){t=h('div',{id:'toast',role:'status'});}
  (document.querySelector('dialog[open]:last-of-type')||document.body).append(t);
  t.replaceChildren(h('span',{text:msg}),label?h('button',{class:'link',type:'button',text:label,onclick:()=>{t.classList.remove('on');fn()}}):'');t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),label?7000:3500)}
export function sheet(title,body,{cls='',onclose,label='Close'}={}){
  const d=h('dialog',{class:'sheet '+cls,'aria-label':title});
  d.append(h('div',{class:'sheet-h'},h('h2',{text:title}),h('button',{class:'ib',type:'button','aria-label':label,onclick:()=>d.close()},icon('x'))),body);
  d.addEventListener('click',e=>{if(e.target===d&&!d.dataset.keep)d.close()});
  d.addEventListener('close',()=>{const t=$('#toast');if(t&&d.contains(t))document.body.append(t);d.remove();document.documentElement.classList.toggle('modal',!!$('dialog[open]'));onclose&&onclose()});
  document.body.append(d);d.showModal();document.documentElement.classList.add('modal');return d;
}
export const lum=lumOf;
