// The librarian's desk: everything that needs a GitHub sign-in.
import{h,$,$$,icon,norm,digits,isbn,cover,setCoverMap,safeImg,LANGS,guessLang,toast,sheet as rawSheet}from'./core.js';
import{lookPanel,sel}from'./look.js';
import*as gh from'./gh.js';
import*as store from'./store.js';
const sheet=(t,b,o)=>rawSheet(t,h('div',{class:'sheet-b'},b),o);
const S=store.S,app=$('#app'),HL=window.HL;
if(window.top!==window.self){document.documentElement.replaceChildren();throw new Error('This page cannot be shown inside another site.')}
setCoverMap(p=>store.coverURL(p));
const lookup=()=>import('./lookup.js'),photo=()=>import('./photo.js');
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const btn=(label,on,cls='',ic)=>h('button',{type:'button',class:'btn '+cls,onclick:on},ic?icon(ic):'',label);
const fld=(label,ctl,hint)=>h('label',{class:'fld'},h('span',{text:label}),ctl,hint?h('small',{text:hint}):'');
const uniq=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const books=()=>[...S.books.values()];
const READ=[['','Not set'],['unread','Not read yet'],['reading','Reading now'],['read','Read']];
const FORMATS=['Hardcover','Paperback','Board book','Magazine','E-book','Other'],CONDS=['New','Good','Fair','Worn','Fragile'];
const say=e=>e?.name==='GHError'||e?.kind?e.message:navigator.onLine===false?'No internet connection. Try again when you are back online.':e?.message&&!/fetch|undefined|null/i.test(e.message)?e.message:'Something went wrong. Try again.';
const busy=async(b,fn)=>{if(b.disabled)return;b.disabled=true;b.setAttribute('aria-busy','true');try{return await fn()}catch(e){console.warn(e);toast(say(e))}finally{b.disabled=false;b.removeAttribute('aria-busy')}};
const getKey=()=>{try{return localStorage.getItem('homelib.gkey')||''}catch{return''}};
function ask(title,text,label,danger){return new Promise(r=>{let ok=false;const d=sheet(title,h('div',{},h('p',{text}),h('div',{class:'ad-acts'},btn(label,()=>{ok=true;d.close()},danger?'dan':'pri'),btn('Cancel',()=>d.close()))),{cls:'small',onclose:()=>r(ok)})})}
function clean(b){const o={};for(const[k,v]of Object.entries(b))if(v!==''&&v!=null&&v!==false&&v!==0&&!(Array.isArray(v)&&!v.length)&&!(k==='copies'&&v===1))o[k]=v;return o}
const key=b=>norm(b.title)+'|'+norm(b.authors?.[0]);
function dupe(b,skip){const i=b.isbn&&isbn(b.isbn),k=key(b);return books().find(x=>x.id!==skip&&((i&&isbn(x.isbn||'')===i)||(k===key(x)&&(!i||!x.isbn))))}
const meta=b=>[(b.authors||[]).join(', '),b.publisher,b.year,b.language].filter(Boolean).join(' · ');

/* ---------- sign in ---------- */
function login(msg){
  const err=h('p',{class:'ad-err',role:'alert',text:msg||''}),box=h('main',{class:'ad-login'},h('header',{},h('h1',{text:"Librarian's desk"}),h('i',{class:'orn'}),h('p',{text:'Sign in with the GitHub account that owns this library.'})),err);
  const enter=async(tok,after)=>{const who=await gh.verify(tok);gh.setToken(tok);if(after)await after();S.who=who;await open();if(who.broad)toast('This token can reach more than this library. A fine-grained token is safer.')};
  const run=(b,fn)=>busy(b,async()=>{err.textContent='';try{await fn()}catch(e){console.warn(e);gh.clearToken();err.textContent=say(e)}});
  const form=(cls,fn,...k)=>h('form',{class:cls,onsubmit:e=>{e.preventDefault();run($('button[type=submit]',e.target),()=>fn(e.target))}},...k);
  const submit=l=>h('button',{type:'submit',class:'btn pri',text:l});
  if(gh.hasVault())box.append(form('ad-card ad-form',async f=>{await gh.unlockVault(f.pass.value);S.who=await gh.verify();await open()},
    h('h2',{text:'Welcome back'}),h('p',{text:'This device remembers your sign-in. Enter your passphrase to unlock it.'}),fld('Passphrase',h('input',{type:'password',name:'pass',required:true,autocomplete:'current-password'})),h('div',{class:'ad-acts'},submit('Unlock'),h('button',{type:'button',class:'link',text:'Forget this device',onclick:async()=>{if(await ask('Forget this device?','You will need your GitHub sign-in again. Nothing in the library is deleted.','Forget',true)){gh.forgetVault();login()}}}))));
  if(gh.oauthReady())box.append(h('div',{class:'ad-card'},h('button',{type:'button',class:'btn pri',text:'Sign in with GitHub',onclick:e=>run(e.target,()=>gh.oauthStart())}),h('p',{text:'GitHub will ask you to confirm, then bring you back here.'})));
  const remember=h('input',{type:'checkbox',name:'rem',onchange:e=>{pw.hidden=!e.target.checked;pw.querySelector('input').required=e.target.checked}});
  const pw=fld('Passphrase for this device',h('input',{type:'password',name:'pass',minlength:'8',autocomplete:'new-password'}),'At least 8 characters. It scrambles the token stored here.');pw.hidden=true;
  const tokenForm=form('ad-form',async f=>{const t=f.token.value.trim(),p=f.pass.value;if(f.rem.checked&&p.length<8)throw new Error('Use a passphrase of at least 8 characters.');await enter(t,f.rem.checked?()=>gh.rememberToken(p):null)},
    h('ol',{},h('li',{},h('a',{href:'https://github.com/settings/personal-access-tokens/new?name=Home+Library&target_name=sohamm10&contents=write',target:'_blank',rel:'noopener noreferrer',text:'Open the token page on GitHub'}),' and sign in there.'),h('li',{text:'Under Repository access, choose "Only select repositories" and pick home-library.'}),h('li',{text:'Under Permissions, check that Contents is set to "Read and write".'}),h('li',{text:'Tap Generate token, copy it and paste it below.'})),
    fld('GitHub token',h('input',{type:'password',name:'token',required:true,autocomplete:'off',spellcheck:'false',autocapitalize:'off',placeholder:'github_pat_…'})),h('label',{class:'chk'},remember,h('span',{text:'Remember me on this device'})),pw,submit('Sign in'));
  box.append(gh.oauthReady()||gh.hasVault()?h('details',{class:'ad-card'},h('summary',{text:'Use a GitHub token instead'}),tokenForm):h('div',{class:'ad-card'},h('h2',{text:'Sign in with a GitHub key'}),h('p',{text:'A token is a private key that lets this page save to your library and nothing else. You make it once.'}),tokenForm));
  box.append(h('p',{class:'ad-note'},h('a',{href:'./',text:'Back to the library'})));app.replaceChildren(box);
}

