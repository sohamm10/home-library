// Finds book details on Open Library, Google Books and the Internet Archive.
import{isbn as toISBN,norm,guessLang}from'./core.js';
const CODES={ben:'Bengali',bn:'Bengali',bengali:'Bengali',bangla:'Bengali',eng:'English',en:'English',english:'English',hin:'Hindi',hi:'Hindi',hindi:'Hindi',san:'Sanskrit',sa:'Sanskrit',sanskrit:'Sanskrit',urd:'Urdu',ur:'Urdu',urdu:'Urdu',asm:'Assamese',as:'Assamese',assamese:'Assamese',ori:'Odia',or:'Odia',odia:'Odia',oriya:'Odia',mar:'Marathi',mr:'Marathi',marathi:'Marathi',guj:'Gujarati',gu:'Gujarati',gujarati:'Gujarati',tam:'Tamil',ta:'Tamil',tamil:'Tamil',tel:'Telugu',te:'Telugu',telugu:'Telugu',pan:'Punjabi',pa:'Punjabi',punjabi:'Punjabi',panjabi:'Punjabi',nep:'Nepali',ne:'Nepali',nepali:'Nepali',ara:'Arabic',ar:'Arabic',arabic:'Arabic',per:'Persian',fas:'Persian',fa:'Persian',persian:'Persian',ger:'German',deu:'German',de:'German',german:'German',fre:'French',fra:'French',fr:'French',french:'French',spa:'Spanish',es:'Spanish',spanish:'Spanish',rus:'Russian',ru:'Russian',russian:'Russian',ita:'Italian',it:'Italian',italian:'Italian',lat:'Latin',la:'Latin',latin:'Latin',jpn:'Japanese',ja:'Japanese',japanese:'Japanese'};
const list=x=>x==null?[]:Array.isArray(x)?x:[x];
const lang=(codes,title)=>{const all=[...new Set(list(codes).map(c=>CODES[String(c).trim().toLowerCase()]).filter(Boolean))],g=guessLang(title||'');
  // A record can list several languages; trust the script of the title first.
  return g&&(!all.length||all.length>1||all[0]==='English')?g:all.length===1?all[0]:all.includes('English')&&/^[\x00-\u024f\s]*$/.test(title||'')?'English':all[0]||g||''};
const CATS=[['Children',/juvenile|children|fairy tale|nursery/],['Science fiction',/science fiction/],['Mystery',/detective|mystery|crime fiction|thriller/],['Poetry',/poetry|poems/],['Short stories',/short stories/],['Novel',/(?<!non-?)\bfiction|novel/],['Medicine',/medicine|medical|homeopath|homoeopath|health|anatomy|pharmacolog/],['Biography',/biograph|autobiograph|memoir/],['Religion & philosophy',/religio|philosoph|hindu|islam|buddhis|christian|spiritual|vedanta/],['Science',/science|physics|chemistry|biology|mathematic|evolution|astronomy/],['History',/history/],['Reference',/dictionar|encyclop|reference|handbook/]];
const cat=s=>{const t=list(s).join(' | ').toLowerCase();return t?(CATS.find(c=>c[1].test(t))||[''])[0]:''};
const plain=s=>{if(!s)return'';const d=new DOMParser().parseFromString(String(s).replace(/<(br|\/p)[^>]*>/gi,'\n'),'text/html');return(d.body.textContent||'').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim().slice(0,1500)};
const yr=s=>{const m=String(s||'').match(/\b(1[4-9]\d\d|20\d\d)\b/);return m?+m[1]:null};
const https=u=>{u=String(u||'').replace(/^http:/,'https:');return/^https:\/\/[^\s"'<>]+$/.test(u)?u:''};
const txt=s=>String(s??'').replace(/\s+/g,' ').trim();
const pickISBN=a=>{const v=list(a).map(toISBN).filter(Boolean);return v[0]||''};
const ED=/\s*[(\[]\s*(\w+) edition\s*[)\]]/i,tidy=t=>txt(t).replace(ED,'').replace(/[(\[]\s*[)\]]/g,'').trim();
const make=o=>({title:tidy(o.title),alt:'',subtitle:txt(o.subtitle),authors:[...new Set(list(o.authors).map(txt).filter(Boolean))].slice(0,6),publisher:txt(o.publisher),year:o.year||null,pages:+o.pages>0?+o.pages:null,isbn:o.isbn||'',language:o.language||CODES[(ED.exec(txt(o.title))||[])[1]?.toLowerCase()]||'',category:o.category||'',description:plain(o.description),cover:https(o.cover),source:o.source});
class Quota extends Error{}
async function get(url,signal){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),9000),stop=()=>c.abort();
  if(signal){if(signal.aborted)c.abort();else signal.addEventListener('abort',stop,{once:true})}
  try{const r=await fetch(url,{signal:c.signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});
    if(r.status===429||r.status===403)throw new Quota('HTTP '+r.status);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}
  finally{clearTimeout(t);signal?.removeEventListener('abort',stop)}
}
const qs=o=>new URLSearchParams(Object.entries(o).filter(([,v])=>v!=null&&v!==''));
const OL='https://openlibrary.org/',F='key,title,subtitle,author_name,publisher,first_publish_year,isbn,language,number_of_pages_median,cover_i,subject';
const olDoc=d=>make({title:d.title,subtitle:d.subtitle,authors:d.author_name,publisher:list(d.publisher)[0],year:d.first_publish_year,pages:d.number_of_pages_median,
  // A work lists every edition's ISBN, so one is only kept when it is unambiguous.
  isbn:list(d.isbn).length<=2?pickISBN(d.isbn):'',language:lang(d.language,d.title),category:cat(d.subject),cover:d.cover_i>0?`https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`:'',source:'Open Library'});
