// The admin's working copy: what is published, plus drafts kept on this device until you publish.
import*as G from'./gh.js';
const{GHError}=G,BOOKS='data/books.json',SET='data/settings.json',PRIV='data/private.json',LOOK='data/look.js';
const SECRET=['price','from','notes','loan','private'],LOCAL=/^covers\/[\w-]+\.(webp|jpg)$/;
const clone=x=>x==null?x:structuredClone(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pub=b=>Object.fromEntries(Object.entries(b).filter(([k,v])=>!SECRET.includes(k)&&!k.startsWith('_')&&v!==undefined));
export const S={books:new Map(),settings:{},head:'',dirtyCount:0,privUnlocked:false,privExists:false,priv:{}};
let base={books:new Map(),settings:{},priv:{}},draft=blank(),pd=new Map(),pass='',rekey='',fresh=false,busy=null;
const urls=new Map(),subs=new Set();
function blank(){return{books:{},orig:{},settings:{},covers:{}}}
export const on=fn=>{subs.add(fn);return()=>subs.delete(fn)};

// ---- IndexedDB (falls back to memory when the browser blocks it)
let dbp;const db=()=>dbp||=new Promise((ok,no)=>{const r=indexedDB.open('homelib',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function kv(mode,f){const d=await db();return new Promise((ok,no)=>{const t=d.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})}
let saving=Promise.resolve();
const persist=()=>saving=saving.then(()=>frozen||kv('readwrite',s=>s.put(clone(draft),'draft'))).then(()=>{S.saveFailed=false},()=>{if(!S.saveFailed){S.saveFailed=true;subs.forEach(f=>f(S))}});
let frozen=false;export const freeze=()=>{frozen=true}; // another tab has taken over

const parse=t=>{if(!t)return new Map();let j;try{j=JSON.parse(t)}catch{throw new GHError('other','The book list on GitHub is damaged. Restore an earlier version from History.')}return new Map((j.books||[]).map(b=>[b.id,b]))};
// Lays drafts over a (possibly newer) list. Only the fields changed here win, so edits from two devices are both kept.
function mix(ours,orig,theirs){
  if(!orig||!theirs)return ours;const o={...theirs};
  for(const k of new Set([...Object.keys(orig),...Object.keys(ours)]))if(!same(ours[k],orig[k]))ours[k]===undefined?delete o[k]:o[k]=ours[k];
  return o;
}
const over=(m,d,orig)=>{m=new Map(m);for(const[id,b]of Object.entries(d))b?m.set(id,mix(b,orig[id],m.get(id))):m.delete(id);return m};
function refresh(){
  S.books=over(base.books,draft.books,draft.orig||{});S.settings={...base.settings,...draft.settings};
  S.priv={...base.priv};for(const[id,p]of pd)p?S.priv[id]=p:delete S.priv[id];
  S.dirtyCount=Object.keys(draft.books).length+(Object.keys(draft.settings).length?1:0)+pd.size+(rekey?1:0)+(fresh&&!pd.size?1:0);
  subs.forEach(f=>f(S));
}
const touch=()=>{refresh();return persist()};

export async function load(){
  const at=await G.head();
  const[b,s,p]=await Promise.all([G.readFile(BOOKS,at),G.readFile(SET,at),G.readFile(PRIV,at)]);
  base.books=parse(b);base.settings=s?JSON.parse(s):{};S.head=at;
  if(!fresh)S.privExists=!!p;
  try{const d=await kv('readonly',x=>x.get('draft'));if(d)draft={...blank(),...d}}catch{}
  refresh();return S;
}
export const newId=()=>{let id;do{id=Date.now().toString(36)+[...crypto.getRandomValues(new Uint8Array(8))].map(x=>(x%36).toString(36)).join('')}while(S.books.has(id));return id};
// Many books at once: one redraw and one save instead of hundreds.
export function putBooks(l){for(const b of l){const c=clone(pub(b));draft.books[c.id]=c;draft.orig[c.id]=clone(base.books.get(c.id))}touch()}
export function putBook(b){b=clone(pub(b));if(!b.id)b.id=newId();if(!busy&&same(b,base.books.get(b.id)))drop(b.id);else{draft.books[b.id]=b;draft.orig[b.id]=clone(base.books.get(b.id))}touch();return b}
const drop=id=>{delete draft.books[id];delete draft.orig[id]};
export function removeBook(id){if(busy||base.books.has(id))draft.books[id]=null;else drop(id);touch()}
export function putSettings(patch){for(const[k,v]of Object.entries(patch))if(!busy&&same(v,base.settings[k]))delete draft.settings[k];else draft.settings[k]=clone(v);touch()}
export function putCover(id,base64,ext='webp'){
  ext=ext==='webp'?'webp':'jpg';const path=`covers/${String(id).replace(/[^\w-]/g,'')}-${Date.now().toString(36)}${Math.floor(Math.random()*1296).toString(36)}.${ext}`;
  draft.covers[path]=String(base64).replace(/^data:[^,]*,/,'');persist();return path;
}
export function coverURL(path){
  if(urls.has(path))return urls.get(path);
  const d=draft.covers[path];if(!d)return null;
  const u=URL.createObjectURL(new Blob([Uint8Array.from(atob(d),c=>c.charCodeAt(0))],{type:path.endsWith('webp')?'image/webp':'image/jpeg'}));
  urls.set(path,u);return u;
}

// ---- private details: only ever in memory here, and encrypted on GitHub
export const hasUnsavedPrivate=()=>pd.size>0||!!rekey||fresh;
export async function unlockPriv(p){
  const t=await G.readFile(PRIV);if(!t)throw new GHError('other','No private details have been saved yet.');
  base.priv=await G.decrypt(JSON.parse(t),p);pass=p;S.privUnlocked=S.privExists=true;refresh();
}
export async function createPriv(p){
  if(String(p||'').length<8)throw new GHError('other','Choose a passphrase of at least 8 characters.');
  if(S.privExists||await G.readFile(PRIV))throw new GHError('other','Private details already have a passphrase. Unlock them instead.');
  pass=p;fresh=true;base.priv={};S.privUnlocked=S.privExists=true;refresh();
}
export async function changePriv(p){
  if(!S.privUnlocked)throw new GHError('auth','Unlock your private details first.');
  if(String(p||'').length<8)throw new GHError('other','Choose a passphrase of at least 8 characters.');
  if(busy)throw new GHError('other','Wait for publishing to finish, then try again.');
  if(fresh)pass=p;else rekey=p;refresh();
}
export function putPriv(id,o){
  if(!S.privUnlocked)throw new GHError('auth','Unlock your private details first.');
  if(!busy&&same(o??undefined,base.priv[id]))pd.delete(id);else pd.set(id,o?clone(o):null);refresh();
}

export async function discard(){
  draft=blank();pd.clear();rekey='';
  if(fresh){fresh=false;pass='';S.privUnlocked=S.privExists=false}
  await touch();
}
export const publish=()=>busy||=run().finally(()=>busy=null);
async function run(){
  const D={books:{...draft.books},orig:{...draft.orig},settings:{...draft.settings},covers:{...draft.covers}},P=new Map(pd),key=rekey||pass,isNew=fresh,unlocked=S.privUnlocked;
  const n=Object.keys(D.books).length,gone=Object.keys(D.books).filter(i=>!D.books[i]);
  let out;
  const message=n?`Update library: ${n} book${n>1?'s':''}`:Object.keys(D.settings).length?'Update library settings':'Update private details';
  const res=await G.commit({message,build:async at=>{
    const files={},[bt,st,pt]=await Promise.all([G.readFile(BOOKS,at),G.readFile(SET,at),G.readFile(PRIV,at)]);
    const old=parse(bt),books=over(old,D.books,D.orig);let settings=st?JSON.parse(st):{},priv=null;
    if(n){
      files[BOOKS]='{"version":1,"books":[\n'+[...books.values()].map(b=>JSON.stringify(pub(b))).join(',\n')+'\n]}\n';
      const used=new Set([...books.values()].map(b=>b.cover));
      for(const p of used)if(D.covers[p])files[p]={base64:D.covers[p]};
      for(const id of Object.keys(D.books)){const c=old.get(id)?.cover;if(LOCAL.test(c||'')&&!used.has(c))files[c]=null}
    }
    if(Object.keys(D.settings).length){
      settings={...settings,...D.settings};files[SET]=JSON.stringify(settings,null,1)+'\n';
      if(D.settings.look)files[LOOK]='window.HL_DEFAULT='+JSON.stringify(settings.look).replace(/[<\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+';\n';
    }
    if(unlocked){
      if(isNew&&pt)throw new GHError('conflict','Private details were already set up on another device. Discard these changes, then unlock them.');
      try{priv=pt?await G.decrypt(JSON.parse(pt),pass):{}}catch{throw new GHError('auth','The private passphrase was changed on another device. Reload and unlock again.')}
      const stale=gone.filter(i=>priv[i]);
      if(P.size||rekey||isNew||stale.length){for(const[id,o]of P)o?priv[id]=o:delete priv[id];for(const i of gone)delete priv[i];files[PRIV]=JSON.stringify(await G.encrypt(priv,key))+'\n'}
    }
    out={books,settings,priv};return{files};
  }});
  Object.keys(D.covers).forEach(coverURL);
  base.books=out.books;base.settings=out.settings;if(out.priv)base.priv=out.priv;S.head=res.sha;
  // Edits made while publishing stay as drafts.
  for(const id in D.books)if(draft.books[id]===D.books[id])drop(id);
  for(const id in draft.books){const b=draft.books[id],now=base.books.get(id);if(b?same(b,now):!now)drop(id);else draft.orig[id]=clone(now)}
  for(const k in D.settings)if(draft.settings[k]===D.settings[k]||same(draft.settings[k],base.settings[k]))delete draft.settings[k];
  const kept=new Set(Object.values(draft.books).map(b=>b?.cover));
  for(const p in D.covers)if(!kept.has(p))delete draft.covers[p];
  for(const[id,o]of P)if(pd.get(id)===o||same(pd.get(id)??undefined,base.priv[id]))pd.delete(id);
  if(unlocked){pass=key;if(rekey===key)rekey='';if(isNew)fresh=false}
  await touch();return{sha:res.sha};
}
// Turns an earlier version of the list into drafts, so it can be looked over before publishing.
export async function restore(sha){
  const t=await G.readFile(BOOKS,sha);if(!t)throw new GHError('other','That version has no book list.');
  const old=parse(t),d={},covers={};
  for(const[id,b]of old)if(!same(b,base.books.get(id)))d[id]=pub(b);
  for(const id of base.books.keys())if(!old.has(id))d[id]=null;
  // Bring back cover photos that were deleted since then.
  for(const b of Object.values(d))if(b&&LOCAL.test(b.cover||'')&&![...base.books.values()].some(x=>x.cover===b.cover)){
    const f=await G.readBinary(b.cover,sha).catch(e=>{if(e.status===404)return null;throw e});if(f)covers[b.cover]=f;else delete b.cover}
  Object.assign(draft.covers,covers);draft.books=d;draft.orig={};await touch();return Object.keys(d).length;
}
