// The public catalogue.
import{h,$,add,icon,norm,digits,hash,cover,palette,langCode,LANGS,sheet,toast,isbn}from'./core.js';
const HL=window.HL,look=HL.look;
const BN={'Search title, author, ISBN…':'বই, লেখক বা ISBN খুঁজুন…',Filters:'বাছাই',Shelf:'তাক',Covers:'প্রচ্ছদ',List:'তালিকা',All:'সব',Appearance:'সাজসজ্জা',Theme:'থিম',Background:'পটভূমি','Your own':'নিজের পছন্দ',Colour:'রং',Texture:'বুনন','Text size':'অক্ষরের মাপ','Paper texture':'কাগজের বুনন','Darkened page edges':'পাতার কিনারা গাঢ়',Author:'লেখক',Publisher:'প্রকাশক',Year:'সাল',Edition:'সংস্করণ',Pages:'পৃষ্ঠা',Series:'সিরিজ',Language:'ভাষা',Category:'বিষয়',Category_all:'সব বিষয়','Kept at':'রাখা আছে',Format:'বাঁধাই',Condition:'অবস্থা',Copies:'কপি',Translator:'অনুবাদক',Editor:'সম্পাদক',Tags:'ট্যাগ',Rating:'রেটিং',Reading:'পড়ার অবস্থা','Lent out':'ধার দেওয়া আছে',read:'পড়া হয়েছে',reading:'পড়ছি',unread:'এখনও পড়া হয়নি',Share:'শেয়ার',Previous:'আগের',Next:'পরের',Close:'বন্ধ',Sort:'সাজানো',Any:'যে কোনো',Title:'নাম','Newest first':'নতুন প্রকাশ আগে','Oldest first':'পুরোনো প্রকাশ আগে','Recently added':'সম্প্রতি যোগ হওয়া','Clear filters':'বাছাই মুছুন','Show books':'বই দেখান','Favourites only':'শুধু প্রিয় বই','Pick a book for me':'আমার জন্য একটি বই বাছুন','At a glance':'এক নজরে','No books match':'কোনো বই মেলেনি','Try fewer words, or clear the filters.':'কম শব্দে খুঁজুন, অথবা বাছাই মুছে দিন।','The shelves are empty':'তাক এখনও খালি','Books added at the librarian’s desk will appear here.':'গ্রন্থাগারিকের টেবিল থেকে বই যোগ করলে এখানে দেখা যাবে।','Librarian’s desk':'গ্রন্থাগারিকের টেবিল','Link copied':'লিংক কপি হয়েছে',Other:'অন্যান্য','By language':'ভাষা অনুযায়ী','By category':'বিষয় অনুযায়ী','By author':'লেখক অনুযায়ী','By decade published':'প্রকাশের দশক','Back to the usual look':'আগের সাজে ফিরুন','The catalogue could not be loaded. Check your connection and try again.':'তালিকা খোলা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।','Try again':'আবার চেষ্টা','Sample entry':'নমুনা বই','Print this list':'তালিকা ছাপুন',
Novel:'উপন্যাস','Short stories':'ছোটগল্প',Poetry:'কবিতা',Children:'ছোটদের বই',Mystery:'রহস্য','Science fiction':'কল্পবিজ্ঞান',History:'ইতিহাস',Biography:'জীবনী','Religion & philosophy':'ধর্ম ও দর্শন',Science:'বিজ্ঞান',Medicine:'চিকিৎসা',Reference:'অভিধান ও কোষ'};
const bn=()=>look.lang==='bn',t=s=>bn()&&BN[s]||s,n=(x,g=true)=>new Intl.NumberFormat(bn()?'bn-IN':'en-IN',{useGrouping:g}).format(x),lg=l=>bn()&&LANGS[l]||l||t('Other');
let books=[],set={},list=[],f=blank();
function blank(){return{q:'',language:'',category:'',shelf:'',read:'',fav:false,sort:'title'}}
const col=new Intl.Collator(['bn','en','hi'],{numeric:true,sensitivity:'base'});
const skey=b=>b.title.replace(/^(the|a|an)\s+/i,'');

