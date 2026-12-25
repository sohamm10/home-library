// Reads .xlsx and .csv files in the browser. Nothing is uploaded anywhere.
const MAX=6e7,bad=m=>Object.assign(new Error(m),{kind:'other'});
async function unzip(buf){
  const v=new DataView(buf),u=new Uint8Array(buf);let e=buf.byteLength-22;const stop=Math.max(0,e-65535);
  while(e>=stop&&v.getUint32(e,true)!==0x06054b50)e--;
  if(e<stop||e<0)throw bad('That file is damaged or is not an Excel workbook.');
  const files=new Map();let p=v.getUint32(e+16,true),total=0;
  for(let i=v.getUint16(e+10,true);i>0;i--){
    if(v.getUint32(p,true)!==0x02014b50)throw bad('That file is damaged or is not an Excel workbook.');
    const n=v.getUint16(p+28,true);
    files.set(new TextDecoder().decode(u.subarray(p+46,p+46+n)),{m:v.getUint16(p+10,true),c:v.getUint32(p+20,true),at:v.getUint32(p+42,true)});
    p+=46+n+v.getUint16(p+30,true)+v.getUint16(p+32,true);
  }
  return async name=>{
    const f=files.get(name)||files.get([...files.keys()].find(k=>k.toLowerCase()===name.toLowerCase()));if(!f)return null;
    const s=f.at+30+v.getUint16(f.at+26,true)+v.getUint16(f.at+28,true),raw=u.subarray(s,s+f.c);let out=raw;
    if(f.m===8){const r=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];
      for(;;){const{done,value}=await r.read();if(done)break;total+=value.length;if(total>MAX){r.cancel();throw bad('That workbook is too large. Split it into smaller files.')}parts.push(value)}
      out=new Uint8Array(await new Blob(parts).arrayBuffer())}
    else if(f.m)throw bad('That workbook is packed in a way this page cannot read. Save it again in Excel.');
    const d=new DOMParser().parseFromString(new TextDecoder().decode(out),'application/xml');
    if(d.querySelector('parsererror'))throw bad('That workbook is damaged. Open it in Excel, save it again and retry.');return d;
  };
}
const all=(n,t)=>[...n.getElementsByTagNameNS('*',t)],text=n=>all(n,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
const col=r=>[...r.replace(/\d/g,'')].reduce((s,c)=>s*26+c.charCodeAt(0)-64,0)-1;
async function xlsx(buf){
  const get=await unzip(buf),wb=await get('xl/workbook.xml');if(!wb)throw bad('That file is not an Excel workbook.');
  const rel=await get('xl/_rels/workbook.xml.rels'),R=new Map(rel?all(rel,'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]):[]);
  const ss=await get('xl/sharedStrings.xml'),S=ss?all(ss,'si').map(text):[],out=[];
  for(const s of all(wb,'sheet')){
    if(s.getAttribute('state')&&s.getAttribute('state')!=='visible')continue;
    const id=[...s.attributes].find(a=>a.localName==='id'&&a.prefix)?.value,t=R.get(id);if(!t)continue;
    const d=await get(t.startsWith('/')?t.slice(1):'xl/'+t);if(!d)continue;const rows=[];
    for(const r of all(d,'row')){
      const row=[];let next=0;
      for(const c of all(r,'c')){
        const ref=c.getAttribute('r'),i=ref?col(ref):next,ty=c.getAttribute('t'),v=all(c,'v')[0]?.textContent??'';next=i+1;if(i>200)break;
        row[i]=ty==='s'?S[+v]||'':ty==='inlineStr'?text(c):ty==='e'?'':ty==='b'?(v==='1'?'yes':''):v&&!ty&&/e/i.test(v)&&Number.isSafeInteger(+v)?String(+v):v;
      }
      if(row.some(x=>String(x||'').trim()))rows.push(Array.from(row,x=>String(x??'').trim()));
      if(rows.length>10001)throw bad('That sheet has more than 10,000 rows. Split it into smaller files.');
    }
    if(rows.length)out.push({name:s.getAttribute('name')||'Sheet',rows});
  }
  return out;
}
export function parseCSV(t){t=t.replace(/^\ufeff/,'');const head=t.split('\n',1)[0],D=[',',';','\t'].sort((a,b)=>head.split(b).length-head.split(a).length)[0];
  const R=[];let r=[],s='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){s+='"';i++}else q=false}else s+=c}else if(c==='"')q=true;else if(c===D){r.push(s.trim());s=''}else if(c==='\n'){r.push(s.trim());R.push(r);r=[];s=''}else if(c!=='\r')s+=c}
  if(s||r.length){r.push(s.trim());R.push(r)}return R.filter(x=>x.some(Boolean))}
export async function readTable(file){
  if(file.size>2e7)throw bad('That file is too large.');
  const buf=await file.arrayBuffer(),b=new Uint8Array(buf,0,Math.min(4,buf.byteLength));let out;
  if(b[0]===0x50&&b[1]===0x4b)out=await xlsx(buf);
  else if(b[0]===0xd0&&b[1]===0xcf)throw bad('This is an older or password-protected Excel file. In Excel choose Save As, pick "Excel Workbook (.xlsx)" with no password, and try again.');
  else{let t;try{t=new TextDecoder(b[0]===0xff&&b[1]===0xfe?'utf-16le':'utf-8',{fatal:true}).decode(buf)}catch{throw bad('That file could not be read. Save it as an Excel Workbook (.xlsx).')}
    const rows=parseCSV(t);out=rows.length?[{name:file.name,rows}]:[]}
  if(!out.length)throw bad('That file has no rows in it.');return out;
}
