// Cloudflare Worker: swaps GitHub's one-time sign-in code for an access token.
// Settings: CLIENT_ID, CLIENT_SECRET (as a Secret), ALLOWED_ORIGIN (https://sohamm10.github.io). Nothing is logged or stored.
export default{async fetch(req,env){
  const origin=req.headers.get('Origin');
  if(!env.ALLOWED_ORIGIN||origin!==env.ALLOWED_ORIGIN)return new Response('Forbidden',{status:403});
  const H={'Access-Control-Allow-Origin':env.ALLOWED_ORIGIN,Vary:'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  const send=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{...H,'Content-Type':'application/json'}});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...H,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'}});
  if(req.method!=='POST')return send({error:'method'},405);
  let b;try{const t=await req.text();if(t.length>4000)throw 0;b=JSON.parse(t)}catch{return send({error:'bad_request'},400)}
  const{code,code_verifier,redirect_uri}=b||{};
  if(typeof code!=='string'||!/^[\w-]{10,200}$/.test(code)||typeof code_verifier!=='string'||!/^[\w.~-]{43,128}$/.test(code_verifier)||typeof redirect_uri!=='string'||!redirect_uri.startsWith(env.ALLOWED_ORIGIN+'/'))return send({error:'bad_request'},400);
  try{
    const r=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json','User-Agent':'home-library'},body:JSON.stringify({client_id:env.CLIENT_ID,client_secret:env.CLIENT_SECRET,code,code_verifier,redirect_uri})});
    const d=await r.json();
    return d.access_token?send({access_token:d.access_token}):send({error:'sign_in_failed'},401);
  }catch{return send({error:'github_unreachable'},502)}
}};