/* ---------- shell ---------- */
let bar,main,view='books',leave=null;
const NAV=[['books','Books','shelf'],['add','Add','plus'],['loans','Loans','lend'],['look','Look','brush'],['settings','Settings','gear']];
let held=false,taken=false;
// Drafts are shared by every tab, so only one desk may be open at a time.
function claim(steal){return new Promise(ok=>{if(!navigator.locks)return ok(true);navigator.locks.request('homelib-desk',steal?{steal:true}:{ifAvailable:true},l=>{if(!l)return ok(false);held=true;ok(true);return new Promise(()=>{})}).catch(()=>{if(!held)return ok(false);taken=true;store.freeze();app.replaceChildren(h('main',{class:'ad-login'},h('h1',{text:'The desk moved to another tab'}),h('p',{text:'Carry on there, or open it here again.'}),btn('Open it here',()=>location.reload(),'pri')))})})}
async function open(){
  if(!held&&!await claim(false)){app.replaceChildren(h('main',{class:'ad-login'},h('h1',{text:'The desk is open in another tab'}),h('p',{text:'Using two at once could mix up your changes.'}),btn('Use it here instead',async()=>{if(await claim(true))open()},'pri')));return}
  await store.load();HL.apply(S.settings.look||HL.defaults);
  bar=h('div',{class:'ad-bar',role:'status',hidden:true});main=h('div',{});
  app.replaceChildren(h('div',{class:'ad-shell'},h('nav',{class:'ad-nav','aria-label':'Desk'},h('p',{class:'ad-brand',text:S.settings.name||'Home Library'}),NAV.map(([id,l,i])=>h('button',{type:'button',data:{v:id},onclick:()=>go(id)},icon(i),l)),h('a',{class:'ad-view',href:'./'},icon('left'),'View library')),h('main',{class:'ad-main'},bar,main)));
  drawBar();go(NAV.some(n=>'#'+n[0]===location.hash)?location.hash.slice(1):'books');
}
function go(v){if(leave){leave();leave=null}view=v;history.replaceState(null,'','#'+v);$$('.ad-nav button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));redraw();scrollTo(0,0)}
const redraw=()=>main.replaceChildren(({books:vBooks,add:vAdd,loans:vLoans,look:vLook,settings:vSettings})[view]());
const page=(t,sub,...k)=>h('section',{},h('h1',{text:t}),sub?h('p',{class:'ad-sub',text:sub}):'',...k);
function drawBar(){
  if(!bar)return;const n=S.dirtyCount;bar.hidden=!n;if(!n)return bar.replaceChildren();
  bar.replaceChildren(h('span',{text:n===1?'1 change not published':n+' changes not published'}),btn('Discard',async()=>{if(await ask('Discard your changes?','Everything since the last publish will be lost.','Discard',true)){await store.discard();HL.apply(S.settings.look||HL.defaults);redraw();toast('Changes discarded')}}),
    btn('Publish',e=>{const b=e.currentTarget;busy(b,async()=>{b.textContent='Publishing…';try{await store.publish();toast('Published. The library updates in a minute or two.')}finally{drawBar()}})},'pri','up'));
}
store.on(()=>drawBar());let warned=false;store.on(()=>{if(S.saveFailed&&!warned){warned=true;toast('This browser is not keeping drafts. Publish before you close the page.')}});
addEventListener('beforeunload',e=>{if(!taken&&(store.hasUnsavedPrivate()||(S.saveFailed&&S.dirtyCount))){e.preventDefault();e.returnValue=''}});

/* ---------- books ---------- */
const F={q:'',language:'',category:'',shelf:'',read:'',sort:'added'},picked=new Set();
function vBooks(){
  picked.clear();
  const list=h('ul',{class:'ad-list long'}),count=h('p',{class:'ad-count'}),bulk=h('div',{class:'ad-bulk',hidden:true}),more=h('div');
  let rows=[],shown=0;
  const blob=b=>norm([b.title,b.alt,b.subtitle,b.authors,b.translator,b.publisher,b.series,b.tags,b.isbn,b.shelf].flat().filter(Boolean).join(' '));
  function find(){
    const w=norm(F.q).split(' ').filter(Boolean);
    rows=books().filter(b=>['language','category','shelf','read'].every(k=>!F[k]||(F[k]==='-'?!b[k]:b[k]===F[k]))&&(!w.length||(t=>w.every(x=>t.includes(x)))(blob(b))));
    rows.sort(F.sort==='title'?(a,b)=>a.title.localeCompare(b.title):F.sort==='author'?(a,b)=>(a.authors?.[0]||'\uffff').localeCompare(b.authors?.[0]||'\uffff'):(a,b)=>(b.added||'').localeCompare(a.added||'')||b.id.localeCompare(a.id));
    list.replaceChildren();shown=0;next();head();
  }
  const head=()=>{const all=rows.length&&rows.every(b=>picked.has(b.id));count.replaceChildren(rows.length+(rows.length===1?' book':' books'),rows.length?h('button',{type:'button',class:'link',text:all?'Clear selection':'Select all',onclick:()=>{rows.forEach(b=>all?picked.delete(b.id):picked.add(b.id));$$('input',list).forEach(i=>i.checked=!all);head()}}):'');drawBulk()};
  function next(){
    list.append(...rows.slice(shown,shown+60).map(b=>h('li',{},h('label',{class:'ad-pick'},h('input',{type:'checkbox','aria-label':'Select '+b.title,checked:picked.has(b.id),onchange:e=>{e.target.checked?picked.add(b.id):picked.delete(b.id);head()}})),cover(b),h('button',{type:'button',class:'ad-t',onclick:()=>edit(b,{done:find})},h('b',{text:b.title}),h('small',{text:meta(b)}),b.onLoan||b.sample?h('small',{class:'ad-tag',text:[b.onLoan&&'Lent out',b.sample&&'Sample'].filter(Boolean).join(' · ')}):''))));
    shown+=60;more.replaceChildren(shown<rows.length?btn('Show more',next):'');
    if(!rows.length)more.replaceChildren(h('div',{class:'empty'},h('p',{text:S.books.size?'No books match. Try fewer words or clear a filter.':'No books yet. Scan the barcode on the back of one to begin.'}),S.books.size?btn('Clear filters',()=>{Object.assign(F,{q:'',language:'',category:'',shelf:'',read:''});redraw()}):btn('Add a book',()=>go('add'),'pri','plus')));
  }
  function drawBulk(){
    bulk.hidden=!picked.size;if(!picked.size)return bulk.replaceChildren();
    const opts=(k,l)=>[['','Change '+l],['-','Clear '+l],...vals(k).map(x=>[x,x])];
    const set=(k,v)=>{if(!v)return;const n=picked.size;for(const id of picked){const b=S.books.get(id);if(b)store.putBook(clean({...b,sample:false,[k]:v==='-'?'':v}))}toast(n===1?'1 book updated':n+' books updated');find()};
    bulk.replaceChildren(h('b',{text:picked.size+' selected'}),h('div',{class:'ad-filt'},[['category','category'],['language','language'],['shelf','shelf']].map(([k,l])=>sel(opts(k,l),'',v=>set(k,v),{'aria-label':'Change '+l})),sel([['','Change reading status'],['-','Clear status'],...READ.slice(1)],'',v=>set('read',v),{'aria-label':'Change reading status'})),h('div',{class:'ad-acts'},btn('Delete',()=>del([...picked],()=>{picked.clear();find()}),'dan','trash')));
  }
  const all=l=>[['','All '+l],['-','Without one']];let timer;
  const el=page('Books',null,h('div',{class:'ad-tools'},h('input',{type:'search',value:F.q,placeholder:'Title, author, ISBN…','aria-label':'Search your books',oninput:e=>{F.q=e.target.value;clearTimeout(timer);timer=setTimeout(find,120)}}),
    h('div',{class:'ad-filt'},sel([...all('languages'),...used('language').map(x=>[x,x])],F.language,v=>{F.language=v;find()},{'aria-label':'Language'}),sel([...all('categories'),...vals('category').map(x=>[x,x])],F.category,v=>{F.category=v;find()},{'aria-label':'Category'}),sel([...all('shelves'),...vals('shelf').map(x=>[x,x])],F.shelf,v=>{F.shelf=v;find()},{'aria-label':'Shelf'}),sel([['added','Newest first'],['title','By title'],['author','By author']],F.sort,v=>{F.sort=v;find()},{'aria-label':'Sort'}))),count,list,more,bulk);
  find();return el;
}
const used=k=>uniq(books().map(b=>b[k]));
const vals=k=>k==='language'?uniq([...Object.keys(LANGS),...used(k)]):uniq([...(S.settings[k==='category'?'categories':'shelves']||[]),...used(k)]);
async function del(ids,done){
  const bs=ids.map(i=>S.books.get(i)).filter(Boolean);if(!bs.length)return;
  if(!await ask(bs.length===1?'Delete this book?':`Delete ${bs.length} books?`,(bs.length===1?`"${bs[0].title}" will leave`:'They will leave')+' the library when you next publish.','Delete',true))return;
  bs.forEach(b=>store.removeBook(b.id));done&&done();
  toast(bs.length===1?'Book deleted':bs.length+' books deleted','Undo',()=>{bs.forEach(b=>store.putBook(b));redraw()});
}

/* ---------- private details ---------- */
function gate(then){
  const box=h('form',{class:'ad-form',onsubmit:e=>{e.preventDefault();e.stopPropagation();busy($('button[type=submit]',box),async()=>{const p=box.pass.value;if(S.privExists){let ok;try{ok=await store.unlockPriv(p)}catch{ok=false}if(ok===false)return toast('That passphrase did not work.')}else{if(p.length<12)return toast('Use at least 12 characters.');if(p!==box.again.value)return toast('The two passphrases are different.');await store.createPriv(p)}then()})}},
    h('p',{class:'ad-note',text:S.privExists?'Enter your private passphrase to see who has your books, prices and notes.':'Who borrowed a book, prices and private notes are scrambled with a passphrase before they are saved, because your library is public. If you forget it, those details cannot be recovered.'}),
    fld('Private passphrase',h('input',{type:'password',name:'pass',required:true,autocomplete:'off'}),S.privExists?'':'At least 12 characters. A few random words work well.'),S.privExists?'':fld('Type it again',h('input',{type:'password',name:'again',required:true,autocomplete:'off'})),h('div',{class:'ad-acts'},h('button',{type:'submit',class:'btn pri',text:S.privExists?'Unlock':'Create'})));
  return box;
}
const priv=id=>(S.priv instanceof Map?S.priv.get(id):S.priv?.[id])||{};

/* ---------- edit sheet ---------- */
const lists=()=>h('div',{hidden:true},[['authors',uniq(books().flatMap(b=>b.authors||[]))],['publisher',used('publisher')],['category',vals('category')],['language',vals('language')],['shelf',vals('shelf')],['series',used('series')],['tags',uniq(books().flatMap(b=>b.tags||[]))]].map(([k,v])=>h('datalist',{id:'dl-'+k},v.map(x=>h('option',{value:x})))));
function edit(src,{done,isNew=!S.books.has(src.id)}={}){
  const b={...src,id:src.id||store.newId()},form=h('form',{});let pv={...priv(b.id)},touched=false;
  const input=(k,p={})=>h('input',{type:'text',name:k,value:Array.isArray(b[k])?b[k].join('; '):String(b[k]??''),...p,...(p.dl?{list:'dl-'+k}:{}),dl:null});
  const num=(k,p)=>input(k,{inputmode:'numeric',...p});
  const cov=h('div',{class:'ad-cov'});
  const drawCov=()=>cov.replaceChildren(cover({...b,title:form.title?.value||b.title||'Untitled'},true),h('div',{},h('div',{class:'ad-pics'},pick('Take photo',true,setPic),pick('Choose picture',false,setPic),b.cover?btn('Remove',()=>{delete b.cover;touched=true;drawCov()}):''),fld('Or a picture link',h('input',{type:'url',value:/^https:/.test(b.cover||'')?b.cover:'',placeholder:'https://…',onchange:e=>{const u=e.target.value.trim();if(u&&!safeImg(u))return toast('Use a link that starts with https://');b.cover=u;touched=true;drawCov()}}))));
  const setPic=async f=>{const p=await photo(),c=await p.crop(f);if(!c)return;const o=await p.toCover(c);b.cover=await store.putCover(b.id,o.base64,o.ext);touched=true;drawCov()};
  const stars=h('div',{class:'ad-stars',role:'group','aria-label':'Rating'});
  const drawStars=()=>stars.replaceChildren(...[1,2,3,4,5].map(n=>h('button',{type:'button',class:n<=(b.rating||0)?'on':'','aria-label':n===1?'1 star':n+' stars','aria-pressed':String(n===b.rating),onclick:()=>{b.rating=b.rating===n?0:n;touched=true;drawStars()}},icon('star'))));
  const color=h('input',{type:'color',value:b.color||'#5b3a22',oninput:e=>{b.color=e.target.value;touched=true;drawCov()}});
  const pbox=h('div');
  const drawPriv=()=>pbox.replaceChildren(S.privUnlocked?h('div',{class:'ad-form'},h('div',{class:'row'},fld('Price',pin('price')),fld('Bought from or given by',pin('from'))),fld('Private notes',pin('notes',1))):gate(()=>{pv={...priv(b.id)};drawPriv()}));
  const pin=(k,area)=>{const e=h(area?'textarea':'input',{...(area?{rows:'3'}:{type:'text'}),oninput:()=>{pv[k]=e.value;pv._t=touched=true}});e.value=pv[k]||'';return e};
  const isbnIn=num('isbn',{inputmode:'text',placeholder:'978…'});
  const fetchB=btn('Fill in from ISBN',e=>busy(e.currentTarget,async()=>{
    const i=isbn(isbnIn.value);if(!i)return toast('That ISBN is not complete or has a wrong digit.');const{result:r,notes}=await(await lookup()).byISBN(i,{googleKey:getKey()});if(!r)return toast(notes?.[0]||'No details found for this ISBN. Fill them in by hand.');
    let n=0;for(const k of['title','subtitle','authors','publisher','year','pages','language','category','description']){const v=r[k];if(v==null||v===''||(Array.isArray(v)&&!v.length)||form[k].value.trim())continue;form[k].value=Array.isArray(v)?v.join('; '):v;n++}
    if(r.cover&&!b.cover){b.cover=safeImg(r.cover);n++;drawCov()}touched=touched||n>0;toast(n?'Filled in the blanks. Check them before saving.':'Nothing new to add.')}),'','search');
  const area=h('textarea',{name:'description',rows:'4'});area.value=b.description||'';
  form.append(lists(),cov,
    h('fieldset',{},h('legend',{text:'The book'}),h('div',{class:'row'},fld('ISBN',isbnIn),h('div',{class:'fld'},fetchB)),fld('Title',input('title',{required:true})),fld('Other title',input('alt'),'English spelling, original title or translation. It helps when searching.'),fld('Subtitle',input('subtitle')),fld('Authors',input('authors',{dl:1}),'Separate several names with ;'),h('div',{class:'row'},fld('Translator',input('translator')),fld('Editor',input('editor'))),h('div',{class:'row'},fld('Language',input('language',{dl:1})),fld('Category',input('category',{dl:1}))),fld('Tags',input('tags',{dl:1}),'Separate with ;'),fld('About the book',area)),
    h('fieldset',{},h('legend',{text:'This edition'}),h('div',{class:'row'},fld('Publisher',input('publisher',{dl:1})),fld('Year',num('year')),fld('Edition',input('edition'))),h('div',{class:'row'},fld('Pages',num('pages')),fld('Format',sel([['','Not set'],...uniq([...FORMATS,b.format])],b.format,null,{name:'format'})),fld('Copies',num('copies',{value:String(b.copies||1)}))),h('div',{class:'row'},fld('Series',input('series',{dl:1})),fld('Number in series',input('seriesNo')))),
    h('fieldset',{},h('legend',{text:'In your house'}),h('div',{class:'row'},fld('Shelf',input('shelf',{dl:1,placeholder:'For example, Almirah 2'})),fld('Condition',sel([['','Not set'],...uniq([...CONDS,b.condition])],b.condition,null,{name:'condition'}))),h('div',{class:'row'},fld('Reading',sel(READ,b.read||'',null,{name:'read'})),h('div',{class:'fld'},h('span',{text:'Rating'}),stars)),h('div',{class:'row'},fld('Date added',h('input',{type:'date',name:'added',value:b.added||today()})),fld('Spine colour',color)),h('label',{class:'chk'},h('input',{type:'checkbox',name:'fav',checked:!!b.fav}),h('span',{text:'Favourite'}))));
  const sec=h('fieldset',{},h('legend',{text:'Private'}),pbox);
  const save=()=>{
    if(!form.reportValidity())return;const g=k=>form[k].value.trim(),many=k=>g(k).split(/[;\n]/).map(s=>s.trim()).filter(Boolean),o={...b};
    for(const k of['title','alt','subtitle','translator','editor','language','category','publisher','edition','format','series','seriesNo','shelf','condition','read','description','added'])o[k]=g(k);
    o.authors=many('authors');o.tags=many('tags');for(const k of['year','pages','copies'])o[k]=parseInt(digits(g(k)),10)||'';
    const i=g('isbn');o.isbn=isbn(i);if(i&&!o.isbn){form.isbn.focus();return toast('That ISBN is not complete or has a wrong digit. Fix it or leave it empty.')}
    o.fav=form.fav.checked;if(!o.language)o.language=guessLang(o.title);delete o.sample;const finish=()=>{store.putBook(clean(o));if(pv._t){delete pv._t;store.putPriv(o.id,clean(pv))}touched=false;delete d.dataset.keep;d.close();toast(isNew?'Added to your library':'Saved');done&&done(o)};
    const x=dupe(o,o.id);if(isNew&&x)ask('You may already have this',`"${x.title}" is in your library. Add another entry anyway?`,'Add anyway').then(y=>y&&finish());else finish();
  };
  form.addEventListener('input',()=>{touched=true;d.dataset.keep='1'});form.addEventListener('submit',e=>{e.preventDefault();save()});
  const d=sheet(isNew?'Add a book':'Edit book',h('div',{},form,sec,h('div',{class:'ad-foot'},btn(isNew?'Add book':'Save',save,'pri'),btn('Cancel',()=>d.close()),isNew?'':btn('Delete',()=>del([b.id],()=>{touched=false;d.close();done&&done()}),'dan','trash'))),{cls:'ad-edit'});
  d.addEventListener('cancel',async e=>{if(!touched)return;e.preventDefault();if(await ask('Close without saving?','Your edits to this book will be lost.','Close',true)){touched=false;d.close()}});
  drawCov();drawStars();drawPriv();
}
function pick(label,camera,on){const i=h('input',{type:'file',accept:'image/*',class:'vh',...(camera?{capture:'environment'}:{}),onchange:()=>{const f=i.files[0];i.value='';if(f)busy(b,()=>on(f))}}),b=btn(label,()=>i.click(),'',camera?'camera':'plus');i.tabIndex=-1;i.setAttribute('aria-hidden','true');return h('span',{},i,b)}

/* ---------- add ---------- */
const D={mode:'scan',category:'',shelf:''},queue=[];
function toBook(r){const b={id:store.newId(),added:today()};for(const k of['title','subtitle','authors','publisher','year','pages','isbn','language','category','description'])if(r[k])b[k]=r[k];b.title=b.title||'';b.language=b.language||guessLang(b.title);if(D.category)b.category=D.category;if(D.shelf)b.shelf=D.shelf;const c=safeImg(r.cover);if(c)b.cover=c;return clean(b)}
async function addNow(r){const b=toBook(r);store.putBook(b);keepCover(b);return b}
// Keep our own copy of the cover when the source allows it; the link stays if not.
async function keepCover(b){if(!/^https:/.test(b.cover||''))return;try{const r=await fetch(b.cover,{credentials:'omit',signal:AbortSignal.timeout(20000)}),f=await r.blob();if(!r.ok||!/^image\//.test(f.type)||f.size<1500)return;const o=await(await photo()).toCover(f),cur=S.books.get(b.id);if(cur?.cover===b.cover)store.putBook({...cur,cover:await store.putCover(b.id,o.base64,o.ext)})}catch{}}
function hit(r){
  const acts=h('div',{class:'ad-acts'}),row=h('div',{class:'ad-hit'}),t={...r,title:r.title||'Untitled'},have=dupe(t);
  const added=()=>acts.replaceChildren(h('span',{class:'ad-tag'},'Added'));
  const idle=()=>acts.replaceChildren(btn(have?'Add another':'Add',e=>busy(e.currentTarget,async()=>{await addNow(t);added();toast('Added to your library')}),have?'':'pri','plus'),btn('Edit first',()=>edit(toBook(t),{isNew:true,done:b=>{added();b&&keepCover(b)}})));
  row.append(cover(t),h('div',{class:'ad-t'},h('b',{text:t.title}),h('small',{text:meta(t)}),h('small',{text:[r.pages&&r.pages+' pages',r.isbn&&'ISBN '+r.isbn,r.source].filter(Boolean).join(' · ')}),have?h('small',{class:'ad-tag',text:'Already in your library'}):''),acts);idle();return row;
}
function vAdd(){
  const body=h('div'),seg=h('div',{class:'seg ad-seg',role:'group','aria-label':'How to add'});
  const M=[['scan','Scan',aScan],['search','Search',aSearch],['photo','Photo',aPhoto],['excel','Excel',aExcel],['hand','By hand',aHand]];
  const draw=()=>{if(leave){leave();leave=null}seg.replaceChildren(...M.map(([k,l])=>h('button',{type:'button','aria-pressed':String(D.mode===k),text:l,onclick:()=>{D.mode=k;draw()}})));body.replaceChildren(M.find(m=>m[0]===D.mode)[2]())};draw();
  return page('Add books','Everything you add here is public once you publish.',seg,body,h('details',{class:'ad-card'},h('summary',{text:'Put new books in the same place'}),h('p',{text:'Useful when you work through one shelf at a time.'}),h('div',{class:'row'},fld('Shelf',sel([['','Leave empty'],...vals('shelf').map(x=>[x,x])],D.shelf,v=>D.shelf=v)),fld('Category',sel([['','Use the one found'],...vals('category').map(x=>[x,x])],D.category,v=>D.category=v)))));
}
let audio;const beep=()=>{try{audio=audio||new AudioContext;const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=1100;g.gain.value=.08;o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.09)}catch{}};
function aScan(){
  const video=h('video',{playsinline:'',muted:true,autoplay:true}),hint=h('p',{text:'Hold the barcode inside the frame'}),cam=h('div',{class:'ad-cam',hidden:true},video,hint),acts=h('div',{class:'ad-acts'}),q=h('div');let sc=null,gone=false;
  const drawQ=()=>q.replaceChildren(...queue.map(x=>x.el));
  async function got(code){
    if(queue[0]?.code===code)return;beep();cam.classList.add('hit');setTimeout(()=>cam.classList.remove('hit'),500);
    const old=queue.findIndex(x=>x.code===code);if(old>=0){queue.unshift(...queue.splice(old,1));drawQ();return toast('Already scanned')}
    const item={code,el:h('p',{class:'ad-note',text:'Looking up '+code+'…'})};queue.unshift(item);drawQ();
    let r,why;try{const a=await(await lookup()).byISBN(code,{googleKey:getKey()});r=a.result;why=a.notes?.[0]}catch(e){why=say(e)}
    item.el=r?hit({isbn:code,...r}):h('div',{class:'ad-hit'},h('div',{class:'ad-t'},h('b',{text:code}),h('small',{text:why||'No details found for this ISBN.'})),h('div',{class:'ad-acts'},btn('Fill in by hand',()=>edit(toBook({isbn:code}),{isNew:true,done:()=>{queue.splice(queue.indexOf(item),1);drawQ()}})),btn('Search by title',()=>{D.mode='search';redraw()})));drawQ();
  }
  const stop=()=>{sc?.stop();sc=null;cam.hidden=true;idle()};
  const idle=()=>acts.replaceChildren(btn('Start scanning',start,'pri','scan'),pick('Barcode from a picture',false,async f=>{const c=await(await photo()).decodeImage(f);c?got(c):toast('No book barcode found in that picture.')}));
  async function start(e){await busy(e.currentTarget,async()=>{
    try{audio=audio||new AudioContext;audio.resume()}catch{}
    const{Scanner}=await import('./scan.js');cam.hidden=false;sc=new Scanner(video,got);sc.onerror=x=>{stop();toast(say(x))};
    try{await sc.start()}catch(x){cam.hidden=true;sc=null;return toast(say(x))}
    if(gone)return sc.stop();let on=false;acts.replaceChildren(btn('Stop',stop),sc.hasTorch?btn('Light',()=>sc.torch(on=!on),'','light'):'')})}
  leave=()=>{gone=true;sc?.stop();sc=null};idle();drawQ();
  const t=h('input',{type:'text',name:'i',inputmode:'text',placeholder:'978…',required:true});
  return h('div',{},cam,acts,h('form',{class:'row',onsubmit:e=>{e.preventDefault();const c=isbn(t.value);if(!c)return toast('That ISBN is not complete or has a wrong digit.');t.value='';got(c)}},fld('Or type the ISBN',t),h('div',{class:'fld'},h('button',{type:'submit',class:'btn',text:'Look up'}))),h('p',{class:'ad-note',text:'Keep going from book to book. Each one appears below, ready to add.'}),q);
}
function finder(q0=''){
  const out=h('div',{'aria-live':'polite'}),inp=h('input',{type:'search',value:q0,placeholder:'Title, author or ISBN, in any language',required:true});let ac;
  const run=async()=>{const q=inp.value.trim();if(!q)return;ac?.abort();const my=ac=new AbortController();out.replaceChildren(h('p',{class:'ad-note',text:'Searching the book catalogues…'}));
    try{const L=await lookup(),i=isbn(q);let rs=[],notes=[];if(i){const a=await L.byISBN(i,{googleKey:getKey()});rs=a.result?[{isbn:i,...a.result}]:[];notes=a.notes||[]}else{const a=await L.search(q,{googleKey:getKey(),signal:my.signal});rs=a.results;notes=a.notes||[]}
      if(my!==ac)return;out.replaceChildren(...rs.map(hit),...(rs.length?[]:[h('div',{class:'empty'},h('p',{text:'Nothing found. Try only the main words of the title, or the other script.'}),btn('Add it by hand',()=>edit(toBook(i?{isbn:i}:{title:q}),{isNew:true})))]),...notes.map(n=>h('p',{class:'ad-note',text:n})))}catch(e){if(my===ac&&e.name!=='AbortError')out.replaceChildren(h('p',{class:'ad-note',text:say(e)}))}};
  const el=h('div',{},h('form',{class:'row',onsubmit:e=>{e.preventDefault();run()}},fld('Find a book',inp),h('div',{class:'fld'},h('button',{type:'submit',class:'btn pri'},icon('search'),'Search'))),out);return{el,set:(q,go)=>{inp.value=q;if(go)run()}};
}
function aSearch(){return h('div',{},finder().el,getKey()?'':h('p',{class:'ad-note',text:'Bengali and Indian books turn up more often with a free Google Books key. Add one in Settings.'}))}
function aPhoto(){
  const out=h('div'),langs=new Set(['ben','eng']);let url;
  leave=()=>url&&URL.revokeObjectURL(url);
  async function use(f){
    if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);const st=h('p',{class:'ad-note',role:'status',text:'Looking for a barcode…'}),lines=h('div',{class:'ad-lines'}),fd=finder(),tail=h('div');
    out.replaceChildren(h('img',{class:'ad-photo',src:url,alt:'Your photo'}),st);const P=await photo();
    let code='';try{code=await P.decodeImage(f)}catch{}if(code){st.textContent='Found ISBN '+code+'.';out.append(fd.el);fd.set(code,true);return}
    st.textContent='Reading the cover…';let L=[];try{L=(await P.ocr(f,{langs:[...langs],onprogress:p=>st.textContent=`Reading the cover… ${Math.round((p>1?p:p*100)||0)}%`})).lines||[]}catch(e){console.warn(e)}
    L=L.map(x=>typeof x==='string'?x:x.text).filter(Boolean);
    st.textContent=L.length?'Tap the lines with the title and author, then search.':'The words on this cover could not be read. Type the title instead.';const on=[];
    lines.append(...L.map(t=>h('button',{type:'button',class:'chip','aria-pressed':'false',text:t,onclick:e=>{const i=on.indexOf(t);i<0?on.push(t):on.splice(i,1);e.currentTarget.setAttribute('aria-pressed',String(i<0));fd.set(on.join(' '))}})));
    tail.append(btn('Add by hand with this photo as the cover',e=>busy(e.currentTarget,async()=>{const c=await P.crop(f);if(!c)return;const o=await P.toCover(c),b=toBook({title:on[0]||'',authors:on[1]?[on[1]]:[]});b.cover=await store.putCover(b.id,o.base64,o.ext);edit(b,{isNew:true})}),'','camera'));
    out.append(lines,fd.el,tail);
  }
  return h('div',{},h('p',{class:'ad-note',text:'Photograph the front cover, or the back if it has a barcode. The photo stays on this device while it is read.'}),h('div',{class:'ad-acts'},pick('Take photo',true,use),pick('Choose picture',false,use)),h('fieldset',{class:'ad-acts ad-lines'},h('legend',{class:'vh',text:'Languages on the cover'}),[['ben','Bengali'],['eng','English'],['hin','Hindi']].map(([k,l])=>h('label',{class:'chk'},h('input',{type:'checkbox',checked:langs.has(k),onchange:e=>{e.target.checked?langs.add(k):langs.delete(k);if(!langs.size)langs.add('eng')}}),h('span',{text:l})))),out);
}
/* ---------- add from Excel ---------- */
let pending=null;
const HEADS={title:'Title',alt:'Other title',subtitle:'Subtitle',authors:'Authors',translator:'Translator',editor:'Editor',language:'Language',category:'Category',tags:'Tags',publisher:'Publisher',year:'Year',edition:'Edition',pages:'Pages',isbn:'ISBN',series:'Series',seriesNo:'Number in series',format:'Format',shelf:'Shelf',condition:'Condition',read:'Reading',rating:'Rating',fav:'Favourite',copies:'Copies',cover:'Cover link',color:'Spine colour',description:'About the book',added:'Date added'};
const headKey=x=>{const t=norm(x),k=Object.keys(HEADS).find(c=>norm(c)===t||norm(HEADS[c])===t);return k||Object.entries(GR).find(([a])=>norm(a)===t)?.[1]||''};
function mapHeads(raw){const H=raw.map(headKey),a=raw.findIndex(x=>/^isbn[\s-]?13$/i.test(x));return H.map((k,i)=>k==='isbn'&&a>=0&&i!==a?'':k==='more'||H.indexOf(k)===i?k:'')}
function aExcel(){
  const out=h('div'),wait=ms=>new Promise(r=>setTimeout(r,ms));let run=0;leave=()=>{run++};
  async function use(f){
    run++;out.replaceChildren(h('p',{class:'ad-note',role:'status',text:'Reading '+f.name+'…'}));
    try{const T=await(await import('./sheet.js')).readTable(f);
      // Start on the sheet that looks most like a book list.
      const at=T.map(t=>Math.max(...t.rows.slice(0,10).map(r=>mapHeads(r).filter(Boolean).length)));show(T,at.indexOf(Math.max(...at)))}
    catch(e){console.warn(e);out.replaceChildren(h('p',{class:'ad-err',role:'alert',text:say(e)}))}
  }
  function show(T,n){
    const rows=T[n].rows,score=r=>{const m=mapHeads(r);return m.includes('title')||m.includes('isbn')?m.filter(Boolean).length:0};
    let hi=0;rows.slice(0,10).forEach((r,i)=>{if(score(r)>score(rows[hi]))hi=i});
    const raw=rows[hi],wide=Math.max(...rows.map(r=>r.length)),H=mapHeads(Array.from({length:wide},(_,i)=>raw[i]||'')),box=h('div');
    const map=h('details',{class:'ad-card',open:!score(raw)},h('summary',{text:'Check which column is which'}),h('div',{class:'row'},Array.from({length:wide},(_,i)=>i).filter(i=>rows.some(r=>r[i])).map(i=>fld(raw[i]||'Column '+(i+1),sel([['','Leave out'],...COLS.map(k=>[k,HEADS[k]])],H[i]==='more'?'':H[i],v=>{H.forEach((k,j)=>{if(v&&k===v)H[j]=''});H[i]=v;map.querySelectorAll('select').forEach(s=>{if(s!==document.activeElement&&s.value===v)s.value=''});draw()}),'First entry: '+((rows[hi+1]||[])[i]||'empty').slice(0,60)))));
    out.replaceChildren(T.length>1?fld('Sheet',sel(T.map((t,i)=>[String(i),t.name]),String(n),v=>show(T,+v))):'',map,box);draw();
    function draw(){
      const my=++run;if(!H.includes('title')&&!H.includes('isbn'))return box.replaceChildren(h('p',{class:'ad-note',text:'Choose the column that holds the title or the ISBN.'}));
      const ids=new Set,keys=new Map,L=[],note=b=>{if(b.isbn)ids.add(isbn(b.isbn)||b.isbn);if(b.title)keys.set(key(b),!!b.isbn&&keys.get(key(b))!==false)};let empty=0;books().forEach(note);
      rows.slice(hi+1).forEach((r,i)=>{const b=fromRow(H,r),given=H.includes('isbn')&&(r[H.indexOf('isbn')]||'').trim();if(!b.title&&!b.isbn){empty++;return}
        if(D.category&&!b.category)b.category=D.category;if(D.shelf&&!b.shelf)b.shelf=D.shelf;
        const k=b.title?key(b):'',have=(!!b.isbn&&ids.has(b.isbn))||(!!k&&keys.has(k)&&(!b.isbn||!keys.get(k)));note(b);
        L.push({b,on:!have,have,wrong:!!given&&!b.isbn,n:hi+2+i})});
      const list=h('ul',{class:'ad-list long'}),sum=h('p',{class:'ad-count'}),acts=h('div',{class:'ad-acts ad-xl'}),st=h('p',{class:'ad-note',role:'status'}),more=h('div');let shown=0;
      const ready=()=>L.filter(x=>x.on&&x.b.title),need=()=>L.filter(x=>x.on&&x.b.isbn&&(!x.b.title||!x.b.cover||!x.b.authors));
      const row=x=>{const li=h('li',{},h('label',{class:'ad-pick'},h('input',{type:'checkbox',checked:x.on,'aria-label':'Add '+(x.b.title||x.b.isbn),onchange:e=>{x.on=e.target.checked;head()}})),cover({...x.b,title:x.b.title||'?'}),h('button',{type:'button',class:'ad-t',onclick:()=>editRow(x)},h('b',{text:x.b.title||'ISBN '+x.b.isbn}),h('small',{text:meta(x.b)||'Only the ISBN is given'}),x.have?h('small',{class:'ad-tag',text:'Already in your library or repeated'}):'',!x.b.title?h('small',{class:'ad-tag',text:'Needs a title. Use "Find missing details".'}):'',x.wrong?h('small',{class:'ad-tag',text:'The ISBN has a wrong digit and is left out'}):''));x.li?.replaceWith(li);x.li=li;return li};
      const next=()=>{list.append(...L.slice(shown,shown+60).map(row));shown+=60;more.replaceChildren(shown<L.length?btn('Show more',next):'')};
      const editRow=x=>{const i=h('input',{type:'text',value:x.b.title||'',required:true}),a=h('input',{type:'text',value:(x.b.authors||[]).join('; ')}),d=sheet('Row '+x.n,h('form',{class:'ad-form',onsubmit:e=>{e.preventDefault();x.b=clean({...x.b,title:i.value.trim(),authors:a.value.split(';').map(s=>s.trim()).filter(Boolean)});if(x.b.title)x.on=true;d.close();row(x);head()}},fld('Title',i),fld('Authors',a,'Separate several names with ;'),h('div',{class:'ad-acts'},h('button',{type:'submit',class:'btn pri',text:'Save'}))),{cls:'small'})};
      let busyNow=false;
      const head=()=>{const r=ready().length,h1=L.filter(x=>x.have).length,m=need().length;
        sum.textContent=[L.length+(L.length===1?' book found':' books found'),h1&&h1+' already here or repeated',empty&&empty+(empty===1?' row':' rows')+' without a title or ISBN skipped'].filter(Boolean).join(', ')+'.';
        const add=btn(r===1?'Add 1 book':`Add ${r} books`,()=>{run++;const go1=ready();store.putBooks(go1.map(x=>x.b));out.replaceChildren(h('div',{class:'empty'},h('h2',{text:go1.length+(go1.length===1?' book added':' books added')}),h('p',{text:'Look through them, then tap Publish.'}),btn('See the books',()=>go('books'),'pri')));toast('Added. Publish to make them public.')},'pri','plus');add.disabled=!r||busyNow;
        acts.replaceChildren(add,busyNow?btn('Stop',()=>{run++;busyNow=false;st.textContent='Stopped. What was found is kept.';head()}):m?btn(`Find missing details (${m})`,fetchAll,'','search'):'')};
      async function fetchAll(){
        const me=++run,Q=need();busyNow=true;head();const{byISBN}=await lookup();let done=0,got=0;
        for(const x of Q){if(me!==run)return;st.textContent=`Looking up ${++done} of ${Q.length}…`;
          try{const{result:r}=await byISBN(x.b.isbn,{googleKey:getKey()});if(me!==run)return;if(r){got++;const f=clean({title:r.title,subtitle:r.subtitle,authors:r.authors,publisher:r.publisher,year:r.year,pages:r.pages,language:r.language,category:r.category,description:r.description,cover:safeImg(r.cover)});x.b={...f,...x.b};if(x.li)row(x)}}catch(e){console.warn(e)}
          await wait(700)} // be gentle with the free catalogues
        busyNow=false;st.textContent=`Details found for ${got} of ${Q.length}.`;head()}
      if(!L.length)return box.replaceChildren(h('p',{class:'ad-err',role:'alert',text:'No books in this sheet yet. Fill in at least a title or an ISBN on each row.'}));box.replaceChildren(sum,acts,st,list,more);next();head();
    }
  }
  if(pending){const f=pending;pending=null;queueMicrotask(()=>use(f))}
  return h('div',{},h('p',{class:'ad-note',text:'One book per row. Only a title or an ISBN is needed; the rest can stay empty. You check the list before anything is added.'}),h('div',{class:'ad-acts'},filePick('Choose Excel file',use,'pri','plus'),h('a',{class:'btn',href:'helper/home-library-template.xlsx',download:'home-library-template.xlsx',text:'Download template'})),out);
}
function aHand(){return h('div',{class:'ad-card'},h('p',{text:'For old, rare or gifted books that no catalogue knows. Only the title is needed.'}),btn('Open a blank entry',()=>edit(toBook({}),{isNew:true}),'pri','edit'))}

/* ---------- loans ---------- */
function vLoans(){
  const sub='Visitors only see "Lent out". Names and dates stay scrambled.';
  if(!S.privUnlocked)return page('Loans',sub,h('div',{class:'ad-card'},gate(redraw)));
  const out=books().filter(b=>b.onLoan).map(b=>({b,l:priv(b.id).loan||{}})).sort((a,b)=>(a.l.due||'9').localeCompare(b.l.due||'9')),now=today();
  const nice=d=>new Date(d+'T12:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  const back=(b,l)=>{const{onLoan,...o}=b;store.putBook(o);const p={...priv(b.id)};delete p.loan;store.putPriv(b.id,Object.keys(p).length?p:null);redraw();toast('Back on the shelf','Undo',()=>{store.putBook(b);store.putPriv(b.id,{...priv(b.id),loan:l});redraw()})};
  return page('Loans',sub,btn('Lend a book',lend,'pri','lend'),out.length?h('ul',{class:'ad-list'},out.map(({b,l})=>h('li',{},cover(b),h('div',{class:'ad-t'},h('b',{text:b.title}),h('small',{text:[l.to?'With '+l.to:'Borrower not noted',l.since&&'since '+nice(l.since)].filter(Boolean).join(', ')}),l.due?h('small',{class:l.due<now?'ad-over':'',text:(l.due<now?'Overdue, was due ':'Due ')+nice(l.due)}):''),btn('Returned',()=>back(b,l))))):h('div',{class:'empty'},h('p',{text:'Every book is at home.'})));
}
function lend(){
  let id='';const res=h('ul',{class:'ad-list'}),q=h('input',{type:'search',placeholder:'Start typing the title',oninput:()=>find()});
  const who=uniq(books().map(b=>priv(b.id).loan?.to)),to=h('input',{type:'text',required:true,list:'dl-who'}),since=h('input',{type:'date',value:today(),required:true}),due=h('input',{type:'date'});
  const find=()=>{id='';const w=norm(q.value).split(' ').filter(Boolean);res.replaceChildren(...(w.length?books().filter(b=>!b.onLoan&&w.every(x=>norm([b.title,b.alt,...(b.authors||[])].join(' ')).includes(x))).slice(0,6):[]).map(b=>h('li',{},cover(b),h('button',{type:'button',class:'ad-t',onclick:()=>{id=b.id;q.value=b.title;res.replaceChildren()}},h('b',{text:b.title}),h('small',{text:meta(b)})))))};
  const f=h('form',{class:'ad-form',onsubmit:e=>{e.preventDefault();const b=S.books.get(id);if(!b)return toast('Choose a book from the list first.');{const{sample,...own}=b;store.putBook({...own,onLoan:true})}store.putPriv(id,{...priv(id),loan:clean({to:to.value.trim(),since:since.value,due:due.value})});d.close();redraw();toast('Marked as lent out')}},h('datalist',{id:'dl-who'},who.map(x=>h('option',{value:x}))),fld('Book',q),res,fld('Lent to',to),h('div',{class:'row'},fld('Date',since),fld('Due back',due,'Optional')),h('div',{class:'ad-acts'},h('button',{type:'submit',class:'btn pri',text:'Lend'})));
  const d=sheet('Lend a book',f);
}

/* ---------- look ---------- */
function vLook(){
  const st=()=>S.settings,put=p=>store.putSettings(p),look=()=>({...HL.defaults,...st().look}),setLook=p=>{const l={...look(),...p};put({look:l});HL.apply(l)};
  const prev=h('div',{class:'ad-prev'}),dp=()=>prev.replaceChildren(h('div',{},h('b',{text:(look().lang==='bn'&&st().nameBn)||st().name}),h('i',{class:'orn'}),h('span',{text:(look().lang==='bn'&&st().taglineBn)||st().tagline||''})));dp();
  const txt=(k,p)=>h('input',{type:'text',maxlength:'160',value:st()[k]||'',...p,onchange:e=>{put({[k]:e.target.value.trim()});dp()}});
  return page('Look','What visitors see first. Changes show here straight away and go live when you publish.',prev,h('div',{class:'ad-card'},lookPanel(look,setLook)),
    h('div',{class:'ad-card ad-form'},h('h2',{text:'How the library opens'}),h('div',{class:'row'},fld('Books shown as',sel([['shelf','Spines on a shelf'],['covers','Covers'],['list','List']],look().view,v=>setLook({view:v}))),fld('Grouped by',sel([['language','Language'],['category','Category'],['shelf','Shelf'],['none','No groups']],st().groupBy||'language',v=>put({groupBy:v}))),fld('Language of the site',sel([['en','English'],['bn','বাংলা']],look().lang,v=>{setLook({lang:v});dp()}))),h('label',{class:'chk'},h('input',{type:'checkbox',checked:!look().locked,onchange:e=>setLook({locked:!e.target.checked})}),h('span',{text:'Visitors can choose their own theme and background'}))),
    h('div',{class:'ad-card ad-form'},h('h2',{text:'Words on the page'}),h('div',{class:'row'},fld('Library name',txt('name',{required:true})),fld('Name in Bengali',txt('nameBn',{lang:'bn'}))),h('div',{class:'row'},fld('Line under the name',txt('tagline')),fld('The same in Bengali',txt('taglineBn',{lang:'bn'}))),fld('Footer',txt('footer'))));
}

/* ---------- settings ---------- */
function vSettings(){
  const samples=books().filter(b=>b.sample);
  return page('Settings','Your catalogue, including shelves and descriptions, is public. Loans, prices and private notes are not.',
    samples.length?h('div',{class:'ad-card'},h('h2',{text:'Sample books'}),h('p',{text:`${samples.length} classics are here to show how the shelves look. Editing one makes it yours.`}),btn('Remove sample books',async()=>{if(await ask('Remove the sample books?','Your own books stay.','Remove',true)){samples.forEach(b=>store.removeBook(b.id));redraw();toast('Sample books removed')}},'dan','trash')):'',
    names('category','categories','Categories'),names('shelf','shelves','Shelves'),
    h('div',{class:'ad-card'},h('h2',{text:'Copies and imports'}),h('p',{text:'Save a copy now and then. An Excel sheet, a Goodreads export or an earlier copy can be brought in; books you already have are skipped.'}),h('div',{class:'ad-acts'},btn('Save full copy',()=>saveAs('home-library.json',JSON.stringify({version:1,settings:S.settings,books:books()},null,1),'application/json')),btn('Save as spreadsheet (CSV)',()=>saveAs('home-library.csv','\ufeff'+toCSV(),'text/csv')),filePick('Bring in a file',importFile))),
    h('div',{class:'ad-card'},h('h2',{text:'Earlier versions'}),h('p',{text:'Every publish is kept on GitHub, so you can go back to any of them.'}),btn('Show versions',e=>busy(e.currentTarget,versions))),
    keyCard(),privCard(),
    h('div',{class:'ad-card'},h('h2',{text:'This device'}),h('p',{text:S.who?.login?'Signed in as '+S.who.login+'.':'You are signed in.'}),h('div',{class:'ad-acts'},btn('Sign out',async()=>{if(store.hasUnsavedPrivate()&&!await ask('Sign out now?','Private details you have not published will be lost.','Sign out',true))return;gh.clearToken();location.reload()}),gh.hasVault()?btn('Forget this device',async()=>{if(await ask('Forget this device?','You will need your GitHub sign-in next time.','Forget',true)){gh.forgetVault();gh.clearToken();location.reload()}},'dan'):btn('Remember this device',()=>{const p=h('input',{type:'password',minlength:'8',required:true,autocomplete:'new-password'}),d=sheet('Remember this device',h('form',{class:'ad-form',onsubmit:e=>{e.preventDefault();busy($('button',e.target),async()=>{await gh.rememberToken(p.value);d.close();redraw();toast('This device will remember you')})}},fld('Choose a passphrase',p,'At least 8 characters.'),h('div',{class:'ad-acts'},h('button',{type:'submit',class:'btn pri',text:'Remember'}))),{cls:'small'})}))));
}
function names(k,list,title){
  const box=h('div',{class:'ad-card'}),n=v=>books().filter(b=>b[k]===v).length,one=k==='category'?'category':'shelf';
  const rename=v=>{const i=h('input',{type:'text',value:v,required:true,list:'dl-ren'}),d=sheet('Rename '+one,h('form',{class:'ad-form',onsubmit:e=>{e.preventDefault();const t=i.value.trim();if(t&&t!==v){books().filter(b=>b[k]===v).forEach(b=>store.putBook({...b,[k]:t}));store.putSettings({[list]:uniq((S.settings[list]||[]).map(x=>x===v?t:x).concat(t))})}d.close();draw()}},h('datalist',{id:'dl-ren'},vals(k).filter(x=>x!==v).map(x=>h('option',{value:x}))),fld('New name',i,'Use a name that already exists to join the two.'),h('div',{class:'ad-acts'},h('button',{type:'submit',class:'btn pri',text:'Rename'}))),{cls:'small'})};
  const remove=async v=>{const c=n(v);if(!await ask(`Remove "${v}"?`,c?`${c===1?'1 book':c+' books'} will be left without a ${one}. No books are deleted.`:'No books use it.','Remove',true))return;books().filter(b=>b[k]===v).forEach(b=>store.putBook(clean({...b,[k]:''})));store.putSettings({[list]:(S.settings[list]||[]).filter(x=>x!==v)});draw()};
  function draw(){const i=h('input',{type:'text',required:true,placeholder:k==='shelf'?'For example, Almirah 2, top':'New category','aria-label':'New '+one});
    box.replaceChildren(h('h2',{text:title}),vals(k).length?h('ul',{class:'ad-names'},vals(k).map(v=>h('li',{},h('span',{text:`${v} (${n(v)})`}),h('button',{type:'button',class:'ib','aria-label':'Rename '+v,onclick:()=>rename(v)},icon('edit')),h('button',{type:'button',class:'ib','aria-label':'Remove '+v,onclick:()=>remove(v)},icon('trash'))))):h('p',{text:'Name your shelves or cupboards so you can find a book in the house.'}),
      h('form',{class:'row',onsubmit:e=>{e.preventDefault();store.putSettings({[list]:uniq([...(S.settings[list]||[]),i.value.trim()])});draw()}},h('div',{class:'fld'},i),h('div',{class:'fld'},h('button',{type:'submit',class:'btn',text:'Add'}))))}
  draw();return box;
}
function keyCard(){
  const i=h('input',{type:'password',autocomplete:'off',value:getKey(),placeholder:'AIza…'});
  return h('div',{class:'ad-card ad-form'},h('h2',{text:'Google Books key'}),h('p',{},'Optional and free. It finds many more Bengali and Indian books. ',h('a',{href:'https://console.cloud.google.com/apis/library/books.googleapis.com',target:'_blank',rel:'noopener noreferrer',text:'Turn on the Books API'}),', then create an API key limited to that API and to this website. It is kept only on this device.'),fld('Key',i),h('div',{class:'ad-acts'},btn('Save key',()=>{try{const v=i.value.trim();v?localStorage.setItem('homelib.gkey',v):localStorage.removeItem('homelib.gkey');toast(v?'Key saved on this device':'Key removed')}catch{toast('This browser does not allow saving here.')}})));
}
function privCard(){
  const c=h('div',{class:'ad-card'},h('h2',{text:'Private details'}));
  if(!S.privUnlocked)c.append(gate(redraw));
  else{const a=h('input',{type:'password',required:true,minlength:'12',autocomplete:'off'}),b=h('input',{type:'password',required:true,minlength:'12',autocomplete:'off'});c.append(h('p',{text:'Unlocked until you close this page.'}),h('details',{},h('summary',{text:'Change the passphrase'}),h('form',{class:'ad-form',onsubmit:e=>{e.preventDefault();busy($('button',e.target),async()=>{if(a.value!==b.value)return toast('The two passphrases are different.');await store.changePriv(a.value);a.value=b.value='';toast('Changed. Publish to finish.')})}},fld('New passphrase',a,'At least 12 characters. Copies already in the GitHub history still open with the old one.'),fld('Type it again',b),h('div',{class:'ad-acts'},h('button',{type:'submit',class:'btn',text:'Change'})))))}
  return c;
}
async function versions(){
  const vs=await gh.history('data/books.json',25),d=sheet('Earlier versions',vs.length?h('ul',{class:'ad-list'},vs.map((v,i)=>h('li',{},h('div',{class:'ad-t'},h('b',{text:new Date(v.date).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}),h('small',{text:v.message||''})),i?btn('Bring back',async e=>{const b=e.currentTarget;if(!await ask('Bring back this version?','Your books return to how they were then, and book changes you have not published are replaced. Nothing goes live until you publish.','Bring back'))return;busy(b,async()=>{await store.restore(v.sha);d.close();redraw();toast('Brought back. Check it, then publish.')})}):h('small',{class:'ad-tag',text:'Current'})))):h('p',{text:'Nothing published yet.'}));
}
function saveAs(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),a=h('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}
const COLS=['title','alt','subtitle','authors','translator','editor','language','category','tags','publisher','year','edition','pages','isbn','series','seriesNo','format','shelf','condition','read','rating','fav','copies','cover','color','description','added'];
function toCSV(){const c=v=>{let s=Array.isArray(v)?v.join('; '):v==null?'':String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return/[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};return[COLS.join(','),...books().map(b=>COLS.map(k=>c(b[k])).join(','))].join('\r\n')}
const GR={'author':'authors','additional authors':'more','isbn13':'isbn','my rating':'rating','number of pages':'pages','year published':'year','exclusive shelf':'read','date added':'added','binding':'format','owned copies':'copies','original title':'alt','name':'title','writer':'authors','genre':'category','book':'title','book name':'title','book title':'title','name of book':'title','name of the book':'title','authors':'authors','author name':'authors','author(s)':'authors','writer name':'authors','other title':'alt','english title':'alt','subject':'category','type':'category','isbn number':'isbn','isbn no':'isbn','isbn-13':'isbn','isbn 13':'isbn','isbn10':'isbn','isbn-10':'isbn','published':'year','publication year':'year','publishing year':'year','no of pages':'pages','total pages':'pages','page':'pages','location':'shelf','almirah':'shelf','rack':'shelf','bookshelf':'shelf','quantity':'copies','qty':'copies','number of copies':'copies','reading':'read','reading status':'read','status':'read','favourite':'fav','favorite':'fav','about the book':'description','summary':'description','number in series':'seriesNo','series no':'seriesNo','volume':'seriesNo','date added':'added','cover link':'cover','বই':'title','বইয়ের নাম':'title','নাম':'title','শিরোনাম':'title','লেখক':'authors','লেখকের নাম':'authors','অনুবাদক':'translator','সম্পাদক':'editor','ভাষা':'language','বিষয়':'category','ধরন':'category','প্রকাশক':'publisher','প্রকাশনী':'publisher','সাল':'year','প্রকাশকাল':'year','সংস্করণ':'edition','পৃষ্ঠা':'pages','পৃষ্ঠা সংখ্যা':'pages','তাক':'shelf','আলমারি':'shelf','কপি':'copies','সিরিজ':'series'};
// Excel drops the zeros at the front of old 10-digit numbers, so put them back before checking.
const anISBN=x=>{const t=digits(x||'').replace(/\.0$/,'');return isbn(t)||(/^\d{7,9}[\dXx]?$/.test(t)&&t.length<10?isbn(t.padStart(10,'0')):'')};
function fromRow(H,r){
  const o={};H.forEach((k,i)=>{let v=(r[i]||'').trim().replace(/^'(?=[=+\-@])/,'');if(v&&!o[k])o[k]=v});const b={id:store.newId()};
  for(const k of COLS)if(o[k])b[k]=String(o[k]).slice(0,k==='description'?5000:400);
  const many=s=>String(s||'').split(/[;|]/).map(x=>x.trim()).filter(Boolean);b.authors=[...many(o.authors),...String(o.more||'').split(',').map(x=>x.trim()).filter(Boolean)];b.tags=many(o.tags);
  for(const k of['year','pages','copies','rating'])b[k]=parseInt(digits(b[k]||''),10)||'';b.rating=Math.max(0,Math.min(5,b.rating||0));
  b.isbn=anISBN(o.isbn);const lc=norm(b.language||'');b.language=Object.keys(LANGS).find(k=>k.toLowerCase()===lc||norm(LANGS[k])===lc)||({bangla:'Bengali',bn:'Bengali',ben:'Bengali',en:'English',eng:'English',hi:'Hindi',hin:'Hindi',oriya:'Odia'})[lc]||b.language||'';b.fav=/^(true|yes|1|হ্যাঁ)$/i.test(o.fav||'');const rd=norm(o.read||'');b.read=/^(to read|unread|not read|not read yet|no)$/.test(rd)?'unread':/^(currently reading|reading|reading now)$/.test(rd)?'reading':/^(read|finished|done|yes)$/.test(rd)?'read':'';
  let d=(o.added||'').replace(/\//g,'-');if(/^\d{5}(\.\d+)?$/.test(d))d=new Date((+d-25569)*864e5).toISOString().slice(0,10);b.added=/^\d{4}-\d\d-\d\d$/.test(d)?d:today();b.cover=/^https:/.test(b.cover||'')?safeImg(b.cover):'';if(!/^#[0-9a-f]{6}$/i.test(b.color||''))delete b.color;b.language=b.language||guessLang(b.title);return clean(b);
}
function filePick(label,on,cls='',ic){const i=h('input',{type:'file',accept:'.xlsx,.csv,.json',class:'vh',onchange:()=>{const f=i.files[0];i.value='';if(f)busy(b,()=>on(f))}}),b=btn(label,()=>i.click(),cls,ic);i.tabIndex=-1;i.setAttribute('aria-hidden','true');return h('span',{},i,b)}
async function importFile(f){
  if(f.size>2e7)return toast('That file is too large.');if(!/\.json$/i.test(f.name)){pending=f;D.mode='excel';return go('add')}const t=await f.text();let list=[];
  if(/^\s*[\[{]/.test(t)){let j;try{j=JSON.parse(t)}catch{return toast('That file is damaged or not a library copy.')}const a=Array.isArray(j)?j:j.books;if(!Array.isArray(a))return toast('No books found in that file.');list=a.filter(x=>x&&typeof x==='object').map(x=>fromRow(COLS,COLS.map(k=>Array.isArray(x[k])?x[k].join('; '):String(x[k]??''))))}
  const ids=new Set(books().flatMap(b=>[isbn(b.isbn||''),key(b)])),fresh=[];for(const b of list){if(!b.title||(b.isbn&&ids.has(b.isbn))||(!b.isbn&&ids.has(key(b))))continue;ids.add(b.isbn||'').add(key(b));fresh.push(b)}
  ids.delete('');const skip=list.length-fresh.length;if(!fresh.length)return toast('Every book in that file is already here.');
  if(!await ask(`Bring in ${fresh.length} ${fresh.length===1?'book':'books'}?`,(skip?`${skip} already here or without a title will be skipped. `:'')+'You can look through them before publishing.','Bring in'))return;
  store.putBooks(fresh);redraw();toast(fresh.length+(fresh.length===1?' book':' books')+' brought in');
}

/* ---------- start ---------- */
(async()=>{
  try{if(await gh.oauthFinish()){S.who=await gh.verify();return await open()}}catch(e){console.warn(e);gh.clearToken();return login(say(e))}
  if(gh.hasToken()){try{return await open()}catch(e){console.warn(e);if(e?.kind==='auth')gh.clearToken();return login(say(e))}}
  login();
})();