const J=p=>fetch(p,{cache:'no-cache'}).then(r=>{if(!r.ok)throw r.status;return r.json()});
async function load(){
  try{const[d,s]=await Promise.all([J('data/books.json'),J('data/settings.json')]);set=s;
    books=(d.books||[]).filter(b=>b&&b.id&&b.title);
    for(const b of books){b.authors=b.authors||[];b._=norm([b.title,b.alt,b.subtitle,b.authors.join(' '),b.translator,b.editor,b.publisher,b.series,b.category,b.language,LANGS[b.language],(b.tags||[]).join(' '),b.year].join(' '))+' '+(b.isbn||'')}
    chrome();run();openHash();
  }catch(e){console.error(e);$('#books').replaceChildren(h('div',{class:'empty'},h('p',{text:t('The catalogue could not be loaded. Check your connection and try again.')}),h('button',{class:'btn',text:t('Try again'),onclick:load})))}
}
function chrome(){
  const nm=(bn()&&set.nameBn)||set.name||'Home Library';document.title=nm;$('#name').textContent=nm;
  $('#tagline').textContent=(bn()&&set.taglineBn)||set.tagline||'';
  const L=new Set(books.map(b=>b.language).filter(Boolean)).size,c=books.reduce((s,b)=>s+(+b.copies||1),0);
  $('#count').textContent=bn()?`${n(c)}টি বই, ${n(L)}টি ভাষায়`:`${n(c)} book${c===1?'':'s'} in ${n(L)} language${L===1?'':'s'}`;
  $('#foot').textContent=set.footer||'';$('#desk').textContent=t('Librarian’s desk');
  $('#lang').textContent=bn()?'English':'বাংলা';$('#lang').lang=bn()?'en':'bn';
  $('#look').replaceChildren(icon('brush'),t('Appearance'));$('#look').hidden=!!HL.defaults.locked;
  const inp=h('input',{type:'search',value:f.q,placeholder:t('Search title, author, ISBN…'),'aria-label':t('Search title, author, ISBN…'),autocomplete:'off',enterkeyhint:'search',oninput:e=>{f.q=e.target.value;clearTimeout(inp._);inp._=setTimeout(run,90)}});
  inp.id='q';
  const v=[['shelf','Shelf'],['covers','Covers','grid'],['list','List']];
  $('#bar').replaceChildren(h('div',{class:'bar-in'},h('div',{class:'find',role:'search'},icon('search'),inp),
    h('button',{class:'ib',id:'fb',type:'button','aria-label':t('Filters'),onclick:filters},icon('filter'))),
    h('div',{class:'bar-2'},h('div',{class:'chips',id:'chips',role:'group','aria-label':t('Language')}),h('div',{class:'seg',role:'group','aria-label':'View'},v.map(([k,l,i])=>h('button',{type:'button',data:{v:k},'aria-label':t(l),title:t(l),'aria-pressed':String(look.view===k),onclick:()=>{HL.save({view:k});chromeView();run()}},icon(i||k))))));
  chips();
}
const chromeView=()=>document.querySelectorAll('.seg [data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===look.view));
const tally=k=>{const m=new Map;for(const b of books){const v=b[k];if(v)m.set(v,(m.get(v)||0)+1)}return[...m].sort((a,b)=>b[1]-a[1]||col.compare(a[0],b[0]))};
function chips(){const x=$('#chips').scrollLeft;$('#chips').replaceChildren(...[['',books.length],...tally('language')].map(([l,c])=>h('button',{class:'chip',type:'button','aria-pressed':String(f.language===l),onclick:()=>{f.language=l;chips();run()}},l?lg(l):t('All'),h('small',{text:n(c)}))));$('#chips').scrollLeft=x}
function match(){
  const ws=norm(digits(f.q)).split(' ').filter(Boolean),code=isbn(f.q);
  let r=books.filter(b=>(!f.language||b.language===f.language)&&(!f.category||b.category===f.category)&&(!f.shelf||b.shelf===f.shelf)&&(!f.read||(b.read||'unread')===f.read)&&(!f.fav||b.fav)&&(code?b.isbn===code:ws.every(w=>b._.includes(w))));
  const S={title:(a,b)=>col.compare(skey(a),skey(b)),author:(a,b)=>col.compare(a.authors[0]||'\uffff',b.authors[0]||'\uffff')||(a.year||0)-(b.year||0),new:(a,b)=>(b.year||0)-(a.year||0),old:(a,b)=>(a.year||9e3)-(b.year||9e3),added:(a,b)=>String(b.added||'').localeCompare(String(a.added||''))};
  return r.sort(S[f.sort]);
}
let io;
function run(){
  list=match();const main=$('#books'),nf=['category','shelf','read'].filter(k=>f[k]).length+(f.fav?1:0);
  $('#fb').querySelector('.dot')?.remove();if(nf)$('#fb').append(h('span',{class:'dot',text:n(nf)}));
  io?.disconnect();
  if(!list.length){main.replaceChildren(h('div',{class:'empty'},books.length?[h('h2',{text:t('No books match')}),h('p',{text:t('Try fewer words, or clear the filters.')}),h('button',{class:'btn',type:'button',text:t('Clear filters'),onclick:()=>{f=blank();chrome();run()}})]:[h('h2',{text:t('The shelves are empty')}),h('p',{text:t('Books added at the librarian’s desk will appear here.')})]));return}
  const by=set.groupBy&&set.groupBy!=='none'&&!f.q&&f.sort==='title'&&!f[set.groupBy]?set.groupBy:null;
  const groups=by?[...list.reduce((m,b)=>{const k=b[by]||'';(m.get(k)||m.set(k,[]).get(k)).push(b);return m},new Map)].sort((a,b)=>(a[0]===''?1:b[0]===''?-1:b[1].length-a[1].length)):[[null,list]];
  if(by)list=groups.flatMap(g=>g[1]);
  main.replaceChildren();let gi=0,bi=0,box=null;
  const end=h('div',{'aria-hidden':'true'}),make={shelf:spine,covers:card,list:line}[look.view]||spine,cls={shelf:'shelf',covers:'covers',list:'list'}[look.view]||'shelf';
  const more=()=>{let k=look.view==='covers'?48:90;while(k>0&&gi<groups.length){const[g,bs]=groups[gi];
      if(!bi){box=h('div',{class:cls});end.before(h('section',{class:'grp'},g!==null?h('h2',{},by==='language'?lg(g):g?t(g):t('Other'),h('small',{text:n(bs.length)})):'',box))}
      const part=bs.slice(bi,bi+k);box.append(...part.map(make));bi+=part.length;k-=part.length;if(bi>=bs.length){gi++;bi=0}}
    if(gi>=groups.length){io?.disconnect();end.remove()}};
  main.append(end);more();
  if(end.isConnected){io=new IntersectionObserver(e=>e[0].isIntersecting&&(more(),io.unobserve(end),end.isConnected&&io.observe(end)),{rootMargin:'900px'});io.observe(end)}
}
const label=b=>[b.title,b.authors.join(', ')].filter(Boolean).join(' – ');
function spine(b){const x=hash(b.id+b.title),w=Math.round(Math.min(62,Math.max(36,b.pages?30+b.pages/18:36+x%17)));
  return h('div',{class:'sp'},h('button',{class:'spine'+(b.fav?' fav':''),type:'button',title:label(b),'aria-label':label(b),lang:langCode(b),onclick:()=>go(b),vars:{...palette(b),'--w':w+'px','--h':168+(x>>>5)%48+'px','--sz':(b.title.length>26?14:b.title.length>15?16:18.5)+'px'}},h('b',{text:b.title}),h('u')))}
const card=b=>h('button',{class:'bk',type:'button',onclick:()=>go(b)},cover(b),h('span',{class:'ti',lang:langCode(b),text:b.title}),h('span',{class:'au',text:b.authors.join(', ')}));
const line=b=>h('button',{class:'ln',type:'button',onclick:()=>go(b)},cover(b),h('span',{},h('span',{class:'ti',lang:langCode(b),text:b.title}),h('span',{class:'au',text:[b.authors.join(', '),b.publisher].filter(Boolean).join(' · ')})),h('span',{class:'yr',text:b.year?n(b.year,false):''}));

// Book details, addressable as #book=id
let dlg=null;
const go=b=>{location.hash='book='+encodeURIComponent(b.id)};
function openHash(){const m=/^#book=(.+)$/.exec(location.hash);let id='';try{id=m?decodeURIComponent(m[1]):''}catch{}const b=books.find(x=>x.id===id);
  const old=dlg;dlg=null;old?.close();if(b)show(b)}
addEventListener('hashchange',openHash);
function show(b){
  const i=list.indexOf(b),nav=(d,l,ic)=>{const x=list[i+d];return i>-1&&x?h('button',{class:'btn',type:'button',onclick:()=>history.replaceState(null,'','#book='+encodeURIComponent(x.id))||openHash()},d<0?icon(ic):'',t(l),d>0?icon(ic):''):''};
  const R=[['Publisher',b.publisher],['Year',b.year&&n(b.year,false)],['Edition',b.edition],['Pages',b.pages&&n(b.pages)],['Series',b.series&&b.series+(b.seriesNo?' '+b.seriesNo:'')],['Language',b.language&&lg(b.language)],['Category',b.category&&t(b.category)],['Translator',b.translator],['Editor',b.editor],['Kept at',b.shelf],['Format',b.format],['Condition',b.condition],['Copies',b.copies>1&&n(b.copies)],['Rating',b.rating>0&&(r=>'★'.repeat(r)+'☆'.repeat(5-r))(Math.min(5,Math.round(b.rating)))],['Reading',b.read&&t(b.read)],['Tags',(b.tags||[]).join(', ')],['ISBN',b.isbn]];
  const body=h('div',{class:'sheet-b'},h('div',{class:'det'},cover(b,true),h('div',{},b.onLoan?h('span',{class:'lent',text:t('Lent out')}):'',b.sample?h('span',{class:'lent',text:t('Sample entry')}):'',h('h3',{lang:langCode(b),text:b.title}),b.subtitle?h('p',{text:b.subtitle}):'',b.alt?h('p',{class:'alt',text:b.alt}):'',
    h('p',{class:'by'},b.authors.map((a,j)=>[j?', ':'',h('button',{type:'button',text:a,onclick:()=>{f=blank();f.q=a;dlg.close();chrome();run();scrollTo(0,0)}})])),
    b.description?h('p',{class:'desc',text:b.description}):'',
    h('dl',{class:'card'},R.filter(r=>r[1]).map(([k,v])=>h('div',{},h('dt',{text:t(k)}),h('dd',{text:v})))),
    h('div',{class:'acts'},nav(-1,'Previous','left'),nav(1,'Next','right'),h('button',{class:'btn',type:'button',onclick:async()=>{const url=location.href;try{if(navigator.share)await navigator.share({title:label(b),url});else{await navigator.clipboard.writeText(url);toast(t('Link copied'))}}catch{}}},icon('share'),t('Share'))))));
  // The close event arrives late, so a sheet that was already replaced must not touch the address.
  const me=dlg=sheet(b.title,body,{label:t('Close'),onclose:()=>{if(dlg!==me)return;dlg=null;if(location.hash.startsWith('#book='))history.replaceState(null,'',location.pathname+location.search)}});
}
async function filters(){
  const{sel}=await import('./look.js');
  const pick=(k,l,name=x=>t(x))=>{const o=tally(k);return o.length?h('label',{class:'fld'},h('span',{text:t(l)}),sel([['',t('Any')],...o.map(([v,c])=>[v,`${name(v)} (${n(c)})`])],f[k],v=>{f[k]=v;chips();run()})):''};
  let d;const re=()=>{d.close();chrome();run()};
  d=sheet(t('Filters'),h('div',{class:'sheet-b'},
    h('div',{class:'row'},h('label',{class:'fld'},h('span',{text:t('Sort')}),sel([['title',t('Title')],['author',t('Author')],['added',t('Recently added')],['new',t('Newest first')],['old',t('Oldest first')]],f.sort,v=>{f.sort=v;run()})),pick('language','Language',lg),pick('category','Category'),pick('shelf','Kept at',x=>x),
      h('label',{class:'fld'},h('span',{text:t('Reading')}),sel([['',t('Any')],['unread',t('unread')],['reading',t('reading')],['read',t('read')]],f.read,v=>{f.read=v;run()}))),
    h('label',{class:'chk'},h('input',{type:'checkbox',checked:f.fav,onchange:e=>{f.fav=e.target.checked;run()}}),h('span',{text:t('Favourites only')})),
    h('div',{class:'acts'},h('button',{class:'btn pri',type:'button',text:t('Show books'),onclick:()=>d.close()}),h('button',{class:'btn',type:'button',text:t('Clear filters'),onclick:()=>{f=blank();re()}}),
      h('button',{class:'btn',type:'button',onclick:()=>{if(!list.length)return;const b=list[Math.floor(Math.random()*list.length)];d.close();go(b)}},icon('dice'),t('Pick a book for me')),
      h('button',{class:'btn',type:'button',onclick:()=>{d.close();stats()}},icon('chart'),t('At a glance')))),{cls:'side',label:t('Close')});
}
function stats(){
  let d;const go2=(k,v)=>{f=blank();if(k==='q')f.q=v;else f[k]=v;d.close();chrome();run();scrollTo(0,0)};
  const bars=(title,rows,name,k)=>rows.length?[h('h3',{text:t(title)}),rows.slice(0,12).map(([v,c])=>h(k?'button':'div',{class:'br',...(k?{type:'button',onclick:()=>go2(k,v)}:{})},h('span',{text:name(v)}),h('i',{vars:{'--p':c/rows.reduce((m,r)=>Math.max(m,r[1]),1)*100+'%'}}),h('span',{text:n(c)})))]:'';
  const au=new Map,de=new Map;for(const b of books){for(const a of b.authors)au.set(a,(au.get(a)||0)+1);if(b.year){const y=Math.floor(b.year/10)*10;de.set(y,(de.get(y)||0)+1)}}
  d=sheet(t('At a glance'),h('div',{class:'sheet-b stat'},bars('By language',tally('language'),lg,'language'),bars('By category',tally('category'),t,'category'),bars('By author',[...au].sort((a,b)=>b[1]-a[1]),x=>x,'q'),bars('By decade published',[...de].sort((a,b)=>b[0]-a[0]),y=>n(y,false)+(bn()?'-এর দশক':'s'))),{label:t('Close')});
}
$('#look').addEventListener('click',async()=>{const{lookPanel}=await import('./look.js');
  const w=h('div'),fill=()=>w.replaceChildren(lookPanel(()=>look,p=>HL.save(p),t),h('div',{class:'sheet-b'},h('button',{class:'btn',type:'button',text:t('Back to the usual look'),onclick:()=>{HL.reset();fill();chromeView();run()}})));
  fill();sheet(t('Appearance'),w,{cls:'side',label:t('Close')})});
$('#lang').addEventListener('click',()=>{HL.save({lang:bn()?'en':'bn'});document.documentElement.lang=look.lang;chrome();run()});
addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$('dialog[open]')){e.preventDefault();$('#q')?.focus()}});
load();
if('serviceWorker'in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
