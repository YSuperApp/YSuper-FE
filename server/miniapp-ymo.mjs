import {createHash} from 'node:crypto';
export const HOST='https://ysuper-fe-dev.vercel.app';
export const YMO='https://ymo-fe-user.vercel.app';
export const CALLBACK=YMO+'/api/superapp/callback';
export const CLIENT='ymo-web-dev';
const valid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v)&&Buffer.from(v,'base64url').toString('base64url')===v;
export function validateRequest(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='challenge,client,method,nonce,redirect,state'||
   v.client!==CLIENT||v.redirect!==CALLBACK||v.method!=='S256'||!valid(v.challenge)||!valid(v.state)||!valid(v.nonce))return null;
 return {client:CLIENT,redirect:CALLBACK,method:'S256',challenge:v.challenge,state:v.state,nonce:v.nonce};
}
export async function readMiniAppInput(req){
 if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!req.body)return null;
 const len=req.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>2048))return null;
 let reader,timer,done=false;try{
  reader=req.body.getReader();const chunks=[];let bytes=0;
  const limit=new Promise(r=>{timer=setTimeout(()=>r(null),1000);});
  for(let i=0;i<16;i++){
   const p=await Promise.race([reader.read(),limit]);if(!p)return null;if(p.done){done=true;break;}
   if(!(p.value instanceof Uint8Array)||(bytes+=p.value.byteLength)>2048)return null;chunks.push(Buffer.from(p.value));
  }
  return done?validateRequest(JSON.parse(Buffer.concat(chunks).toString('utf8'))):null;
 }catch{return null;}finally{clearTimeout(timer);if(reader){if(!done)void reader.cancel().catch(()=>{});else reader.releaseLock();}}
}
export function callbackFor(result,state){
 if(!result||Object.keys(result).sort().join(',')!=='code,state'||!valid(result.code)||result.state!==state)return null;
 const url=new URL(CALLBACK);url.searchParams.set('code',result.code);url.searchParams.set('state',state);return url.href;
}
// Same-origin POST after cross-site navigation: Strict cookie is not required on initial page GET.
const script=`(async()=>{const out=document.getElementById('status');try{
 const here=new URL(location.href);const keys=['client','redirect','method','challenge','state','nonce'];
 if(here.origin!==${JSON.stringify(HOST)}||here.pathname!=='/api/miniapp-ymo'||Array.from(here.searchParams).length!==6||keys.some(k=>here.searchParams.getAll(k).length!==1))throw Error();
 const data=Object.fromEntries(keys.map(k=>[k,here.searchParams.get(k)]));
 history.replaceState(null,'','/api/miniapp-ymo');
 const result=await fetch('/api/auth?action=miniapp-ymo',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json','X-YSuper-Bff':'1'},body:JSON.stringify(data)});
 if(result.status===401){out.textContent='Phiên YSuper cần đăng nhập lại. Quay về hồ sơ và mở Đặt xe sau khi đăng nhập.';document.getElementById('profile').hidden=false;return;}
 if(!result.ok)throw Error();const value=await result.json();const target=new URL(value.callback);
 if(target.origin!==${JSON.stringify(YMO)}||target.pathname!=='/api/superapp/callback'||target.searchParams.getAll('state').length!==1||target.searchParams.get('state')!==data.state||target.searchParams.getAll('code').length!==1||!/^[A-Za-z0-9_-]{43}$/.test(target.searchParams.get('code'))||Array.from(target.searchParams).length!==2)throw Error();
 location.replace(target.href);
 }catch{out.textContent='YMo chưa sẵn sàng. Quay lại YSuper để thử sau.';document.getElementById('profile').hidden=false;}})();`;
const digest=createHash('sha256').update(script).digest('base64');
export function handshake(req,env=process.env){
 const u=new URL(req.url);
 if(env.YSUPER_MINIAPP_YMO_ENABLED!=='true'||req.method!=='GET'||u.origin!==HOST||u.pathname!=='/api/miniapp-ymo')return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
 return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YSuper · YMo</title><main><h1>Đang mở YMo</h1><p id="status" role="status">Đang xác minh phiên YSuper…</p><a id="profile" href="/profile" hidden>Về hồ sơ YSuper</a></main><script>${script}</script></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':`default-src 'none'; script-src 'sha256-${digest}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`,'X-Content-Type-Options':'nosniff'}});
}
