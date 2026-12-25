import{byISBN,search}from'../js/lookup.js';const o=document.getElementById('o');o.textContent='';
const L=(n,x)=>o.textContent+=n+': '+JSON.stringify(x,(k,v)=>k==='description'&&v?v.slice(0,40):v)+'\n\n';
const S=r=>({n:r.results.length,notes:r.notes,top:r.results.slice(0,5)});
for(const i of['9780140328721','9788177565607','9788172150211','9780199535569'])await byISBN(i,{}).then(r=>L(i,r),e=>L(i,String(e)));
for(const q of['পথের পাঁচালী','Feluda Satyajit Ray','শরদিন্দু ব্যোমকেশ'])await search(q,{}).then(r=>L(q,S(r)),e=>L(q,String(e)));
for(const[n,u]of[['gb','https://www.googleapis.com/books/v1/volumes?q=devdas&maxResults=1'],['ia','https://archive.org/advancedsearch.php?q=title:(devdas)&fl[]=identifier&rows=1&output=json'],['olbooks','https://openlibrary.org/api/books?bibkeys=ISBN:9780140328721&format=json&jscmd=data'],['cover','https://covers.openlibrary.org/b/id/6498519-L.jpg'],['iacover','https://archive.org/services/img/theorganon']])await fetch(u).then(async r=>L(n,[r.status,r.headers.get('content-type'),(await r.blob()).size]),e=>L(n,String(e)));
L('done',1);
