// GitHub access for the admin panel: sign-in, encrypted "remember me", and atomic commits.
import C from './config.js';
const API='https://api.github.com',TK='homelib.t',VK='homelib.vault',OK='homelib.oauth',ITER=600000;
export class GHError extends Error{constructor(kind,msg,status){super(msg);this.name='GHError';this.kind=kind;this.status=status}}
let token='';try{token=sessionStorage.getItem(TK)||''}catch{}
export const hasToken=()=>!!token;
export function setToken(t){token=String(t||'').trim();try{token?sessionStorage.setItem(TK,token):sessionStorage.removeItem(TK)}catch{}}
export const clearToken=()=>setToken('');

async function call(path,{method='GET',body,raw,tk=token,allow404}={}){
  let r;
  try{r=await fetch(API+path,{method,cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(45000),
    headers:{Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(tk?{Authorization:'Bearer '+tk}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})}
  catch{throw new GHError('offline','GitHub could not be reached. Check your internet connection and try again.')}
  if(r.ok)return raw?r.text():{data:r.status===204?null:await r.json(),headers:r.headers};
  if(r.status===404&&allow404)return null;
  const s=r.status,m=(await r.json().catch(()=>({}))).message||'';
  if(s===401)throw new GHError('auth','GitHub did not accept this sign-in. It may have expired, so please sign in again.',s);
  if(s===429||s===403&&(r.headers.get('x-ratelimit-remaining')==='0'||/rate limit/i.test(m)))throw new GHError('other','GitHub is asking us to slow down. Wait a few minutes and try again.',s);
  if(s===403||s===404)throw new GHError('perm',`This sign-in is not allowed to do that in ${C.owner}/${C.repo}. Give it "Contents: Read and write" permission for that repository.`,s);
  if(s===409)throw new GHError('conflict','The library was changed somewhere else at the same moment. Please try again.',s);
  throw new GHError('other',s>=500?'GitHub is having trouble right now. Your changes are safe here; try again shortly.':`GitHub refused the request (${s}${m?': '+m:''}).`,s);
}
const R=`/repos/${C.owner}/${C.repo}`,enc=p=>p.split('/').map(encodeURIComponent).join('/');

export async function verify(t=token){
  t=String(t||'').trim();
  if(!t)throw new GHError('auth','Please sign in first.');
  const u=await call('/user',{tk:t});
  if(u.data.login.toLowerCase()!==C.owner.toLowerCase())throw new GHError('perm',`You are signed in as ${u.data.login}. Only ${C.owner} can edit this library.`);
  const r=await call(R,{tk:t});
  if(!r.data.permissions?.push)throw new GHError('perm','This sign-in can read the library but not change it. It needs "Contents: Read and write" permission.');
  // Only classic tokens and OAuth apps list scopes; fine-grained ones do not.
  const sc=(u.headers.get('x-oauth-scopes')||'').split(',').map(x=>x.trim()).filter(Boolean);
  return{login:u.data.login,avatar:u.data.avatar_url,broad:sc.length>0||/^(ghp|gho)_/.test(t)};
}

// ---- encryption
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function key(pass,salt,iter){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(pass).normalize('NFC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export async function encrypt(obj,pass){
  if(String(pass||'').length<8)throw new GHError('other','Choose a passphrase of at least 8 characters.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(pass,salt,ITER),new TextEncoder().encode(JSON.stringify(obj)));
  return{v:1,iter:ITER,salt:b64(salt),iv:b64(iv),ct:b64(new Uint8Array(ct))};
}
export async function decrypt(blob,pass){
  try{
    if(!blob||blob.v!==1||!(blob.iter>=100000&&blob.iter<=5e6))throw 0;
    const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:un(blob.iv)},await key(pass,un(blob.salt),blob.iter),un(blob.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }catch{throw new GHError('auth','That passphrase does not match.')}
}
export const hasVault=()=>{try{return!!localStorage.getItem(VK)}catch{return false}};
export const forgetVault=()=>{try{localStorage.removeItem(VK)}catch{}};
export async function rememberToken(pass){
  if(!token)throw new GHError('auth','Please sign in first.');
  const v=await encrypt({t:token},pass);
  try{localStorage.setItem(VK,JSON.stringify(v))}catch{throw new GHError('other','This browser would not save the sign-in.')}
}
export async function unlockVault(pass){
  let v=null;try{v=JSON.parse(localStorage.getItem(VK))}catch{}
  if(!v)throw new GHError('auth','No saved sign-in on this device.');
  setToken((await decrypt(v,pass)).t);
}

// ---- "Sign in with GitHub" (needs the small helper in /helper)
const url64=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const redirect=()=>new URL('admin.html',location.href).href.split(/[?#]/)[0];
export const oauthReady=()=>!!(C.oauth.clientId&&/^https:\/\//.test(C.oauth.exchange));
export async function oauthStart(){
  if(!oauthReady())throw new GHError('other','Sign in with GitHub has not been set up yet.');
  const rnd=()=>url64(crypto.getRandomValues(new Uint8Array(32))),verifier=rnd(),state=rnd();
  const ch=url64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  sessionStorage.setItem(OK,JSON.stringify({verifier,state,at:Date.now()}));
  location.assign('https://github.com/login/oauth/authorize?'+new URLSearchParams({client_id:C.oauth.clientId,redirect_uri:redirect(),state,code_challenge:ch,code_challenge_method:'S256',login:C.owner,allow_signup:'false'}));
}
export async function oauthFinish(){
  const q=new URLSearchParams(location.search);
  if(!q.has('code')&&!q.has('error'))return false;
  let s=null;try{s=JSON.parse(sessionStorage.getItem(OK));sessionStorage.removeItem(OK)}catch{}
  window.history.replaceState(null,'',location.pathname+location.hash);
  if(q.has('error'))throw new GHError('auth',q.get('error')==='access_denied'?'Sign-in was cancelled.':'GitHub could not complete the sign-in. Please try again.');
  if(!s||!oauthReady()||q.get('state')!==s.state||Date.now()-s.at>6e5)throw new GHError('auth','That sign-in link has expired. Please sign in again.');
  let r;try{r=await fetch(C.oauth.exchange,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json'},body:JSON.stringify({code:q.get('code'),code_verifier:s.verifier,redirect_uri:redirect()})})}
  catch{throw new GHError('offline','The sign-in helper could not be reached. Please try again.')}
  const d=await r.json().catch(()=>({}));
  if(!r.ok||!d.access_token)throw new GHError('auth','GitHub could not complete the sign-in. Please try again.');
  setToken(d.access_token);return true;
}

// ---- repository
export const readFile=(path,ref=C.branch)=>call(`${R}/contents/${enc(path)}?ref=${encodeURIComponent(ref)}`,{raw:true,allow404:true});
export const readBinary=async(path,ref)=>(await call(`${R}/contents/${enc(path)}?ref=${encodeURIComponent(ref)}`)).data.content.replace(/\s/g,'');
export const head=async()=>(await call(`${R}/git/ref/heads/${enc(C.branch)}`)).data.object.sha;
export async function history(path,n=20){
  const{data}=await call(`${R}/commits?${new URLSearchParams({path,sha:C.branch,per_page:n})}`);
  return data.map(c=>({sha:c.sha,date:c.commit.committer.date,message:c.commit.message.split('\n')[0]}));
}
// All files go into one commit. If another device published first, build() runs again on the newer version.
export async function commit({message,build}){
  const blobs=new Map();
  for(let i=0;;i++){
    const at=await head(),{files}=await build(at),tree=[];
    const base=(await call(`${R}/git/commits/${at}`)).data.tree.sha;
    let known=null;
    if(Object.values(files).includes(null)){const t=(await call(`${R}/git/trees/${base}?recursive=1`)).data;known=new Set(t.tree.map(x=>x.path))}
    for(const[path,v]of Object.entries(files)){
      const e={path,mode:'100644',type:'blob'};
      if(v===null){if(known.has(path))tree.push({...e,sha:null})}
      else if(typeof v==='string')tree.push({...e,content:v});
      else{if(!blobs.has(v.base64))blobs.set(v.base64,(await call(`${R}/git/blobs`,{method:'POST',body:{content:v.base64,encoding:'base64'}})).data.sha);tree.push({...e,sha:blobs.get(v.base64)})}
    }
    if(!tree.length)return{sha:at,unchanged:true};
    const t=(await call(`${R}/git/trees`,{method:'POST',body:{base_tree:base,tree}})).data.sha;
    const c=(await call(`${R}/git/commits`,{method:'POST',body:{message,tree:t,parents:[at]}})).data.sha;
    try{await call(`${R}/git/refs/heads/${enc(C.branch)}`,{method:'PATCH',body:{sha:c,force:false}});return{sha:c}}
    catch(e){
      if(e.status!==409&&e.status!==422)throw e;
      if(i>=3)throw new GHError('conflict','The library keeps being changed somewhere else. Wait a moment and publish again.');
      await new Promise(r=>setTimeout(r,300*2**i));
    }
  }
}