const olSearch=async(q,s,limit=15)=>list((await get(OL+'search.json?'+qs({q,limit,fields:F}),s)).docs);
const gDoc=i=>{const v=i.volumeInfo||{},im=v.imageLinks||{};return make({title:v.title,subtitle:v.subtitle,authors:v.authors,publisher:v.publisher,year:yr(v.publishedDate),pages:v.pageCount,isbn:pickISBN(list(v.industryIdentifiers).map(x=>x.identifier)),language:lang(v.language,v.title),category:cat(v.categories),description:v.description,cover:String(im.thumbnail||im.smallThumbnail||'').replace('&edge=curl',''),source:'Google Books'})};
const google=async(q,key,s,n=15)=>list((await get('https://www.googleapis.com/books/v1/volumes?'+qs({q,maxResults:n,printType:'books',key}),s)).items).map(gDoc);
const iaDoc=d=>make({title:list(d.title)[0],authors:list(d.creator).map(x=>String(x).replace(/,?\s*\d{4}\s*-\s*(\d{4})?\.?$/,'')),publisher:list(d.publisher)[0],year:yr(d.year||d.date),isbn:pickISBN(d.isbn),language:lang(d.language,list(d.title)[0]),cover:'https://archive.org/services/img/'+encodeURIComponent(d.identifier),source:'Internet Archive'});
async function archive(q,s){
  const w=norm(q).split(' ').filter(Boolean).slice(0,8).map(x=>x.replace(/[^\p{L}\p{M}\p{N}]/gu,'')).filter(x=>x&&!/^(and|or|not|to)$/.test(x));if(!w.length)return[];
  const all=w.map(x=>`(title:${x} OR creator:${x})`).join(' AND ');
  const j=await get('https://archive.org/advancedsearch.php?'+qs({q:all+' AND mediatype:texts','fl[]':'identifier,title,creator,publisher,year,date,language,isbn',rows:12,output:'json'}),s);
  return list(j.response?.docs).filter(d=>d.identifier&&d.title).map(iaDoc);
}
const why=(name,e,key)=>name==='Google Books'?(e instanceof Quota||/HTTP 400/.test(e.message)?(key?'Google Books refused your key or its daily limit is used up.':'Google Books needs a free key. Add one in Settings for better Bengali results.'):'Google Books did not answer.'):`${name} did not answer.`;
function fill(a,b){if(!a)return b;if(!b)return a;const o={...a};for(const k in b)if(k!=='source'&&(o[k]==null||o[k]===''||(Array.isArray(o[k])&&!o[k].length)))o[k]=b[k];if(b.source&&!o.source.includes(b.source))o.source+=' + '+b.source;return o}
export async function byISBN(raw,{googleKey='',signal}={}){
  const code=toISBN(raw);if(!code)return{result:null,notes:['That is not a valid ISBN.']};
  const notes=[],id='ISBN:'+code;
  const [a,b,g]=await Promise.allSettled([get(OL+'api/books?'+qs({bibkeys:id,format:'json',jscmd:'data'}),signal),olSearch('isbn:'+code,signal,1),google('isbn:'+code,googleKey,signal,3)]);
  let r=null;const d=a.status==='fulfilled'&&a.value?.[id],s=b.status==='fulfilled'&&b.value[0];
  if(d)r=make({title:d.title,subtitle:d.subtitle,authors:list(d.authors).map(x=>x.name),publisher:list(d.publishers)[0]?.name,year:yr(d.publish_date),pages:d.number_of_pages,language:lang(s?.language,d.title),category:cat(list(d.subjects).map(x=>x.name||x)),description:typeof d.notes==='string'?d.notes:'',cover:d.cover?.large||d.cover?.medium,source:'Open Library'});
  if(a.status==='rejected'&&b.status==='rejected')notes.push(why('Open Library',a.reason));
  if(g.status==='rejected')notes.push(why('Google Books',g.reason,googleKey));
  else r=fill(r,g.value.find(x=>x.isbn===code)||null);
  if(s)r=fill(r,olDoc(s));
  if(r){r.isbn=code;if(!r.title)r=null}
  return{result:r,notes};
}
export async function search(query,{googleKey='',signal}={}){
  const q=txt(query);if(!q)return{results:[],notes:[]};
  const names=['Open Library','Google Books','Internet Archive'],notes=[];
  const rs=await Promise.allSettled([olSearch(q,signal).then(x=>x.map(olDoc)),google(q,googleKey,signal),archive(q,signal)]);
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  const lists=rs.map((r,i)=>{if(r.status==='rejected'){notes.push(why(names[i],r.reason,googleKey));return[]}return r.value.filter(x=>x.title)});
  // Take turns between sources so none is buried.
  const mixed=[];for(let i=0;i<20;i++)for(const l of lists)if(l[i])mixed.push(l[i]);
  const out=[],seen=new Map(),want=norm(q).split(' ');
  for(const x of mixed){
    const k=norm(x.title)+'|'+norm(x.authors[0]||'').split(' ').sort().join(' '),n=x.isbn&&'i'+x.isbn,at=seen.get(k)??(n?seen.get(n):undefined);
    if(at!=null&&(!x.isbn||!out[at].isbn||x.isbn===out[at].isbn)){out[at]=fill(out[at],x);continue}
    out.push(x);seen.set(k,out.length-1);if(n)seen.set(n,out.length-1);
  }
  const score=x=>{const t=norm([x.title,x.subtitle,...x.authors].join(' '));return want.filter(w=>t.includes(w)).length/want.length+(norm(x.title)===norm(q)?1:0)+(x.cover&&!x.source.startsWith('Internet')?.05:0)};
  return{results:out.map((x,i)=>[score(x),i,x]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>x[2]).slice(0,36),notes};
}
